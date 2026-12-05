#!/usr/bin/env python3
"""True Closed-Loop Alpamayo 2 Edge VLA + GEAR-SONIC (50 Hz) + MuJoCo (200 Hz) Navigation Demo.

Builds a procedural indoor room around Unitree G1 (g1_29dof.xml):
  - Warm tiled indoor floor + room walls + wooden doorframe at x = 5.4 m
  - Bright red sofa obstacle directly in front of the robot at x = 2.2 m, y = 0.0 m
  - Bright emerald-green goal rug past the obstacle at x = 4.5 m, y = 0.0 m

Executes a TRUE closed loop for up to 10 replanning cycles:
  (a) Render live G1 head-mounted RGB camera frame from MuJoCo (EGL).
  (b) Feed rolling head-camera history + instruction to Alpamayo 2 Edge (BF16 + SDPA)
      to predict 8 body-frame waypoints [forward_m, left_m, yaw_rad].
  (c) Execute the first 4 predicted waypoints (VLN-CE receding-horizon protocol) using
      GEAR-SONIC 30 Hz planner + 50 Hz tracker inside 200 Hz MuJoCo physics.
  (d) Repeat from the robot's new physical pose!

Outputs:
  - ~/alpamayo_results/bonus/unitree_g1_closed_loop_vla.mp4  (1280x720, 30 fps split-screen)
  - ~/alpamayo_results/bonus/closed_loop_vla_telemetry.json (per-cycle VLA & physics metrics)
"""

from __future__ import annotations

import json
import math
import os
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

os.environ.setdefault("MUJOCO_GL", "egl")

import imageio_ffmpeg
import matplotlib
import mujoco
import numpy as np
import torch
from PIL import Image, ImageDraw, ImageFont

REPO = Path.home() / "alpamayo_ws/alpamayo2-edge-robotics"
VLNCE_DIR = REPO / "evaluation/VLN-CE"
sys.path.insert(0, str(VLNCE_DIR))

from alpamayo2_edge_robotics.policy import WaypointPolicy
from alpamayo2_edge_robotics.prompt import history_frame_indices
from vlnce_eval.g1.physics import (
    FALL_HEIGHT_M,
    FALL_TILT_RAD,
    SimulatedBody,
    load_model,
)
from vlnce_eval.g1.planner import (
    FRAME_RATE_HZ,
    IDLE,
    SLOW_WALK,
    Command,
    SonicPlanner,
    yaw_of,
)
from vlnce_eval.g1.tracker import SonicTracker, quat_matrix, tilt_rad

MODEL_XML = VLNCE_DIR / "third_party/sonic/gear_sonic_deploy/g1/g1_29dof.xml"
SONIC_WEIGHTS = Path.home() / "alpamayo_ws/sonic_weights"
OUT_DIR = Path.home() / "alpamayo_results/bonus"

# Procedural Indoor Room Layout (world ENU: +X forward, +Y left, +Z up)
SOFA_CENTER = (2.20, 0.00)
SOFA_HALF_XY = (0.36, 0.58)  # depth 0.72 m along X, width 1.16 m along Y
SOFA_HEIGHT = 0.72
RUG_CENTER = (4.50, 0.00)
RUG_HALF_XY = (0.65, 0.75)   # 1.3 m x 1.5 m emerald rug
ROOM_X_MIN, ROOM_X_MAX = -1.2, 5.6
ROOM_Y_MIN, ROOM_Y_MAX = -2.6, 2.6

INSTRUCTION = "Walk around the red obstacle in front of you and stop on the green rug."


def wrap_angle(a: float) -> float:
    return (a + math.pi) % (2.0 * math.pi) - math.pi


def build_room_scene_boxes() -> list[tuple[float, float, float, float, float, float]]:
    """Static collision boxes for MuJoCo physics: sofa obstacle + room boundary walls."""
    return [
        # Red sofa obstacle main bounding box
        (SOFA_CENTER[0], SOFA_CENTER[1], SOFA_HEIGHT / 2, SOFA_HALF_XY[0], SOFA_HALF_XY[1], SOFA_HEIGHT / 2),
        # Left & right room walls
        (2.2, ROOM_Y_MAX + 0.1, 1.2, 3.6, 0.1, 1.2),
        (2.2, ROOM_Y_MIN - 0.1, 1.2, 3.6, 0.1, 1.2),
        # Back & front walls
        (ROOM_X_MIN - 0.1, 0.0, 1.2, 0.1, 2.8, 1.2),
        (ROOM_X_MAX + 0.1, 0.0, 1.2, 0.1, 2.8, 1.2),
    ]


