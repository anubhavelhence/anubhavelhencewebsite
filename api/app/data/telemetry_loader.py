from __future__ import annotations
import csv
import json
from functools import lru_cache
from pathlib import Path
from typing import Any
from app.config import settings

BUNDLE_DIR = Path(__file__).resolve().parent.parent / "assets_bundle"
TELEMETRY_DIR = BUNDLE_DIR / "telemetry"
SCRIPTS_DIR = BUNDLE_DIR / "scripts"

BASE_CDN = settings.storage_public_base

MEDIA_URLS: dict[str, str] = {
    # Transparent chroma-keyed hardware cutouts
    "cutout_gpu_blackwell_b300": f"{BASE_CDN}/cutouts/cutout_gpu_blackwell_b300.png",
    "cutout_gpu_titan_xp": f"{BASE_CDN}/cutouts/cutout_gpu_titan_xp.png",
    "cutout_unitree_g1": f"{BASE_CDN}/cutouts/cutout_unitree_g1.png",
    "cutout_vla_brain_chip": f"{BASE_CDN}/cutouts/cutout_vla_brain_chip.png",
    "cutout_nvme_vs_hdd": f"{BASE_CDN}/cutouts/cutout_nvme_vs_hdd.png",
    # 10 Handwritten engineering sketchnotes
    "sketch_01_floats": f"{BASE_CDN}/sketchnotes/01_float_bit_layouts_fp32_fp16_bf16.jpg",
    "sketch_02_attention": f"{BASE_CDN}/sketchnotes/02_gpu_silicon_pascal_vs_ampere_flashattn.jpg",
    "sketch_03_alpamayo": f"{BASE_CDN}/sketchnotes/03_alpamayo2_vla_architecture.jpg",
    "sketch_04_sim_loop": f"{BASE_CDN}/sketchnotes/04_closed_loop_dual_env_simulation.jpg",
    "sketch_05_linux": f"{BASE_CDN}/sketchnotes/05_linux_storage_partition_architecture.jpg",
    "sketch_06_sm": f"{BASE_CDN}/sketchnotes/06_inside_gpu_sm_cuda_vs_tensor_cores.jpg",
    "sketch_07_roofline": f"{BASE_CDN}/sketchnotes/07_gpu_memory_bandwidth_roofline_vla.jpg",
    "sketch_08_flow": f"{BASE_CDN}/sketchnotes/08_flow_matching_ode_vs_mse_multimodal.jpg",
    "sketch_09_g1_hw": f"{BASE_CDN}/sketchnotes/09_unitree_g1_hardware_control_hierarchy.jpg",
    "sketch_10_bus": f"{BASE_CDN}/sketchnotes/10_pc_hardware_bus_topology_nvme_hdd_pcie.jpg",
    # Empirical B300 plots & frames
    "b300_gpu_utilization_trace": f"{BASE_CDN}/b300/b300_gpu_utilization_trace.png",
    "b300_precision_chart": f"{BASE_CDN}/b300/b300_precision_chart.png",
    "b300_roofline_scaling": f"{BASE_CDN}/b300/b300_roofline_scaling.png",
    "closed_loop_vla_storyboard": f"{BASE_CDN}/b300/closed_loop_vla_storyboard.png",
    "g1_physics_telemetry": f"{BASE_CDN}/b300/g1_physics_telemetry.png",
    "offroad_multimoment_analysis": f"{BASE_CDN}/b300/offroad_multimoment_analysis.png",
    "offroad_open_loop_trajectory": f"{BASE_CDN}/b300/offroad_open_loop_trajectory.png",
    "sft_vram_breakdown": f"{BASE_CDN}/b300/sft_vram_breakdown.png",
    "vqa_erqa_item6": f"{BASE_CDN}/b300/vqa_erqa_item6.png",
    "vqa_frame_1306": f"{BASE_CDN}/b300/vqa_frame_1306.png",
    "vqa_frame_3049": f"{BASE_CDN}/b300/vqa_frame_3049.png",
    # Real B300 MuJoCo MP4 videos
    "video_closed_loop_vla": f"{BASE_CDN}/videos/unitree_g1_closed_loop_vla.mp4",
    "video_g1_mujoco_walk": f"{BASE_CDN}/videos/unitree_g1_mujoco_walk.mp4",
}


@lru_cache(maxsize=16)
def load_json(name: str) -> dict[str, Any]:
    path = TELEMETRY_DIR / name
    if not path.exists():
        return {}
    return json.loads(path.read_text())


@lru_cache(maxsize=1)
def load_gpu_trace_series() -> dict[str, Any]:
    csv_path = TELEMETRY_DIR / "b300_gpu_trace.csv"
    summary = load_json("b300_gpu_trace_summary.json")
    points: list[dict[str, float]] = []
    if csv_path.exists():
        with csv_path.open() as f:
            for idx, row in enumerate(csv.DictReader(f)):
                # Keep every point (~360 points for smooth interactive Recharts rendering)
                points.append({
                    "t": round(float(row["time_s"]), 2),
                    "gpu_util": float(row["gpu_util_pct"]),
                    "mem_util": float(row["mem_util_pct"]),
                    "vram_gib": round(float(row["vram_gib"]), 2),
                    "power_w": round(float(row["power_w"]), 1),
                    "temp_c": float(row["temp_c"]),
                })
    return {"summary": summary, "points": points}


def list_script_files() -> dict[str, str]:
    out: dict[str, str] = {}
    if SCRIPTS_DIR.exists():
        for p in sorted(SCRIPTS_DIR.glob("*.py")):
            out[p.name] = p.read_text()
    return out
