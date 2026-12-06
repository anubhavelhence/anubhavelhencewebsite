import Link from "next/link";
import { ArrowRight, BookOpen, Cpu, FileText, FlaskConical, Play, Terminal } from "lucide-react";
import { AUTHOR_PROFILE } from "@/lib/b300-data";
import { MEDIA } from "@/lib/media";
import { AuthorBioCard, NewsletterBox } from "@/components/AuthorBioCard";

export default function HomePage() {
  return (
    <div>
      {/* Editorial Hero with Floating Transparent Cutout Hardware Composition */}
      <section className="dot-grid-bg relative overflow-hidden border-b border-slate-200/80">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50/90 px-3.5 py-1 font-mono text-xs font-semibold text-teal-800">
              <span className="h-2 w-2 rounded-full bg-teal-500" />
              Physical AI · GPU Microarchitecture · Robotics Systems
            </div>

            <h1 className="mt-5 font-serif text-4xl font-semibold leading-[1.1] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
              Engineering from{" "}
              <span className="bg-gradient-to-r from-blue-700 via-teal-600 to-emerald-600 bg-clip-text text-transparent">
                Silicon Bits
              </span>{" "}
              to Walking Humanoids.
            </h1>

            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
              I&apos;m <strong className="text-slate-900">{AUTHOR_PROFILE.name}</strong> — Software Engineer at{" "}
              <strong className="text-slate-900">Google</strong> in the{" "}
              <strong className="text-slate-900">Data Center &amp; Infrastructure (PIE)</strong> team, building
              scalable infrastructure orchestration and agentic AI workflows. Previously an{" "}
              <strong className="text-slate-900">AMD</strong> DPU/RTL Design Engineer and{" "}
              <strong className="text-slate-900">BITS Pilani</strong> Ph.D. researcher, I publish interactive WebGL
              hardware explainers, empirical Blackwell B300 &amp; FPGA benchmarks, and reproducible robotics experiments.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid"
                className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-800"
              >
                <BookOpen className="h-4 w-4 text-teal-400" />
                Read Flagship Monograph (35 min)
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                href="/lab"
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-900 shadow-xs transition hover:border-slate-900"
              >
                <Terminal className="h-4 w-4 text-blue-600" />
                Launch GPU Repo Sandbox
              </Link>

              <a
                href={AUTHOR_PROFILE.cvUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-teal-300 bg-teal-50/80 px-5 py-3 text-sm font-semibold text-teal-900 shadow-xs transition hover:border-teal-600 hover:bg-teal-100/80"
              >
                <FileText className="h-4 w-4 text-teal-700" />
                Download CV (PDF)
              </a>
            </div>

            {/* Live Empirical Credentials Bar */}
            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { k: "2.634B", v: "Alpamayo 2 Edge VLA" },
                { k: "218.7 ms", v: "B300 BF16 Inference" },
                { k: "128.5 GiB", v: "Single-GPU SFT Peak" },
                { k: "0 Falls", v: "29-DOF G1 MuJoCo Sim" },
              ].map((s) => (
                <div key={s.k} className="rounded-xl border border-slate-200/90 bg-white/90 p-3 shadow-xs">
                  <div className="font-mono text-lg font-bold text-slate-950">{s.k}</div>
                  <div className="mt-0.5 text-[11px] font-medium text-slate-500">{s.v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Cutout Hardware Showcase */}
          <div className="relative lg:col-span-5">
            <div className="dark-grid-bg relative overflow-hidden rounded-3xl border border-slate-800 bg-[#0B0F19] p-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 font-mono text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5 text-teal-300">
                  <Cpu className="h-3.5 w-3.5" /> HARDWARE STACK · LIVE TELEMETRY
                </span>
                <span>sm_103 ↔ 29-DOF G1</span>
              </div>

              <div className="relative mt-5 flex flex-col items-center gap-4">
                <div className="grid w-full grid-cols-2 items-center gap-3">
                  <div className="flex flex-col items-center rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3">
                    <img
                      src={MEDIA.cutouts.blackwellB300}
                      alt="NVIDIA Blackwell B300 SXM6 GPU"
                      className="animate-float-slow h-28 w-auto object-contain drop-shadow-[0_10px_20px_rgba(6,182,212,0.3)]"
                    />
                    <span className="mt-2 font-mono text-[10px] font-semibold text-cyan-300">
                      B300 SXM6 (275 GB)
                    </span>
                  </div>

                  <div className="flex flex-col items-center rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3">
                    <img
                      src={MEDIA.cutouts.unitreeG1}
                      alt="Unitree G1 29-DOF Humanoid"
                      className="animate-float-slow h-28 w-auto object-contain drop-shadow-[0_10px_20px_rgba(16,185,129,0.3)]"
                    />
                    <span className="mt-2 font-mono text-[10px] font-semibold text-emerald-300">
                      Unitree G1 (50 Hz SONIC)
                    </span>
                  </div>
                </div>

                <div className="flex w-full items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/90 px-4 py-3">
                  <img
                    src={MEDIA.cutouts.vlaBrainChip}
                    alt="Alpamayo 2 Edge Dual Chip Architecture"
                    className="h-16 w-auto object-contain"
                  />
                  <div className="pl-3 text-right font-mono text-[11px]">
                    <div className="font-bold text-white">Cosmos 3 Edge (2.44B) + Expert (0.20B)</div>
                    <div className="text-slate-400">10-step Flow Matching → 8 [x, y, yaw] waypoints</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Flagship Featured Monograph Card */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-teal-700">
              Featured Interactive Monograph · Google News Ready
            </div>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-slate-950">
              Latest Deep-Dive Investigation
            </h2>
          </div>
          <Link href="/articles" className="hidden text-sm font-semibold text-blue-600 hover:underline sm:inline">
            All publications →
          </Link>
        </div>

        <article className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md transition hover:shadow-xl">
          <div className="grid lg:grid-cols-12">
            <div className="relative flex flex-col justify-between bg-[#0B0F19] p-6 lg:col-span-5">
              <video
                src={MEDIA.videos.closedLoopVla}
                autoPlay
                muted
                loop
                playsInline
                className="aspect-video w-full rounded-2xl border border-slate-800 object-cover"
              />
              <div className="mt-4 flex items-center justify-between font-mono text-[11px] text-slate-300">
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <Play className="h-3 w-3" /> Real B300 MuJoCo Closed-Loop Rollout
                </span>
                <span>10 Cycles · 0 Collisions</span>
              </div>
            </div>

            <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
                  <span className="rounded-full bg-blue-50 px-3 py-0.5 font-semibold text-blue-700">
                    Physical AI &amp; GPU Systems
                  </span>
                  <span>·</span>
                  <time dateTime="2026-12-06">December 6, 2026</time>
                  <span>·</span>
                  <span>35 min read · 6 Interactive Labs</span>
                </div>

                <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug text-slate-950 sm:text-3xl">
                  <Link
                    href="/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid"
                    className="hover:text-blue-700"
                  >
                    From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 &amp; Pascal Silicon
                  </Link>
                </h3>

                <p className="mt-3 text-base leading-relaxed text-slate-600">
                  What actually happens between a 5-bit IEEE-754 exponent overflowing on <code className="font-mono text-slate-900">relu2(260.0)</code>,
                  an NVRTC <code className="font-mono text-slate-900">sm_103</code> bring-up fix, 280 sequential flow-matching ODE layers dominating 85% of B300 latency,
                  and a 29-DOF Unitree G1 steering around a red sofa before rotating its goal out of a 68° monocular FOV? Explore every equation, WebGL 3D SM model, and live GPU sandbox trace.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {[
                    "WebGL 3D GPU SM",
                    "Live relu2 Bit Lab",
                    "10 Hz B300 Power Trace",
                    "Flow-Matching ODE Sim",
                    "GPU Repo Sandbox",
                    "10 Sketchnotes",
                  ].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2.5 text-xs text-slate-600">
                  <img
                    src={AUTHOR_PROFILE.avatarUrl}
                    alt={AUTHOR_PROFILE.name}
                    width={28}
                    height={28}
                    loading="eager"
                    decoding="sync"
                    data-no-lightbox="true"
                    className="h-7 w-7 rounded-full object-cover ring-1 ring-slate-200"
                  />
                  <span>
                    By <strong className="text-slate-900">{AUTHOR_PROFILE.name}</strong> · Google (Data Center &amp; Infrastructure) · Ph.D., BITS Pilani
                  </span>
                </div>
                <Link
                  href="/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid"
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Open Interactive Monograph <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </article>

        {/* Three Core Pillars */}
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            {
              icon: Cpu,
              title: "Silicon & Numerical Stability",
              desc: "From IEEE-754 exponent cliffs and Pascal vs. Blackwell Tensor Cores to SRAM-tiled attention and byte-exact SFT memory algebra.",
              img: MEDIA.cutouts.titanXp,
            },
            {
              icon: FlaskConical,
              title: "Embodied VLAs & Real Physics",
              desc: "Flow-matching continuous trajectory decoders paired with 50 Hz GEAR-SONIC whole-body controllers and 200 Hz MuJoCo contact dynamics.",
              img: MEDIA.cutouts.vlaBrainChip,
            },
            {
              icon: Terminal,
              title: "Production Linux & Storage Systems",
              desc: "Forensic workstation optimization: PCIe/NVMe vs. SATA IOPS walls, live online ext4 resizing, Docker GPU runtimes, and reproducible pipelines.",
              img: MEDIA.cutouts.nvmeVsHdd,
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="flex h-32 items-center justify-center rounded-xl bg-slate-50 p-3">
                  <img src={pillar.img} alt={pillar.title} className="h-24 w-auto object-contain" />
                </div>
                <div className="mt-4 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-teal-700">
                  <Icon className="h-4 w-4" /> Pillar
                </div>
                <h3 className="mt-1 font-serif text-xl font-semibold text-slate-900">{pillar.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{pillar.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-16">
          <NewsletterBox />
        </div>

        <AuthorBioCard />
      </section>
    </div>
  );
}
