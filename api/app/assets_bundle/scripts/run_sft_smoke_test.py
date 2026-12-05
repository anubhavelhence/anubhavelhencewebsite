#!/usr/bin/env python3
"""Single-GPU SFT Smoke Test on NVIDIA B300 (275 GB VRAM) using official TrainableAlpamayo2EdgeRobotics.

Loads real ground-truth indoor G1 waypoint labels & instructions from data/g1/dataset (LeRobot v3.0
parquet) paired with synthetic 720p RGB frame histories, freezes the exact 16 unreached tensors via
`TrainableAlpamayo2EdgeRobotics.from_pretrained`, and runs BF16 autocast + FP32 master weights +
fused AdamW updates at micro-batch size 4 (matching sft_indoor.yaml's 8x H100 per-GPU micro-batch)
plus a batch-8 stress check.
"""

from __future__ import annotations

import gc
import json
import math
import os
import sys
import time
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pyarrow.parquet as pq
import torch

REPO = Path.home() / "alpamayo_ws/alpamayo2-edge-robotics"
RECIPES_DIR = Path.home() / "alpamayo_ws/alpamayo-recipes/recipes"
sys.path.insert(0, str(RECIPES_DIR))

from alpamayo2_edge_robotics.processor import Alpamayo2EdgeRoboticsProcessor
from alpamayo2_edge_robotics.prompt import build_conversation, history_frame_indices
from alpamayo2edge_robotics_sft.models.trainable import (
    TrainableAlpamayo2EdgeRobotics,
    unreached_parameter_names,
)
from alpamayo2edge_robotics_sft.trainer import optimizer_groups

OUT_DIR = Path.home() / "alpamayo_results"
LOG_PATH = OUT_DIR / "sft_smoke_test.log"


class TeeLogger:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.lines: list[str] = []

    def log(self, msg: str = "") -> None:
        print(msg, flush=True)
        self.lines.append(msg)

    def save(self) -> None:
        self.path.write_text("\n".join(self.lines) + "\n", encoding="utf-8")


def build_lerobot_batch(
    processor: Alpamayo2EdgeRoboticsProcessor,
    config,
    batch_size: int,
    num_frames: int = 8,
    seed: int = 42,
) -> dict[str, torch.Tensor]:
    """Assemble a real LeRobot v3.0 indoor waypoint batch (real G1 actions + synthetic 720p RGB)."""
    ds_root = REPO / "data/g1/dataset"
    table = pq.read_table(ds_root / "data/chunk-000/file-000.parquet")
    tasks = dict(zip(*pq.read_table(ds_root / "meta/tasks.parquet").to_pydict().values()))

    rng = np.random.default_rng(seed)
    conversations = []
    waypoints_list = []

    # Pick diverse non-stop rows from the first few episodes
    actions_col = table["action"].to_pylist()
    tasks_col = table["task_index"].to_pylist()
    frame_indices = history_frame_indices(num_frames - 1) if num_frames <= 8 else history_frame_indices(20)

    for b in range(batch_size):
        row_idx = b * 17 + 3
        instr = tasks[int(tasks_col[row_idx])]
        act_24 = np.asarray(actions_col[row_idx], dtype=np.float32).reshape(8, 3)
        waypoints_list.append(act_24)
        # Smooth structured synthetic RGB frames (720x1280x3) resembling hallway gradients + noise
        frames = []
        for f_i in range(len(frame_indices)):
            grad = np.linspace(30 + 15 * b, 210 - 10 * f_i, 720, dtype=np.float32)[:, None, None]
            noise = rng.integers(0, 25, size=(720, 1280, 3), dtype=np.uint8)
            img = np.clip(grad + noise, 0, 255).astype(np.uint8)
            frames.append(img)
        conversations.append(build_conversation(instr, frames, frame_indices))

    encoded = processor(conversations)
    emb_id = config.embodiment_id("indoor")
    horizon = config.pose_history_horizon

    return {
        "input_ids": encoded["input_ids"],
        "attention_mask": encoded["attention_mask"],
        "mm_token_type_ids": encoded["mm_token_type_ids"],
        "pixel_values": encoded["pixel_values"],
        "image_grid_thw": encoded["image_grid_thw"],
        "embodiment_id": torch.full((batch_size,), emb_id, dtype=torch.long),
        "action_interval_s": torch.zeros((batch_size,), dtype=torch.float32),
        "pose_history": torch.zeros((batch_size, horizon, 3), dtype=torch.float32),
        "pose_history_mask": torch.zeros((batch_size, horizon, 3), dtype=torch.bool),
        "pose_history_time_s": torch.zeros((batch_size, horizon), dtype=torch.float32),
        "pose_history_time_mask": torch.zeros((batch_size, horizon), dtype=torch.bool),
        "waypoints": torch.from_numpy(np.stack(waypoints_list)),
    }


