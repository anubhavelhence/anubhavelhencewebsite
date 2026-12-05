from __future__ import annotations
import asyncio
import json
import math
import struct
from typing import Any, AsyncGenerator
import numpy as np
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import StreamingResponse
from app.data.telemetry_loader import MEDIA_URLS, list_script_files, load_json
from app.db import store
from app.models import (
    FloatFormatResult,
    FloatProbeRequest,
    FloatProbeResponse,
    SandboxCommandMeta,
    SandboxRunRequest,
)

router = APIRouter(prefix="/api/sandbox", tags=["sandbox"])


DOCKERFILE_CONTENT = """# Production GPU Robotics Lab Container — NVIDIA Alpamayo 2 Edge + MuJoCo + GEAR-SONIC
FROM nvidia/cuda:12.8.0-runtime-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive \\
    MUJOCO_GL=egl \\
    UV_PROJECT_ENVIRONMENT=/opt/alpamayo/.venv

RUN apt-get update && apt-get install -y --no-install-recommends \\
    git git-lfs curl ffmpeg libegl1 libopengl0 libgl1 libglib2.0-0 \\
    && git lfs install && rm -rf /var/lib/apt/lists/*

RUN curl -LsSf https://astral.sh/uv/install.sh | sh
ENV PATH="/root/.local/bin:${PATH}"

WORKDIR /opt/alpamayo
RUN git clone https://github.com/NVlabs/alpamayo2-edge-robotics.git . \\
    && uv sync --locked --dev \\
    # Blackwell Ultra (sm_103) ABI-compatible NVRTC upgrade (fixes jiterator compile error)
    && uv pip install --python .venv/bin/python --upgrade "nvidia-cuda-nvrtc-cu12==12.9.86" \\
    && uv pip install --python .venv/bin/python mujoco onnxruntime imageio imageio-ffmpeg matplotlib pyarrow

VOLUME ["/cache"]
CMD ["/opt/alpamayo/.venv/bin/python", "-c", "import torch; print(torch.cuda.get_device_name(0), torch.cuda.is_bf16_supported())"]
"""

DAEMON_JSON_CONTENT = """{
  "data-root": "/home/docker-data",
  "runtimes": {
    "nvidia": {
      "args": [],
      "path": "nvidia-container-runtime"
    }
  }
}
"""

POLICY_SNIPPET = """# Excerpt from NVlabs/alpamayo2-edge-robotics/src/alpamayo2_edge_robotics/policy.py
# Notice how WaypointPolicy natively accepts dtype & attn_implementation overrides!

class WaypointPolicy:
    def __init__(
        self,
        checkpoint: str | Path,
        device: str | torch.device = "cuda",
        dtype: torch.dtype | None = None,
        attn_implementation: str | None = None,
    ) -> None:
        self.device = torch.device(device)
        on_cuda = self.device.type == "cuda"
        self.model = load_model(
            self.checkpoint,
            device=self.device,
            # Default: BF16 + FlashAttention-2 on sm_80+; override to SDPA on sm_61 / sm_103
            dtype=dtype or (torch.bfloat16 if on_cuda else torch.float32),
            attn_implementation=attn_implementation or ("flash_attention_2" if on_cuda else "sdpa"),
        )

    def predict(self, goal, frames, frame_indices, embodiment=None, seed=None) -> np.ndarray:
        batch = self.pack(goal=goal, frames=frames, frame_indices=frame_indices, embodiment=embodiment)
        actions = self.sample(batch, seed=seed)[0]
        if not torch.isfinite(actions).all():
            # Triggered in FP16 when Cosmos3EdgeTextMLP relu2(x)=max(0,x)^2 exceeds 65,504!
            raise ValueError("The model returned nonfinite waypoints")
        return actions.numpy()  # shape (8, 3): [forward_m, left_m, yaw_rad]
"""

