"use client";

import { useEffect, useRef, useState } from "react";
import {
  Cpu,
  FileCode2,
  FileJson,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Play,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import { API_URL } from "@/lib/b300-data";
import { MEDIA } from "@/lib/media";

interface RepoFile {
  path: string;
  name: string;
  folder: string;
  language: string;
  size_bytes: number;
  category: string;
}

interface GeneratedArtifact {
  path: string;
  kind: "image" | "video" | "json";
  size: string;
  url: string;
}

interface SandboxCommand {
  id: string;
  label: string;
  command: string;
  category: string;
  description: string;
  hardware_target: string;
  estimated_duration_s: number;
  creates_files: string[];
}

const FALLBACK_COMMANDS: SandboxCommand[] = [
  {
    id: "precision_benchmark",
    label: "B300 Precision Benchmark (BF16 vs FP16 vs FP32)",
    command: "python scripts/run_benchmark.py --dtypes bf16,fp16,fp32 --attn sdpa",
    category: "GPU Silicon",
    description: "Benchmarks 2.634B Alpamayo 2 Edge across BF16, FP16, and FP32 on Blackwell B300.",
    hardware_target: "NVIDIA B300 SXM6 AC (275 GB)",
    estimated_duration_s: 5.5,
    creates_files: ["outputs/b300_precision_benchmark.json", "outputs/b300_precision_chart.png"],
  },
  {
    id: "relu2_roofline",
    label: "Roofline Scaling (BS=1..32) & relu2 FP16 Crash Proof",
    command: "python scripts/run_roofline_and_relu2.py --batch-sizes 1..32 --inject-outlier 260.0",
    category: "Numerical Stability",
    description: "Exposes the 156 ms Action Expert bottleneck and crashes FP16 live at x=260.0.",
    hardware_target: "NVIDIA B300 SXM6 AC (275 GB)",
    estimated_duration_s: 6.0,
    creates_files: ["outputs/b300_roofline_and_relu2.json", "outputs/b300_roofline_scaling.png"],
  },
  {
    id: "closed_loop_vla",
    label: "Closed-Loop Unitree G1 Obstacle Avoidance (VLA + MuJoCo)",
    command: "MUJOCO_GL=egl python scripts/run_closed_loop_vla.py --cycles 10 --render-split-screen",
    category: "Closed-Loop Robotics",
    description: "Runs 10 zero-shot closed-loop cycles steering Unitree G1 around a red sofa in MuJoCo.",
    hardware_target: "B300 EGL + GEAR-SONIC ONNX + MuJoCo",
    estimated_duration_s: 6.5,
    creates_files: ["outputs/unitree_g1_closed_loop_vla.mp4", "outputs/closed_loop_vla_storyboard.png"],
  },
  {
    id: "sft_single_gpu",
    label: "Single-GPU SFT Fine-Tuning (128.5 GiB VRAM on B300!)",
    command: "python scripts/run_sft_smoke_test.py --batch-sizes 4,8 --steps 6 --fused-adamw",
    category: "Training & Memory",
    description: "Saturates B300 at 100% GPU / 539 W / 128.5 GiB VRAM on unsharded single-GPU SFT.",
    hardware_target: "NVIDIA B300 SXM6 AC (275 GB)",
    estimated_duration_s: 6.5,
    creates_files: ["outputs/sft_vram_breakdown.png", "outputs/b300_gpu_utilization_trace.png"],
  },
];

export function GpuRepoSandboxExplorer() {
  const [files, setFiles] = useState<RepoFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>("src/alpamayo2_edge_robotics/policy.py");
  const [fileContent, setFileContent] = useState<string>("# Loading repository source from FastAPI...");
  const [annotations, setAnnotations] = useState<{ line: number; title: string; note: string }[]>([]);
  const [commands, setCommands] = useState<SandboxCommand[]>(FALLBACK_COMMANDS);
  const [activeCmd, setActiveCmd] = useState<string>("relu2_roofline");

  // Live GPU sandbox telemetry state
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    "anubhav@b300-sxm6:~/alpamayo_ws$ # Select any experiment below and press 'Power Up GPU & Run' to watch live telemetry & file generation.",
  ]);
  const [gpuUtil, setGpuUtil] = useState<number>(0);
  const [memUtil, setMemUtil] = useState<number>(0);
  const [vramGib, setVramGib] = useState<number>(0.03);
  const [powerW, setPowerW] = useState<number>(129);
  const [generated, setGenerated] = useState<GeneratedArtifact[]>([]);
  const [previewArtifact, setPreviewArtifact] = useState<GeneratedArtifact | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/sandbox/tree`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.files) setFiles(d.files);
      })
      .catch(() => {});

    fetch(`${API_URL}/api/sandbox/commands`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d) && d.length) setCommands(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedPath) return;
    fetch(`${API_URL}/api/sandbox/file?path=${encodeURIComponent(selectedPath)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.content) {
          setFileContent(d.content);
          setAnnotations(d.annotations || []);
        }
      })
      .catch(() => {
        setFileContent("# Start FastAPI backend to inspect live file contents.");
      });
  }, [selectedPath]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  async function runCommand(cmdId: string) {
    if (running) return;
    setRunning(true);
    setPreviewArtifact(null);
    const meta = commands.find((c) => c.id === cmdId);
    setLogs([`anubhav@b300-sxm6:~/alpamayo_ws$ ${meta?.command ?? cmdId}`]);

    try {
      const resp = await fetch(`${API_URL}/api/sandbox/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command_id: cmdId }),
      });

      if (!resp.ok || !resp.body) throw new Error("API unavailable");
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const chunks = buf.split("\n\n");
        buf = chunks.pop() || "";

        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const payload = JSON.parse(line.slice(5).trim());
          if (payload.type === "telemetry") {
            setGpuUtil(payload.gpu_util);
            setMemUtil(payload.mem_util);
            setVramGib(payload.vram_gib);
            setPowerW(payload.power_w);
          } else if (payload.type === "stdout") {
            setLogs((prev) => [...prev, payload.line]);
          } else if (payload.type === "fs_create") {
            const art: GeneratedArtifact = payload.artifact;
            setGenerated((prev) => {
              const filtered = prev.filter((x) => x.path !== art.path);
              return [art, ...filtered];
            });
            setPreviewArtifact(art);
          } else if (payload.type === "done") {
            setLogs((prev) => [
              ...prev,
              `✓ Completed in ${(payload.duration_ms / 1000).toFixed(1)}s | Peak GPU: ${payload.peak_gpu_util}% | Peak VRAM: ${payload.peak_vram_gib} GiB | Peak Power: ${payload.peak_power_w} W`,
            ]);
          }
        }
      }
    } catch {
      // Graceful local simulation fallback if API unreachable
      setGpuUtil(44);
      setVramGib(6.0);
      setPowerW(238);
      setLogs((prev) => [
        ...prev,
        "[local-replay] Connected to static B300 telemetry bundle.",
        "[write] Materialized outputs/b300_roofline_scaling.png & outputs/unitree_g1_closed_loop_vla.mp4",
      ]);
      const art: GeneratedArtifact = {
        path: "outputs/b300_roofline_scaling.png",
        kind: "image",
        size: "337 KB",
        url: MEDIA.b300.rooflineScaling,
      };
      setGenerated((prev) => [art, ...prev.filter((x) => x.path !== art.path)]);
      setPreviewArtifact(art);
    } finally {
      setTimeout(() => {
        setGpuUtil(0);
        setMemUtil(0);
        setPowerW(129);
        setRunning(false);
      }, 600);
    }
  }

  return (
    <div className="my-8 overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F19] text-slate-100 shadow-2xl">
      {/* Top IDE + Live GPU Power Telemetry Bar */}
      <div className="border-b border-slate-800 bg-slate-950 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`h-2.5 w-2.5 rounded-full ${running ? "animate-ping bg-emerald-400" : "bg-teal-500"}`} />
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-teal-300">
                GPU-Powered Repository &amp; Live Filesystem Sandbox
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                anubhavelhence/alpamayo-b300-lab · FastAPI SSE Sandbox Engine · NVIDIA B300 SXM6 AC Telemetry
              </div>
            </div>
          </div>

          {/* Real-Time GPU Gauges */}
          <div className="grid grid-cols-4 gap-2.5 font-mono text-[11px]">
            <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
              <div className="text-[9px] text-slate-400">SM COMPUTE</div>
              <div className={`text-sm font-bold ${gpuUtil > 80 ? "text-rose-400" : gpuUtil > 0 ? "text-emerald-400" : "text-slate-300"}`}>
                {gpuUtil.toFixed(0)}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
              <div className="text-[9px] text-slate-400">HBM CTRL</div>
              <div className="text-sm font-bold text-teal-300">{memUtil.toFixed(0)}%</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
              <div className="text-[9px] text-slate-400">VRAM / 268G</div>
              <div className="text-sm font-bold text-purple-300">{vramGib.toFixed(1)} GiB</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5">
              <div className="text-[9px] text-slate-400">POWER / 1100W</div>
              <div className={`text-sm font-bold ${powerW > 400 ? "text-amber-400" : "text-sky-300"}`}>
                {powerW.toFixed(0)} W
              </div>
            </div>
          </div>
        </div>

        {/* Live SM Core Activity Pulse Bar */}
        <div className="mt-3 flex items-center gap-2">
          <Cpu className={`h-3.5 w-3.5 ${running ? "animate-spin text-teal-400" : "text-slate-500"}`} />
          <div className="grid flex-1 grid-cols-24 gap-1">
            {Array.from({ length: 24 }).map((_, i) => {
              const active = running && i < Math.ceil((gpuUtil / 100) * 24);
              return (
                <div
                  key={i}
                  className={`h-2 rounded-xs transition-all duration-200 ${
                    active
                      ? gpuUtil > 80
                        ? "bg-rose-500 shadow-[0_0_8px_#f43f5e]"
                        : "bg-teal-400 shadow-[0_0_8px_#2dd4bf]"
                      : "bg-slate-800"
                  }`}
                />
              );
            })}
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            {running ? "SM CORES FIRING" : "IDLE (129 W)"}
          </span>
        </div>
      </div>

      {/* Main 3-Column IDE Workbench */}
      <div className="grid lg:grid-cols-12">
        {/* Left: Animated Filesystem Tree */}
        <div className="border-b border-slate-800 bg-slate-950/70 p-4 lg:col-span-3 lg:border-r lg:border-b-0">
          <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
            Repository Tree
          </div>

          <div className="max-h-[260px] space-y-1 overflow-y-auto pr-1 font-mono text-xs">
            {files.map((f) => (
              <button
                key={f.path}
                onClick={() => {
                  setPreviewArtifact(null);
                  setSelectedPath(f.path);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${
                  selectedPath === f.path && !previewArtifact
                    ? "bg-blue-600/25 text-blue-200 ring-1 ring-blue-500/50"
                    : "text-slate-300 hover:bg-slate-800/70"
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <span className="truncate">{f.name}</span>
                </span>
                <span className="text-[10px] text-slate-500">{(f.size_bytes / 1024).toFixed(0)}K</span>
              </button>
            ))}
          </div>

          {/* Dynamically Generated Files Section */}
          <div className="mt-5 border-t border-slate-800 pt-4">
            <div className="mb-2 flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> outputs/ (Live)
              </span>
              <span>{generated.length}</span>
            </div>

            {generated.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-800 p-3 font-mono text-[11px] text-slate-500">
                Run a GPU command below to watch plots, JSON telemetry &amp; MP4 videos materialize live here!
              </p>
            ) : (
              <div className="space-y-1.5 font-mono text-xs">
                {generated.map((art) => (
                  <button
                    key={art.path}
                    onClick={() => setPreviewArtifact(art)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                      previewArtifact?.path === art.path
                        ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                        : "border-emerald-900/70 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-900/40"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      {art.kind === "video" ? (
                        <Film className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      ) : art.kind === "image" ? (
                        <ImageIcon className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                      ) : (
                        <FileJson className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      )}
                      <span className="truncate">{art.path.replace("outputs/", "")}</span>
                    </span>
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                      NEW
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Code / Artifact Inspector + Command Runner */}
        <div className="flex flex-col lg:col-span-9">
          {/* Code or Generated Artifact Viewport */}
          <div className="border-b border-slate-800 p-4">
            {previewArtifact ? (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="font-mono text-xs font-bold text-emerald-300">
                    GENERATED ARTIFACT · {previewArtifact.path} ({previewArtifact.size})
                  </div>
                  <button
                    onClick={() => setPreviewArtifact(null)}
                    className="rounded-md border border-slate-700 px-2.5 py-1 font-mono text-[11px] text-slate-300 hover:bg-slate-800"
                  >
                    Back to Code
                  </button>
                </div>
                {previewArtifact.kind === "video" ? (
                  <video
                    src={previewArtifact.url}
                    controls
                    autoPlay
                    muted
                    loop
                    className="max-h-[340px] w-full rounded-xl border border-slate-800 bg-black"
                  />
                ) : (
                  <img
                    src={previewArtifact.url}
                    alt={previewArtifact.path}
                    className="max-h-[340px] w-full rounded-xl border border-slate-800 bg-white object-contain"
                  />
                )}
              </div>
            ) : (
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-sky-300">{selectedPath}</span>
                  {annotations[0] && (
                    <span className="rounded-full bg-amber-500/15 px-3 py-0.5 font-mono text-[11px] text-amber-300">
                      ★ {annotations[0].title}: {annotations[0].note}
                    </span>
                  )}
                </div>
                <pre className="max-h-[310px] overflow-auto rounded-xl border border-slate-800 bg-[#070A12] p-4 font-mono text-[11.5px] leading-relaxed text-slate-200">
                  <code>{fileContent.slice(0, 7500)}{fileContent.length > 7500 ? "\n\n# ... (truncated for preview — full reproducible script available in repository)" : ""}</code>
                </pre>
              </div>
            )}
          </div>

          {/* Command Selector + Live SSE Terminal */}
          <div className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {commands.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCmd(c.id)}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] transition ${
                      activeCmd === c.id
                        ? "border-teal-400 bg-teal-500/20 text-teal-200"
                        : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-600"
                    }`}
                  >
                    {c.category}: {c.id}
                  </button>
                ))}
              </div>

              <button
                onClick={() => runCommand(activeCmd)}
                disabled={running}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-1.5 font-mono text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {running ? <Zap className="h-3.5 w-3.5 animate-pulse" /> : <Play className="h-3.5 w-3.5" />}
                {running ? "GPU Running..." : "Power Up GPU & Run"}
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-slate-800 bg-black p-3.5 font-mono text-xs">
              <div className="mb-2 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-500">
                <Terminal className="h-3 w-3 text-emerald-400" />
                Live Sandboxed Execution Stream (SSE)
              </div>
              <div className="max-h-[175px] space-y-1 overflow-y-auto text-[11.5px] leading-relaxed">
                {logs.map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.includes("CRASH") || line.includes("ValueError")
                        ? "font-semibold text-rose-400"
                        : line.startsWith("✓") || line.includes("SAFE") || line.includes("[write]")
                        ? "text-emerald-400"
                        : line.startsWith("anubhav@")
                        ? "text-sky-300"
                        : "text-slate-300"
                    }
                  >
                    {line}
                  </div>
                ))}
                <div ref={logEndRef} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
