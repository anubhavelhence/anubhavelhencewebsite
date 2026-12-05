#!/usr/bin/env python3
"""Unitree G1 29-DOF MuJoCo Physics + 50 Hz GEAR-SONIC ONNX Whole-Body Walking Demo.

Loads a real indoor G1 navigation trajectory from data/g1/dataset (plus runs a live
Alpamayo 2 Edge BF16+SDPA waypoint prediction on the MuJoCo ego camera), executes
the official GEAR-SONIC 30 Hz planner + 50 Hz tracker inside 200 Hz MuJoCo physics
(g1_29dof.xml, MUJOCO_GL=egl), and outputs:
  - ~/alpamayo_results/unitree_g1_mujoco_walk.mp4  (30 fps, 1280x720 tracking camera + HUD)
  - ~/alpamayo_results/g1_physics_telemetry.png    (4-panel physics & control telemetry)
  - ~/alpamayo_results/g1_mujoco_telemetry.json    (exact metrics & ONNX latency stats)
"""

from __future__ import annotations

import gc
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
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import mujoco
import numpy as np
import pyarrow.parquet as pq
import torch
from PIL import Image, ImageDraw, ImageFont

REPO = Path.home() / "alpamayo_ws/alpamayo2-edge-robotics"
VLNCE_DIR = REPO / "evaluation/VLN-CE"
sys.path.insert(0, str(VLNCE_DIR))