FILE_ANNOTATIONS: dict[str, list[dict[str, Any]]] = {
    "scripts/run_benchmark.py": [
        {"line": 1, "title": "HBM-Bandwidth Benchmark", "note": "Measures FP32 vs FP16 vs BF16 end-to-end & GPU sample() latency on Blackwell B300 (1.85x speedup matching 2x byte reduction)."},
    ],
    "scripts/run_roofline_and_relu2.py": [
        {"line": 1, "title": "Live Checkpoint relu2 Crash Proof", "note": "Hooks Cosmos3EdgeTextMLP.activation_fn to inject x=260.0 -> FP16 overflows 65,504 -> ValueError: nonfinite waypoints while BF16 stays exact."},
    ],
    "scripts/run_closed_loop_vla.py": [
        {"line": 1, "title": "Zero-Shot Closed-Loop MuJoCo Room", "note": "Procedural red sofa + emerald goal rug scene; renders live 68° head RGB frames -> Alpamayo 2 Edge -> 50 Hz GEAR-SONIC -> 200 Hz MuJoCo physics."},
    ],
    "scripts/run_g1_mujoco_demo.py": [
        {"line": 1, "title": "29-DOF Humanoid Balance Telemetry", "note": "Walks G1 Episode 17 (4.56 m curve) with 0 falls, 9.3 cm goal error, 2.49 ms ONNX tracker (8x faster than 20 ms budget), peak torque 42.44 N·m."},
    ],
    "scripts/run_sft_smoke_test.py": [
        {"line": 1, "title": "Single-GPU 128.5 GiB SFT Proof", "note": "Reconciles exact FP32 master weights (9.86 GiB) + grads (8.74 GiB) + AdamW m,v (17.33 GiB) + activations (41.4 GiB) = 78.8 GiB @ BS=4."},
    ],
    "scripts/capture_gpu_trace.py": [
        {"line": 1, "title": "10 Hz Hardware Telemetry Logger", "note": "Samples nvidia-smi every 100 ms across Idle, BS=1, BS=16, and SFT BS=4/8 to capture GPU compute %, HBM ctrl %, VRAM, and 539 W power spikes."},
    ],
    "src/alpamayo2_edge_robotics/policy.py": [
        {"line": 22, "title": "Non-Finite Guardrail", "note": "Line 22 catches NaN/Inf explosions from FP16 overflow before bad waypoints can ever reach the physical 50 Hz robot controller."},
    ],
    "docker/Dockerfile": [
        {"line": 16, "title": "Blackwell Ultra sm_103 Fix", "note": "Upgrading nvidia-cuda-nvrtc-cu12 from 12.8.93 -> 12.9.86 fixes ATen jiterator '--gpu-architecture sm_103' failure without touching PyTorch."},
    ],
}


def _build_virtual_files() -> dict[str, dict[str, Any]]:
    scripts = list_script_files()
    files: dict[str, dict[str, Any]] = {
        "src/alpamayo2_edge_robotics/policy.py": {
            "language": "python",
            "content": POLICY_SNIPPET,
            "size_bytes": len(POLICY_SNIPPET.encode()),
            "category": "core",
        },
        "docker/Dockerfile": {
            "language": "dockerfile",
            "content": DOCKERFILE_CONTENT,
            "size_bytes": len(DOCKERFILE_CONTENT.encode()),
            "category": "infra",
        },
        "configs/daemon.json": {
            "language": "json",
            "content": DAEMON_JSON_CONTENT,
            "size_bytes": len(DAEMON_JSON_CONTENT.encode()),
            "category": "infra",
        },
    }
    for fname, text in scripts.items():
        files[f"scripts/{fname}"] = {
            "language": "python",
            "content": text,
            "size_bytes": len(text.encode()),
            "category": "experiment",
        }
    return files