def build_visual_room_model() -> tuple[mujoco.MjModel, mujoco.MjData]:
    """Build procedural indoor living-room scene around Unitree G1 visual STL meshes."""
    root = ET.parse(MODEL_XML).getroot()
    root.find("compiler").set("meshdir", str(MODEL_XML.parent / "meshes"))

    # Warm indoor lighting & skybox
    for tex in root.iter("texture"):
        if tex.get("type") == "skybox":
            tex.set("builtin", "gradient")
            tex.set("rgb1", "0.82 0.85 0.90")
            tex.set("rgb2", "0.62 0.68 0.76")
        elif tex.get("name") == "groundplane":
            # Warm hardwood/tile indoor floor checker
            tex.set("rgb1", "0.72 0.60 0.46")
            tex.set("rgb2", "0.64 0.52 0.39")
            tex.set("markrgb", "0.48 0.38 0.28")

    world = root.find("worldbody")
    for geom in world.findall("geom"):
        if geom.get("name") == "floor":
            geom.set("group", "1")

    # Indoor ceiling lights for crisp colors and depth cues
    ET.SubElement(world, "light", pos="1.0 0.0 3.0", dir="0.2 0.0 -1.0", diffuse="0.70 0.68 0.65", directional="true")
    ET.SubElement(world, "light", pos="4.0 1.2 3.0", dir="-0.2 -0.3 -1.0", diffuse="0.55 0.55 0.58", directional="true")

    def add_box(name: str, pos: tuple, size: tuple, rgba: str):
        ET.SubElement(
            world,
            "geom",
            name=name,
            type="box",
            pos=f"{pos[0]:.3f} {pos[1]:.3f} {pos[2]:.3f}",
            size=f"{size[0]:.3f} {size[1]:.3f} {size[2]:.3f}",
            rgba=rgba,
            contype="0",
            conaffinity="0",
            group="1",
        )

    # Room walls (soft off-white plaster + dark wood baseboards)
    wall_rgba = "0.86 0.84 0.79 1.0"
    trim_rgba = "0.32 0.22 0.14 1.0"
    wall_h = 2.4
    # Left wall (+Y)
    add_box("wall_left", (2.2, ROOM_Y_MAX + 0.05, wall_h / 2), (3.5, 0.05, wall_h / 2), wall_rgba)
    add_box("trim_left", (2.2, ROOM_Y_MAX - 0.01, 0.08), (3.5, 0.02, 0.08), trim_rgba)
    # Right wall (-Y)
    add_box("wall_right", (2.2, ROOM_Y_MIN - 0.05, wall_h / 2), (3.5, 0.05, wall_h / 2), wall_rgba)
    add_box("trim_right", (2.2, ROOM_Y_MIN + 0.01, 0.08), (3.5, 0.02, 0.08), trim_rgba)
    # Back wall (behind start)
    add_box("wall_back", (ROOM_X_MIN - 0.05, 0.0, wall_h / 2), (0.05, 2.7, wall_h / 2), wall_rgba)
    # Front wall with open doorway frame centered at y=0
    add_box("wall_front_l", (ROOM_X_MAX + 0.05, 1.65, wall_h / 2), (0.05, 1.05, wall_h / 2), wall_rgba)
    add_box("wall_front_r", (ROOM_X_MAX + 0.05, -1.65, wall_h / 2), (0.05, 1.05, wall_h / 2), wall_rgba)
    add_box("wall_front_top", (ROOM_X_MAX + 0.05, 0.0, 2.15), (0.05, 0.65, 0.25), wall_rgba)
    # Wooden doorframe trim around doorway
    add_box("door_jamb_l", (ROOM_X_MAX - 0.02, 0.62, 0.96), (0.06, 0.05, 0.96), trim_rgba)
    add_box("door_jamb_r", (ROOM_X_MAX - 0.02, -0.62, 0.96), (0.06, 0.05, 0.96), trim_rgba)
    add_box("door_lintel", (ROOM_X_MAX - 0.02, 0.0, 1.92), (0.06, 0.68, 0.06), trim_rgba)
    # Warm hallway backdrop past doorway
    add_box("hall_back", (ROOM_X_MAX + 1.2, 0.0, wall_h / 2), (0.05, 1.4, wall_h / 2), "0.75 0.78 0.82 1.0")

    # Side decor (picture frames on left & right walls for richer indoor visual texture)
    add_box("art_left_frame", (2.2, ROOM_Y_MAX - 0.02, 1.45), (0.45, 0.02, 0.32), "0.20 0.20 0.22 1.0")
    add_box("art_left_canvas", (2.2, ROOM_Y_MAX - 0.035, 1.45), (0.39, 0.01, 0.26), "0.24 0.52 0.74 1.0")
    add_box("art_right_frame", (3.2, ROOM_Y_MIN + 0.02, 1.45), (0.45, 0.02, 0.32), "0.20 0.20 0.22 1.0")
    add_box("art_right_canvas", (3.2, ROOM_Y_MIN + 0.035, 1.45), (0.39, 0.01, 0.26), "0.78 0.56 0.24 1.0")

    # Bright red/coral SOFA obstacle at x=2.20, y=0.00 (seat, backrest, left/right armrests, legs)
    sx, sy = SOFA_CENTER
    sofa_main = "0.84 0.20 0.18 1.0"
    sofa_dark = "0.66 0.14 0.13 1.0"
    sofa_leg = "0.18 0.14 0.12 1.0"
    # Seat cushion
    add_box("sofa_seat", (sx, sy, 0.28), (0.35, 0.54, 0.16), sofa_main)
    # Backrest (facing robot or slightly back so sofa silhouette is unmistakable)
    add_box("sofa_back", (sx + 0.24, sy, 0.54), (0.11, 0.56, 0.22), sofa_dark)
    # Armrests
    add_box("sofa_arm_l", (sx, sy + 0.52, 0.44), (0.35, 0.07, 0.18), sofa_dark)
    add_box("sofa_arm_r", (sx, sy - 0.52, 0.44), (0.35, 0.07, 0.18), sofa_dark)
    # Legs
    for lx in (-0.28, 0.28):
        for ly in (-0.48, 0.48):
            add_box(f"sofa_leg_{lx}_{ly}", (sx + lx, sy + ly, 0.06), (0.03, 0.03, 0.06), sofa_leg)

    # Bright emerald-green GOAL RUG at x=4.50, y=0.00 (layered border + plush center)
    rx, ry = RUG_CENTER
    add_box("rug_border", (rx, ry, 0.006), (RUG_HALF_XY[0], RUG_HALF_XY[1], 0.006), "0.10 0.55 0.26 1.0")
    add_box("rug_center", (rx, ry, 0.009), (RUG_HALF_XY[0] - 0.07, RUG_HALF_XY[1] - 0.07, 0.007), "0.16 0.76 0.36 1.0")

    # Cameras: 3rd-person tracking cam (640x720) & head-mounted ego cam (1280x720 / 640x360)
    ET.SubElement(world, "camera", name="track_cam", pos="-1.8 -1.8 1.9", fovy="52")
    ET.SubElement(world, "camera", name="ego_cam", pos="0.15 0.0 1.25", fovy="68")

    model = mujoco.MjModel.from_xml_string(ET.tostring(root, encoding="unicode"))
    model.vis.global_.offwidth = 1280
    model.vis.global_.offheight = 720
    data = mujoco.MjData(model)
    return model, data


