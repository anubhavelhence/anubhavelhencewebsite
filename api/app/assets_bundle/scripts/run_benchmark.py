#!/usr/bin/env python3
"""B300 Precision, Latency & Hardware Benchmark for Alpamayo 2 Edge for Robotics."""

from __future__ import annotations

import gc
import json
import os
import time
import traceback
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import torch

from alpamayo2_edge_robotics.policy import WaypointPolicy
from alpamayo2_edge_robotics.prompt import history_frame_indices


def count_params(module: torch.nn.Module) -> int:
    return sum(p.numel() for p in module.parameters())


def get_param_breakdown(policy: WaypointPolicy) -> dict[str, Any]:
    model = policy.model
    vlm = model.vlm
    expert = model.expert

    vlm_total = count_params(vlm)
    expert_total = count_params(expert)
    grand_total = count_params(model)

    vlm_parts: dict[str, int] = {}
    if hasattr(vlm, "model"):
        for name, child in vlm.model.named_children():
            vlm_parts[f"vlm.model.{name}"] = count_params(child)
    for name, child in vlm.named_children():
        if name != "model":
            vlm_parts[f"vlm.{name}"] = count_params(child)

    expert_parts = {f"expert.{name}": count_params(child) for name, child in expert.named_children()}

    return {
        "grand_total": grand_total,
        "vlm_total": vlm_total,
        "expert_total": expert_total,
        "vlm_fraction": vlm_total / grand_total,
        "expert_fraction": expert_total / grand_total,
        "vlm_breakdown": vlm_parts,
        "expert_breakdown": expert_parts,
    }


def diagnose_nonfinite_layer(policy: WaypointPolicy, batch: dict[str, Any]) -> dict[str, Any]:
    """Run forward hooks during a single sample pass to locate the first non-finite activation."""
    first_bad: dict[str, Any] = {}
    handles = []

    def make_hook(name: str):
        def hook(_mod, _inp, out):
            if first_bad:
                return
            tensors = []
            if isinstance(out, torch.Tensor):
                tensors.append(out)
            elif isinstance(out, (tuple, list)):
                for item in out:
                    if isinstance(item, torch.Tensor):
                        tensors.append(item)
            elif hasattr(out, "pooler_output"):
                po = out.pooler_output
                if isinstance(po, (tuple, list)):
                    tensors.extend(t for t in po if isinstance(t, torch.Tensor))
                elif isinstance(po, torch.Tensor):
                    tensors.append(po)
            for t in tensors:
                if t.is_floating_point() and not torch.isfinite(t).all():
                    n_nan = int(torch.isnan(t).sum().item())
                    n_inf = int(torch.isinf(t).sum().item())
                    finite = t[torch.isfinite(t)]
                    max_finite = float(finite.abs().max().item()) if finite.numel() > 0 else float("nan")
                    first_bad["module"] = name
                    first_bad["shape"] = list(t.shape)
                    first_bad["dtype"] = str(t.dtype)
                    first_bad["num_nan"] = n_nan
                    first_bad["num_inf"] = n_inf
                    first_bad["max_finite_abs"] = max_finite
                    return
        return hook

    for name, mod in policy.model.named_modules():
        if name:
            handles.append(mod.register_forward_hook(make_hook(name)))
    try:
        _ = policy.sample(batch, seed=42)
    except Exception:
        pass
    finally:
        for h in handles:
            h.remove()
    return first_bad