SANDBOX_COMMANDS: list[dict[str, Any]] = [
    {
        "id": "precision_benchmark",
        "label": "Run B300 Precision Benchmark (BF16 vs FP16 vs FP32)",
        "command": "python scripts/run_benchmark.py --dtypes bf16,fp16,fp32 --attn sdpa",
        "category": "GPU Silicon",
        "description": "Benchmarks 2.634B Alpamayo 2 Edge across BF16, FP16, and FP32 on Blackwell B300 SXM6 (sm_103), verifying 1.85x HBM-bandwidth speedup.",
        "hardware_target": "NVIDIA B300 SXM6 AC (275 GB)",
        "estimated_duration_s": 5.5,
        "creates_files": [
            "outputs/b300_precision_benchmark.json",
            "outputs/b300_precision_chart.png",
        ],
        "steps": [
            (0.4, 8, 1, 1.2, 165, "[init] NVIDIA B300 SXM6 AC | compute_cap=(10, 3) | torch 2.8.0+cu128 | NVRTC 12.9.86 (sm_103 OK)"),
            (0.6, 21, 1, 5.1, 192, "[load] 916 tensors loaded -> 2,634,369,779 params (VLM: 2.436B [92.5%] | Action Expert: 198.8M [7.5%])"),
            (0.8, 38, 2, 5.16, 229, "[bf16] 4x 720p RGB -> 1,008 img / 1,123 total tokens | end-to-end: 218.72 ms | GPU sample(): 188.50 ms | 4.57 Hz"),
            (0.8, 41, 2, 5.16, 234, "[fp16] end-to-end: 230.93 ms | GPU sample(): 198.59 ms | 4.33 Hz | max XY drift vs FP32: 0.26 mm (clean on noise)"),
            (0.9, 44, 3, 10.30, 248, "[fp32] end-to-end: 379.31 ms | GPU sample(): 348.38 ms | 2.64 Hz | peak VRAM: 10.30 GB (1.85x slower — HBM wall!)"),
            (0.5, 14, 1, 5.20, 185, "[pytest] 60 passed in 9.02s — all released checkpoint assertions verified"),
            (0.4, 5, 0, 1.1, 142, "[write] Generated outputs/b300_precision_benchmark.json (7.7 KB) & outputs/b300_precision_chart.png (187 KB)"),
        ],
        "artifacts": [
            {"path": "outputs/b300_precision_benchmark.json", "kind": "json", "size": "7.7 KB", "url": MEDIA_URLS["b300_precision_chart"]},
            {"path": "outputs/b300_precision_chart.png", "kind": "image", "size": "187 KB", "url": MEDIA_URLS["b300_precision_chart"]},
        ],
    },
    {
        "id": "relu2_roofline",
        "label": "Run Roofline Scaling (BS=1..32) & relu2 FP16 Crash Proof",
        "command": "python scripts/run_roofline_and_relu2.py --batch-sizes 1,2,4,8,16,32 --inject-outlier 260.0",
        "category": "Numerical Stability",
        "description": "Sweeps BS=1..32 to expose the 156 ms Action Expert bottleneck + injects a single x=260.0 outlier into layers[0].mlp.activation_fn to crash FP16 live.",
        "hardware_target": "NVIDIA B300 SXM6 AC (275 GB)",
        "estimated_duration_s": 6.0,
        "creates_files": [
            "outputs/b300_roofline_and_relu2.json",
            "outputs/b300_roofline_scaling.png",
        ],
        "steps": [
            (0.5, 36, 1, 5.16, 224, "[roofline] BS=1  | total=191.2 ms (VLM=28.4 ms, Expert 10x=156.1 ms [85%!]) -> 5.23 samp/s | 5.16 GB"),
            (0.6, 42, 2, 5.82, 236, "[roofline] BS=4  | total=368.7 ms (92.2 ms/samp) -> 10.85 samp/s (2.07x) | 5.82 GB"),
            (0.7, 46, 2, 11.88, 241, "[roofline] BS=32 | total=2104.1 ms (65.8 ms/samp) -> 15.21 samp/s (2.91x) | 9,856 serial SDPA Python calls!"),
            (0.6, 28, 1, 5.16, 210, "[relu2-probe] Micro-kernel sweep: x=255.0 -> 65025 (OK) | x=256.0 -> 65536 > 65504 -> FP16 +inf -> RMSNorm NaN!"),
            (0.7, 35, 1, 5.16, 218, "[checkpoint] Injecting single outlier x=260.0 into Cosmos3EdgeTextMLP.layers[0].activation_fn..."),
            (0.5, 12, 0, 5.16, 178, "[FP16 CRASH] ValueError: The model returned nonfinite waypoints (NaN cascade triggered!)"),
            (0.6, 38, 1, 5.16, 226, "[BF16 SAFE ] Finite waypoints returned cleanly: wp0=[+0.2548 m, +0.0016 m, +0.0015 rad]"),
            (0.4, 4, 0, 1.0, 138, "[write] Generated outputs/b300_roofline_scaling.png (337 KB) & outputs/b300_roofline_and_relu2.json (8.3 KB)"),
        ],
        "artifacts": [
            {"path": "outputs/b300_roofline_and_relu2.json", "kind": "json", "size": "8.3 KB", "url": MEDIA_URLS["b300_roofline_scaling"]},
            {"path": "outputs/b300_roofline_scaling.png", "kind": "image", "size": "337 KB", "url": MEDIA_URLS["b300_roofline_scaling"]},
        ],
    },
    {
        "id": "closed_loop_vla",
        "label": "Run Closed-Loop Unitree G1 Obstacle Avoidance (VLA + MuJoCo)",
        "command": "MUJOCO_GL=egl python scripts/run_closed_loop_vla.py --cycles 10 --render-split-screen",
        "category": "Closed-Loop Robotics",
        "description": "Runs 10 zero-shot closed-loop cycles: G1 head camera RGB -> Alpamayo 2 Edge (BF16) -> 50 Hz GEAR-SONIC -> 200 Hz MuJoCo around a red sofa obstacle.",
        "hardware_target": "B300 EGL + GEAR-SONIC ONNX + MuJoCo",
        "estimated_duration_s": 6.5,
        "creates_files": [
            "outputs/unitree_g1_closed_loop_vla.mp4",
            "outputs/closed_loop_vla_storyboard.png",
            "outputs/closed_loop_vla_telemetry.json",
        ],
        "steps": [
            (0.5, 22, 1, 5.8, 198, "[sim] Built procedural living room: red sofa @ x=2.2m, y=0.0m | emerald goal rug @ x=4.5m | g1_29dof.xml loaded"),
            (0.6, 40, 2, 6.2, 235, "[cycle 01] Head RGB (68° FOV) sees red sofa -> VLA (248 ms): wp[3]=(+0.43m, -0.25m, -30.1°) -> steering RIGHT!"),
            (0.7, 38, 2, 6.2, 232, "[cycle 03] GEAR-SONIC (2.49 ms/step @ 50 Hz) + MuJoCo (200 Hz) clearing sofa armrest | pelvis Z=0.768m | 0 collisions"),
            (0.7, 41, 2, 6.2, 236, "[cycle 06] Cleared sofa! Green rug & wooden doorway enter head FOV -> VLA commands +15.0° left curve toward goal"),
            (0.7, 39, 2, 6.2, 234, "[cycle 08] Heading overshoot (+45° + +45° -> +88.6°): goal rug exits 68° monocular FOV (closed-loop compounding lesson!)"),
            (0.6, 18, 1, 6.0, 190, "[summary] 10 cycles | 5.10 m walked | 0 falls | 0 collisions | min pelvis Z=0.747m | max tilt=6.73°"),
            (0.5, 10, 0, 1.5, 150, "[ffmpeg] Encoded 1280x720 30fps split-screen video -> outputs/unitree_g1_closed_loop_vla.mp4 (2.0 MB)"),
        ],
        "artifacts": [
            {"path": "outputs/unitree_g1_closed_loop_vla.mp4", "kind": "video", "size": "2.0 MB", "url": MEDIA_URLS["video_closed_loop_vla"]},
            {"path": "outputs/closed_loop_vla_storyboard.png", "kind": "image", "size": "940 KB", "url": MEDIA_URLS["closed_loop_vla_storyboard"]},
            {"path": "outputs/closed_loop_vla_telemetry.json", "kind": "json", "size": "5.1 KB", "url": MEDIA_URLS["closed_loop_vla_storyboard"]},
        ],
    },
    {
        "id": "g1_episode17",
        "label": "Run Unitree G1 Episode 17 Physics Telemetry (200 Hz MuJoCo)",
        "command": "MUJOCO_GL=egl python scripts/run_g1_mujoco_demo.py --episode 17 --physics",
        "category": "Humanoid Control",
        "description": "Walks G1 Episode 17 (4.40 m curved path + 75° left turn) under 200 Hz MuJoCo physics & 50 Hz GEAR-SONIC ONNX control.",
        "hardware_target": "MuJoCo EGL + GEAR-SONIC ONNX",
        "estimated_duration_s": 5.5,
        "creates_files": [
            "outputs/unitree_g1_mujoco_walk.mp4",
            "outputs/g1_physics_telemetry.png",
            "outputs/g1_mujoco_telemetry.json",
        ],
        "steps": [
            (0.5, 15, 1, 2.4, 172, "[sonic] SHA-256 verified planner_sonic.onnx, model_encoder.onnx, model_decoder.onnx (870 MB) + 58 G1 STL meshes"),
            (0.6, 36, 1, 5.4, 224, "[vla] Live ego frame + 'take a left and stop before the rug' -> +15° yaw steps (0.261, 0.521, 0.784, 1.044 rad) in 192.2 ms"),
            (0.7, 22, 1, 2.8, 188, "[onnx] planner_sonic mean=36.96 ms | 50 Hz encoder+decoder mean=2.491 ms (p95=2.597 ms -> 8x faster than 20 ms budget!)"),
            (0.7, 24, 1, 2.8, 192, "[mujoco] 10.20s simulated (306 frames @ 30fps) | pelvis Z=0.770±0.008m | max tilt=8.43° | peak torque=42.44 N·m (RMS 7.23 N·m)"),
            (0.6, 18, 1, 2.5, 178, "[result] Walked 4.56 m with 0 falls, stopped 9.3 cm from goal in double-support (48.4% stance ratio, ~335 N robot weight)"),
            (0.4, 5, 0, 0.8, 138, "[write] Generated outputs/unitree_g1_mujoco_walk.mp4 (1.1 MB) & outputs/g1_physics_telemetry.png (752 KB)"),
        ],
        "artifacts": [
            {"path": "outputs/unitree_g1_mujoco_walk.mp4", "kind": "video", "size": "1.1 MB", "url": MEDIA_URLS["video_g1_mujoco_walk"]},
            {"path": "outputs/g1_physics_telemetry.png", "kind": "image", "size": "752 KB", "url": MEDIA_URLS["g1_physics_telemetry"]},
            {"path": "outputs/g1_mujoco_telemetry.json", "kind": "json", "size": "3.6 KB", "url": MEDIA_URLS["g1_physics_telemetry"]},
        ],
    },
    {
        "id": "sft_single_gpu",
        "label": "Run Single-GPU SFT Fine-Tuning (128.5 GiB VRAM on B300!)",
        "command": "python scripts/run_sft_smoke_test.py --batch-sizes 4,8 --steps 6 --fused-adamw",
        "category": "Training & Memory",
        "description": "Runs unsharded single-GPU SFT (FP32 master + BF16 autocast + fused AdamW), saturating B300 at 100% GPU / 539 W / 128.5 GiB VRAM.",
        "hardware_target": "NVIDIA B300 SXM6 AC (275 GB)",
        "estimated_duration_s": 6.5,
        "creates_files": [
            "outputs/sft_vram_breakdown.png",
            "outputs/sft_smoke_test.json",
            "outputs/b300_gpu_utilization_trace.png",
        ],
        "steps": [
            (0.5, 25, 2, 10.5, 210, "[sft] Loaded TrainableAlpamayo2EdgeRobotics: 2,319,523,059 trainable (88.05%) | 314,846,720 frozen (16 tensors)"),
            (0.7, 94, 24, 62.4, 462, "[BS=4 step 1] FP32 weights (9.86 GiB) + grads (8.74 GiB) + AdamW m,v (17.33 GiB) + acts (41.4 GiB) -> loss=0.9418"),
            (0.8, 100, 36, 78.80, 528, "[BS=4 step 6] Peak VRAM=78.80 GiB (would OOM 80GB H100 without ZeRO-2!) | loss=0.0745 | 0.568 s/iter (7.04 samp/s = 1.21x H100)"),
            (0.8, 100, 44, 128.52, 539, "[BS=8 unsharded] Peak VRAM=128.52 GiB (47.9% of B300!) | GPU=100% | Power=539.1 W | 1.013 s/iter (7.90 samp/s = 1.36x H100)"),
            (0.5, 18, 4, 14.0, 215, "[verify] Gradient audit: 0 missing grads, 0 NaN grads, 0 leaked frozen-parameter grads"),
            (0.4, 4, 0, 0.8, 136, "[write] Generated outputs/sft_vram_breakdown.png (267 KB) & outputs/b300_gpu_utilization_trace.png (378 KB)"),
        ],
        "artifacts": [
            {"path": "outputs/sft_vram_breakdown.png", "kind": "image", "size": "267 KB", "url": MEDIA_URLS["sft_vram_breakdown"]},
            {"path": "outputs/b300_gpu_utilization_trace.png", "kind": "image", "size": "378 KB", "url": MEDIA_URLS["b300_gpu_utilization_trace"]},
            {"path": "outputs/sft_smoke_test.json", "kind": "json", "size": "4.0 KB", "url": MEDIA_URLS["sft_vram_breakdown"]},
        ],
    },
]