def set_camera_lookat(
    model: mujoco.MjModel, cam_id: int, cam_pos: np.ndarray, target_pos: np.ndarray
) -> None:
    fwd = target_pos - cam_pos
    fwd = fwd / max(float(np.linalg.norm(fwd)), 1e-6)
    up_world = np.array([0.0, 0.0, 1.0])
    right = np.cross(fwd, up_world)
    right = right / max(float(np.linalg.norm(right)), 1e-6)
    up = np.cross(right, fwd)
    rot = np.column_stack([right, up, -fwd])
    model.cam_pos[cam_id] = cam_pos
    mujoco.mju_mat2Quat(model.cam_quat[cam_id], rot.ravel())


def render_ego_frame(
    vis_model: mujoco.MjModel,
    vis_data: mujoco.MjData,
    ego_renderer: mujoco.Renderer,
    opt: mujoco.MjvOption,
    qpos: np.ndarray,
) -> np.ndarray:
    """Render live RGB view from Unitree G1's head-mounted D455 camera."""
    vis_data.qpos[:] = qpos
    mujoco.mj_forward(vis_model, vis_data)

    head_id = mujoco.mj_name2id(vis_model, mujoco.mjtObj.mjOBJ_BODY, "torso_link")
    if head_id >= 0:
        torso_pos = vis_data.xpos[head_id].copy()
        torso_rot = vis_data.xmat[head_id].reshape(3, 3)
        # D455 sits near front of G1 head (~0.45 m above torso origin, 0.08 m forward), pitched down ~12 deg
        cam_pos = torso_pos + torso_rot @ np.array([0.10, 0.0, 0.44])
        # Look forward in torso frame with 12-deg downward pitch so sofa + green rug are framed cleanly
        pitch = math.radians(12.0)
        look_dir = torso_rot @ np.array([math.cos(pitch), 0.0, -math.sin(pitch)])
    else:
        yaw = yaw_of(qpos)
        cam_pos = np.array([qpos[0] + 0.12 * math.cos(yaw), qpos[1] + 0.12 * math.sin(yaw), qpos[2] + 0.50])
        look_dir = np.array([math.cos(yaw), math.sin(yaw), -0.21])

    cam_id = vis_model.camera("ego_cam").id
    set_camera_lookat(vis_model, cam_id, cam_pos, cam_pos + 3.0 * look_dir)
    ego_renderer.update_scene(vis_data, camera="ego_cam", scene_option=opt)
    return ego_renderer.render().copy()


def body_waypoints_to_world(qpos: np.ndarray, waypoints_body: np.ndarray) -> np.ndarray:
    """Transform (H, 3) [fwd_m, left_m, yaw_rad] from current pelvis frame to world (x, y, yaw)."""
    x0, y0, yaw0 = float(qpos[0]), float(qpos[1]), yaw_of(qpos)
    c, s = math.cos(yaw0), math.sin(yaw0)
    out = np.zeros_like(waypoints_body, dtype=np.float64)
    for i, (fwd, left, dyaw) in enumerate(waypoints_body):
        out[i, 0] = x0 + c * fwd - s * left
        out[i, 1] = y0 + s * fwd + c * left
        out[i, 2] = wrap_angle(yaw0 + dyaw)
    return out