def benchmark_dtype(
    ckpt: str,
    dtype_name: str,
    dtype: torch.dtype,
    frames: list[np.ndarray],
    frame_indices: list[int],
    goal: str,
    warmup_runs: int = 1,
    timed_runs: int = 5,
) -> dict[str, Any]:
    print(f"\n{'=' * 72}")
    print(f"Benchmarking dtype={dtype_name} ({dtype}) with attn_implementation='sdpa'")
    print(f"{'=' * 72}")

    gc.collect()
    torch.cuda.empty_cache()
    torch.cuda.reset_peak_memory_stats()

    record: dict[str, Any] = {
        "dtype": dtype_name,
        "status": "unknown",
        "load_time_s": None,
        "static_vram_gb": None,
        "peak_vram_gb": None,
        "peak_reserved_gb": None,
        "mean_latency_ms": None,
        "std_latency_ms": None,
        "min_latency_ms": None,
        "max_latency_ms": None,
        "pack_latency_ms": None,
        "sample_latency_ms": None,
        "throughput_hz": None,
        "latencies_ms": [],
        "waypoints": None,
        "error_type": None,
        "error_message": None,
        "traceback": None,
        "first_nonfinite_layer": None,
    }

    policy = None
    try:
        t0 = time.perf_counter()
        policy = WaypointPolicy(ckpt, device="cuda", dtype=dtype, attn_implementation="sdpa")
        torch.cuda.synchronize()
        record["load_time_s"] = time.perf_counter() - t0
        record["static_vram_gb"] = torch.cuda.memory_allocated() / (1024**3)

        # Capture model config & param counts on the first successful load (BF16)
        extra_meta = None
        if dtype_name == "bfloat16":
            batch_probe = policy.pack(goal=goal, frames=frames, frame_indices=frame_indices, embodiment="indoor")
            inputs_probe = batch_probe["inputs"]
            img_tok_id = policy.config.vlm_config.image_token_id
            extra_meta = {
                "config": {
                    "model_type": policy.config.model_type,
                    "embodiment_names": list(policy.config.embodiment_names),
                    "action_horizon": int(policy.config.action_horizon),
                    "action_interval_s": list(policy.config.action_interval_s),
                    "num_inference_steps": int(policy.config.num_inference_steps),
                    "pose_history_horizon": int(policy.config.pose_history_horizon),
                    "model_max_length": int(policy.config.model_max_length),
                    "vlm_hidden_size": int(policy.config.vlm_config.text_config.hidden_size),
                    "vlm_layers": int(policy.config.vlm_config.text_config.num_hidden_layers),
                    "vlm_hidden_act": str(policy.config.vlm_config.text_config.hidden_act),
                    "expert_hidden_size": int(policy.config.expert_config.hidden_size),
                    "expert_layers": int(policy.config.expert_config.num_hidden_layers),
                    "expert_hidden_act": str(policy.config.expert_config.hidden_act),
                },
                "params": get_param_breakdown(policy),
                "input_shapes": {
                    "num_frames": len(frames),
                    "frame_shape": list(frames[0].shape),
                    "frame_indices": list(frame_indices),
                    "input_ids_shape": list(inputs_probe["input_ids"].shape),
                    "total_prompt_tokens": int(inputs_probe["attention_mask"].sum().item()),
                    "image_tokens": int((inputs_probe["input_ids"] == img_tok_id).sum().item()),
                    "pixel_values_shape": list(inputs_probe["pixel_values"].shape),
                    "image_grid_thw": inputs_probe["image_grid_thw"].tolist(),
                },
            }
            record["_extra_meta"] = extra_meta

        # Warmup
        for _ in range(warmup_runs):
            torch.cuda.synchronize()
            _ = policy.predict(
                goal=goal,
                frames=frames,
                frame_indices=frame_indices,
                embodiment="indoor",
                seed=42,
            )
            torch.cuda.synchronize()

        # Reset peak memory after warmup? Keep overall peak during inference by measuring after reset before timed runs
        torch.cuda.reset_peak_memory_stats()

        latencies_ms = []
        pack_ms = []
        sample_ms = []
        waypoints = None

        for i in range(timed_runs):
            torch.cuda.synchronize()
            t_start = time.perf_counter()
            wp = policy.predict(
                goal=goal,
                frames=frames,
                frame_indices=frame_indices,
                embodiment="indoor",
                seed=42,
            )
            torch.cuda.synchronize()
            elapsed = (time.perf_counter() - t_start) * 1000.0
            latencies_ms.append(elapsed)
            waypoints = wp

        # Also measure pack vs GPU sample separately (3 runs) for systems breakdown
        for _ in range(3):
            t_p0 = time.perf_counter()
            b = policy.pack(goal=goal, frames=frames, frame_indices=frame_indices, embodiment="indoor")
            t_p1 = time.perf_counter()
            torch.cuda.synchronize()
            t_s0 = time.perf_counter()
            _ = policy.sample(b, seed=42)
            torch.cuda.synchronize()
            t_s1 = time.perf_counter()
            pack_ms.append((t_p1 - t_p0) * 1000.0)
            sample_ms.append((t_s1 - t_s0) * 1000.0)

        peak_alloc_gb = torch.cuda.max_memory_allocated() / (1024**3)
        peak_res_gb = torch.cuda.max_memory_reserved() / (1024**3)
        mean_lat = float(np.mean(latencies_ms))
        std_lat = float(np.std(latencies_ms))
        hz = 1000.0 / mean_lat

        record.update(
            {
                "status": "ok",
                "peak_vram_gb": peak_alloc_gb,
                "peak_reserved_gb": peak_res_gb,
                "mean_latency_ms": mean_lat,
                "std_latency_ms": std_lat,
                "min_latency_ms": float(np.min(latencies_ms)),
                "max_latency_ms": float(np.max(latencies_ms)),
                "pack_latency_ms": float(np.mean(pack_ms)),
                "sample_latency_ms": float(np.mean(sample_ms)),
                "throughput_hz": hz,
                "latencies_ms": [round(x, 3) for x in latencies_ms],
                "waypoints": waypoints.tolist(),
            }
        )
        print(
            f"[OK] {dtype_name}: mean={mean_lat:.2f} ± {std_lat:.2f} ms ({hz:.2f} Hz) | "
            f"pack={record['pack_latency_ms']:.2f} ms, gpu_sample={record['sample_latency_ms']:.2f} ms | "
            f"static_vram={record['static_vram_gb']:.2f} GB, peak_vram={peak_alloc_gb:.2f} GB"
        )
        print(f"     First 3 waypoints [fwd_m, left_m, yaw_rad]:\n{np.round(waypoints[:3], 5)}")

    except Exception as exc:
        record["status"] = "error"
        record["error_type"] = type(exc).__name__
        record["error_message"] = str(exc)
        record["traceback"] = traceback.format_exc()
        record["peak_vram_gb"] = torch.cuda.max_memory_allocated() / (1024**3)
        record["peak_reserved_gb"] = torch.cuda.max_memory_reserved() / (1024**3)
        print(f"[ERROR] {dtype_name}: {type(exc).__name__}: {exc}")

        if policy is not None and "nonfinite" in str(exc).lower():
            print("        Running activation hook diagnostic to pinpoint first non-finite layer...")
            b_diag = policy.pack(goal=goal, frames=frames, frame_indices=frame_indices, embodiment="indoor")
            first_bad = diagnose_nonfinite_layer(policy, b_diag)
            record["first_nonfinite_layer"] = first_bad
            print(f"        First non-finite module: {first_bad}")
    finally:
        if policy is not None:
            del policy
        gc.collect()
        torch.cuda.empty_cache()

    return record