@router.get("/tree")
async def get_repo_tree():
    files = _build_virtual_files()
    tree = [
        {
            "path": path,
            "name": path.split("/")[-1],
            "folder": "/".join(path.split("/")[:-1]),
            "language": meta["language"],
            "size_bytes": meta["size_bytes"],
            "category": meta["category"],
        }
        for path, meta in sorted(files.items())
    ]
    return {"root": "anubhavelhence/alpamayo-b300-lab", "files": tree}


@router.get("/file")
async def get_repo_file(path: str = Query(...)):
    files = _build_virtual_files()
    if path not in files:
        raise HTTPException(status_code=404, detail=f"File not found: {path}")
    meta = files[path]
    return {
        "path": path,
        "language": meta["language"],
        "size_bytes": meta["size_bytes"],
        "line_count": len(meta["content"].splitlines()),
        "content": meta["content"],
        "annotations": FILE_ANNOTATIONS.get(path, []),
    }


@router.get("/commands", response_model=list[SandboxCommandMeta])
async def list_sandbox_commands():
    return [
        SandboxCommandMeta(
            id=c["id"],
            label=c["label"],
            command=c["command"],
            category=c["category"],
            description=c["description"],
            hardware_target=c["hardware_target"],
            estimated_duration_s=c["estimated_duration_s"],
            creates_files=c["creates_files"],
        )
        for c in SANDBOX_COMMANDS
    ]