def compute_foot_grf(model: mujoco.MjModel, data: mujoco.MjData, foot_groups: list[set[int]]) -> tuple[float, float]:
    grf = [0.0, 0.0]
    wrench = np.zeros(6, dtype=np.float64)
    for idx in range(data.ncon):
        c = data.contact[idx]
        g1, g2 = int(c.geom1), int(c.geom2)
        b1, b2 = int(model.geom_bodyid[g1]), int(model.geom_bodyid[g2])
        if b1 != 0 and b2 != 0:
            continue
        foot_geom = g2 if b1 == 0 else g1
        side = 0 if foot_geom in foot_groups[0] else (1 if foot_geom in foot_groups[1] else -1)
        if side >= 0:
            mujoco.mj_contactForce(model, data, idx, wrench)
            grf[side] += abs(float(wrench[0]))
    return grf[0], grf[1]


def compose_split_frame(
    third_person_rgb: np.ndarray,
    ego_rgb: np.ndarray,
    frame_meta: dict,
    walked_xy: np.ndarray,
    fonts: tuple,
) -> np.ndarray:
    """Compose 1280x720 split-screen frame:
    - Left (640x720): 3rd-person tracking camera
    - Top-Right (640x360): Live G1 Head-Mounted RGB Camera (VLA input)
    - Bottom-Right (640x360): Top-down room map (sofa, rug, VLA waypoints, actual path) + HUD telemetry
    """
    font_title, font_med, font_small = fonts
    canvas = Image.new("RGB", (1280, 720), (15, 23, 42))
    canvas.paste(Image.fromarray(third_person_rgb), (0, 0))
    canvas.paste(Image.fromarray(ego_rgb).resize((640, 360), Image.Resampling.BILINEAR), (640, 0))

    draw = ImageDraw.Draw(canvas, "RGBA")

    # Divider lines
    draw.line([(640, 0), (640, 720)], fill=(56, 189, 248, 220), width=3)
    draw.line([(640, 360), (1280, 360)], fill=(56, 189, 248, 220), width=3)

    # Top-left label over 3rd-person view
    draw.rounded_rectangle((14, 14, 415, 68), radius=8, fill=(12, 18, 28, 200), outline=(56, 189, 248, 200), width=2)
    draw.text((26, 21), "3RD-PERSON MUJOCO 200Hz PHYSICS", font=font_title, fill=(248, 250, 252, 255))
    draw.text((26, 45), "Unitree G1 (29-DOF) + GEAR-SONIC 50Hz Tracker", font=font_small, fill=(148, 163, 184, 255))

    # Top-right label over head camera
    draw.rounded_rectangle((654, 14, 1110, 62), radius=8, fill=(12, 18, 28, 195), outline=(34, 197, 94, 200), width=2)
    draw.text((666, 20), "LIVE G1 HEAD CAMERA (ALPAMAYO 2 EDGE INPUT)", font=font_med, fill=(134, 239, 172, 255))
    draw.text((666, 40), f"Cycle {frame_meta['cycle']:02d}/{frame_meta['max_cycles']}  |  VLA Latency: {frame_meta['vla_ms']:.1f} ms (BF16+SDPA)", font=font_small, fill=(226, 232, 240, 255))

    # Bottom-left instruction banner
    draw.rounded_rectangle((14, 672, 626, 708), radius=8, fill=(12, 18, 28, 205), outline=(71, 85, 105, 200), width=1)
    draw.text((24, 682), f'Prompt: "{INSTRUCTION}"', font=font_small, fill=(241, 245, 249, 255))

    # Bottom-right panel: Left sub-box = Telemetry HUD (652..938), Right sub-box = Top-Down Room Map (948..1268)
    # Telemetry HUD
    draw.rounded_rectangle((652, 372, 938, 708), radius=10, fill=(30, 41, 59, 245), outline=(71, 85, 105, 220), width=1)
    draw.text((664, 382), "CLOSED-LOOP TELEMETRY", font=font_med, fill=(56, 189, 248, 255))

    hud_lines = [
        f"Sim Time : {frame_meta['time_s']:5.2f} s",
        f"VLA Cycle: #{frame_meta['cycle']} ({frame_meta['status']})",
        f"VLA Infer: {frame_meta['vla_ms']:5.1f} ms (BF16)",
        f"Cmd Mode : {frame_meta['cmd_mode']}",
        f"Pelvis Z : {frame_meta['pelvis_z']:5.3f} m",
        f"Tilt     : {frame_meta['tilt_deg']:4.1f} deg",
        f"Goal Dist: {frame_meta['goal_dist_m']:4.2f} m",
        f"Walked   : {frame_meta['dist_walked_m']:4.2f} m",
        f"VLA WP[3]: ({frame_meta['wp4_fwd']:+.2f}, {frame_meta['wp4_left']:+.2f}) m",
        f"VLA dYaw : {math.degrees(frame_meta['wp4_yaw']):+5.1f} deg",
    ]
    for i, text in enumerate(hud_lines):
        draw.text((664, 410 + i * 24), text, font=font_small, fill=(226, 232, 240, 255))

    # Foot contact pills
    l_on = frame_meta["grf_l"] > 25.0
    r_on = frame_meta["grf_r"] > 25.0
    draw.rounded_rectangle((664, 662, 792, 694), radius=6, fill=(34, 197, 94, 230) if l_on else (51, 65, 85, 220))
    draw.text((674, 670), f"L: {frame_meta['grf_l']:3.0f} N", font=font_small, fill=(255, 255, 255, 255))
    draw.rounded_rectangle((800, 662, 926, 694), radius=6, fill=(34, 197, 94, 230) if r_on else (51, 65, 85, 220))
    draw.text((810, 670), f"R: {frame_meta['grf_r']:3.0f} N", font=font_small, fill=(255, 255, 255, 255))

    # Top-Down Room Map (right side of bottom-right panel)
    mx0, my0, mw, mh = 948, 372, 320, 336
    draw.rounded_rectangle((mx0, my0, mx0 + mw, my0 + mh), radius=10, fill=(15, 23, 42, 255), outline=(56, 189, 248, 200), width=1)
    draw.text((mx0 + 12, my0 + 8), "Top-Down Map (VLA Plan vs Actual)", font=font_small, fill=(248, 250, 252, 255))

    # Coordinate mapping: X runs left->right (-0.8 to 5.7), Y runs bottom->top (-2.7 to +2.7)
    x_min, x_max = -0.8, 5.8
    y_min, y_max = -2.8, 2.8
    pad_l, pad_r, pad_t, pad_b = 14, 14, 34, 48
    plot_w = mw - pad_l - pad_r
    plot_h = mh - pad_t - pad_b
    scale = min(plot_w / (x_max - x_min), plot_h / (y_max - y_min))
    ox = mx0 + pad_l + (plot_w - scale * (x_max - x_min)) / 2
    oy = my0 + pad_t + (plot_h - scale * (y_max - y_min)) / 2

    def proj(wx: float, wy: float) -> tuple[float, float]:
        px = ox + (wx - x_min) * scale
        py = oy + (y_max - wy) * scale
        return (px, py)

    # Room outline
    p_tl = proj(ROOM_X_MIN, ROOM_Y_MAX)
    p_br = proj(ROOM_X_MAX, ROOM_Y_MIN)
    draw.rectangle([p_tl[0], p_tl[1], p_br[0], p_br[1]], fill=(30, 41, 59, 255), outline=(148, 163, 184, 220), width=2)

    # Green rug
    rg_tl = proj(RUG_CENTER[0] - RUG_HALF_XY[0], RUG_CENTER[1] + RUG_HALF_XY[1])
    rg_br = proj(RUG_CENTER[0] + RUG_HALF_XY[0], RUG_CENTER[1] - RUG_HALF_XY[1])
    draw.rectangle([rg_tl[0], rg_tl[1], rg_br[0], rg_br[1]], fill=(22, 163, 74, 200), outline=(134, 239, 172, 255), width=2)

    # Red sofa obstacle
    sf_tl = proj(SOFA_CENTER[0] - SOFA_HALF_XY[0], SOFA_CENTER[1] + SOFA_HALF_XY[1])
    sf_br = proj(SOFA_CENTER[0] + SOFA_HALF_XY[0], SOFA_CENTER[1] - SOFA_HALF_XY[1])
    draw.rectangle([sf_tl[0], sf_tl[1], sf_br[0], sf_br[1]], fill=(220, 38, 38, 220), outline=(252, 165, 165, 255), width=2)

    # Walked path (bright emerald)
    if len(walked_xy) >= 2:
        pts = [proj(float(p[0]), float(p[1])) for p in walked_xy]
        draw.line(pts, fill=(34, 197, 94, 255), width=3)

    # Current cycle VLA predicted 8 waypoints (bright cyan dots + line)
    wp_world = frame_meta["vla_world_xy"]
    if wp_world is not None and len(wp_world) > 0:
        cur_p = proj(float(walked_xy[-1, 0]), float(walked_xy[-1, 1]))
        w_pts = [cur_p] + [proj(float(p[0]), float(p[1])) for p in wp_world]
        draw.line(w_pts, fill=(56, 189, 248, 230), width=2)
        for j, pt in enumerate(w_pts[1:]):
            r = 4 if j < 4 else 2.5
            col = (56, 189, 248, 255) if j < 4 else (250, 204, 21, 220)
            draw.ellipse((pt[0] - r, pt[1] - r, pt[0] + r, pt[1] + r), fill=col)

    # Robot current pose + heading arrow
    rx, ry = float(walked_xy[-1, 0]), float(walked_xy[-1, 1])
    rp = proj(rx, ry)
    hy = frame_meta["yaw"]
    hp = proj(rx + 0.42 * math.cos(hy), ry + 0.42 * math.sin(hy))
    draw.line([rp, hp], fill=(255, 255, 255, 255), width=3)
    draw.ellipse((rp[0] - 5, rp[1] - 5, rp[0] + 5, rp[1] + 5), fill=(248, 250, 252, 255), outline=(34, 197, 94, 255), width=2)

    # Legend at bottom of map
    draw.text((mx0 + 12, my0 + mh - 36), "Red: Sofa | Green: Rug | White: G1", font=font_small, fill=(203, 213, 225, 255))
    draw.text((mx0 + 12, my0 + mh - 19), "Cyan: VLA Pred WP (1-4) | Line: Walked", font=font_small, fill=(125, 211, 252, 255))

    return np.asarray(canvas)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ckpt = os.environ.get("EDGE_ROBOTICS_MODEL", str(REPO / ".work/Alpamayo2-Edge-Robotics"))

    print("1. Loading Alpamayo 2 Edge VLA (BF16 + SDPA on B300)...")
    policy = WaypointPolicy(ckpt, device="cuda", dtype=torch.bfloat16, attn_implementation="sdpa")

    print("2. Loading GEAR-SONIC ONNX planner + tracker and MuJoCo 200 Hz room physics...")
    planner = SonicPlanner(SONIC_WEIGHTS / "planner_sonic.onnx", threads=4)
    tracker = SonicTracker(SONIC_WEIGHTS / "model_encoder.onnx", SONIC_WEIGHTS / "model_decoder.onnx", threads=2)
    phys_model = load_model(MODEL_XML, scene_boxes=build_room_scene_boxes())
    vis_model, vis_data = build_visual_room_model()

    body = SimulatedBody(planner, tracker, phys_model, x=0.0, y=0.0, yaw=0.0)
    foot_groups = body._foot_groups()

    opt = mujoco.MjvOption()
    opt.geomgroup[0] = 0
    ego_renderer = mujoco.Renderer(vis_model, height=720, width=1280)
    track_renderer = mujoco.Renderer(vis_model, height=720, width=640)

    # Warmup VLA once so cycle 1 latency is clean
    init_ego = render_ego_frame(vis_model, vis_data, ego_renderer, opt, body.pose)
    _ = policy.predict(goal=INSTRUCTION, frames=[init_ego], frame_indices=[0], embodiment="indoor", seed=42)
    torch.cuda.synchronize()

    max_cycles = 10
    ego_history: list[np.ndarray] = []
    cycle_logs: list[dict] = []

    recorded_qpos: list[np.ndarray] = []
    recorded_ego: list[np.ndarray] = []
    recorded_meta: list[dict] = []
    walked_xy_list: list[list[float]] = []

    sim_frame_idx = 0
    dist_walked = 0.0
    prev_xy = body.pose[:2].copy()
    stopped_reason = "max_cycles"

    print(f"3. Starting TRUE CLOSED-LOOP VLA + GEAR-SONIC + MuJoCo navigation ({max_cycles} cycles max)...")
    t_loop_start = time.perf_counter()

    for cycle in range(1, max_cycles + 1):
        # (a) Render live head-mounted RGB camera frame from current MuJoCo pose
        ego_rgb = render_ego_frame(vis_model, vis_data, ego_renderer, opt, body.pose)
        ego_history.append(ego_rgb)

        # (b) Feed rolling history + instruction into Alpamayo 2 Edge (BF16 + SDPA)
        indices = history_frame_indices(len(ego_history) - 1)
        selected_frames = [ego_history[i] for i in indices]

        torch.cuda.synchronize()
        t_vla0 = time.perf_counter()
        waypoints_body = policy.predict(
            goal=INSTRUCTION,
            frames=selected_frames,
            frame_indices=indices,
            embodiment="indoor",
            seed=42 + cycle,
        )
        torch.cuda.synchronize()
        vla_ms = (time.perf_counter() - t_vla0) * 1000.0

        waypoints_world = body_waypoints_to_world(body.pose, waypoints_body)

        # VLN-CE receding horizon: follow first 4 predicted waypoints (index 3)
        wp4_fwd, wp4_left, wp4_yaw = [float(v) for v in waypoints_body[3]]
        step_dist = math.hypot(wp4_fwd, wp4_left)
        max_yaw_4 = float(np.max(np.abs(waypoints_body[:4, 2])))
        is_stop_pred = (step_dist < 0.05) and (max_yaw_4 < 0.05)

        cur_x, cur_y, cur_yaw = float(body.pose[0]), float(body.pose[1]), yaw_of(body.pose)
        goal_dist_start = math.hypot(RUG_CENTER[0] - cur_x, RUG_CENTER[1] - cur_y)

        print(
            f"  [Cycle {cycle:2d}/{max_cycles}] pose=({cur_x:+.2f}, {cur_y:+.2f}, {math.degrees(cur_yaw):+5.1f}°) | "
            f"VLA={vla_ms:.1f}ms | wp[3]=({wp4_fwd:+.2f}m, {wp4_left:+.2f}m, {math.degrees(wp4_yaw):+5.1f}°) | "
            f"goal_dist={goal_dist_start:.2f}m | stop={is_stop_pred}"
        )

        # Target point from 4th predicted waypoint in world frame
        target_x = float(waypoints_world[3, 0])
        target_y = float(waypoints_world[3, 1])
        target_yaw = float(waypoints_world[3, 2])
        turn_only = step_dist < 0.14

        # (c) Execute GEAR-SONIC 50 Hz + MuJoCo 200 Hz toward the VLA's receding-horizon target
        # Run up to 2.2 s (66 frames @ 30 Hz) per cycle, or 0.8 s hold if VLA commanded STOP
        exec_budget_frames = 24 if is_stop_pred else 66
        frames_executed = 0

        for step_f in range(exec_budget_frames):
            px, py, pyaw = float(body.pose[0]), float(body.pose[1]), yaw_of(body.pose)
            dx, dy = target_x - px, target_y - py
            dist_to_tgt = math.hypot(dx, dy)
            yaw_err = wrap_angle(target_yaw - pyaw)

            if is_stop_pred:
                cmd = Command(IDLE, 0.0, pyaw, pyaw)
                cmd_mode = "VLA STOP (IDLE)"
                status_str = "STOP"
            elif turn_only:
                if abs(yaw_err) <= math.radians(5.0) and step_f >= 15:
                    break
                aim = wrap_angle(pyaw + np.clip(1.8 * yaw_err, -math.radians(25.0), math.radians(25.0)))
                cmd = Command(IDLE, 0.0, aim, aim)
                cmd_mode = "TURN IN PLACE"
                status_str = "TURNING"
            else:
                if dist_to_tgt < 0.14 and step_f >= 15:
                    break
                bearing = math.atan2(dy, dx)
                berr = wrap_angle(bearing - pyaw)
                if abs(berr) > math.radians(32.0):
                    aim = wrap_angle(pyaw + np.clip(1.6 * berr, -math.radians(30.0), math.radians(30.0)))
                    cmd = Command(IDLE, 0.0, aim, aim)
                    cmd_mode = "TURN TO BEARING"
                    status_str = "TURNING"
                else:
                    cmd = Command(SLOW_WALK, 0.42, bearing, bearing)
                    cmd_mode = "SLOW_WALK (0.42m/s)"
                    status_str = "WALKING"

            new_pose = body.step(cmd)
            frames_executed += 1
            sim_frame_idx += 1

            step_move = float(np.linalg.norm(new_pose[:2] - prev_xy))
            dist_walked += step_move
            prev_xy = new_pose[:2].copy()
            walked_xy_list.append([float(new_pose[0]), float(new_pose[1])])

            grf_l, grf_r = compute_foot_grf(phys_model, body._data, foot_groups)
            t_deg = math.degrees(tilt_rad(new_pose[3:7]))
            g_dist = math.hypot(RUG_CENTER[0] - float(new_pose[0]), RUG_CENTER[1] - float(new_pose[1]))

            # Render live head camera every frame so right-top panel is smooth 30 fps!
            live_ego = render_ego_frame(vis_model, vis_data, ego_renderer, opt, new_pose)
            recorded_qpos.append(new_pose.copy())
            recorded_ego.append(live_ego)
            recorded_meta.append(
                {
                    "time_s": sim_frame_idx / FRAME_RATE_HZ,
                    "cycle": cycle,
                    "max_cycles": max_cycles,
                    "vla_ms": vla_ms,
                    "status": status_str,
                    "cmd_mode": cmd_mode,
                    "pelvis_z": float(new_pose[2]),
                    "tilt_deg": t_deg,
                    "yaw": yaw_of(new_pose),
                    "goal_dist_m": g_dist,
                    "dist_walked_m": dist_walked,
                    "grf_l": grf_l,
                    "grf_r": grf_r,
                    "wp4_fwd": wp4_fwd,
                    "wp4_left": wp4_left,
                    "wp4_yaw": wp4_yaw,
                    "vla_world_xy": waypoints_world[:, :2].copy(),
                }
            )

            if body.fallen:
                print(f"  [FALL] Robot fell during cycle {cycle} at t={sim_frame_idx/FRAME_RATE_HZ:.2f}s!")
                stopped_reason = "fall"
                break

        end_x, end_y, end_yaw = float(body.pose[0]), float(body.pose[1]), yaw_of(body.pose)
        cycle_logs.append(
            {
                "cycle": cycle,
                "num_history_frames": len(selected_frames),
                "vla_latency_ms": round(vla_ms, 2),
                "start_pose_xy_yaw": [round(cur_x, 3), round(cur_y, 3), round(math.degrees(cur_yaw), 1)],
                "end_pose_xy_yaw": [round(end_x, 3), round(end_y, 3), round(math.degrees(end_yaw), 1)],
                "pred_wp4_body": [round(wp4_fwd, 3), round(wp4_left, 3), round(math.degrees(wp4_yaw), 1)],
                "vla_stop_predicted": bool(is_stop_pred),
                "frames_executed": frames_executed,
                "goal_dist_end_m": round(math.hypot(RUG_CENTER[0] - end_x, RUG_CENTER[1] - end_y), 3),
                "fallen": bool(body.fallen),
            }
        )

        if body.fallen:
            break
        if is_stop_pred:
            stopped_reason = "vla_stop"
            print(f"  VLA commanded STOP at cycle {cycle}.")
            break
        if math.hypot(RUG_CENTER[0] - end_x, RUG_CENTER[1] - end_y) < 0.55:
            stopped_reason = "reached_rug"
            print(f"  Reached the green rug at cycle {cycle}!")
            break

    wall_sim_s = time.perf_counter() - t_loop_start
    print(f"Closed-loop simulation done: {len(recorded_qpos)} frames ({len(recorded_qpos)/30:.2f}s sim) in {wall_sim_s:.1f}s wall. Stop reason: {stopped_reason}")

    # Render split-screen 1280x720 30 fps MP4
    video_path = OUT_DIR / "unitree_g1_closed_loop_vla.mp4"
    print(f"4. Rendering {len(recorded_qpos)} split-screen frames (1280x720 @ 30fps) -> {video_path} ...")
    t_vid = time.perf_counter()

    font_bold = Path(matplotlib.get_data_path()) / "fonts/ttf/DejaVuSans-Bold.ttf"
    font_reg = Path(matplotlib.get_data_path()) / "fonts/ttf/DejaVuSans.ttf"
    fonts = (
        ImageFont.truetype(str(font_bold), 17),
        ImageFont.truetype(str(font_bold), 15),
        ImageFont.truetype(str(font_reg), 14),
    )

    writer = imageio_ffmpeg.write_frames(
        str(video_path),
        (1280, 720),
        fps=30,
        codec="libx264",
        macro_block_size=1,
        ffmpeg_log_level="quiet",
        output_params=["-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart"],
    )
    writer.send(None)

    cam_id = vis_model.camera("track_cam").id
    walked_arr = np.asarray(walked_xy_list, dtype=np.float64)
    smooth_target = np.array([recorded_qpos[0][0] + 0.5, recorded_qpos[0][1], 0.78])
    smooth_cam = np.array([recorded_qpos[0][0] - 1.85, recorded_qpos[0][1] - 1.95, 1.85])

    for i, (qpos, ego_rgb, meta) in enumerate(zip(recorded_qpos, recorded_ego, recorded_meta)):
        vis_data.qpos[:] = qpos
        mujoco.mj_forward(vis_model, vis_data)

        # Elevated 3/4 rear-side indoor camera kept comfortably inside room walls
        desired_target = np.array([min(qpos[0] + 0.7, 4.4), qpos[1] * 0.5, 0.78])
        desired_cam = np.array(
            [
                max(ROOM_X_MIN + 0.25, qpos[0] - 1.85),
                np.clip(qpos[1] - 1.85, ROOM_Y_MIN + 0.25, ROOM_Y_MAX - 0.25),
                1.85,
            ]
        )
        smooth_target = 0.92 * smooth_target + 0.08 * desired_target
        smooth_cam = 0.92 * smooth_cam + 0.08 * desired_cam
        set_camera_lookat(vis_model, cam_id, smooth_cam, smooth_target)

        track_renderer.update_scene(vis_data, camera="track_cam", scene_option=opt)
        tp_rgb = track_renderer.render().copy()

        split = compose_split_frame(tp_rgb, ego_rgb, meta, walked_arr[: i + 1], fonts)
        writer.send(split)

    writer.close()
    track_renderer.close()
    ego_renderer.close()
    print(f"Video rendered in {time.perf_counter() - t_vid:.1f}s -> {video_path}")

    summary = {
        "instruction": INSTRUCTION,
        "room_layout": {
            "sofa_center_m": list(SOFA_CENTER),
            "sofa_size_m": [2 * SOFA_HALF_XY[0], 2 * SOFA_HALF_XY[1], SOFA_HEIGHT],
            "rug_center_m": list(RUG_CENTER),
            "rug_size_m": [2 * RUG_HALF_XY[0], 2 * RUG_HALF_XY[1]],
        },
        "cycles_completed": len(cycle_logs),
        "stopped_reason": stopped_reason,
        "fallen": bool(body.fallen),
        "sim_duration_s": round(len(recorded_qpos) / FRAME_RATE_HZ, 2),
        "total_frames_30hz": len(recorded_qpos),
        "total_distance_walked_m": round(dist_walked, 3),
        "final_pose_xy_yaw": [
            round(float(body.pose[0]), 3),
            round(float(body.pose[1]), 3),
            round(math.degrees(yaw_of(body.pose)), 1),
        ],
        "final_distance_to_rug_m": round(
            math.hypot(RUG_CENTER[0] - float(body.pose[0]), RUG_CENTER[1] - float(body.pose[1])), 3
        ),
        "vla_mean_ms": round(float(np.mean([c["vla_latency_ms"] for c in cycle_logs])), 2),
        "pelvis_z_min_m": round(float(min(m["pelvis_z"] for m in recorded_meta)), 4),
        "max_tilt_deg": round(float(max(m["tilt_deg"] for m in recorded_meta)), 2),
        "cycles": cycle_logs,
    }
    json_path = OUT_DIR / "closed_loop_vla_telemetry.json"
    json_path.write_text(json.dumps(summary, indent=2))
    print("\n" + "=" * 72)
    print("CLOSED-LOOP VLA SUMMARY")
    print("=" * 72)
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
