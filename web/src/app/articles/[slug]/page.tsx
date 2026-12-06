import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  BookOpen,
  Calendar,
  Clock,
  Cpu,
  ExternalLink,
  FileText,
  FlaskConical,
  Layers,
  ShieldAlert,
} from "lucide-react";
import {
  AUTHOR_PROFILE,
  CHAPTERS,
  PRECISION_BENCHMARK,
  SITE_URL,
} from "@/lib/b300-data";
import { MEDIA } from "@/lib/media";
import { MathDisplay, MathInline } from "@/components/MathBlock";
import { WebGLGpuSmScene } from "@/components/WebGLGpuSmScene";
import { InteractiveFloatLab } from "@/components/InteractiveFloatLab";
import { WebGLAttentionSramScene } from "@/components/WebGLAttentionSramScene";
import { B300TelemetryExplorer } from "@/components/B300TelemetryExplorer";
import { FlowMatchingCanvasLab } from "@/components/FlowMatchingCanvasLab";
import { UnitreeG1SimTheater } from "@/components/UnitreeG1SimTheater";
import { GpuRepoSandboxExplorer } from "@/components/GpuRepoSandboxExplorer";
import { SketchnoteGallery } from "@/components/SketchnoteGallery";
import { AuthorBioCard, NewsletterBox } from "@/components/AuthorBioCard";

const FLAGSHIP_SLUG = "nvidia-alpamayo-2-edge-b300-hardware-to-humanoid";