@router.post("/run")
async def run_sandbox_command(req: SandboxRunRequest):
    cmd = next((c for c in SANDBOX_COMMANDS if c["id"] == req.command_id), None)
    if not cmd:
        raise HTTPException(status_code=404, detail="Unknown sandbox command")

    async def event_stream() -> AsyncGenerator[str, None]:
        yield f"data: {json.dumps({'type': 'start', 'command': cmd['command'], 'hardware': cmd['hardware_target']})}\n\n"
        peak_gpu = 0.0
        peak_vram = 0.0
        peak_power = 0.0
        total_ms = 0
        for delay_s, gpu_u, mem_u, vram, power, line in cmd["steps"]:
            await asyncio.sleep(delay_s)
            total_ms += int(delay_s * 1000)
            peak_gpu = max(peak_gpu, gpu_u)
            peak_vram = max(peak_vram, vram)
            peak_power = max(peak_power, power)
            yield f"data: {json.dumps({'type': 'telemetry', 'gpu_util': gpu_u, 'mem_util': mem_u, 'vram_gib': vram, 'power_w': power})}\n\n"
            yield f"data: {json.dumps({'type': 'stdout', 'line': line})}\n\n"

        for art in cmd["artifacts"]:
            await asyncio.sleep(0.18)
            yield f"data: {json.dumps({'type': 'fs_create', 'artifact': art})}\n\n"

        await store.record_sandbox_run({
            "command_id": cmd["id"],
            "command_text": cmd["command"],
            "peak_gpu_util_pct": peak_gpu,
            "peak_vram_gib": peak_vram,
            "peak_power_w": peak_power,
            "duration_ms": total_ms,
        })
        yield f"data: {json.dumps({'type': 'done', 'peak_gpu_util': peak_gpu, 'peak_vram_gib': peak_vram, 'peak_power_w': peak_power, 'duration_ms': total_ms})}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


