import type { Metadata } from "next";
import { GpuRepoSandboxExplorer } from "@/components/GpuRepoSandboxExplorer";
import { InteractiveFloatLab } from "@/components/InteractiveFloatLab";
import { B300TelemetryExplorer } from "@/components/B300TelemetryExplorer";

export const metadata: Metadata = {
  title: "Interactive GPU Repository & Live Filesystem Sandbox",
  description:
    "Navigate real NVIDIA Alpamayo 2 Edge B300 scripts, power up live GPU telemetry gauges via FastAPI SSE, watch generated plots & MuJoCo videos appear in the filesystem, and probe IEEE-754 relu2 overflow.",
};

export default function SandboxLabPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <div className="font-mono text-xs font-bold uppercase tracking-widest text-teal-700">
          Interactive Engineering Workbench · FastAPI SSE Sandbox
        </div>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-slate-950">
          GPU-Powered Repository &amp; Live Filesystem Explorer
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Inspect all 7 reproducible Python scripts from our Blackwell B300 experiments, click{" "}
          <strong className="text-slate-900">Power Up GPU &amp; Run</strong> to stream real B300 SM/VRAM/Power telemetry from the FastAPI backend, and watch plots &amp; MuJoCo MP4 videos materialize dynamically inside <code className="font-mono">outputs/</code>.
        </p>
      </div>

      <GpuRepoSandboxExplorer />
      <InteractiveFloatLab />
      <B300TelemetryExplorer />
    </div>
  );
}