def make_vram_chart(summary: dict, out_path: Path) -> None:
    fig, axes = plt.subplots(1, 2, figsize=(15, 5.6), dpi=160)
    fig.patch.set_facecolor("#0f172a")

    for ax in axes:
        ax.set_facecolor("#1e293b")
        ax.tick_params(colors="#e2e8f0", labelsize=9.5)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.spines["left"].set_color("#475569")
        ax.spines["bottom"].set_color("#475569")
        ax.grid(axis="y", color="#334155", linestyle="--", alpha=0.55)
        ax.set_axisbelow(True)

    # Panel 1: VRAM Memory Component Breakdown (B300 Single-GPU vs 8x H100 ZeRO-2 Baseline)
    ax = axes[0]
    b4 = summary["runs"]["bs4_8frames"]
    b8 = summary["runs"]["bs8_8frames"]
    categories = [
        "8× H100 Baseline\n(ZeRO-2, BS=4/GPU)\n[80 GB cap]",
        "B300 Single-GPU\n(No ZeRO, BS=4)\n[275 GB cap]",
        "B300 Single-GPU\n(No ZeRO, BS=8)\n[275 GB cap]",
    ]
    reserved_vals = [59.0, b4["peak_reserved_gib"], b8["peak_reserved_gib"]]
    alloc_vals = [59.0, b4["peak_allocated_gib"], b8["peak_allocated_gib"]]
    colors = ["#64748b", "#22c55e", "#38bdf8"]

    x = np.arange(len(categories))
    bars = ax.bar(x, reserved_vals, width=0.52, color=colors, edgecolor="#f8fafc", lw=0.9, label="Peak Reserved VRAM (GiB)")
    ax.bar(x[1:], alloc_vals[1:], width=0.52, color="#0f172a", alpha=0.35, hatch="//", edgecolor="#e2e8f0", lw=0.6, label="Peak Allocated VRAM (GiB)")
    ax.axhline(80.0, color="#ef4444", ls="--", lw=1.6, label="H100 80 GB Limit (OOM without ZeRO!)")
    ax.set_xticks(x)
    ax.set_xticklabels(categories, color="#e2e8f0", fontsize=9)
    ax.set_ylabel("Peak GPU Memory (GiB)", color="#cbd5e1")
    ax.set_ylim(0, max(reserved_vals) * 1.28)
    ax.set_title("Single-GPU B300 vs 8× H100 ZeRO-2 VRAM Footprint\n(FP32 Master Weights + BF16 Autocast + AdamW, No Grad Ckpt)", color="#f8fafc", fontsize=10.5, fontweight="bold")

    for i, bar in enumerate(bars):
        h = bar.get_height()
        pct = h / 268.6 * 100.0 if i > 0 else h / 79.6 * 100.0
        extra = f"\n(alloc {alloc_vals[i]:.1f} GiB)" if i > 0 else "\n(per H100, ZeRO-2)"
        ax.text(bar.get_x() + bar.get_width() / 2, h + 2.5, f"{h:.1f} GiB{extra}\n[{pct:.1f}% GPU]", ha="center", va="bottom", color="#f8fafc", fontsize=8.8, fontweight="bold")
    ax.legend(facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=8.0, loc="upper left")

    # Panel 2: Loss & Step Time Trajectory (BS=4, 6 gradient updates)
    ax = axes[1]
    steps = [r["step"] for r in b4["steps"]]
    losses = [r["loss"] for r in b4["steps"]]
    gnorms = [r["grad_norm_pre_clip"] for r in b4["steps"]]
    ax2 = ax.twinx()
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_color("#f97316")
    ax2.tick_params(colors="#fdba74", labelsize=9)

    l1 = ax.plot(steps, losses, "o-", color="#22c55e", lw=2.4, ms=7, label="Flow-Matching MSE Loss (FP32)")
    l2 = ax2.plot(steps, gnorms, "s--", color="#f97316", lw=2.0, ms=6, label="Global Grad L2 Norm (pre-clip)")
    ax.set_xlabel("Optimizer Step (AdamW fused, BS=4 × 8 frames)", color="#cbd5e1")
    ax.set_ylabel("Flow-Matching Loss", color="#86efac")
    ax2.set_ylabel("Pre-Clip Gradient L2 Norm", color="#fdba74")
    ax.set_title(
        f"SFT Smoke Test Convergence & Speed (BS=4)\n"
        f"Steady Step: {b4['steady_step_time_s']:.3f} s/iter ({b4['steady_samples_per_s']:.2f} samples/s)",
        color="#f8fafc", fontsize=10.5, fontweight="bold",
    )
    lines = l1 + l2
    ax.legend(lines, [l.get_label() for l in lines], facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=8.5, loc="upper right")

    fig.suptitle(
        f"Alpamayo 2 Edge ({summary['params']['trainable_params']/1e9:.2f}B Trainable / {summary['params']['frozen_params']/1e6:.1f}M Frozen) — Single-GPU SFT Smoke Test on NVIDIA B300 (275 GB)",
        color="#f8fafc", fontsize=12.5, fontweight="bold",
    )
    plt.tight_layout(rect=[0, 0, 1, 0.92])
    fig.savefig(out_path, facecolor=fig.get_facecolor(), dpi=160)
    plt.close(fig)