def make_chart(results: dict[str, Any], out_path: Path) -> None:
    dtypes = ["bfloat16", "float16", "float32"]
    labels = ["BF16\n(Native)", "FP16\n(IEEE 754)", "FP32\n(Reference)"]
    recs = [results["benchmarks"][d] for d in dtypes]

    fig, axes = plt.subplots(1, 3, figsize=(15.5, 5.2), dpi=160)
    fig.patch.set_facecolor("#0f172a")
    colors = ["#22c55e", "#ef4444", "#3b82f6"]

    for ax in axes:
        ax.set_facecolor("#1e293b")
        ax.tick_params(colors="#e2e8f0", labelsize=10)
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.spines["left"].set_color("#475569")
        ax.spines["bottom"].set_color("#475569")
        ax.grid(axis="y", color="#334155", linestyle="--", alpha=0.6)
        ax.set_axisbelow(True)

    # Panel 1: Mean Latency (ms)
    ax = axes[0]
    vals = [r["mean_latency_ms"] if r["status"] == "ok" else 0.0 for r in recs]
    stds = [r["std_latency_ms"] if r["status"] == "ok" else 0.0 for r in recs]
    bars = ax.bar(labels, vals, yerr=stds, capsize=5, color=colors, edgecolor="#f8fafc", linewidth=0.8, ecolor="#f8fafc")
    ax.set_title("End-to-End Inference Latency (ms)\n(Lower is Better)", color="#f8fafc", fontsize=12, fontweight="bold", pad=12)
    ax.set_ylabel("Latency (ms / prediction)", color="#cbd5e1", fontsize=10)
    ymax = max(vals) * 1.28 if max(vals) > 0 else 100
    ax.set_ylim(0, ymax)
    for bar, r in zip(bars, recs):
        x = bar.get_x() + bar.get_width() / 2
        if r["status"] == "ok":
            ax.text(
                x,
                bar.get_height() + ymax * 0.04,
                f"{r['mean_latency_ms']:.1f} ms\n(GPU: {r['sample_latency_ms']:.1f} ms)",
                ha="center",
                va="bottom",
                color="#f8fafc",
                fontsize=9,
                fontweight="bold",
            )
        else:
            ax.text(
                x,
                ymax * 0.18,
                "OVERFLOW\n(NaN / Inf)\nValueError",
                ha="center",
                va="bottom",
                color="#fca5a5",
                fontsize=9.5,
                fontweight="bold",
                bbox=dict(boxstyle="round,pad=0.35", facecolor="#450a0a", edgecolor="#ef4444", lw=1.2),
            )

    # Panel 2: Throughput (Hz)
    ax = axes[1]
    hz_vals = [r["throughput_hz"] if r["status"] == "ok" else 0.0 for r in recs]
    bars = ax.bar(labels, hz_vals, color=colors, edgecolor="#f8fafc", linewidth=0.8)
    ax.set_title("Policy Throughput (Hz)\n(Higher is Better)", color="#f8fafc", fontsize=12, fontweight="bold", pad=12)
    ax.set_ylabel("Predictions / Second (Hz)", color="#cbd5e1", fontsize=10)
    ymax2 = max(hz_vals) * 1.28 if max(hz_vals) > 0 else 10
    ax.set_ylim(0, ymax2)
    for bar, r in zip(bars, recs):
        x = bar.get_x() + bar.get_width() / 2
        if r["status"] == "ok":
            ax.text(
                x,
                bar.get_height() + ymax2 * 0.03,
                f"{r['throughput_hz']:.2f} Hz",
                ha="center",
                va="bottom",
                color="#f8fafc",
                fontsize=10,
                fontweight="bold",
            )
        else:
            ax.text(
                x,
                ymax2 * 0.18,
                "FAILED\nNon-finite\nwaypoints",
                ha="center",
                va="bottom",
                color="#fca5a5",
                fontsize=9.5,
                fontweight="bold",
                bbox=dict(boxstyle="round,pad=0.35", facecolor="#450a0a", edgecolor="#ef4444", lw=1.2),
            )

    # Panel 3: Peak VRAM (GB)
    ax = axes[2]
    vram_vals = [r["peak_vram_gb"] or 0.0 for r in recs]
    static_vals = [r["static_vram_gb"] or 0.0 for r in recs]
    bars = ax.bar(labels, vram_vals, color=colors, alpha=0.9, edgecolor="#f8fafc", linewidth=0.8, label="Peak Allocated")
    ax.bar(labels, static_vals, color="#0f172a", alpha=0.35, hatch="//", edgecolor="#cbd5e1", linewidth=0.6, label="Static Weights")
    ax.set_title("Peak GPU Memory Allocated (GB)\n(NVIDIA B300 275 GB VRAM)", color="#f8fafc", fontsize=12, fontweight="bold", pad=12)
    ax.set_ylabel("VRAM Allocated (GB)", color="#cbd5e1", fontsize=10)
    ymax3 = max(vram_vals) * 1.32 if max(vram_vals) > 0 else 20
    ax.set_ylim(0, ymax3)
    for bar, r in zip(bars, recs):
        x = bar.get_x() + bar.get_width() / 2
        tag = " (at crash)" if r["status"] != "ok" else ""
        ax.text(
            x,
            bar.get_height() + ymax3 * 0.03,
            f"{r['peak_vram_gb']:.2f} GB{tag}\n(wt: {r['static_vram_gb']:.2f} GB)",
            ha="center",
            va="bottom",
            color="#f8fafc",
            fontsize=8.8,
            fontweight="bold",
        )
    ax.legend(facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=8.5, loc="upper left")

    drift_bf16 = results["drift_vs_fp32"].get("bfloat16", {})
    drift_str = (
        f"BF16 vs FP32 Max Abs Drift: {drift_bf16.get('max_abs_drift', float('nan')):.5f} "
        f"(x: {drift_bf16.get('max_abs_x_m', 0):.4f} m, y: {drift_bf16.get('max_abs_y_m', 0):.4f} m, "
        f"yaw: {drift_bf16.get('max_abs_yaw_rad', 0):.4f} rad)"
        if drift_bf16
        else ""
    )

    gpu_name = results["hardware"]["gpu_name"]
    total_params_b = results["params"]["grand_total"] / 1e9
    fig.suptitle(
        f"Alpamayo 2 Edge ({total_params_b:.2f}B Params) — Precision Benchmark on {gpu_name} (PyTorch SDPA, 4× 720p RGB)\n{drift_str}",
        color="#f8fafc",
        fontsize=13,
        fontweight="bold",
        y=0.99,
    )
    plt.tight_layout(rect=[0, 0, 1, 0.91])
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, facecolor=fig.get_facecolor(), dpi=160)
    plt.close(fig)
    print(f"\nSaved comparison chart to {out_path}")


