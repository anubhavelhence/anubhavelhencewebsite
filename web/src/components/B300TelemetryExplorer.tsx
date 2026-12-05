"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Flame, HardDrive } from "lucide-react";
import {
  API_URL,
  GPU_TRACE_PHASES,
  ROOFLINE_SCALING,
  SFT_VRAM_DATA,
} from "@/lib/b300-data";
import { MEDIA } from "@/lib/media";

interface TracePoint {
  t: number;
  gpu_util: number;
  mem_util: number;
  vram_gib: number;
  power_w: number;
}

const FALLBACK_TRACE: TracePoint[] = [
  { t: 0.0, gpu_util: 0, mem_util: 0, vram_gib: 0.03, power_w: 129 },
  { t: 2.3, gpu_util: 0, mem_util: 0, vram_gib: 0.03, power_w: 132 },
  { t: 4.5, gpu_util: 20, mem_util: 0, vram_gib: 5.4, power_w: 184 },
  { t: 7.8, gpu_util: 34, mem_util: 1, vram_gib: 6.0, power_w: 224 },
  { t: 9.2, gpu_util: 43, mem_util: 2, vram_gib: 6.0, power_w: 238 },
  { t: 10.6, gpu_util: 46, mem_util: 2, vram_gib: 6.0, power_w: 240 },
  { t: 13.0, gpu_util: 0, mem_util: 0, vram_gib: 0.8, power_w: 180 },
  { t: 21.5, gpu_util: 42, mem_util: 8, vram_gib: 61.0, power_w: 320 },
  { t: 24.0, gpu_util: 100, mem_util: 36, vram_gib: 80.5, power_w: 525 },
  { t: 26.5, gpu_util: 18, mem_util: 2, vram_gib: 12.0, power_w: 210 },
  { t: 31.5, gpu_util: 98, mem_util: 44, vram_gib: 127.0, power_w: 530 },
  { t: 33.0, gpu_util: 100, mem_util: 38, vram_gib: 128.5, power_w: 539 },
  { t: 35.5, gpu_util: 2, mem_util: 0, vram_gib: 0.8, power_w: 185 },
];

export function B300TelemetryExplorer() {
  const [tab, setTab] = useState<"trace" | "roofline" | "sft">("trace");
  const [trace, setTrace] = useState<TracePoint[]>(FALLBACK_TRACE);
  const [liveLoaded, setLiveLoaded] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/telemetry/gpu-trace`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.points?.length > 20) {
          // Downsample slightly if huge for snappy tooltips
          const pts = d.points.filter((_: TracePoint, i: number) => i % 2 === 0);
          setTrace(pts);
          setLiveLoaded(true);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="my-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-teal-600" />
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-800">
            Live Empirical B300 Telemetry Dashboard (sm_103 · 275 GB HBM3e)
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "trace", label: "10 Hz GPU & Power Trace", icon: Flame },
            { id: "roofline", label: "Roofline Scaling (BS=1..32)", icon: Activity },
            { id: "sft", label: "SFT VRAM Algebra (128.5 GiB)", icon: HardDrive },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as "trace" | "roofline" | "sft")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-slate-400"
                }`}
              >
                <Icon className="h-3 w-3" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5">
        {tab === "trace" && (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Real 10 Hz <code className="font-mono text-slate-800">nvidia-smi</code> waveform across Idle → BS=1 Infer → BS=16 Infer → Single-GPU SFT BS=4 &amp; BS=8
              </span>
              <span className="font-mono text-[11px] text-teal-700">
                {liveLoaded ? `${trace.length} live FastAPI samples` : "Embedded B300 summary trace"}
              </span>
            </div>

            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trace} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="t" unit="s" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" domain={[0, 110]} unit="%" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 600]} unit="W" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      border: "1px solid #334155",
                      borderRadius: "10px",
                      color: "#f8fafc",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="gpu_util"
                    name="GPU Compute Util (%)"
                    stroke="#2563eb"
                    fill="#3b82f6"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="vram_gib"
                    name="VRAM Used (GiB)"
                    stroke="#7c3aed"
                    dot={false}
                    strokeWidth={2}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="power_w"
                    name="Power Draw (W)"
                    stroke="#dc2626"
                    dot={false}
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {GPU_TRACE_PHASES.slice(2, 5).map((ph) => (
                <div key={ph.phase} className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs">
                  <div className="font-bold text-slate-900">{ph.phase}</div>
                  <div className="mt-1 text-slate-600">
                    GPU: <strong className="text-blue-700">{ph.gpuMean}%</strong> avg / <strong>{ph.gpuMax}%</strong> peak
                  </div>
                  <div className="text-slate-600">
                    VRAM: <strong className="text-purple-700">{ph.vramGib} GiB</strong> · Power:{" "}
                    <strong className="text-rose-700">{ph.powerMax} W</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "roofline" && (
          <div>
            <p className="mb-3 text-xs text-slate-600">
              Empirical B300 scaling across <code className="font-mono">BS=1..32</code> in <code className="font-mono">BF16 + SDPA</code> (4× 720p RGB = 1,123 tokens/sample). Notice why throughput plateaus at <strong>15.21 samp/s (2.91×)</strong> instead of 32×: at BS=1 the 199M Action Expert consumes <strong>85% of runtime (156.1 ms)</strong> across 280 tiny ODE layers; at BS=8–32, <code className="font-mono">_sdpa_attention</code> loops serially in Python!
            </p>
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={ROOFLINE_SCALING} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="bs" tickFormatter={(v) => `BS=${v}`} tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="left" unit=" s/s" tick={{ fontSize: 11 }} />
                  <YAxis yAxisId="right" orientation="right" unit=" ms" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar yAxisId="left" dataKey="samplesPerSec" name="Throughput (samples/sec)" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="msPerSample" name="Latency per Sample (ms)" stroke="#dc2626" strokeWidth={2.5} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === "sft" && (
          <div>
            <p className="mb-3 text-xs text-slate-600">
              Exact single-GPU SFT memory reconciliation (FP32 master weights + BF16 autocast + fused AdamW, no gradient checkpointing). At <strong>BS=4</strong>, peak VRAM hits <strong>78.80 GiB</strong>—leaving virtually zero headroom on an 80 GB H100 (proving why NVIDIA requires DeepSpeed ZeRO-2 across 8× H100s!). On our 275 GB B300, even unsharded <strong>BS=8 (128.5 GiB)</strong> uses under 48% of VRAM!
            </p>
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SFT_VRAM_DATA} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis unit=" GiB" tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <ReferenceLine y={80} stroke="#dc2626" strokeDasharray="5 5" label={{ value: "80 GB H100 Limit", fill: "#dc2626", fontSize: 11 }} />
                  <Bar dataKey="bs4" name="Single-GPU SFT BS=4 (77.3 GiB total)" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="bs8" name="Single-GPU SFT BS=8 (126.9 GiB total)" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>Full high-res telemetry render captured directly from B300:</span>
          <a
            href={
              tab === "trace"
                ? MEDIA.b300.gpuTrace
                : tab === "roofline"
                ? MEDIA.b300.rooflineScaling
                : MEDIA.b300.sftVramBreakdown
            }
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono font-semibold text-blue-600 hover:underline"
          >
            Open Full-Resolution PNG ↗
          </a>
        </div>
      </div>
    </div>
  );
}