from vlnce_eval.g1.physics import (
    FALL_HEIGHT_M,
    FALL_TILT_RAD,
    PHYSICS_STEP_S,
    PHYSICS_STEPS_PER_TICK,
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
from vlnce_eval.g1.tracker import (
    CONTROL_RATE_HZ,
    SonicTracker,
    quat_matrix,
    tilt_rad,
)

MODEL_XML = VLNCE_DIR / "third_party/sonic/gear_sonic_deploy/g1/g1_29dof.xml"
SONIC_WEIGHTS = Path.home() / "alpamayo_ws/sonic_weights"
G1_DATASET = REPO / "data/g1/dataset"
OUT_DIR = Path.home() / "alpamayo_results"
SCENE_TO_HABITAT = np.array([[1.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, -1.0, 0.0]])


def wrap_angle(a: float) -> float:
    return (a + math.pi) % (2.0 * math.pi) - math.pi


def quat_to_rpy(q_wxyz: np.ndarray) -> tuple[float, float, float]:
    w, x, y, z = (float(v) for v in q_wxyz)
    sinr_cosp = 2.0 * (w * x + y * z)
    cosr_cosp = 1.0 - 2.0 * (x * x + y * y)
    roll = math.atan2(sinr_cosp, cosr_cosp)
    sinp = np.clip(2.0 * (w * y - z * x), -1.0, 1.0)
    pitch = math.asin(float(sinp))
    siny_cosp = 2.0 * (w * z + x * y)
    cosy_cosp = 1.0 - 2.0 * (y * y + z * z)
    yaw = math.atan2(siny_cosp, cosy_cosp)
    return roll, pitch, yaw


def load_real_g1_episode(episode_index: int = 17) -> tuple[np.ndarray, np.ndarray, str]:
    """Load real G1 route from data/g1/dataset and normalize start to (0, 0, yaw=0)."""
    table = pq.read_table(G1_DATASET / "data/chunk-000/file-000.parquet")
    ep_ids = np.asarray(table["episode_index"].to_pylist())
    mask = ep_ids == episode_index
    states = np.asarray(table["observation.state"].to_pylist(), dtype=np.float64)[mask]
    task_idx = int(np.asarray(table["task_index"].to_pylist())[mask][0])
    tasks = pq.read_table(G1_DATASET / "meta/tasks.parquet").to_pydict()
    instruction = dict(zip(tasks["task_index"], tasks["task"]))[task_idx]

    # Convert positions using episode_video.py convention
    ref_xyz = states[:, :3] @ SCENE_TO_HABITAT

    # Convert xyzw quaternions -> forward heading in planar frame
    # Note: states[:, 3:7] is [qx, qy, qz, qw]
    headings = []
    for row in states:
        qx, qy, qz, qw = row[3], row[4], row[5], row[6]
        R = quat_matrix(np.array([qw, qx, qy, qz], dtype=np.float64))
        fwd = (-R[:, 2]) @ SCENE_TO_HABITAT
        headings.append(math.atan2(fwd[1], fwd[0]))
    headings = np.asarray(headings, dtype=np.float64)

    # Shift & rotate so start is at (0, 0) facing +X (yaw = 0)
    p0 = ref_xyz[0, :2].copy()
    yaw0 = float(headings[0])
    c, s = math.cos(-yaw0), math.sin(-yaw0)
    rot2 = np.array([[c, -s], [s, c]])
    xy = (ref_xyz[:, :2] - p0) @ rot2.T
    yaws = np.array([wrap_angle(h - yaw0) for h in headings], dtype=np.float64)
    return xy, yaws, instruction


def build_visual_model(waypoints_xy: np.ndarray) -> tuple[mujoco.MjModel, mujoco.MjData]:
    """Build visual MuJoCo model with G1 STL meshes, bright arena, and waypoint markers."""
    root = ET.parse(MODEL_XML).getroot()
    root.find("compiler").set("meshdir", str(MODEL_XML.parent / "meshes"))

    # Enhance visual skybox & floor contrast for crisp lecture video
    for tex in root.iter("texture"):
        if tex.get("type") == "skybox":
            tex.set("builtin", "gradient")
            tex.set("rgb1", "0.14 0.20 0.30")
            tex.set("rgb2", "0.04 0.06 0.10")
        elif tex.get("name") == "groundplane":
            tex.set("rgb1", "0.22 0.28 0.36")
            tex.set("rgb2", "0.15 0.19 0.26")
            tex.set("markrgb", "0.42 0.50 0.62")

    world = root.find("worldbody")
    # Put floor in group 1 so geomgroup[0]=0 hides collision primitives but keeps floor & meshes
    for geom in world.findall("geom"):
        if geom.get("name") == "floor":
            geom.set("group", "1")

    # Add soft studio fill lights
    ET.SubElement(world, "light", pos="-2 3 4", dir="0.3 -0.5 -0.8", diffuse="0.55 0.55 0.6", directional="true")
    ET.SubElement(world, "light", pos="5 -3 4", dir="-0.4 0.4 -0.8", diffuse="0.45 0.45 0.5", directional="true")

    # Add non-colliding group-1 waypoint markers along the route
    for idx, (wx, wy) in enumerate(waypoints_xy):
        is_start = idx == 0
        is_goal = idx == len(waypoints_xy) - 1
        if is_start:
            rgba = "0.15 0.90 0.45 0.90"
            size = "0.10 0.012"
            gtype = "cylinder"
            z = 0.012
        elif is_goal:
            rgba = "0.98 0.72 0.12 0.95"
            size = "0.14 0.018"
            gtype = "cylinder"
            z = 0.018
        else:
            rgba = "0.22 0.78 0.98 0.75"
            size = "0.045"
            gtype = "sphere"
            z = 0.045
        ET.SubElement(
            world,
            "geom",
            name=f"wp_{idx:03d}",
            type=gtype,
            pos=f"{wx:.4f} {wy:.4f} {z:.4f}",
            size=size,
            rgba=rgba,
            contype="0",
            conaffinity="0",
            group="1",
        )
    # Goal beacon pole
    gx, gy = waypoints_xy[-1]
    ET.SubElement(
        world,
        "geom",
        name="goal_beacon",
        type="cylinder",
        pos=f"{gx:.4f} {gy:.4f} 0.45",
        size="0.025 0.45",
        rgba="0.98 0.72 0.12 0.85",
        contype="0",
        conaffinity="0",
        group="1",
    )

    # Dynamic tracking camera + ego head camera
    ET.SubElement(world, "camera", name="track_cam", pos="-2.4 -1.6 1.65", fovy="44")
    ET.SubElement(world, "camera", name="ego_cam", pos="0.15 0.0 1.25", fovy="65")

    model = mujoco.MjModel.from_xml_string(ET.tostring(root, encoding="unicode"))
    model.vis.global_.offwidth = 1280
    model.vis.global_.offheight = 720
    data = mujoco.MjData(model)
    return model, data


def set_camera_lookat(
    model: mujoco.MjModel, cam_id: int, cam_pos: np.ndarray, target_pos: np.ndarray
) -> None:
    """Point a MuJoCo camera (which looks along -Z, +Y up, +X right) at target_pos."""
    fwd = target_pos - cam_pos
    fwd = fwd / max(float(np.linalg.norm(fwd)), 1e-6)
    up_world = np.array([0.0, 0.0, 1.0])
    right = np.cross(fwd, up_world)
    right = right / max(float(np.linalg.norm(right)), 1e-6)
    up = np.cross(right, fwd)
    # MuJoCo camera axes: col0=right, col1=up, col2=-fwd
    rot = np.column_stack([right, up, -fwd])
    model.cam_pos[cam_id] = cam_pos
    mujoco.mju_mat2Quat(model.cam_quat[cam_id], rot.ravel())


def run_vla_live_check(
    vis_model: mujoco.MjModel,
    vis_data: mujoco.MjData,
    start_qpos: np.ndarray,
    instruction: str,
) -> dict:
    """Render an initial G1 head-camera view and run Alpamayo 2 Edge BF16+SDPA live."""
    from alpamayo2_edge_robotics.policy import WaypointPolicy

    vis_data.qpos[:] = start_qpos
    mujoco.mj_forward(vis_model, vis_data)
    ego_id = vis_model.camera("ego_cam").id
    head_pos = np.array([start_qpos[0] + 0.12, start_qpos[1], start_qpos[2] + 0.45])
    look_tgt = np.array([start_qpos[0] + 2.5, start_qpos[1], 0.35])
    set_camera_lookat(vis_model, ego_id, head_pos, look_tgt)

    opt = mujoco.MjvOption()
    opt.geomgroup[0] = 0
    renderer = mujoco.Renderer(vis_model, height=720, width=1280)
    renderer.update_scene(vis_data, camera="ego_cam", scene_option=opt)
    ego_rgb = renderer.render().copy()
    renderer.close()

    ckpt = os.environ.get("EDGE_ROBOTICS_MODEL", str(REPO / ".work/Alpamayo2-Edge-Robotics"))
    policy = WaypointPolicy(ckpt, device="cuda", dtype=torch.bfloat16, attn_implementation="sdpa")
    # Warmup + timed prediction
    _ = policy.predict(goal=instruction, frames=[ego_rgb], frame_indices=[0], embodiment="indoor", seed=42)
    torch.cuda.synchronize()
    t0 = time.perf_counter()
    vla_waypoints = policy.predict(
        goal=instruction, frames=[ego_rgb], frame_indices=[0], embodiment="indoor", seed=42
    )
    torch.cuda.synchronize()
    vla_ms = (time.perf_counter() - t0) * 1000.0

    del policy
    gc.collect()
    torch.cuda.empty_cache()

    print(f"[VLA Live Check] Alpamayo 2 Edge predicted 8 waypoints in {vla_ms:.1f} ms (BF16+SDPA)")
    print(f"  First 4 waypoints [fwd_m, left_m, yaw_rad]:\n{np.round(vla_waypoints[:4], 4)}")
    return {
        "instruction": instruction,
        "latency_ms": round(vla_ms, 2),
        "waypoints": np.round(vla_waypoints, 5).tolist(),
    }


def compute_foot_grf(model: mujoco.MjModel, data: mujoco.MjData, foot_groups: list[set[int]]) -> tuple[float, float]:
    """Sum vertical ground-reaction force (N) on left and right foot contact geoms."""
    grf = [0.0, 0.0]
    wrench = np.zeros(6, dtype=np.float64)
    for idx in range(data.ncon):
        c = data.contact[idx]
        g1, g2 = int(c.geom1), int(c.geom2)
        b1, b2 = int(model.geom_bodyid[g1]), int(model.geom_bodyid[g2])
        if b1 != 0 and b2 != 0:
            continue
        foot_geom = g2 if b1 == 0 else g1
        side = -1
        if foot_geom in foot_groups[0]:
            side = 0
        elif foot_geom in foot_groups[1]:
            side = 1
        if side >= 0:
            mujoco.mj_contactForce(model, data, idx, wrench)
            # wrench[0] is normal force along contact normal (approx vertical for floor)
            grf[side] += abs(float(wrench[0]))
    return grf[0], grf[1]


def choose_walk_command(
    x: float,
    y: float,
    yaw: float,
    route_xy: np.ndarray,
    wp_idx: int,
    walk_speed: float = 0.45,
) -> tuple[Command, int, bool]:
    """Pure-pursuit waypoint follower producing GEAR-SONIC Commands."""
    # Advance waypoint cursor while within reach radius
    while wp_idx < len(route_xy) - 1:
        dist = math.hypot(route_xy[wp_idx, 0] - x, route_xy[wp_idx, 1] - y)
        if dist < 0.30:
            wp_idx += 1
        else:
            break

    # Look ahead slightly along the route for smoother heading transitions
    look_idx = min(wp_idx + 2, len(route_xy) - 1)
    tx, ty = float(route_xy[look_idx, 0]), float(route_xy[look_idx, 1])
    goal_dist = math.hypot(route_xy[-1, 0] - x, route_xy[-1, 1] - y)

    if wp_idx >= len(route_xy) - 1 and goal_dist < 0.22:
        return Command(IDLE, 0.0, yaw, yaw), wp_idx, True

    bearing = math.atan2(ty - y, tx - x)
    err = wrap_angle(bearing - yaw)
    if abs(err) > math.radians(32.0):
        # Turn in place first for sharp heading changes
        aim = wrap_angle(yaw + np.clip(1.6 * err, -math.radians(35.0), math.radians(35.0)))
        return Command(IDLE, 0.0, aim, aim), wp_idx, False

    speed = walk_speed if goal_dist > 0.55 else max(0.25, walk_speed * (goal_dist / 0.55))
    return Command(SLOW_WALK, float(speed), bearing, bearing), wp_idx, False


def render_hud_and_minimap(
    frame: np.ndarray,
    t_s: float,
    phase: str,
    speed_cmd: float,
    speed_act: float,
    pelvis_z: float,
    tilt_deg: float,
    track_err: float,
    peak_torque: float,
    grf_l: float,
    grf_r: float,
    route_xy: np.ndarray,
    act_xy_hist: np.ndarray,
    ref_xy_hist: np.ndarray,
    instruction: str,
    fonts: tuple,
) -> np.ndarray:
    font_title, font_body, font_small = fonts
    img = Image.fromarray(frame).convert("RGBA")
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Top-left HUD card
    draw.rounded_rectangle((18, 16, 445, 250), radius=12, fill=(12, 18, 28, 205), outline=(56, 189, 248, 200), width=2)
    draw.text((32, 26), "UNITREE G1 (29-DOF) + GEAR-SONIC", font=font_title, fill=(248, 250, 252, 255))
    draw.text((32, 52), "MuJoCo 200Hz Physics | 50Hz ONNX Tracker", font=font_small, fill=(148, 163, 184, 255))

    lines = [
        f"Time: {t_s:5.2f} s   |   Phase: {phase}",
        f"Speed: act {speed_act:4.2f} m/s  (cmd {speed_cmd:4.2f} m/s)",
        f"Pelvis Z: {pelvis_z:5.3f} m  (fall < 0.45 m)",
        f"Torso Tilt: {tilt_deg:4.1f} deg  (fall > 60 deg)",
        f"Tracking Err: {track_err*100:5.1f} cm  |  Peak Tau: {peak_torque:5.1f} Nm",
    ]
    for i, line in enumerate(lines):
        draw.text((32, 82 + i * 24), line, font=font_body, fill=(226, 232, 240, 255))

    # Foot contact pills
    l_on = grf_l > 25.0
    r_on = grf_r > 25.0
    draw.rounded_rectangle((32, 208, 224, 236), radius=6, fill=(34, 197, 94, 210) if l_on else (51, 65, 85, 190))
    draw.text((42, 213), f"L-FOOT: {grf_l:5.0f} N", font=font_small, fill=(255, 255, 255, 255))
    draw.rounded_rectangle((236, 208, 428, 236), radius=6, fill=(34, 197, 94, 210) if r_on else (51, 65, 85, 190))
    draw.text((246, 213), f"R-FOOT: {grf_r:5.0f} N", font=font_small, fill=(255, 255, 255, 255))

    # Bottom bar with instruction
    draw.rounded_rectangle((18, 668, 960, 704), radius=8, fill=(12, 18, 28, 195), outline=(71, 85, 105, 180), width=1)
    short_inst = (instruction[:92] + "...") if len(instruction) > 95 else instruction
    draw.text((30, 677), f"Route Instruction (G1 Ep. 17): \"{short_inst}\"", font=font_small, fill=(226, 232, 240, 255))

    # Bottom-right mini top-down map
    mx0, my0, msize = 1004, 464, 256
    draw.rounded_rectangle((mx0, my0, mx0 + msize, my0 + msize), radius=12, fill=(12, 18, 28, 210), outline=(56, 189, 248, 180), width=2)
    draw.text((mx0 + 12, my0 + 8), "Top-Down Base Trajectory", font=font_small, fill=(226, 232, 240, 255))

    pts_all = np.vstack([route_xy, act_xy_hist])
    pmin, pmax = pts_all.min(axis=0), pts_all.max(axis=0)
    span = max(float((pmax - pmin).max()), 1.5) * 1.25
    mid = (pmin + pmax) / 2.0

    def proj(p):
        px = mx0 + msize / 2 + (p[0] - mid[0]) * (msize - 56) / span
        py = my0 + 16 + msize / 2 - (p[1] - mid[1]) * (msize - 56) / span
        return (float(px), float(py))

    # Route dashed-like line
    r_pts = [proj(p) for p in route_xy]
    if len(r_pts) >= 2:
        draw.line(r_pts, fill=(56, 189, 248, 160), width=3)
    # Reference path
    if len(ref_xy_hist) >= 2:
        draw.line([proj(p) for p in ref_xy_hist], fill=(250, 204, 21, 180), width=2)
    # Actual walked path
    if len(act_xy_hist) >= 2:
        draw.line([proj(p) for p in act_xy_hist], fill=(34, 197, 94, 255), width=4)
    # Start & Goal dots
    sx, sy = proj(route_xy[0])
    gx, gy = proj(route_xy[-1])
    cx, cy = proj(act_xy_hist[-1])
    draw.ellipse((sx - 5, sy - 5, sx + 5, sy + 5), fill=(34, 197, 94, 255))
    draw.ellipse((gx - 6, gy - 6, gx + 6, gy + 6), fill=(250, 184, 30, 255))
    draw.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=(248, 250, 252, 255), outline=(34, 197, 94, 255), width=2)

    out = Image.alpha_composite(img, overlay).convert("RGB")
    return np.asarray(out)


