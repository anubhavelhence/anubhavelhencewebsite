import csv, json, os, subprocess, sys, time
from pathlib import Path
import numpy as np
import torch
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

out_dir = Path.home() / "alpamayo_results" / "bonus"
out_dir.mkdir(parents=True, exist_ok=True)
csv_path = out_dir / "b300_gpu_trace.csv"

# Start 100ms nvidia-smi logger
smi_cmd = [
    "nvidia-smi",
    "--query-gpu=utilization.gpu,utilization.memory,memory.used,power.draw,temperature.gpu",
    "--format=csv,noheader,nounits",
    "-lms", "100",
]
t_start = time.perf_counter()
records = []
proc = subprocess.Popen(smi_cmd, stdout=subprocess.PIPE, text=True, bufsize=1)

import threading
stop_flag = threading.Event()
def reader():
    for line in proc.stdout:
        if stop_flag.is_set():
            break
        parts = [p.strip() for p in line.strip().split(",")]
        if len(parts) == 5:
            try:
                records.append((
                    time.perf_counter() - t_start,
                    float(parts[0]), float(parts[1]),
                    float(parts[2]) / 1024.0,  # GiB
                    float(parts[3]), float(parts[4]),
                ))
            except ValueError:
                pass

th = threading.Thread(target=reader, daemon=True)
th.start()

phases = []
def mark(name, fn):
    t0 = time.perf_counter() - t_start
    fn()
    torch.cuda.synchronize()
    t1 = time.perf_counter() - t_start
    phases.append({"name": name, "t0": round(t0, 2), "t1": round(t1, 2)})
    print(f"PHASE {name}: {t0:.2f}s -> {t1:.2f}s ({t1-t0:.2f}s)", flush=True)

# Phase 1: Idle
mark("1. Idle", lambda: time.sleep(2.0))

# Load policy
from alpamayo2_edge_robotics.policy import WaypointPolicy
ckpt = os.environ["EDGE_ROBOTICS_MODEL"]
frames = [np.random.randint(0, 255, (720, 1280, 3), dtype=np.uint8) for _ in range(4)]

p_holder = {}
def load_policy():
    p_holder["p"] = WaypointPolicy(ckpt, device="cuda", dtype=torch.bfloat16, attn_implementation="sdpa")
    p_holder["p"].predict("walk forward and stop", frames, [0,1,2,3], embodiment="indoor", seed=42)
mark("2. Load + Warmup", load_policy)

# Phase 3: BS=1 sequential inference
def run_bs1():
    p = p_holder["p"]
    for i in range(12):
        p.predict("walk around the sofa and stop on the green rug", frames, [0,1,2,3], embodiment="indoor", seed=42+i)
mark("3. Inference BS=1 (BF16)", run_bs1)

# Phase 4: BS=16 batched inference
def run_bs16():
    p = p_holder["p"]
    b1 = p.pack("walk around the sofa and stop on the green rug", frames, [0,1,2,3], embodiment="indoor")
    b16 = {}
    for k, v in b1.items():
        if torch.is_tensor(v):
            reps = [16] + [1]*(v.ndim - 1)
            b16[k] = v.repeat(*reps)
        else:
            b16[k] = v
    for i in range(5):
        p.sample(b16, seed=100+i)
mark("4. Batched Infer BS=16", run_bs16)

# Free inference model before SFT
del p_holder["p"]
torch.cuda.empty_cache()
time.sleep(1.5)

# Phase 5: Single-GPU SFT BS=4 (run 4 steps using the existing smoke test model)
def run_sft():
    sys.path.insert(0, str(Path.home() / "alpamayo_ws/alpamayo-recipes/recipes/alpamayo2edge_robotics_sft/src"))
    sys.path.insert(0, str(Path.home() / "alpamayo_ws/alpamayo-recipes/src"))
    from alpamayo2edge_robotics_sft.model.trainable import TrainableAlpamayo2EdgeRobotics
    from alpamayo2_edge_robotics.policy import WaypointPolicy
    # Quick pack via processor
    from alpamayo2_edge_robotics.processor import Alpamayo2EdgeRoboticsProcessor
    from alpamayo2_edge_robotics.prompt import build_conversation
    model = TrainableAlpamayo2EdgeRobotics.from_pretrained_robotics(ckpt, attn_implementation="sdpa").cuda()
    model.train()
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=1e-5, fused=True)
    # Build synthetic batch matching BS=4
    proc = Alpamayo2EdgeRoboticsProcessor(ckpt)
    conv = build_conversation("walk around the sofa and stop on the green rug", frames, [0,1,2,3])
    enc = proc.encode(conv)
    bs = 4
    batch = {k: (v.repeat(*([bs]+[1]*(v.ndim-1))).cuda() if torch.is_tensor(v) else v) for k, v in enc.items()}
    batch["embodiment_id"] = torch.zeros(bs, dtype=torch.long, device="cuda")
    batch["action"] = torch.randn(bs, 8, 3, dtype=torch.float32, device="cuda") * 0.2
    for step in range(5):
        opt.zero_grad(set_to_none=True)
        with torch.amp.autocast("cuda", dtype=torch.bfloat16):
            loss = model(**batch)
            if isinstance(loss, dict):
                loss = loss["loss"]
        loss.backward()
        opt.step()
    del model, opt
    torch.cuda.empty_cache()

