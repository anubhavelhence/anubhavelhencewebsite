"use client";

import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Sparkles } from "lucide-react";

interface Trajectory {
  side: -1 | 1;
  noise: { x: number; y: number }[];
  target: { x: number; y: number }[];
  color: string;
}

function makeTrajectories(count: number, obstacleY: number): Trajectory[] {
  const list: Trajectory[] = [];
  for (let i = 0; i < count; i++) {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const jitter = (Math.random() - 0.5) * 24;
    const noise: { x: number; y: number }[] = [];
    const target: { x: number; y: number }[] = [];
    for (let k = 0; k < 9; k++) {
      const s = k / 8;
      // Noise x_0 ~ N(0, I) clustered around center
      noise.push({
        x: 340 + (Math.random() - 0.5) * 180,
        y: 190 + (Math.random() - 0.5) * 180,
      });
      // Clean curved trajectory skirting around obstacle cleanly
      const x = 95 + s * 510;
      const arch = Math.sin(s * Math.PI) * (112 + jitter) * side;
      const y = obstacleY + arch;
      target.push({ x, y });
    }
    list.push({
      side,
      noise,
      target,
      color: side === -1 ? "rgba(13, 148, 136, 0.72)" : "rgba(37, 99, 235, 0.72)",
    });
  }
  return list;
}

export function FlowMatchingCanvasLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [eulerT, setEulerT] = useState<number>(1.0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [showMse, setShowMse] = useState<boolean>(true);
  const [trajs, setTrajs] = useState<Trajectory[]>(() => makeTrajectories(22, 190));

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let t = 0;
    const step = () => {
      t += 0.014;
      if (t >= 1) {
        setEulerT(1);
        setPlaying(false);
        return;
      }
      setEulerT(t);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 700;
    const H = 380;
    ctx.clearRect(0, 0, W, H);

    // Warm drafting grid background
    ctx.fillStyle = "#0B0F19";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.09)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 28) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Room walls
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 26, W - 60, H - 52);

    // Emerald goal rug on right
    ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.fillRect(578, 145, 58, 90);
    ctx.strokeRect(578, 145, 58, 90);
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "bold 11px monospace";
    ctx.fillText("GOAL RUG", 579, 136);

    // Red sofa obstacle in center
    ctx.fillStyle = "rgba(220, 38, 38, 0.85)";
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(310, 142, 76, 96, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px monospace";
    ctx.fillText("RED SOFA", 319, 194);

    // Robot start marker on left
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(95, 190, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b0f19";
    ctx.font = "bold 10px monospace";
    ctx.fillText("G1", 88, 194);

    // Draw Flow-Matching trajectories interpolated smoothly from x_0 (noise) -> x_1 (clean)
    const ease = eulerT * eulerT * (3 - 2 * eulerT);
    trajs.forEach((tr) => {
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      tr.target.forEach((pt, idx) => {
        const nx = tr.noise[idx].x;
        const ny = tr.noise[idx].y;
        const cx = nx + (pt.x - nx) * ease;
        const cy = ny + (pt.y - ny) * ease;
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();

      // Waypoint dots
      tr.target.forEach((pt, idx) => {
        if (idx === 0) return;
        const nx = tr.noise[idx].x;
        const ny = tr.noise[idx].y;
        const cx = nx + (pt.x - nx) * ease;
        const cy = ny + (pt.y - ny) * ease;
        ctx.fillStyle = tr.side === -1 ? "#2dd4bf" : "#60a5fa";
        ctx.beginPath();
        ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Draw Naive MSE Regression Mode Average (straight crash into sofa!)
    if (showMse) {
      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(109, 190);
      ctx.lineTo(312, 190);
      ctx.stroke();
      ctx.restore();

      // Crash burst
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 12px monospace";
      ctx.fillText("✕ MSE AVERAGE CRASHES!", 136, 178);
    }

    // HUD corner
    const stepNum = Math.round(eulerT * 10);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(42, 36, 260, 28);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "11px monospace";
    ctx.fillText(`Euler ODE Step k = ${stepNum}/10  (t = ${eulerT.toFixed(2)})`, 52, 54);
  }, [eulerT, showMse, trajs]);

  return (
    <div className="my-8 overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F19] text-slate-100 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-teal-400" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-300">
            Interactive Lab · Flow-Matching ODE (10 Euler Steps) vs. Naive MSE Regression
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setTrajs(makeTrajectories(22, 190));
              setEulerT(0);
              setPlaying(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-teal-500 px-3.5 py-1 font-mono text-xs font-bold text-slate-950 transition hover:bg-teal-400"
          >
            <Play className="h-3 w-3" /> Sample Noise &amp; Integrate ODE
          </button>
          <button
            onClick={() => setShowMse((s) => !s)}
            className={`rounded-full border px-3 py-1 font-mono text-xs transition ${
              showMse
                ? "border-rose-500 bg-rose-500/20 text-rose-300"
                : "border-slate-700 text-slate-400"
            }`}
          >
            {showMse ? "Hide MSE Crash" : "Show MSE Crash"}
          </button>
          <button
            onClick={() => {
              setPlaying(false);
              setEulerT(0);
            }}
            className="rounded-full border border-slate-700 p-1.5 text-slate-400 hover:text-white"
            title="Reset to t=0 Gaussian noise"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="p-4">
        <canvas
          ref={canvasRef}
          width={700}
          height={380}
          className="mx-auto w-full max-w-[760px] rounded-xl border border-slate-800"
        />

        <div className="mx-auto mt-4 flex max-w-[760px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="font-mono text-xs text-slate-300">
            Scrub Flow Time <strong className="text-teal-300">t = {eulerT.toFixed(2)}</strong>{" "}
            (t=0 pure noise → t=1 clean multi-modal paths)
          </label>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={eulerT}
            onChange={(e) => {
              setPlaying(false);
              setEulerT(parseFloat(e.target.value));
            }}
            className="w-full max-w-xs accent-teal-400"
          />
        </div>
      </div>
    </div>
  );
}
