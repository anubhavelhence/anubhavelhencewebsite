import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Clock, Sparkles } from "lucide-react";
import { AUTHOR_PROFILE } from "@/lib/b300-data";
import { MEDIA } from "@/lib/media";

export const metadata: Metadata = {
  title: "Research Monographs & Engineering Essays",
  description:
    "Long-form interactive engineering publications on Physical AI, GPU microarchitecture, robotics simulation, and systems design by Anubhav Elhence.",
};

export default function ArticlesIndexPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-8">
        <div className="font-mono text-xs font-bold uppercase tracking-widest text-teal-700">
          Editorial Archive · Google News Indexed
        </div>
        <h1 className="mt-2 font-serif text-4xl font-semibold text-slate-950">
          Research Monographs &amp; Interactive Experiments
        </h1>
        <p className="mt-3 max-w-2xl text-base text-slate-600">
          Every article is backed by real hardware telemetry, reproducible code, interactive WebGL labs, and first-principles mathematics.
        </p>
      </div>

      <div className="mt-10 grid gap-8">
        <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:shadow-lg">
          <div className="grid md:grid-cols-12">
            <div className="bg-[#FAF8F2] p-4 md:col-span-5">
              <img
                src={MEDIA.b300.closedLoopStoryboard}
                alt="Unitree G1 Closed Loop VLA Storyboard"
                className="h-full w-full rounded-2xl object-cover"
              />
            </div>
            <div className="flex flex-col justify-between p-7 md:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-800">
                    <Sparkles className="h-3 w-3" /> Flagship Monograph
                  </span>
                  <time dateTime="2026-12-06">Dec 6, 2026</time>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> 35 min read
                  </span>
                </div>
                <h2 className="mt-3 font-serif text-2xl font-semibold text-slate-950">
                  <Link
                    href="/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid"
                    className="hover:text-blue-700"
                  >
                    From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 &amp; Pascal Silicon
                  </Link>
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  8 chapters, 6 interactive WebGL &amp; Canvas labs, 10 handwritten sketchnotes, 2 real MuJoCo videos, live 10 Hz B300 power/VRAM telemetry, and a full GPU-powered repository sandbox.
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-xs font-medium text-slate-600">By {AUTHOR_PROFILE.name}</span>
                <Link
                  href="/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-blue-600 hover:underline"
                >
                  Read Monograph <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