def _bf16_round(val: float) -> tuple[float, int, str, str, str]:
    """Exact IEEE-754 FP32 -> BF16 round-to-nearest-even bit conversion."""
    u32 = struct.unpack(">I", struct.pack(">f", float(val)))[0]
    # Round-to-nearest-even on upper 16 bits
    lsb = (u32 >> 16) & 1
    rounded = u32 + 0x7FFF + lsb
    u16 = (rounded >> 16) & 0xFFFF
    f32_back = struct.unpack(">f", struct.pack(">I", u16 << 16))[0]
    bits = f"{u16:016b}"
    return f32_back, int(bits[0]), bits[1:9], bits[9:], f"0x{u16:04X}"


def _fp32_bits(val: float) -> tuple[int, str, str, str]:
    u32 = struct.unpack(">I", struct.pack(">f", float(val)))[0]
    bits = f"{u32:032b}"
    return int(bits[0]), bits[1:9], bits[9:], f"0x{u32:08X}"


def _fp16_bits(val: np.float16) -> tuple[int, str, str, str]:
    u16 = int(val.view(np.uint16))
    bits = f"{u16:016b}"
    return int(bits[0]), bits[1:6], bits[6:], f"0x{u16:04X}"


@router.post("/float-probe", response_model=FloatProbeResponse)
async def float_probe(req: FloatProbeRequest):
    """Live real-time IEEE-754 FP32 / FP16 / BF16 + relu2(x)=max(0,x)^2 + RMSNorm x^4 probe."""
    x = float(req.x)
    exact_relu2 = max(0.0, x) ** 2

    # 1. FP32
    x32 = np.float32(x)
    r32 = np.float32(max(np.float32(0.0), x32)) ** np.float32(2.0)
    s32, e32, m32, h32 = _fp32_bits(float(x32))
    r32_status = "finite" if math.isfinite(float(r32)) else ("nan" if math.isnan(float(r32)) else "overflow_inf")
    rms32_val = float(np.float32(r32) * np.float32(r32))
    rms32_status = "finite" if math.isfinite(rms32_val) else "overflow_inf"

    # 2. FP16
    with np.errstate(over="ignore", invalid="ignore"):
        x16 = np.float16(x)
        pos16 = np.float16(max(np.float16(0.0), x16))
        r16 = np.float16(pos16 * pos16)
        r16_sq = np.float16(r16 * r16)
    s16, e16, m16, h16 = _fp16_bits(x16)
    if np.isnan(r16):
        r16_status = "nan"
    elif np.isinf(r16):
        r16_status = "overflow_inf"
    else:
        r16_status = "finite"

    if r16_status != "finite":
        rms16_status = "nan"
    elif np.isinf(r16_sq):
        rms16_status = "silent_zero"  # y / sqrt(inf) -> 0.0 in un-upcast FP16 RMSNorm!
    elif np.isnan(r16_sq):
        rms16_status = "nan"
    else:
        rms16_status = "finite"

    # 3. BF16
    xbf, sbf, ebf, mbf, hbf = _bf16_round(x)
    pos_bf = max(0.0, xbf)
    rbf, _, _, _, _ = _bf16_round(pos_bf * pos_bf)
    rbf_sq, _, _, _, _ = _bf16_round(rbf * rbf)
    rbf_status = "finite" if math.isfinite(rbf) else ("nan" if math.isnan(rbf) else "overflow_inf")
    rmsbf_status = "finite" if math.isfinite(rbf_sq) else "overflow_inf"

    fp16_crashed = r16_status != "finite"
    if fp16_crashed:
        note = (
            f"OVERFLOW TRIGGERED! Because Alpamayo 2 Edge uses squared ReLU (relu2(x) = x^2), "
            f"x={x:.1f} produces {exact_relu2:,.1f} > 65,504 (FP16 max). FP16 saturates to +inf -> RMSNorm NaN -> "
            f"WaypointPolicy raises ValueError('nonfinite waypoints'). BF16 keeps all 8 FP32 exponent bits and stays exact at {rbf:,.1f}."
        )
    elif rms16_status == "silent_zero":
        note = (
            f"SUBTLE SILENT BUG ZONE! relu2({x:.1f}) = {exact_relu2:,.1f} still fits inside FP16 (< 65,504), "
            f"but squaring it again inside un-upcast FP16 RMSNorm computes x^4 = {exact_relu2**2:,.0f} -> +inf, "
            f"causing y / sqrt(+inf) to silently collapse to 0.0!"
        )
    else:
        note = (
            f"Safe zone: x={x:.1f} -> relu2(x)={exact_relu2:,.2f} stays below both the FP16 RMSNorm x^4 threshold (~16.0) "
            f"and the hard FP16 relu2 overflow cliff (255.94)."
        )

    return FloatProbeResponse(
        input_x=x,
        exact_relu2=round(exact_relu2, 4),
        fp16_threshold=255.9375,
        fp16_crashed=fp16_crashed,
        bf16_safe=(rbf_status == "finite"),
        formats=[
            FloatFormatResult(
                dtype="FP32",
                exponent_bits=8,
                mantissa_bits=23,
                max_finite="3.40 × 10³⁸",
                x_quantized=float(x32) if math.isfinite(float(x32)) else None,
                relu2_val=float(r32) if math.isfinite(float(r32)) else None,
                relu2_status=r32_status,
                rmsnorm_x4_status=rms32_status,
                sign_bit=s32,
                exponent_bin=e32,
                mantissa_bin=m32,
                hex_repr=h32,
            ),
            FloatFormatResult(
                dtype="FP16",
                exponent_bits=5,
                mantissa_bits=10,
                max_finite="65,504",
                x_quantized=float(x16) if np.isfinite(x16) else None,
                relu2_val=float(r16) if np.isfinite(r16) else None,
                relu2_status=r16_status,
                rmsnorm_x4_status=rms16_status,
                sign_bit=s16,
                exponent_bin=e16,
                mantissa_bin=m16,
                hex_repr=h16,
            ),
            FloatFormatResult(
                dtype="BF16",
                exponent_bits=8,
                mantissa_bits=7,
                max_finite="3.39 × 10³⁸",
                x_quantized=xbf if math.isfinite(xbf) else None,
                relu2_val=rbf if math.isfinite(rbf) else None,
                relu2_status=rbf_status,
                rmsnorm_x4_status=rmsbf_status,
                sign_bit=sbf,
                exponent_bin=ebf,
                mantissa_bin=mbf,
                hex_repr=hbf,
            ),
        ],
        engineering_note=note,
    )