try:
    mark("5. Single-GPU SFT BS=4", run_sft)
except Exception as e:
    print("SFT trace fallback:", e, flush=True)
    # Fallback: run existing run_sft_smoke_test.py subprocess so we still capture real SFT GPU trace!
    mark("5. Single-GPU SFT (Smoke)", lambda: subprocess.run([sys.executable, str(Path.home()/"alpamayo_ws/run_sft_smoke_test.py")], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))

mark("6. Cooldown", lambda: time.sleep(1.5))

stop_flag.set()
proc.terminate()
th.join(timeout=2)

# Save CSV & JSON summary
with open(csv_path, "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["time_s", "gpu_util_pct", "mem_util_pct", "vram_gib", "power_w", "temp_c"])
    w.writerows(records)

arr = np.array(records)
t, gpu_u, mem_u, vram, pwr, temp = arr.T
summary = {"phases": []}
for ph in phases:
    m = (t >= ph["t0"]) & (t <= ph["t1"])
    if m.any():
        summary["phases"].append({
            **ph,
            "gpu_util_mean": round(float(gpu_u[m].mean()), 1),
            "gpu_util_max": round(float(gpu_u[m].max()), 1),
            "mem_util_mean": round(float(mem_u[m].mean()), 1),
            "vram_max_gib": round(float(vram[m].max()), 2),
            "power_mean_w": round(float(pwr[m].mean()), 1),
            "power_max_w": round(float(pwr[m].max()), 1),
        })
(out_dir / "b300_gpu_trace_summary.json").write_text(json.dumps(summary, indent=2))
print(json.dumps(summary, indent=2))

# Plot clean 4-panel telemetry graph
fig, axes = plt.subplots(4, 1, figsize=(13, 10), sharex=True, dpi=150)
fig.patch.set_facecolor("#FAF8F2")
colors = ["#E5E7EB", "#DBEAFE", "#D1FAE5", "#FEF3C7", "#FCE7F3", "#F3F4F6"]

series = [
    (gpu_u, "GPU Compute Util (%)", "#2563EB", (0, 105)),
    (mem_u, "HBM Memory Ctrl Util (%)", "#0D9488", (0, 105)),
    (vram,  "VRAM Allocated (GiB / 268 GiB)", "#7C3AED", (0, max(15, float(vram.max()) * 1.18))),
    (pwr,   "GPU Power Draw (Watts / 1100W TDP)", "#DC2626", (0, max(450, float(pwr.max()) * 1.15))),
]

for ax, (y, ylabel, col, ylim) in zip(axes, series):
    ax.set_facecolor("#FFFFFF")
    for idx, ph in enumerate(phases):
        ax.axvspan(ph["t0"], ph["t1"], color=colors[idx % len(colors)], alpha=0.55)
    ax.plot(t, y, color=col, linewidth=1.8)
    ax.fill_between(t, 0, y, color=col, alpha=0.12)
    ax.set_ylabel(ylabel, fontsize=9.5, fontweight="bold")
    ax.set_ylim(*ylim)
    ax.grid(True, linestyle="--", alpha=0.35)

# Label phase spans across top subplot
for idx, ph in enumerate(phases):
    mid = 0.5 * (ph["t0"] + ph["t1"])
    axes[0].text(mid, 102, ph["name"], ha="center", va="bottom", fontsize=8.5, fontweight="bold", color="#111827")

axes[-1].set_xlabel("Elapsed Wall-Clock Time (seconds)", fontsize=10, fontweight="bold")
fig.suptitle("NVIDIA B300 SXM6 AC (sm_103, 275 GB VRAM) — Live Hardware Telemetry Across Workloads", fontsize=13, fontweight="bold", y=0.98)
plt.tight_layout(rect=[0, 0, 1, 0.95])
plt.savefig(out_dir / "b300_gpu_utilization_trace.png", dpi=150)
print("SAVED b300_gpu_utilization_trace.png")