def main() -> None:
    ckpt = os.environ.get(
        "EDGE_ROBOTICS_MODEL",
        str(Path.home() / "alpamayo_ws/alpamayo2-edge-robotics/.work/Alpamayo2-Edge-Robotics"),
    )
    out_dir = Path.home() / "alpamayo_results"
    out_dir.mkdir(parents=True, exist_ok=True)

    # Deterministic 4 RGB frames of shape (720, 1280, 3)
    rng = np.random.default_rng(42)
    frames = [rng.integers(0, 256, size=(720, 1280, 3), dtype=np.uint8) for _ in range(4)]
    frame_indices = history_frame_indices(3)  # [0, 1, 2, 3] -> 4 frames
    goal = "Walk forward through the hallway toward the open doorway."

    print(f"Checkpoint: {ckpt}")
    print(f"GPU: {torch.cuda.get_device_name(0)} | Capability: {torch.cuda.get_device_capability(0)}")
    print(f"PyTorch: {torch.__version__} | CUDA: {torch.version.cuda}")
    print(f"Input: {len(frames)} RGB frames of shape {frames[0].shape}, frame_indices={frame_indices}, embodiment='indoor', seed=42")

    dtypes = [
        ("bfloat16", torch.bfloat16),
        ("float16", torch.float16),
        ("float32", torch.float32),
    ]

    benchmarks: dict[str, Any] = {}
    extra_meta: dict[str, Any] = {}

    for name, dt in dtypes:
        rec = benchmark_dtype(ckpt, name, dt, frames, frame_indices, goal, warmup_runs=1, timed_runs=5)
        if "_extra_meta" in rec:
            extra_meta = rec.pop("_extra_meta")
        benchmarks[name] = rec

    # Print config and exact parameter counts clearly
    print("\n" + "=" * 72)
    print("MODEL CONFIGURATION & PARAMETER BREAKDOWN")
    print("=" * 72)
    cfg = extra_meta.get("config", {})
    for k, v in cfg.items():
        print(f"  {k}: {v}")
    params = extra_meta.get("params", {})
    print(f"\n  Grand Total Parameters : {params['grand_total']:,} ({params['grand_total']/1e9:.4f} B)")
    print(f"  VLM Backbone Total     : {params['vlm_total']:,} ({params['vlm_total']/1e9:.4f} B, {params['vlm_fraction']*100:.2f}%)")
    for k, v in params["vlm_breakdown"].items():
        print(f"    - {k:30s}: {v:,} ({v/1e6:.2f} M)")
    print(f"  Action Expert Total    : {params['expert_total']:,} ({params['expert_total']/1e9:.4f} B, {params['expert_fraction']*100:.2f}%)")
    for k, v in params["expert_breakdown"].items():
        print(f"    - {k:30s}: {v:,} ({v/1e6:.2f} M)")

    # Compute drift vs FP32
    drift_vs_fp32: dict[str, Any] = {}
    fp32_wp = benchmarks["float32"].get("waypoints")
    if fp32_wp is not None:
        ref = np.array(fp32_wp, dtype=np.float64)
        for name in ("bfloat16", "float16"):
            wp = benchmarks[name].get("waypoints")
            if wp is not None:
                arr = np.array(wp, dtype=np.float64)
                diff = np.abs(arr - ref)
                drift_vs_fp32[name] = {
                    "max_abs_drift": float(diff.max()),
                    "mean_abs_drift": float(diff.mean()),
                    "max_abs_x_m": float(diff[:, 0].max()),
                    "max_abs_y_m": float(diff[:, 1].max()),
                    "max_abs_yaw_rad": float(diff[:, 2].max()),
                    "max_xy_l2_m": float(np.linalg.norm(arr[:, :2] - ref[:, :2], axis=1).max()),
                    "mean_xy_l2_m": float(np.linalg.norm(arr[:, :2] - ref[:, :2], axis=1).mean()),
                }
                print(f"\nDrift ({name} vs float32): {json.dumps(drift_vs_fp32[name], indent=2)}")
            else:
                drift_vs_fp32[name] = {
                    "status": "unavailable_due_to_error",
                    "error_type": benchmarks[name]["error_type"],
                    "error_message": benchmarks[name]["error_message"],
                }

    results = {
        "hardware": {
            "gpu_name": torch.cuda.get_device_name(0),
            "compute_capability": list(torch.cuda.get_device_capability(0)),
            "total_vram_gb": torch.cuda.get_device_properties(0).total_memory / (1024**3),
            "torch_version": torch.__version__,
            "cuda_version": torch.version.cuda,
            "bf16_supported": bool(torch.cuda.is_bf16_supported()),
        },
        "checkpoint": ckpt,
        "attn_implementation": "sdpa",
        "config": extra_meta.get("config", {}),
        "params": extra_meta.get("params", {}),
        "input_shapes": extra_meta.get("input_shapes", {}),
        "benchmarks": benchmarks,
        "drift_vs_fp32": drift_vs_fp32,
    }

    json_path = out_dir / "b300_precision_benchmark.json"
    json_path.write_text(json.dumps(results, indent=2))
    print(f"\nSaved benchmark JSON to {json_path}")

    chart_path = out_dir / "b300_precision_chart.png"
    make_chart(results, chart_path)


if __name__ == "__main__":
    main()