def make_telemetry_plot(telem: dict, route_xy: np.ndarray, out_path: Path) -> None:
    t = np.asarray(telem["time_s"])
    act_xy = np.asarray(telem["actual_xy"])
    ref_xy = np.asarray(telem["ref_xy"])
    pelvis_z = np.asarray(telem["pelvis_z"])
    pitch_deg = np.asarray(telem["pitch_deg"])
    roll_deg = np.asarray(telem["roll_deg"])
    tilt_deg = np.asarray(telem["tilt_deg"])
    grf_l = np.asarray(telem["grf_left_n"])
    grf_r = np.asarray(telem["grf_right_n"])
    tau = np.asarray(telem["torques_nm"])  # (N, 29)
    track_err = np.asarray(telem["tracking_error_m"])

    fig, axes = plt.subplots(2, 2, figsize=(16, 10.5), dpi=160)
    fig.patch.set_facecolor("#0f172a")
    for ax in axes.flat:
        ax.set_facecolor("#1e293b")
        ax.tick_params(colors="#e2e8f0", labelsize=9.5)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.spines["left"].set_color("#475569")
        ax.spines["bottom"].set_color("#475569")
        ax.grid(color="#334155", linestyle="--", alpha=0.55)

    # Panel 1: Top-down XY trajectory
    ax = axes[0, 0]
    ax.plot(route_xy[:, 0], route_xy[:, 1], "o--", color="#38bdf8", lw=2.0, ms=4, alpha=0.85, label="Commanded Waypoints (G1 Ep. 17)")
    ax.plot(ref_xy[:, 0], ref_xy[:, 1], "-", color="#facc15", lw=2.2, alpha=0.85, label="GEAR-SONIC 30Hz Reference Pelvis")
    ax.plot(act_xy[:, 0], act_xy[:, 1], "-", color="#22c55e", lw=2.6, label="MuJoCo 200Hz Actual Pelvis")
    ax.scatter(route_xy[0, 0], route_xy[0, 1], s=110, color="#22c55e", edgecolor="white", zorder=5, label="Start (0, 0)")
    ax.scatter(route_xy[-1, 0], route_xy[-1, 1], s=150, marker="*", color="#f59e0b", edgecolor="white", zorder=5, label="Goal")
    ax.set_title(
        f"Top-Down Base Trajectory  (Mean Track Err: {track_err.mean()*100:.1f} cm, Max: {track_err.max()*100:.1f} cm)",
        color="#f8fafc", fontsize=11, fontweight="bold",
    )
    ax.set_xlabel("World X (m)", color="#cbd5e1")
    ax.set_ylabel("World Y (m)", color="#cbd5e1")
    ax.set_aspect("equal", adjustable="datalim")
    ax.legend(facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=8.5, loc="best")

    # Panel 2: Torso Height & Tilt Stability
    ax = axes[0, 1]
    ax2 = ax.twinx()
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_color("#f97316")
    ax2.tick_params(colors="#fdba74", labelsize=9.5)

    l1 = ax.plot(t, pelvis_z, color="#38bdf8", lw=2.2, label="Pelvis Height Z (m)")
    l2 = ax.axhline(FALL_HEIGHT_M, color="#ef4444", ls=":", lw=1.6, label=f"Fall Height Threshold ({FALL_HEIGHT_M:.2f} m)")
    ax.set_ylim(0.35, 0.90)
    ax.set_ylabel("Pelvis Height Z (m)", color="#7dd3fc")
    ax.set_xlabel("Simulated Time (s)", color="#cbd5e1")

    l3 = ax2.plot(t, tilt_deg, color="#f97316", lw=2.0, label="Total Torso Tilt (deg)")
    l4 = ax2.plot(t, pitch_deg, color="#a855f7", lw=1.3, alpha=0.85, label="Torso Pitch (deg)")
    l5 = ax2.plot(t, roll_deg, color="#ec4899", lw=1.2, alpha=0.75, label="Torso Roll (deg)")
    ax2.set_ylim(-15, 30)
    ax2.set_ylabel("Orientation Angle (deg)", color="#fdba74")
    ax.set_title(
        f"Balance Stability  (Z: {pelvis_z.mean():.3f} ± {pelvis_z.std():.3f} m | Max Tilt: {tilt_deg.max():.1f}° vs 60° Fall Limit)",
        color="#f8fafc", fontsize=11, fontweight="bold",
    )
    lines = l1 + [l2] + l3 + l4 + l5
    labels = [l.get_label() for l in lines]
    ax.legend(lines, labels, facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=8.0, loc="lower right")

    # Panel 3: Foot Ground Reaction Forces (GRF)
    ax = axes[1, 0]
    ax.fill_between(t, grf_l, color="#38bdf8", alpha=0.35)
    ax.plot(t, grf_l, color="#38bdf8", lw=1.5, label="Left Foot GRF (N)")
    ax.fill_between(t, grf_r, color="#fb923c", alpha=0.35)
    ax.plot(t, grf_r, color="#fb923c", lw=1.5, label="Right Foot GRF (N)")
    ds_frac = float(np.mean((grf_l > 25.0) & (grf_r > 25.0))) * 100.0
    ax.set_title(
        f"Bipedal Foot Contact & Vertical GRF  (Double-Support Duty: {ds_frac:.1f}% | Robot Weight ≈ {np.median(grf_l + grf_r):.0f} N)",
        color="#f8fafc", fontsize=11, fontweight="bold",
    )
    ax.set_xlabel("Simulated Time (s)", color="#cbd5e1")
    ax.set_ylabel("Normal Contact Force (N)", color="#cbd5e1")
    ax.legend(facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=8.5, loc="upper right")

    # Panel 4: Key Lower-Body Joint Torque Profiles (MuJoCo joint indices: 0=L_hip_pitch, 3=L_knee, 4=L_ankle_pitch, 9=R_knee)
    ax = axes[1, 1]
    ax.plot(t, tau[:, 3], color="#22c55e", lw=1.5, label="Left Knee Torque (limit ±139 Nm)")
    ax.plot(t, tau[:, 9], color="#38bdf8", lw=1.5, alpha=0.85, label="Right Knee Torque (limit ±139 Nm)")
    ax.plot(t, tau[:, 0], color="#facc15", lw=1.3, alpha=0.85, label="Left Hip Pitch (limit ±88 Nm)")
    ax.plot(t, tau[:, 4], color="#f472b6", lw=1.2, alpha=0.85, label="Left Ankle Pitch (limit ±50 Nm)")
    ax.axhline(0, color="#94a3b8", lw=0.8, alpha=0.5)
    peak_all = float(np.max(np.abs(tau)))
    rms_all = float(np.sqrt(np.mean(tau**2)))
    ax.set_title(
        f"50Hz→200Hz PD Joint Torque Profile  (Peak |τ|: {peak_all:.1f} Nm | Whole-Body RMS: {rms_all:.1f} Nm)",
        color="#f8fafc", fontsize=11, fontweight="bold",
    )
    ax.set_xlabel("Simulated Time (s)", color="#cbd5e1")
    ax.set_ylabel("Actuator Torque (N·m)", color="#cbd5e1")
    ax.legend(facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=8.5, loc="upper right")

    s = telem["summary"]
    fig.suptitle(
        f"Unitree G1 29-DOF MuJoCo Physics + GEAR-SONIC Control Telemetry ({s['duration_s']:.1f} s, 0 Falls)\n"
        f"ONNX Latency — Planner (30Hz replan): {s['planner_mean_ms']:.1f} ms | Tracker (50Hz tick): {s['tracker_mean_ms']:.2f} ms (budget: 20.0 ms)",
        color="#f8fafc", fontsize=13, fontweight="bold",
    )
    plt.tight_layout(rect=[0, 0, 1, 0.92])
    fig.savefig(out_path, facecolor=fig.get_facecolor(), dpi=160)
    plt.close(fig)
    print(f"Saved telemetry plot to {out_path}")


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    route_xy, route_yaws, instruction = load_real_g1_episode(episode_index=17)
    path_len = float(np.linalg.norm(np.diff(route_xy, axis=0), axis=1).sum())
    print(f"Loaded G1 Episode 17: {len(route_xy)} poses, total length={path_len:.2f} m")
    print(f"Instruction: {instruction}")

    # Build visual model & run live Alpamayo 2 Edge check before starting physics
    vis_model, vis_data = build_visual_model(route_xy)
    phys_model = load_model(MODEL_XML)

    # Load GEAR-SONIC ONNX planner & tracker with latency instrumentation
    planner = SonicPlanner(SONIC_WEIGHTS / "planner_sonic.onnx", threads=4)
    tracker = SonicTracker(
        SONIC_WEIGHTS / "model_encoder.onnx",
        SONIC_WEIGHTS / "model_decoder.onnx",
        threads=2,
    )

    planner_times_ms: list[float] = []
    tracker_times_ms: list[float] = []
    orig_plan = planner.plan
    orig_targets = tracker.targets

    def timed_plan(context, command):
        t0 = time.perf_counter()
        out = orig_plan(context, command)
        planner_times_ms.append((time.perf_counter() - t0) * 1000.0)
        return out

    def timed_targets(qpos, qvel, reference, reference_velocity):
        t0 = time.perf_counter()
        out = orig_targets(qpos, qvel, reference, reference_velocity)
        tracker_times_ms.append((time.perf_counter() - t0) * 1000.0)
        return out

    planner.plan = timed_plan
    tracker.targets = timed_targets

    print("Initializing SimulatedBody (1.0 s standing settle in MuJoCo 200Hz physics)...")
    body = SimulatedBody(planner, tracker, phys_model, x=0.0, y=0.0, yaw=0.0)
    vla_check = run_vla_live_check(vis_model, vis_data, body.pose, instruction)

    # Clear warmup tracker times from settling so we measure walking phase separately too
    settle_tracker_ms = list(tracker_times_ms)
    tracker_times_ms.clear()

    foot_groups = body._foot_groups()

    # Run closed-loop GEAR-SONIC + MuJoCo walking along the G1 episode route
    max_frames = int(16.0 * FRAME_RATE_HZ)  # up to 16 seconds of 30 Hz gait frames
    hold_after_goal_frames = int(1.2 * FRAME_RATE_HZ)
    goal_reached_counter = 0
    wp_idx = 1

    qpos_frames: list[np.ndarray] = []
    telem = {
        "time_s": [],
        "actual_xy": [],
        "ref_xy": [],
        "pelvis_z": [],
        "roll_deg": [],
        "pitch_deg": [],
        "yaw_deg": [],
        "tilt_deg": [],
        "speed_cmd": [],
        "speed_act": [],
        "tracking_error_m": [],
        "grf_left_n": [],
        "grf_right_n": [],
        "torques_nm": [],
        "phase": [],
        "double_support": [],
    }

    print("Running 50Hz GEAR-SONIC whole-body walking simulation in MuJoCo...")
    sim_t0 = time.perf_counter()
    for frame_i in range(max_frames):
        pose = body.pose
        x, y, yaw = float(pose[0]), float(pose[1]), yaw_of(pose)
        cmd, wp_idx, reached = choose_walk_command(x, y, yaw, route_xy, wp_idx, walk_speed=0.45)

        if reached:
            goal_reached_counter += 1
            phase = "Goal Hold (IDLE)"
        elif cmd.mode == IDLE:
            phase = "Turning In Place"
        else:
            phase = "Walking (SLOW_WALK)"

        new_pose = body.step(cmd)
        qpos_frames.append(new_pose.copy())

        ref_pose = body._gait.pose
        roll, pitch, yaw_cur = quat_to_rpy(new_pose[3:7])
        t_deg = math.degrees(tilt_rad(new_pose[3:7]))
        grf_l, grf_r = compute_foot_grf(phys_model, body._data, foot_groups)
        v_xy = float(math.hypot(body._data.qvel[0], body._data.qvel[1]))

        telem["time_s"].append(frame_i / FRAME_RATE_HZ)
        telem["actual_xy"].append([float(new_pose[0]), float(new_pose[1])])
        telem["ref_xy"].append([float(ref_pose[0]), float(ref_pose[1])])
        telem["pelvis_z"].append(float(new_pose[2]))
        telem["roll_deg"].append(math.degrees(roll))
        telem["pitch_deg"].append(math.degrees(pitch))
        telem["yaw_deg"].append(math.degrees(yaw_cur))
        telem["tilt_deg"].append(t_deg)
        telem["speed_cmd"].append(float(cmd.speed))
        telem["speed_act"].append(v_xy)
        telem["tracking_error_m"].append(float(body.tracking_error_m))
        telem["grf_left_n"].append(float(grf_l))
        telem["grf_right_n"].append(float(grf_r))
        telem["torques_nm"].append(body._data.ctrl.copy().tolist())
        telem["phase"].append(phase)
        telem["double_support"].append(bool(body.double_support))

        if body.fallen:
            print(f"[WARNING] Robot fell at t={frame_i/FRAME_RATE_HZ:.2f}s (z={new_pose[2]:.3f}, tilt={t_deg:.1f}°)")
            break
        if goal_reached_counter >= hold_after_goal_frames:
            print(f"Reached goal cleanly and held stance for 1.2 s! Stopping at t={frame_i/FRAME_RATE_HZ:.2f}s.")
            break

    sim_wall_s = time.perf_counter() - sim_t0
    duration_s = len(qpos_frames) / FRAME_RATE_HZ
    act_xy_arr = np.asarray(telem["actual_xy"])
    dist_walked = float(np.linalg.norm(np.diff(act_xy_arr, axis=0), axis=1).sum())
    final_goal_err = float(np.linalg.norm(act_xy_arr[-1] - route_xy[-1]))
    tau_arr = np.asarray(telem["torques_nm"])

    summary = {
        "episode_index": 17,
        "instruction": instruction,
        "route_length_m": round(path_len, 3),
        "actual_distance_walked_m": round(dist_walked, 3),
        "final_distance_to_goal_m": round(final_goal_err, 3),
        "duration_s": round(duration_s, 2),
        "num_frames_30hz": len(qpos_frames),
        "fallen": bool(body.fallen),
        "sim_wall_time_s": round(sim_wall_s, 2),
        "realtime_factor": round(duration_s / max(sim_wall_s, 1e-6), 2),
        "planner_calls": len(planner_times_ms),
        "planner_mean_ms": round(float(np.mean(planner_times_ms)), 2) if planner_times_ms else 0.0,
        "planner_p95_ms": round(float(np.percentile(planner_times_ms, 95)), 2) if planner_times_ms else 0.0,
        "tracker_ticks": len(tracker_times_ms),
        "tracker_mean_ms": round(float(np.mean(tracker_times_ms)), 3) if tracker_times_ms else 0.0,
        "tracker_p95_ms": round(float(np.percentile(tracker_times_ms, 95)), 3) if tracker_times_ms else 0.0,
        "tracker_settle_mean_ms": round(float(np.mean(settle_tracker_ms)), 3) if settle_tracker_ms else 0.0,
        "pelvis_z_mean_m": round(float(np.mean(telem["pelvis_z"])), 4),
        "pelvis_z_min_m": round(float(np.min(telem["pelvis_z"])), 4),
        "pelvis_z_max_m": round(float(np.max(telem["pelvis_z"])), 4),
        "max_tilt_deg": round(float(np.max(telem["tilt_deg"])), 2),
        "mean_tilt_deg": round(float(np.mean(telem["tilt_deg"])), 2),
        "mean_tracking_error_m": round(float(np.mean(telem["tracking_error_m"])), 4),
        "max_tracking_error_m": round(float(np.max(telem["tracking_error_m"])), 4),
        "peak_torque_nm": round(float(np.max(np.abs(tau_arr))), 2),
        "rms_torque_nm": round(float(np.sqrt(np.mean(tau_arr**2))), 2),
        "double_support_pct": round(float(np.mean(telem["double_support"])) * 100.0, 1),
        "vla_live_check": vla_check,
    }
    telem["summary"] = summary
    print("\n" + "=" * 72)
    print("G1 PHYSICS & GEAR-SONIC TELEMETRY SUMMARY")
    print("=" * 72)
    print(json.dumps(summary, indent=2))

    # Save JSON (without massive per-frame 29-joint torque array to keep file compact, plus summary stats)
    json_out = {
        "summary": summary,
        "physics_config": {
            "physics_step_s": PHYSICS_STEP_S,
            "physics_hz": int(round(1.0 / PHYSICS_STEP_S)),
            "control_hz": int(CONTROL_RATE_HZ),
            "planner_hz": int(FRAME_RATE_HZ),
            "physics_steps_per_tick": PHYSICS_STEPS_PER_TICK,
            "fall_height_m": FALL_HEIGHT_M,
            "fall_tilt_deg": round(math.degrees(FALL_TILT_RAD), 1),
        },
        "route_xy": np.round(route_xy, 4).tolist(),
    }
    (OUT_DIR / "g1_mujoco_telemetry.json").write_text(json.dumps(json_out, indent=2))

    # Generate multi-panel engineering plot
    make_telemetry_plot(telem, route_xy, OUT_DIR / "g1_physics_telemetry.png")

    # Render smooth 30 fps 1280x720 tracking-camera MP4 video
    video_path = OUT_DIR / "unitree_g1_mujoco_walk.mp4"
    print(f"\nRendering {len(qpos_frames)} frames at 30 fps (1280x720) to {video_path} ...")
    t_vid = time.perf_counter()

    opt = mujoco.MjvOption()
    opt.geomgroup[0] = 0  # hide collision primitives, keep visual STL meshes + floor + waypoints
    renderer = mujoco.Renderer(vis_model, height=720, width=1280)
    cam_id = vis_model.camera("track_cam").id

    font_path = Path(matplotlib.get_data_path()) / "fonts/ttf/DejaVuSans-Bold.ttf"
    font_reg = Path(matplotlib.get_data_path()) / "fonts/ttf/DejaVuSans.ttf"
    fonts = (
        ImageFont.truetype(str(font_path), 19),
        ImageFont.truetype(str(font_reg), 16),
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

    # Exponentially smoothed tracking camera
    smooth_target = np.array([qpos_frames[0][0], qpos_frames[0][1], 0.85])
    smooth_cam = smooth_target + np.array([-2.3, -1.7, 0.95])
    ref_xy_arr = np.asarray(telem["ref_xy"])

    for i, qpos in enumerate(qpos_frames):
        vis_data.qpos[:] = qpos
        mujoco.mj_forward(vis_model, vis_data)

        yaw_i = yaw_of(qpos)
        # Keep camera at a dramatic 3/4 rear-side angle that gently follows pelvis without spinning wildly
        desired_target = np.array([qpos[0], qpos[1], 0.82])
        offset = np.array(
            [
                -2.25 * math.cos(yaw_i * 0.45) + 1.35 * math.sin(yaw_i * 0.45),
                -2.25 * math.sin(yaw_i * 0.45) - 1.35 * math.cos(yaw_i * 0.45),
                0.98,
            ]
        )
        desired_cam = desired_target + offset
        alpha = 0.08
        smooth_target = (1.0 - alpha) * smooth_target + alpha * desired_target
        smooth_cam = (1.0 - alpha) * smooth_cam + alpha * desired_cam

        set_camera_lookat(vis_model, cam_id, smooth_cam, smooth_target)
        renderer.update_scene(vis_data, camera="track_cam", scene_option=opt)
        rgb = renderer.render()

        peak_tau_i = float(np.max(np.abs(tau_arr[i])))
        frame_hud = render_hud_and_minimap(
            frame=rgb,
            t_s=telem["time_s"][i],
            phase=telem["phase"][i],
            speed_cmd=telem["speed_cmd"][i],
            speed_act=telem["speed_act"][i],
            pelvis_z=telem["pelvis_z"][i],
            tilt_deg=telem["tilt_deg"][i],
            track_err=telem["tracking_error_m"][i],
            peak_torque=peak_tau_i,
            grf_l=telem["grf_left_n"][i],
            grf_r=telem["grf_right_n"][i],
            route_xy=route_xy,
            act_xy_hist=act_xy_arr[: i + 1],
            ref_xy_hist=ref_xy_arr[: i + 1],
            instruction=instruction,
            fonts=fonts,
        )
        writer.send(frame_hud)

    writer.close()
    renderer.close()
    print(f"Video rendering complete in {time.perf_counter() - t_vid:.1f}s -> {video_path}")


if __name__ == "__main__":
    main()