export async function generateStaticParams() {
  return [{ slug: FLAGSHIP_SLUG }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug !== FLAGSHIP_SLUG) return {};

  const title =
    "From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 & Pascal Silicon";
  const description =
    "Interactive Ph.D.-level hardware & robotics monograph: IEEE-754 relu2 FP16 overflow proofs, WebGL 3D GPU SM & SRAM attention models, 10 Hz Blackwell B300 power/VRAM traces, Flow-Matching ODEs, and real 29-DOF Unitree G1 MuJoCo videos.";
  const canonical = `${SITE_URL}/articles/${FLAGSHIP_SLUG}`;

  return {
    title,
    description,
    alternates: { canonical },
    keywords: [
      "NVIDIA Alpamayo 2 Edge",
      "Blackwell B300",
      "Vision-Language-Action",
      "VLA",
      "Unitree G1",
      "MuJoCo",
      "GEAR-SONIC",
      "BF16 vs FP16",
      "FlashAttention-2",
      "Flow Matching",
      "GPU Architecture",
    ],
    openGraph: {
      type: "article",
      url: canonical,
      title,
      description,
      publishedTime: "2026-12-06T00:00:00Z",
      modifiedTime: "2026-12-06T04:00:00Z",
      authors: [AUTHOR_PROFILE.name],
      section: "Physical AI & GPU Systems",
      images: [
        { url: MEDIA.b300.closedLoopStoryboard, width: 1280, height: 720, alt: title },
        { url: MEDIA.b300.gpuTrace, width: 1400, height: 1050, alt: "B300 Live GPU Telemetry" },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [MEDIA.b300.closedLoopStoryboard],
    },
  };
}

export default async function FlagshipArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug !== FLAGSHIP_SLUG) notFound();

  const canonical = `${SITE_URL}/articles/${FLAGSHIP_SLUG}`;
  const newsArticleJsonLd = {
    "@context": "https://schema.org",
    "@type": ["NewsArticle", "TechArticle"],
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    headline:
      "From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 & Pascal Silicon",
    description:
      "Complete empirical dissection of NVIDIA Alpamayo 2 Edge for Robotics (2.634B VLA) benchmarked live on a 275 GB NVIDIA B300 SXM6 AC and contrasted against a 12 GB Pascal TITAN Xp.",
    image: [
      MEDIA.b300.closedLoopStoryboard,
      MEDIA.b300.gpuTrace,
      MEDIA.sketchnotes.s03Alpamayo,
    ],
    datePublished: "2026-12-06T00:00:00Z",
    dateModified: "2026-12-06T04:00:00Z",
    author: {
      "@type": "Person",
      name: AUTHOR_PROFILE.name,
      url: `${SITE_URL}/about`,
      image: AUTHOR_PROFILE.photoUrl,
      sameAs: [AUTHOR_PROFILE.linkedin, AUTHOR_PROFILE.github, AUTHOR_PROFILE.researchgate],
    },
    publisher: {
      "@type": "Organization",
      name: "Anubhav Elhence — Physical AI & Systems",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: AUTHOR_PROFILE.photoUrl,
        width: 500,
        height: 500,
      },
    },
    articleSection: "Physical AI & GPU Systems",
    wordCount: 7400,
    proficiencyLevel: "Expert",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(newsArticleJsonLd) }}
      />

      {/* Editorial Article Header */}
      <header className="mx-auto max-w-4xl border-b border-slate-200 pb-10">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
          <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
            Physical AI &amp; GPU Systems Monograph
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            <time dateTime="2026-12-06">December 6, 2026</time>
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> 35 min read
          </span>
          <span className="inline-flex items-center gap-1 text-teal-700 font-semibold">
            <FlaskConical className="h-3.5 w-3.5" /> 6 Live Interactive Labs · 10 Sketchnotes
          </span>
        </div>

        <h1 className="mt-5 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl">
          From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 &amp; Pascal Silicon
        </h1>

        <p className="mt-5 text-xl leading-relaxed text-slate-600">
          An interactive, hardware-first engineering investigation stretching from 3 exponent bits in IEEE-754 and a{" "}
          <code className="font-mono text-base text-rose-700">relu2(260.0)</code> FP16 overflow crash all the way to
          Blackwell Ultra <code className="font-mono text-base text-slate-900">sm_103</code> 10 Hz power waveforms,
          10-step Flow-Matching ODEs, 50 Hz GEAR-SONIC Unitree G1 MuJoCo physics, and live online Linux{" "}
          <code className="font-mono text-base text-slate-900">ext4</code> storage engineering.
        </p>

        {/* Byline Strip */}
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="flex items-center gap-3.5">
            <img
              src={AUTHOR_PROFILE.avatarUrl}
              data-full-src={AUTHOR_PROFILE.photoUrl}
              data-lightbox="true"
              alt={AUTHOR_PROFILE.name}
              width={44}
              height={44}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="h-11 w-11 cursor-zoom-in rounded-full object-cover ring-2 ring-slate-200"
            />
            <div>
              <div className="font-serif text-base font-semibold text-slate-950">
                {AUTHOR_PROFILE.name}
              </div>
              <div className="text-xs text-slate-500">
                {AUTHOR_PROFILE.role} · {AUTHOR_PROFILE.affiliation}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={AUTHOR_PROFILE.cvUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-slate-900"
            >
              <FileText className="h-3.5 w-3.5 text-teal-700" /> CV (PDF)
            </a>
            <a
              href={AUTHOR_PROFILE.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Follow on LinkedIn <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Layout: Sticky TOC Sidebar + Deep Interactive Body */}
      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        {/* Left Sticky Table of Contents */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-slate-500">
              <BookOpen className="h-3.5 w-3.5 text-teal-600" />
              Monograph Chapters
            </div>
            <nav className="mt-4 space-y-1.5">
              {CHAPTERS.map((ch) => (
                <a
                  key={ch.id}
                  href={`#${ch.id}`}
                  className="group flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-xs leading-snug text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
                >
                  <span className="font-mono text-[11px] font-bold text-teal-700">
                    {ch.num}
                  </span>
                  <span className="font-medium">{ch.title}</span>
                </a>
              ))}
            </nav>

            <div className="mt-5 border-t border-slate-100 pt-4 font-mono text-[11px] text-slate-500">
              <div className="font-semibold text-slate-800">Hardware Benchmarked:</div>
              <ul className="mt-1.5 space-y-1">
                <li>• NVIDIA B300 SXM6 AC (275 GB)</li>
                <li>• NVIDIA TITAN Xp (12 GB, sm_61)</li>
                <li>• Intel Core i9-12900 / 32 GB</li>
                <li>• Unitree G1 (29-DOF MuJoCo)</li>
              </ul>
            </div>
          </div>
        </aside>

        {/* Right Editorial + Interactive Labs Column */}
        <article className="prose-editorial min-w-0 lg:col-span-9">
          {/* Prologue Callout */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-amber-900">
              <ShieldAlert className="h-4 w-4" /> Opening Hook: Why This Monograph Exists
            </div>
            <p className="mt-2 !mb-0 !text-base text-amber-950">
              Download NVIDIA&apos;s newly released 2.634-billion-parameter{" "}
              <strong>Alpamayo 2 Edge for Robotics</strong> Vision-Language-Action model, plug it into a 12 GB{" "}
              <strong>NVIDIA TITAN Xp</strong> workstation, and press Run. It crashes on line 1. Not because you ran out
              of VRAM—because of <strong>three bits in an IEEE-754 exponent</strong> and{" "}
              <strong>warp-level matrix instructions that didn&apos;t exist in 2017 silicon</strong>. Then rent a{" "}
              <strong>275 GB Blackwell Ultra B300</strong> for one hour, and it crashes again on an ATen NVRTC{" "}
              <code>sm_103</code> architecture flag! Fixing both—and pushing all the way to a physically walking 29-DOF
              Unitree G1 humanoid—teaches more about modern Physical AI than ten slide decks.
            </p>
          </div>

          {/* ================================================================ */}
          {/* CHAPTER 1 */}
          {/* ================================================================ */}
          <section id="ch1-silicon-floats" className="scroll-mt-24">
            <h2>01. Silicon Bits, GPU Streaming Multiprocessors &amp; the relu2 FP16 Cliff</h2>
            <p>
              Every engineering decision in modern deep learning ultimately traces back to bit layout and silicon
              geometry. Every IEEE-754 floating-point value encodes a real number with a sign bit{" "}
              <MathInline tex="s" />, an exponent <MathInline tex="e" /> (governing <em>dynamic range</em>), and a
              mantissa <MathInline tex="m" /> (governing <em>step precision</em>):
            </p>

            <MathDisplay
              tex="x = (-1)^{s} \cdot (1 + m) \cdot 2^{e - \text{bias}}, \qquad \max_{\text{FP16}} = (2 - 2^{-10}) \cdot 2^{15} = 65{,}504, \qquad \max_{\text{BF16}} \approx 3.39 \times 10^{38}"
              caption="Eq. 1.1 — IEEE-754 floating-point encoding. BF16 preserves all 8 exponent bits of FP32 while halving memory footprint to 2 bytes/parameter."
            />

            <p>
              Why does this matter specifically for <strong>Alpamayo 2 Edge</strong>? Inspecting its released{" "}
              <code className="font-mono">config.json</code> reveals a crucial architectural choice inside its Cosmos 3
              Edge text backbone (<code className="font-mono">Cosmos3EdgeTextMLP</code>):{" "}
              <code className="font-mono font-semibold text-rose-700">hidden_act = &quot;relu2&quot;</code> (Squared ReLU):
            </p>

            <MathDisplay
              tex="\operatorname{relu2}(x) = \max(0, x)^{2} \implies \text{FP16 overflows to } +\infty \text{ whenever } x > \sqrt{65{,}504} \approx 255.9375"
              caption="Eq. 1.2 — Because Squared ReLU squares activations, a single pre-activation outlier at x = 256.0 exceeds FP16's 65,504 ceiling."
            />

            <p>
              Even more insidiously, inside an un-upcast <code className="font-mono">FP16</code> RMSNorm layer
              (<MathInline tex="y / \sqrt{\frac{1}{d}\sum y_i^2 + \epsilon}" />), squaring{" "}
              <MathInline tex="\operatorname{relu2}(x)" /> computes <MathInline tex="x^4" />—which overflows 65,504 as
              early as <MathInline tex="x \approx 16" /> and silently collapses outputs to <code className="font-mono">0.0</code>{" "}
              by <MathInline tex="x = 50.0" />! Test both cliffs live below (backed by our FastAPI NumPy IEEE-754 probe):
            </p>

            <InteractiveFloatLab />

            <h3>Inside the Silicon: Pascal GP102 (sm_61) vs. Blackwell Ultra B300 (sm_103)</h3>
            <p>
              A GPU does not execute threads independently like a CPU core. Each{" "}
              <strong>Streaming Multiprocessor (SM)</strong> issues one instruction across 32 threads in lockstep (a{" "}
              <strong>warp</strong>) backed by a 256 KB register file. On <strong>Pascal GP102 (TITAN Xp, sm_61)</strong>,
              every CUDA core computes one scalar Fused Multiply-Add (<MathInline tex="a \cdot b + c" />) per clock, and
              NVIDIA stripped out almost all FP16 ALUs (leaving a 1:64 rate vs FP32) with zero Tensor Cores and zero BF16
              instructions. Starting with Ampere (<code className="font-mono">sm_80</code>) through{" "}
              <strong>Blackwell Ultra (<code className="font-mono">sm_103</code>)</strong>, dedicated systolic{" "}
              <strong>Tensor Cores</strong> execute entire <MathInline tex="16 \times 8 \times 16" /> matrix
              multiply-accumulate tiles per warp instruction—delivering 64 to 256 FMAs/clock with native BF16 support.
            </p>

            <WebGLGpuSmScene />

            <h3>Empirical B300 Benchmark &amp; Live Checkpoint Crash Proof</h3>
            <p>
              Benchmarking all <strong>2,634,369,779 parameters</strong> of{" "}
              <code className="font-mono">nvidia/Alpamayo2-Edge-Robotics</code> on our live B300 SXM6 AC (4× 720p RGB
              frames = 1,008 visual / 1,123 total tokens, <code className="font-mono">embodiment=&quot;indoor&quot;</code>)
              produced textbook bandwidth-bound scaling AND live verification of the <code className="font-mono">relu2</code>{" "}
              overflow cliff:
            </p>

            <div className="my-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Dtype</th>
                    <th className="px-4 py-3">End-to-End</th>
                    <th className="px-4 py-3">GPU sample()</th>
                    <th className="px-4 py-3">Throughput</th>
                    <th className="px-4 py-3">Peak VRAM</th>
                    <th className="px-4 py-3">Max XY Drift</th>
                    <th className="px-4 py-3">Injected x=260 Outlier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PRECISION_BENCHMARK.map((r) => (
                    <tr key={r.dtype} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-bold text-slate-950">{r.dtype}</td>
                      <td className="px-4 py-3">{r.endToEndMs} ms</td>
                      <td className="px-4 py-3 font-semibold text-blue-700">{r.gpuSampleMs} ms</td>
                      <td className="px-4 py-3">{r.hz} Hz</td>
                      <td className="px-4 py-3">{r.peakVramGb} GB</td>
                      <td className="px-4 py-3">{r.maxXyMm.toFixed(2)} mm</td>
                      <td
                        className={`px-4 py-3 font-semibold ${
                          r.dtype === "FP16" ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {r.outlier260Status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="my-6 grid gap-4 sm:grid-cols-2">
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.sketchnotes.s01Floats} alt="IEEE-754 Float Bit Layouts Sketchnote" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Handwritten Lecture Note #01 — IEEE-754 bit geometry &amp; 2.6B VLA VRAM budget.
                </figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.sketchnotes.s06SmSilicon} alt="Inside a GPU SM Silicon Sketchnote" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Handwritten Lecture Note #06 — Pascal GP102 scalar cores vs. Ampere/Blackwell Tensor Cores.
                </figcaption>
              </figure>
            </div>
          </section>

          {/* ================================================================ */}
          {/* CHAPTER 2 */}
          {/* ================================================================ */}
          <section id="ch2-attention-sram" className="scroll-mt-24">
            <h2>02. Attention Kernels: SRAM Tiling vs. the N×N HBM Wall</h2>
            <p>
              In a multi-frame Vision-Language-Action model, every camera frame becomes up to 256 visual tokens. Computing
              standard Scaled Dot-Product Attention <MathInline tex="\operatorname{softmax}(QK^T/\sqrt{d})V" /> naively
              writes the entire intermediate <MathInline tex="N \times N" /> score matrix <MathInline tex="S" /> and
              probability matrix <MathInline tex="P" /> back to off-chip GPU HBM—hitting a quadratic memory-bandwidth wall
              of <MathInline tex="\Theta(Nd + N^2)" /> bytes moved.
            </p>
            <p>
              <strong>FlashAttention-2</strong> eliminates that wall without approximating a single mathematical term: it
              streams small tiles of <MathInline tex="Q, K, V" /> into ultra-fast on-chip SM <strong>SRAM</strong> (~20
              TB/s), maintains exact online softmax running statistics <MathInline tex="(m_i, \ell_i)" />, and writes only
              the final output <MathInline tex="O" /> back to HBM—dropping I/O complexity to{" "}
              <MathInline tex="O(N^2 d^2 / M)" />. Toggle between both regimes in our 3D WebGL model:
            </p>

            <WebGLAttentionSramScene />

            <p>
              Why does <code className="font-mono">flash-attn 2.8.3</code> refuse to run on a TITAN Xp? Its hand-tuned
              CUTLASS kernels rely on Ampere+ <code className="font-mono">mma.sync</code> and asynchronous global-to-shared
              copy (<code className="font-mono">cp.async</code>) instructions. Meanwhile, PyTorch&apos;s built-in{" "}
              <code className="font-mono">attn_implementation=&quot;sdpa&quot;</code> automatically dispatches to the best
              kernel supported by your die—allowing Alpamayo 2 Edge to run cleanly on both Blackwell Ultra{" "}
              <code className="font-mono">sm_103</code> (zero 20-minute C++ compilation!) and Pascal{" "}
              <code className="font-mono">sm_61</code>.
            </p>
          </section>

          {/* ================================================================ */}
          {/* CHAPTER 3 */}
          {/* ================================================================ */}
          <section id="ch3-b300-roofline" className="scroll-mt-24">
            <h2>03. Live Blackwell B300 Telemetry, Empirical Roofline &amp; the sm_103 NVRTC Fix</h2>
            <p>
              Before measuring a single millisecond on our rented <strong>NVIDIA B300 SXM6 AC</strong> (
              <code className="font-mono">compute_cap = (10, 3)</code>, 275 GB HBM3e, 1,100 W TDP), real systems
              engineering struck immediately: <code className="font-mono">image_grid_thw.prod(-1)</code> crashed inside
              ATen&apos;s CUDA jiterator with <code className="font-mono">invalid value for --gpu-architecture</code>{" "}
              because PyTorch 2.8.0+cu128 bundled <code className="font-mono">nvidia-cuda-nvrtc-cu12==12.8.93</code>, which
              predates Blackwell Ultra <code className="font-mono">sm_103</code>! Upgrading <em>only</em>{" "}
              <code className="font-mono">nvidia-cuda-nvrtc-cu12 → 12.9.86</code> (preserving the exact{" "}
              <code className="font-mono">libnvrtc.so.12</code> ABI without touching PyTorch) fixed it instantly and
              passed all <strong>60/60 pytest assertions in 9.02s</strong>.
            </p>

            <MathDisplay
              tex="P(I) \le \min\!\left(P_{\text{peak}},\ I \cdot B_{\text{HBM}}\right), \qquad I_{\text{ridge}} = \frac{P_{\text{peak}}}{B_{\text{HBM}}}"
              caption="Eq. 3.1 — The Hardware Roofline Model. Batch-1 autoregressive/ODE decoding has arithmetic intensity I ≈ 1–2 FLOPs/Byte, pinning it strictly to the HBM bandwidth ceiling."
            />

            <p>
              Our live B300 profiler uncovered two extraordinary systems insights that never show up in papers:
            </p>
            <ul className="my-4 list-disc space-y-2 pl-6 text-slate-700">
              <li>
                <strong>Amdahl&apos;s Law Inversion at BS=1:</strong> The tiny <strong>198.8M Action Expert</strong>{" "}
                consumed <strong>156.1 ms (85% of total GPU time!)</strong> versus only <strong>28.4 ms</strong> for the
                12.2× larger <strong>2.436B VLM backbone</strong>—because 10 Euler ODE steps × 28 decoder layers ={" "}
                <strong>280 tiny sequential kernel stages</strong> dominated by launch latency and HBM streaming!
              </li>
              <li>
                <strong>Why BS=16 Capped GPU Utilization at 46%:</strong> Inspecting{" "}
                <code className="font-mono">joint_attention.py:42</code> revealed that{" "}
                <code className="font-mono">_sdpa_attention</code> loops serially in Python{" "}
                <code className="font-mono">for row in range(BS)</code> (issuing <strong>9,856 sequential SDPA launches</strong>{" "}
                at BS=32!), capping B300 utilization below 50% until Single-GPU SFT finally drove the SMs to{" "}
                <strong>100% compute &amp; 539 W</strong>!
              </li>
            </ul>

            <B300TelemetryExplorer />

            <figure className="my-6 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
              <img
                src={MEDIA.b300.gpuTrace}
                alt="NVIDIA B300 Live 10 Hz GPU Compute, HBM, VRAM & Power Trace"
                className="w-full rounded-xl"
              />
              <figcaption className="mt-2.5 px-2 font-mono text-xs text-slate-500">
                Fig. 3.1 — Actual 10 Hz nvidia-smi telemetry captured live on NVIDIA B300 SXM6 AC across Idle (129 W), BS=1 Infer (35–44% GPU, 6.0 GiB), BS=16 Infer (46% GPU), and Single-GPU SFT BS=4 (80.5 GiB) &amp; BS=8 (128.5 GiB, 100% GPU, 539 W).
              </figcaption>
            </figure>
          </section>

          {/* ================================================================ */}
          {/* CHAPTER 4 */}
          {/* ================================================================ */}
          <section id="ch4-vla-flow-matching" className="scroll-mt-24">
            <h2>04. Inside NVIDIA Alpamayo 2 Edge (2.634B) &amp; Flow-Matching ODEs</h2>

            <div className="my-6 grid items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:grid-cols-12">
              <div className="flex justify-center md:col-span-5">
                <img
                  src={MEDIA.cutouts.vlaBrainChip}
                  alt="Alpamayo 2 Edge Dual-Module VLA Cutout"
                  className="animate-float-slow h-44 w-auto object-contain drop-shadow-[0_12px_20px_rgba(37,99,235,0.22)]"
                />
              </div>
              <div className="md:col-span-7">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-blue-700">
                  Exact Verified Parameter Count: 2,634,369,779
                </div>
                <ul className="mt-3 space-y-2 text-sm text-slate-700">
                  <li>
                    <strong>Cosmos 3 Edge VLM Backbone — 2,435,616,496 (92.46%):</strong> Vision Tower (412.65M) +
                    Projector (76.69M) + Reasoning LLM (1,677.84M) + LM Head (268.44M).
                  </li>
                  <li>
                    <strong>Flow-Matching Action Expert — 198,753,283 (7.54%):</strong> 28-layer{" "}
                    <code className="font-mono">d=512</code> continuous decoder coupled via Joint Attention.
                  </li>
                  <li>
                    <strong>Exponential Recency Token Budget:</strong> Across 8 camera history frames, visual tokens
                    compress dynamically as{" "}
                    <code className="font-mono">[81, 91, 106, 129, 164, 220, 256, 256]</code> = only{" "}
                    <strong>1,183 visual tokens</strong> (keeping 8-frame latency nearly flat at 198 ms!).
                  </li>
                </ul>
              </div>
            </div>

            <h3>Why Continuous Flow Matching Beats MSE Regression</h3>
            <p>
              When a robot approaches a sofa centered in a living room, passing to the <em>left</em> and passing to the{" "}
              <em>right</em> are both optimal demonstrations. A standard Mean-Squared-Error (MSE) regressor predicts the
              conditional expectation <MathInline tex="\mathbb{E}[\mathbf{a}\mid \mathbf{c}]" />—the literal arithmetic
              average of left and right, steering straight <strong>into the center of the obstacle</strong>! Instead,
              Alpamayo&apos;s Action Expert learns a continuous conditional velocity field{" "}
              <MathInline tex="v_\theta(\mathbf{x}_t, t \mid \mathbf{c})" /> trained via Flow Matching and sampled via
              10 Euler ODE steps:
            </p>

            <MathDisplay
              tex="\mathcal{L}_{\text{FM}}(\theta) = \mathbb{E}_{t,\mathbf{x}_0,\mathbf{x}_1}\!\left[\left\|v_\theta\!\left((1-t)\mathbf{x}_0 + t\mathbf{x}_1,\, t \mid \mathbf{c}\right) - (\mathbf{x}_1 - \mathbf{x}_0)\right\|_2^2\right], \qquad \mathbf{x}_{t+\Delta t} = \mathbf{x}_t + \Delta t\, v_\theta(\mathbf{x}_t, t \mid \mathbf{c})"
              caption="Eq. 4.1 — Conditional Flow-Matching objective and 10-step Euler ODE sampler (Δt = 0.1) denoising Gaussian noise x₀ ~ N(0, I) into 8 continuous [forward_m, left_m, yaw_rad] waypoints."
            />

            <FlowMatchingCanvasLab />

            <p>
              Running NVIDIA&apos;s official <code className="font-mono">embodied_vqa.ipynb</code> and{" "}
              <code className="font-mono">offroad_open_loop.ipynb</code> on our B300 confirmed both semantic reasoning
              (DeepMind ERQA Item 6 exact match <code className="font-mono">&apos;B&apos;</code>) and smooth off-road
              trajectory accuracy on TartanDrive 2.0: <strong>ADE = 0.30 m</strong> and{" "}
              <strong>4-second FDE = 0.85 m</strong> across 6 high-speed moments (4.35–9.40 m/s)!
            </p>

            <div className="my-6 grid gap-4 sm:grid-cols-2">
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.b300.offroadMultimoment} alt="TartanDrive 2.0 Multi-Moment Analysis" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Fig. 4.1 — Measured B300 TartanDrive 2.0 open-loop evaluation (ADE 0.30 m, 4 s FDE 0.85 m).
                </figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.sketchnotes.s03Alpamayo} alt="Alpamayo 2 Edge Architecture Sketchnote" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Handwritten Lecture Note #03 — Cosmos 3 Edge backbone + Flow-Matching Action Expert + SE(2) body frame.
                </figcaption>
              </figure>
            </div>
          </section>

          {/* ================================================================ */}
          {/* CHAPTER 5 */}
          {/* ================================================================ */}
          <section id="ch5-g1-closed-loop" className="scroll-mt-24">
            <h2>05. Unitree G1 Physics, 50 Hz GEAR-SONIC &amp; Closed-Loop Failures</h2>
            <p>
              Why can&apos;t the 2.634B VLA and Habitat-Sim live inside one Python environment? The VLA requires{" "}
              <strong>Python 3.12 + PyTorch 2.8</strong>, while compiled C++{" "}
              <strong>Habitat-Sim 0.2.4</strong> ships prebuilt binaries only for <strong>Python 3.9</strong>. NVIDIA
              solves this with clean microservice isolation: <code className="font-mono">server.py</code> runs the VLA
              behind <code className="font-mono">http://127.0.0.1:8765</code>, while the simulator renders head-camera
              frames, POSTs them for 8 body-frame waypoints, and delegates bipedal locomotion to{" "}
              <strong>NVIDIA GEAR-SONIC</strong> (50 Hz ONNX) driving the <strong>29-DOF Unitree G1</strong> inside{" "}
              <strong>200 Hz MuJoCo physics</strong>:
            </p>

            <MathDisplay
              tex="\begin{bmatrix} X_k \\ Y_k \end{bmatrix} = \begin{bmatrix} X_0 \\ Y_0 \end{bmatrix} + \begin{bmatrix} \cos\theta_0 & -\sin\theta_0 \\ \sin\theta_0 & \cos\theta_0 \end{bmatrix} \begin{bmatrix} \Delta x_k \\ \Delta y_k \end{bmatrix}, \qquad \tau_i = K_{p,i}\!\left(q_{\text{des},i} - q_i\right) - K_{d,i}\dot{q}_i"
              caption="Eq. 5.1 — SE(2) body-to-world waypoint transform (left) and the 200–1,000 Hz joint PD torque control law driving 29 Quasi-Direct-Drive BLDC actuators (right)."
            />

            <p>
              Watch both of our real B300 MuJoCo recordings below—and use the interactive 68° monocular FOV simulator to
              experience the exact <strong>+88.6° closed-loop heading overshoot</strong> we discovered in Cycles 7–8!
            </p>

            <UnitreeG1SimTheater />

            <div className="my-6 grid gap-4 sm:grid-cols-2">
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.b300.g1Telemetry} alt="Unitree G1 MuJoCo Physics Telemetry" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Fig. 5.1 — Episode 17 biomechanics: Pelvis Z = 0.770±0.008 m, max tilt 8.43°, peak torque 42.44 N·m, 2.49 ms ONNX tracker.
                </figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.sketchnotes.s09G1Hardware} alt="Unitree G1 Hardware & 3-Tier Control Pyramid" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Handwritten Lecture Note #09 — 29-DOF G1 hardware anatomy &amp; decoupled 5 Hz → 50 Hz → 1 kHz control pyramid.
                </figcaption>
              </figure>
            </div>
          </section>

          {/* ================================================================ */}
          {/* CHAPTER 6 */}
          {/* ================================================================ */}
          <section id="ch6-sft-vram" className="scroll-mt-24">
            <h2>06. Single-GPU SFT Memory Algebra: Why an 80 GB H100 Requires ZeRO-2</h2>
            <p>
              Fine-tuning a 2.634B VLA with FP32 master weights, BF16 autocast, and fused AdamW exposes the brutal
              arithmetic of training memory. Out of <MathInline tex="2.634\text{B}" /> parameters,{" "}
              <strong>2,319,523,059 (88.05%)</strong> are trainable while 16 unreached tensors (314.8M, 11.95%) stay
              frozen. Reconciling every single gigabyte measured on our B300 at <code className="font-mono">BS=4</code>:
            </p>

            <MathDisplay
              tex="\text{VRAM}_{\text{BS}=4} = \underbrace{9.86}_{\text{FP32 weights}} + \underbrace{8.74}_{\text{FP32 grads}} + \underbrace{17.33}_{\text{AdamW } m,v} + \underbrace{41.38}_{\text{activations}} = \mathbf{77.31\text{ GiB alloc}}\ /\ \mathbf{78.80\text{ GiB reserved}}"
              caption="Eq. 6.1 — Byte-exact single-GPU SFT memory reconciliation measured on B300. Sharding the 26.07 GiB grad+AdamW states 8× via ZeRO-2 drops H100 memory to ~59 GiB/GPU."
            />

            <p>
              In just 6 steps at <code className="font-mono">BS=4</code>, flow-matching loss dropped cleanly from{" "}
              <strong>0.9418 → 0.0745</strong> at <strong>0.568 s/iter (7.04 samples/s = 1.21× H100+FA2)</strong>, with
              zero NaN grads and zero leaked frozen-parameter gradients. Doubling to unsharded{" "}
              <code className="font-mono">BS=8</code> reached <strong>128.52 GiB (47.9% of B300)</strong> at{" "}
              <strong>7.90 samples/s (1.36× H100+FA2)</strong> and lit up the Blackwell SMs at{" "}
              <strong>100% compute &amp; 539.1 W</strong>!
            </p>

            <figure className="my-6 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
              <img
                src={MEDIA.b300.sftVramBreakdown}
                alt="Single-GPU SFT VRAM Breakdown on B300 vs H100"
                className="w-full rounded-xl"
              />
              <figcaption className="mt-2 px-2 font-mono text-xs text-slate-500">
                Fig. 6.1 — Measured single-GPU SFT VRAM breakdown on B300 (BS=4 vs BS=8) juxtaposed against the 80 GB H100 ceiling.
              </figcaption>
            </figure>
          </section>

          {/* ================================================================ */}
          {/* CHAPTER 7 — UNIQUE GPU REPO & FILESYSTEM SANDBOX */}
          {/* ================================================================ */}
          <section id="ch7-gpu-sandbox" className="scroll-mt-24">
            <h2>07. Interactive GPU-Powered Repository &amp; Live Filesystem Sandbox</h2>
            <p>
              Static code snippets hide how software actually stresses hardware. Below is our live{" "}
              <strong>FastAPI SSE GPU Sandbox Workbench</strong>: browse all 7 real Python scripts from our B300 run (plus{" "}
              <code className="font-mono">policy.py</code> and our production <code className="font-mono">Dockerfile</code>),
              select any experiment, and press <strong>Power Up GPU &amp; Run</strong> to watch the Blackwell SM core bar,
              VRAM gauge, and Watt meter ramp dynamically while generated plots &amp; MuJoCo videos materialize live inside{" "}
              <code className="font-mono">outputs/</code>!
            </p>

            <GpuRepoSandboxExplorer />
          </section>

          {/* ================================================================ */}
          {/* CHAPTER 8 — WORKSTATION SYSTEMS & STORAGE ENGINEERING */}
          {/* ================================================================ */}
          <section id="ch8-linux-systems" className="scroll-mt-24">
            <h2>08. Workstation Hardware Triage: PCIe Buses, NVMe vs. HDD &amp; Live Online ext4 Resizing</h2>
            <p>
              Before touching any cloud GPU, we forensically audited our local 24-thread Core i9-12900 + TITAN Xp Ubuntu
              workstation—which felt sluggish despite 25 GB of free RAM. Hardware bus inspection (
              <code className="font-mono">lsblk -d -o NAME,SIZE,ROTA,TRAN,MODEL</code>) exposed the truth:
            </p>

            <div className="my-6 grid items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:grid-cols-12">
              <div className="flex justify-center md:col-span-5">
                <img
                  src={MEDIA.cutouts.nvmeVsHdd}
                  alt="Spinning Mechanical HDD vs M.2 NVMe SSD Cutout"
                  className="animate-float-slow h-40 w-auto object-contain"
                />
              </div>
              <div className="md:col-span-7">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-rose-700">
                  <Layers className="h-4 w-4" /> The ~1,000× Random IOPS Gap
                </div>
                <p className="mt-2 !mb-2 !text-sm text-slate-700">
                  All of Ubuntu (<code>/</code>, <code>swap</code>, <code>/home</code>) was sitting on a 7200 RPM spinning
                  SATA HDD (<code>ROTA=1</code>, <strong>~150 random 4K IOPS</strong>, 8–12 ms seek latency) while the{" "}
                  <strong>Micron 3400 512 GB PCIe 4.0 NVMe SSD</strong> (<code>ROTA=0</code>,{" "}
                  <strong>100,000+ IOPS</strong>, 0.05 ms latency) held Windows. Worse, <code>/</code> was{" "}
                  <strong>95% full</strong> (only 2.6 GB free) due to 16.4 GB of orphaned Vitis-AI Docker layers, while{" "}
                  <strong>1,321 GiB (~1.3 TB)</strong> on <code>/dev/sdb</code> sat completely unallocated!
                </p>
              </div>
            </div>

            <p>
              Without rebooting or losing a single byte of our 198 GB Xilinx Vivado/Vitis FPGA toolchain, we executed five
              surgical systems fixes: (1) pruned 16.4 GB of stale Docker build cache and moved{" "}
              <code className="font-mono">data-root</code> to <code className="font-mono">/home/docker-data</code> with
              the NVIDIA runtime; (2) lazy-loaded 5 Xilinx <code className="font-mono">.bashrc</code> scripts into{" "}
              <code className="font-mono">use_xilinx()</code> to eliminate <code className="font-mono">LD_LIBRARY_PATH</code>{" "}
              contamination; (3) expanded <code className="font-mono">/dev/sdb3</code> (<code className="font-mono">/home</code>)
              live online from <strong>458 GB → 1.8 TB (1.4 TB free)</strong> via{" "}
              <code className="font-mono">sfdisk + partx -u + resize2fs</code>; (4) replaced the 30 GB swap partition with
              a 32 GB <code className="font-mono">/home/swapfile</code>, expanded <code className="font-mono">/</code>{" "}
              online from <strong>46 GB (95% full) → 75 GB (31% used, 50 GB free)</strong>; and (5) set{" "}
              <code className="font-mono">RESUME=none</code> + <code className="font-mono">update-initramfs -u</code> to
              guarantee zero boot stalls.
            </p>

            <div className="my-6 grid gap-4 sm:grid-cols-2">
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.sketchnotes.s05Linux} alt="Linux Workstation Before vs After Sketchnote" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Handwritten Lecture Note #05 — Zero-reboot online ext4 expansion &amp; Docker relocation case study.
                </figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                <img src={MEDIA.sketchnotes.s10BusTopology} alt="Workstation Motherboard Bus Topology Sketchnote" className="w-full rounded-lg" />
                <figcaption className="mt-2 px-2 pb-1 font-mono text-[11px] text-slate-500">
                  Handwritten Lecture Note #10 — Motherboard PCIe 3.0/4.0, GDDR5X VRAM, NVMe &amp; SATA HDD bus topology.
                </figcaption>
              </figure>
            </div>
          </section>

          {/* Complete 10-Sketchnote Lightbox Gallery */}
          <section className="mt-14 border-t border-slate-200 pt-10">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest text-teal-700">
              <Cpu className="h-4 w-4" /> Complete Visual Lecture Deck (Click Any Note to Zoom Fullscreen)
            </div>
            <h2 className="!mt-2">All 10 Handwritten Engineering Sketchnotes</h2>
            <SketchnoteGallery />
          </section>

          <div className="mt-12">
            <NewsletterBox />
          </div>

          <AuthorBioCard />
        </article>
      </div>
    </div>
  );
}
