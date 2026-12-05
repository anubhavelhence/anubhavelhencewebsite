#!/usr/bin/env python3
"""Execute official Alpamayo 2 Edge notebooks, export .ipynb/.html/figures, and run diagnostics."""

from __future__ import annotations

import base64
import json
import os
import sys
import time
from pathlib import Path

import nbformat
from nbclient import NotebookClient
from nbconvert import HTMLExporter


def ensure_kernelspec() -> str:
    """Install a user kernelspec pointing strictly to the active .venv python."""
    from jupyter_client.kernelspec import KernelSpecManager

    ksm = KernelSpecManager()
    kernel_name = "alpamayo_venv"
    spec = {
        "argv": [sys.executable, "-m", "ipykernel_launcher", "-f", "{connection_file}"],
        "display_name": "Alpamayo 2 Edge (.venv)",
        "language": "python",
    }
    dest = Path.home() / ".local/share/jupyter/kernels" / kernel_name
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "kernel.json").write_text(json.dumps(spec, indent=2))
    assert kernel_name in ksm.find_kernel_specs()
    return kernel_name


def execute_and_export(
    nb_path: Path,
    out_dir: Path,
    kernel_name: str,
    fig_names: list[str],
) -> dict:
    print(f"\n{'=' * 72}")
    print(f"Executing notebook: {nb_path.name}")
    print(f"{'=' * 72}")
    t0 = time.perf_counter()

    nb = nbformat.read(nb_path, as_version=4)

    # Verify attn_implementation uses sdpa (no flash_attn dependency)
    for cell in nb.cells:
        if cell.cell_type == "code" and "flash_attn" in cell.source:
            cell.source = cell.source.replace(
                'attention = None if importlib.util.find_spec("flash_attn") else "sdpa"',
                'attention = "sdpa"  # Explicit PyTorch SDPA on B300 (no flash_attn build)',
            )

    client = NotebookClient(
        nb,
        timeout=600,
        kernel_name=kernel_name,
        resources={"metadata": {"path": str(nb_path.parent)}},
    )
    client.execute()
    elapsed_s = time.perf_counter() - t0
    print(f"Finished {nb_path.name} in {elapsed_s:.1f}s")

    # Save executed .ipynb
    out_ipynb = out_dir / nb_path.name
    nbformat.write(nb, out_ipynb)

    # Export .html
    exporter = HTMLExporter()
    body, _ = exporter.from_notebook_node(nb)
    out_html = out_dir / f"{nb_path.stem}.html"
    out_html.write_text(body, encoding="utf-8")

    # Extract rendered images & text outputs
    saved_figs: list[str] = []
    cell_texts: list[dict] = []
    fig_idx = 0
    for c_idx, cell in enumerate(nb.cells):
        if cell.cell_type != "code":
            continue
        stdout_chunks = []
        for out in cell.get("outputs", []):
            if out.get("output_type") == "stream":
                stdout_chunks.append(out.get("text", ""))
            elif out.get("output_type") in ("display_data", "execute_result"):
                data = out.get("data", {})
                if "image/png" in data:
                    img_b64 = data["image/png"]
                    if isinstance(img_b64, list):
                        img_b64 = "".join(img_b64)
                    fname = (
                        fig_names[fig_idx]
                        if fig_idx < len(fig_names)
                        else f"{nb_path.stem}_fig_{fig_idx}.png"
                    )
                    (out_dir / fname).write_bytes(base64.b64decode(img_b64))
                    saved_figs.append(fname)
                    fig_idx += 1
                if "text/plain" in data and "image/png" not in data:
                    stdout_chunks.append(str(data["text/plain"]))
        text_joined = "".join(stdout_chunks).strip()
        if text_joined:
            cell_texts.append({"cell": c_idx, "output": text_joined})
            print(f"\n--- Cell {c_idx} output ---\n{text_joined}")

    return {
        "notebook": nb_path.name,
        "elapsed_s": round(elapsed_s, 2),
        "ipynb": str(out_ipynb),
        "html": str(out_html),
        "figures": saved_figs,
        "outputs": cell_texts,
    }