def run_training_benchmark(
    ckpt: str,
    batch_size: int,
    num_steps: int,
    tee: TeeLogger,
) -> dict:
    gc.collect()
    torch.cuda.empty_cache()
    torch.cuda.reset_peak_memory_stats()

    tee.log(f"\n{'=' * 74}")
    tee.log(f"SFT SMOKE TEST: batch_size={batch_size}, num_frames=8, steps={num_steps}, grad_ckpt=False")
    tee.log(f"{'=' * 74}")

    torch.manual_seed(43)
    t_load = time.perf_counter()
    model = TrainableAlpamayo2EdgeRobotics.from_pretrained(
        ckpt,
        dtype=torch.float32,
        attn_implementation="sdpa",
    ).to("cuda")
    torch.cuda.synchronize()
    load_s = time.perf_counter() - t_load

    static_weights_gib = torch.cuda.memory_allocated() / 2**30
    frozen_names = unreached_parameter_names(model)
    trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
    frozen_params = sum(p.numel() for p in model.parameters() if not p.requires_grad)
    trainable_tensors = sum(1 for p in model.parameters() if p.requires_grad)
    frozen_tensors = sum(1 for p in model.parameters() if not p.requires_grad)

    lr_mult = {"vlm.model.visual": 0.1, "vlm.model.projector": 0.1, "expert": 4.0}
    groups = optimizer_groups(model, learning_rate=1.0e-5, lr_multiplier=lr_mult, weight_decay=0.1)
    optimizer = torch.optim.AdamW(groups, betas=(0.9, 0.95), eps=1e-8, fused=True)

    tee.log(f"Loaded FP32 master weights in {load_s:.2f}s | Static VRAM: {static_weights_gib:.2f} GiB")
    tee.log(f"Trainable: {trainable_params:,} params ({trainable_tensors} tensors)")
    tee.log(f"Frozen   : {frozen_params:,} params ({frozen_tensors} tensors)")
    for g in groups:
        g_params = sum(p.numel() for p in g["params"])
        tee.log(f"  LR Group lr={g['lr']:g}: {len(g['params'])} tensors ({g_params:,} params)")

    processor = Alpamayo2EdgeRoboticsProcessor(ckpt)
    batch_cpu = build_lerobot_batch(processor, model.config, batch_size=batch_size, num_frames=8, seed=42)
    seq_len = int(batch_cpu["input_ids"].shape[1])
    img_tok = int((batch_cpu["input_ids"] == model.config.vlm_config.image_token_id).sum().item())
    tee.log(f"Batch tensor shapes: input_ids={tuple(batch_cpu['input_ids'].shape)} ({img_tok} total img tokens), pixel_values={tuple(batch_cpu['pixel_values'].shape)}")

    batch = {
        k: (v.to("cuda", dtype=torch.float32) if torch.is_floating_point(v) else v.to("cuda"))
        for k, v in batch_cpu.items()
    }

    # Fixed flow_time and noise for deterministic convergence check across steps on this micro-batch
    gen = torch.Generator(device="cuda").manual_seed(123)
    fixed_noise = torch.randn((batch_size, model.config.action_horizon, 3), generator=gen, device="cuda")
    fixed_t = torch.full((batch_size, 1, 1), 0.35, device="cuda", dtype=torch.float32)

    model.train()
    step_records = []
    post_bwd_gib = 0.0
    post_opt_gib = 0.0
    grad_check = {}

    for step in range(1, num_steps + 1):
        optimizer.zero_grad(set_to_none=True)
        torch.cuda.synchronize()
        t0 = time.perf_counter()

        with torch.amp.autocast("cuda", dtype=torch.bfloat16):
            out = model(**batch, flow_time=fixed_t, noise=fixed_noise)
            loss = out.loss

        loss.backward()
        if step == 1:
            torch.cuda.synchronize()
            post_bwd_gib = torch.cuda.memory_allocated() / 2**30
            # Verify gradient reachability on step 1
            frozen_with_grad = [n for n, p in model.named_parameters() if not p.requires_grad and p.grad is not None]
            trainable_no_grad = [n for n, p in model.named_parameters() if p.requires_grad and p.grad is None]
            trainable_nonfinite = [
                n for n, p in model.named_parameters()
                if p.requires_grad and p.grad is not None and not torch.isfinite(p.grad).all()
            ]
            grad_check = {
                "frozen_with_grad": frozen_with_grad,
                "trainable_no_grad": trainable_no_grad,
                "trainable_nonfinite": trainable_nonfinite,
            }

        grad_norm = float(torch.nn.utils.clip_grad_norm_(
            [p for p in model.parameters() if p.requires_grad], max_norm=1.0
        ).item())
        optimizer.step()
        torch.cuda.synchronize()
        step_s = time.perf_counter() - t0
        if step == 1:
            post_opt_gib = torch.cuda.memory_allocated() / 2**30

        rec = {
            "step": step,
            "loss": round(float(loss.item()), 5),
            "grad_norm_pre_clip": round(grad_norm, 4),
            "step_time_s": round(step_s, 4),
            "samples_per_s": round(batch_size / step_s, 2),
        }
        step_records.append(rec)
        tee.log(
            f"  Step {step:2d}/{num_steps} | loss={rec['loss']:.5f} | grad_norm={rec['grad_norm_pre_clip']:7.4f} | "
            f"time={rec['step_time_s']:.3f}s/iter ({rec['samples_per_s']:.2f} samples/s)"
        )

    peak_alloc_gib = torch.cuda.max_memory_allocated() / 2**30
    peak_res_gib = torch.cuda.max_memory_reserved() / 2**30
    steady_times = [r["step_time_s"] for r in step_records[1:]] if len(step_records) > 1 else [step_records[0]["step_time_s"]]
    steady_s = float(np.mean(steady_times))

    tee.log(f"Memory Milestones (batch_size={batch_size}):")
    tee.log(f"  Static FP32 weights : {static_weights_gib:.2f} GiB")
    tee.log(f"  Post-backward (step1): {post_bwd_gib:.2f} GiB")
    tee.log(f"  Post-AdamW (step1)  : {post_opt_gib:.2f} GiB")
    tee.log(f"  Peak Allocated VRAM : {peak_alloc_gib:.2f} GiB")
    tee.log(f"  Peak Reserved VRAM  : {peak_res_gib:.2f} GiB  ({peak_res_gib / (torch.cuda.get_device_properties(0).total_memory / 2**30) * 100:.1f}% of B300)")
    tee.log(f"  Steady step time    : {steady_s:.3f} s/iter ({batch_size / steady_s:.2f} samples/s)")
    tee.log(f"  Gradient reach check: {grad_check}")

    result = {
        "batch_size": batch_size,
        "seq_len": seq_len,
        "total_image_tokens_in_batch": img_tok,
        "load_s": round(load_s, 2),
        "static_weights_gib": round(static_weights_gib, 3),
        "post_backward_gib": round(post_bwd_gib, 3),
        "post_optimizer_gib": round(post_opt_gib, 3),
        "peak_allocated_gib": round(peak_alloc_gib, 3),
        "peak_reserved_gib": round(peak_res_gib, 3),
        "steady_step_time_s": round(steady_s, 4),
        "steady_samples_per_s": round(batch_size / steady_s, 2),
        "grad_check": grad_check,
        "steps": step_records,
    }
    param_meta = {
        "grand_total_params": trainable_params + frozen_params,
        "trainable_params": trainable_params,
        "frozen_params": frozen_params,
        "trainable_tensors": trainable_tensors,
        "frozen_tensors": frozen_tensors,
        "frozen_names": frozen_names,
    }

    del optimizer, model, batch
    gc.collect()
    torch.cuda.empty_cache()
    return result, param_meta


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ckpt = os.environ.get("EDGE_ROBOTICS_MODEL", str(REPO / ".work/Alpamayo2-Edge-Robotics"))
    tee = TeeLogger(LOG_PATH)

    tee.log("Alpamayo 2 Edge — Single-GPU SFT Smoke Test on NVIDIA B300 SXM6 AC")
    tee.log(f"GPU: {torch.cuda.get_device_name(0)} | Total VRAM: {torch.cuda.get_device_properties(0).total_memory / 2**30:.1f} GiB")
    tee.log(f"PyTorch: {torch.__version__} | Attn: sdpa | Precision: FP32 master + BF16 autocast | Optimizer: fused AdamW")

    bs4_res, param_meta = run_training_benchmark(ckpt, batch_size=4, num_steps=6, tee=tee)
    bs8_res, _ = run_training_benchmark(ckpt, batch_size=8, num_steps=3, tee=tee)

    summary = {
        "gpu_name": torch.cuda.get_device_name(0),
        "total_vram_gib": round(torch.cuda.get_device_properties(0).total_memory / 2**30, 2),
        "params": param_meta,
        "runs": {
            "bs4_8frames": bs4_res,
            "bs8_8frames": bs8_res,
        },
        "h100_8gpu_zero2_baseline": {
            "gpus": 8,
            "per_device_batch_size": 4,
            "global_batch_size": 1024,
            "reserved_vram_per_gpu_gib": 59.0,
            "update_time_s_global_1024": 22.0,
            "effective_samples_per_s_total": round(1024 / 22.0, 2),
            "effective_samples_per_s_per_gpu": round(1024 / 22.0 / 8, 2),
        },
    }

    (OUT_DIR / "sft_smoke_test.json").write_text(json.dumps(summary, indent=2))
    tee.save()
    make_vram_chart(summary, OUT_DIR / "sft_vram_breakdown.png")
    print(f"\nSaved log to {LOG_PATH}, JSON to {OUT_DIR / 'sft_smoke_test.json'}, chart to {OUT_DIR / 'sft_vram_breakdown.png'}")


if __name__ == "__main__":
    main()