def run_deep_diagnostics(out_dir: Path) -> dict:
    """Inspect exact token compression, odometry history, and multi-seed flow variance."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import numpy as np
    import torch

    from alpamayo2_edge_robotics.future_poses import future_poses
    from alpamayo2_edge_robotics.policy import WaypointPolicy
    from alpamayo2_edge_robotics.prompt import front_image_tokens, point_goal
    from alpamayo2_edge_robotics.tartandrive2 import TartanDrive2Recording, download_recording

    print("\n" + "=" * 72)
    print("Running Deep Diagnostics: Multi-Moment & Multi-Seed Off-Road Analysis")
    print("=" * 72)

    ckpt = os.environ["EDGE_ROBOTICS_MODEL"]
    policy = WaypointPolicy(ckpt, device="cuda", dtype=torch.bfloat16, attn_implementation="sdpa")
    recording = TartanDrive2Recording(download_recording())

    horizon = policy.config.action_horizon
    interval_s = policy.config.action_interval_s[policy.config.embodiment_id("offroad")]
    odometry = recording.world_odometry
    run = max(range(len(recording.runs)), key=lambda idx: len(recording.runs[idx]))
    kept_times_s = recording.frame_times_s[recording.runs[run]]
    usable = np.flatnonzero(kept_times_s <= kept_times_s[-1] - horizon * interval_s)
    positions = np.linspace(0, len(usable) - 1, 6 + 2)[1:-1].astype(int)
    observations = [recording.observation(int(index), run=run) for index in usable[positions]]

    seeds = [0, 1, 2, 3]
    moment_stats = []
    all_driven = []
    all_preds = []

    for m_idx, obs in enumerate(observations):
        frames = [recording.frame(n) for n in obs.frame_numbers]
        batch = policy.pack(
            goal=point_goal(*obs.goal_m),
            frames=frames,
            frame_indices=obs.frame_indices,
            embodiment="offroad",
            image_time_s=obs.image_time_s,
            world_odometry=odometry,
        )
        inputs = batch["inputs"]
        act_in = batch["action_inputs"]
        img_tok_id = policy.config.vlm_config.image_token_id
        img_tokens = int((inputs["input_ids"] == img_tok_id).sum().item())
        tot_tokens = int(inputs["attention_mask"].sum().item())
        pose_hist = act_in.pose_history[0].numpy()
        pose_valid = int(act_in.pose_history_time_mask[0].sum().item())

        preds = []
        t0 = time.perf_counter()
        for s in seeds:
            torch.cuda.synchronize()
            wp = policy.sample(batch, seed=s)[0].numpy()
            torch.cuda.synchronize()
            preds.append(wp)
        dt_ms = (time.perf_counter() - t0) * 1000.0 / len(seeds)
        preds = np.stack(preds)  # (S, H, 3)
        driven = future_poses(obs.image_time_s, odometry, horizon, interval_s)

        disp = np.linalg.norm(preds[:, :, :2] - driven[None, :, :2], axis=-1)  # (S, H)
        seed_std_xy = np.std(preds[:, :, :2], axis=0)  # (H, 2)
        speed_mps = float(np.linalg.norm(pose_hist[-1, :2] - pose_hist[-2, :2]) / interval_s) if pose_valid >= 2 else 0.0

        stat = {
            "moment": m_idx,
            "num_frames": len(frames),
            "frame_indices": [int(x) for x in obs.frame_indices],
            "token_budgets_front": front_image_tokens(len(frames)),
            "actual_image_tokens": img_tokens,
            "total_prompt_tokens": tot_tokens,
            "image_grid_thw": inputs["image_grid_thw"].tolist(),
            "pose_history_valid_slots": pose_valid,
            "estimated_speed_mps": round(speed_mps, 3),
            "goal_m": [round(float(obs.goal_m[0]), 3), round(float(obs.goal_m[1]), 3)],
            "seed0_ade_m": round(float(disp[0].mean()), 3),
            "seed0_fde_m": round(float(disp[0, -1]), 3),
            "multi_seed_ade_m": round(float(disp.mean()), 3),
            "multi_seed_fde_m": round(float(disp[:, -1].mean()), 3),
            "final_wp_seed_spread_xy_m": [round(float(seed_std_xy[-1, 0]), 4), round(float(seed_std_xy[-1, 1]), 4)],
            "avg_gpu_sample_ms": round(dt_ms, 2),
        }
        moment_stats.append(stat)
        all_driven.append(driven)
        all_preds.append(preds)
        print(
            f"Moment {m_idx}: frames={len(frames)}, img_tok={img_tokens}/{tot_tokens}, "
            f"speed={speed_mps:.2f} m/s, goal=({obs.goal_m[0]:.1f}, {obs.goal_m[1]:.1f}) m | "
            f"seed0 ADE={stat['seed0_ade_m']:.2f}m FDE={stat['seed0_fde_m']:.2f}m | "
            f"4-seed FDE spread=±({seed_std_xy[-1,0]:.3f}, {seed_std_xy[-1,1]:.3f})m"
        )

    # Create 2x3 multi-moment visualization with flow-matching seed fan
    fig, axes = plt.subplots(2, 3, figsize=(15, 9.5), dpi=150)
    fig.patch.set_facecolor("#0f172a")
    for idx, ax in enumerate(axes.flat):
        ax.set_facecolor("#1e293b")
        driven = all_driven[idx]
        preds = all_preds[idx]
        obs = observations[idx]
        st = moment_stats[idx]

        ax.plot(driven[:, 1], driven[:, 0], "o-", color="#38bdf8", lw=2.2, ms=5, label="Driven (GPS)")
        for s_i, s in enumerate(seeds):
            alpha = 0.95 if s_i == 0 else 0.55
            lw = 2.0 if s_i == 0 else 1.2
            lbl = f"Pred (seed {s})" if s_i == 0 else ("Pred (seeds 1-3)" if s_i == 1 else None)
            ax.plot(preds[s_i, :, 1], preds[s_i, :, 0], "o--", color="#fb923c" if s_i == 0 else "#facc15", alpha=alpha, lw=lw, ms=3.5, label=lbl)
        ax.scatter(obs.goal_m[1], obs.goal_m[0], marker="*", s=150, color="#22c55e", zorder=5, label="Goal (+16 frames)")
        ax.scatter(0, 0, marker="^", s=90, color="#f8fafc", zorder=5, label="Ego (t=0)")
        ax.set_title(
            f"Moment {idx} | v≈{st['estimated_speed_mps']:.1f} m/s | ADE={st['seed0_ade_m']:.2f}m, FDE={st['seed0_fde_m']:.2f}m",
            color="#f8fafc",
            fontsize=10,
            fontweight="bold",
        )
        ax.set_xlabel("Left (m)", color="#cbd5e1", fontsize=9)
        ax.set_ylabel("Forward (m)", color="#cbd5e1", fontsize=9)
        ax.tick_params(colors="#e2e8f0", labelsize=8)
        ax.grid(color="#334155", linestyle="--", alpha=0.5)
        ax.set_aspect("equal", adjustable="datalim")
        ax.invert_xaxis()
        if idx == 0:
            ax.legend(facecolor="#0f172a", edgecolor="#475569", labelcolor="#e2e8f0", fontsize=7.5, loc="best")

    overall_ade = float(np.mean([s["seed0_ade_m"] for s in moment_stats]))
    overall_fde = float(np.mean([s["seed0_fde_m"] for s in moment_stats]))
    fig.suptitle(
        f"TartanDrive 2.0 Off-Road Open-Loop: 6 Moments × 4 Flow-Matching Seeds (BF16 + SDPA on B300)\n"
        f"Mean Seed-0 ADE = {overall_ade:.2f} m | Mean Seed-0 FDE (4.0 s) = {overall_fde:.2f} m",
        color="#f8fafc",
        fontsize=13,
        fontweight="bold",
    )
    plt.tight_layout(rect=[0, 0, 1, 0.93])
    out_plot = out_dir / "offroad_multimoment_analysis.png"
    fig.savefig(out_plot, facecolor=fig.get_facecolor(), dpi=150)
    plt.close(fig)
    print(f"Saved multi-moment plot to {out_plot}")

    return {
        "run_index": int(run),
        "total_runs": len(recording.runs),
        "longest_run_frames": int(len(recording.runs[run])),
        "usable_frames": int(len(usable)),
        "mean_seed0_ade_m": round(overall_ade, 3),
        "mean_seed0_fde_m": round(overall_fde, 3),
        "moments": moment_stats,
        "multimoment_plot": out_plot.name,
    }


def main() -> None:
    repo = Path.home() / "alpamayo_ws/alpamayo2-edge-robotics"
    out_dir = Path.home() / "alpamayo_results"
    out_dir.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault(
        "EDGE_ROBOTICS_MODEL",
        str(repo / ".work/Alpamayo2-Edge-Robotics"),
    )

    kernel_name = ensure_kernelspec()
    summary = {}
    summary["embodied_vqa"] = execute_and_export(
        repo / "notebooks/embodied_vqa.ipynb",
        out_dir,
        kernel_name,
        ["vqa_frame_1306.png", "vqa_frame_3049.png", "vqa_erqa_item6.png"],
    )
    summary["offroad_open_loop"] = execute_and_export(
        repo / "notebooks/offroad_open_loop.ipynb",
        out_dir,
        kernel_name,
        ["offroad_open_loop_trajectory.png"],
    )
    summary["diagnostics"] = run_deep_diagnostics(out_dir)

    (out_dir / "notebooks_summary.json").write_text(json.dumps(summary, indent=2))
    print(f"\nSaved notebook execution summary to {out_dir / 'notebooks_summary.json'}")


if __name__ == "__main__":
    main()
