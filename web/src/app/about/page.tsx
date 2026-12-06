import type { Metadata } from "next";
import { Award, BookOpen, Briefcase, Cpu, FileText, GraduationCap, ShieldCheck } from "lucide-react";
import {
  AUTHOR_PROFILE,
  EDUCATION_HISTORY,
  EXPERIENCE_TIMELINE,
  HONORS_AND_AWARDS,
  SELECTED_PUBLICATIONS,
} from "@/lib/b300-data";
import { AuthorBioCard, NewsletterBox } from "@/components/AuthorBioCard";

export const metadata: Metadata = {
  title: "About Anubhav Elhence — Google Data Center Infrastructure, Ph.D. & Editorial Standards",
  description:
    "Official biography of Anubhav Elhence — Software Engineer at Google (Data Center Infrastructure Management), ex-AMD Design Engineer, BITS Pilani Ph.D., 11 IEEE/ACM/Elsevier publications, and Google News editorial standards.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50/90 px-3.5 py-1 font-mono text-xs font-semibold text-teal-800">
        <span className="h-2 w-2 rounded-full bg-teal-500" />
        Author Profile · Google Data Center &amp; Infrastructure · Publisher Transparency
      </div>
      <h1 className="mt-3 font-serif text-4xl font-semibold text-slate-950">
        {AUTHOR_PROFILE.name}
      </h1>
      <p className="mt-2 text-lg font-medium text-slate-700">
        {AUTHOR_PROFILE.role}
      </p>
      <p className="mt-0.5 font-mono text-xs font-semibold uppercase tracking-wider text-slate-500">
        {AUTHOR_PROFILE.affiliation}
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <a
          href={AUTHOR_PROFILE.cvUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
        >
          <FileText className="h-4 w-4" />
          Download Full Curriculum Vitae (PDF)
        </a>
        <a
          href={AUTHOR_PROFILE.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:border-slate-900"
        >
          Connect on LinkedIn
        </a>
      </div>

      <AuthorBioCard />

      {/* Current Role & Research Focus */}
      <section className="mt-10 space-y-4">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-slate-950">
          <Cpu className="h-5 w-5 text-teal-600" />
          Current Work &amp; Technical Focus
        </h2>
        <p className="text-base leading-relaxed text-slate-700">
          I am currently a <strong>Software Engineer at Google</strong> (Bangalore) in the{" "}
          <strong>Data Center Infrastructure Management (PIE)</strong> organization, specializing in large-scale
          backend systems orchestration, compute platform optimization, hermetic integration testing environments, and
          productionizing agentic GenAI workflows (LLMs &amp; Agent-to-Agent / A2A protocols) for automated hardware
          turnups, autonomous fault triage, and data center decommissioning.
        </p>
        <p className="text-base leading-relaxed text-slate-700">
          My engineering path spans the full stack from silicon RTL to cloud-scale AI: starting as a{" "}
          <strong>Design Engineer at AMD (Xilinx)</strong> working on Deep Learning Processing Unit (DPU) IP and
          high-bandwidth video RTL, earning my <strong>Ph.D. at BITS Pilani</strong> while leading the{" "}
          <strong>IoT Tinker Lab</strong> (20+ mentored students, ₹80 Lakhs INR research grant, international
          fellowships at <strong>La Trobe University, Melbourne</strong> and{" "}
          <strong>CISCO-NUS Corporate Lab, Singapore</strong>), and co-founding <strong>KVGAI Tech</strong> as CTO
          before joining Google.
        </p>

        {/* Three Research Pillars from CV */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: "LLMs & Multi-Agent Systems",
              body: "Autonomous LLM agents, MCP & A2A protocol orchestration, hermetic evaluation frameworks, and production incident-triage agent societies.",
            },
            {
              title: "Data Center & Compute Silicon",
              body: "Scalable data center infrastructure routes, GPU microarchitecture (Blackwell B300 / Pascal), FPGA DPU IP acceleration, and hardware-software co-design.",
            },
            {
              title: "Physical AI & Robotics",
              body: "Vision-Language-Action (VLA) foundation models, Flow-Matching trajectory control, real-time edge perception, and autonomous UAV / humanoid systems.",
            },
          ].map((area) => (
            <div key={area.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="font-serif text-lg font-semibold text-slate-900">{area.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{area.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Experience Timeline */}
      <section className="mt-14">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-slate-950">
          <Briefcase className="h-5 w-5 text-blue-600" />
          Industry &amp; Research Experience
        </h2>
        <div className="mt-6 space-y-5">
          {EXPERIENCE_TIMELINE.map((item) => (
            <div
              key={`${item.org}-${item.period}`}
              className={`rounded-2xl border p-6 shadow-xs ${
                item.current
                  ? "border-teal-300 bg-gradient-to-br from-teal-50/60 via-white to-blue-50/40"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-xl font-semibold text-slate-950">{item.org}</h3>
                    {item.current && (
                      <span className="rounded-full bg-teal-600 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                        Current Role
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-sm font-medium text-slate-700">{item.role}</div>
                </div>
                <div className="text-right font-mono text-xs text-slate-500">
                  <div className="font-semibold text-slate-800">{item.period}</div>
                  <div>{item.location}</div>
                </div>
              </div>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600">
                {item.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Education */}
      <section className="mt-14">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-slate-950">
          <GraduationCap className="h-5 w-5 text-teal-600" />
          Education
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {EDUCATION_HISTORY.map((ed) => (
            <div key={ed.degree} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="font-mono text-xs font-semibold text-teal-700">{ed.period}</div>
              <h3 className="mt-1 font-serif text-lg font-semibold text-slate-950">{ed.institution}</h3>
              <div className="mt-0.5 text-sm font-medium text-slate-800">{ed.degree}</div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{ed.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Publications & Patent */}
      <section className="mt-14">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-slate-950">
          <BookOpen className="h-5 w-5 text-blue-600" />
          Selected Publications &amp; Patent (11 Papers · 1 Patent)
        </h2>
        <div className="mt-5 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-xs">
          {SELECTED_PUBLICATIONS.map((pub) => (
            <div key={pub.title} className="p-4 sm:px-6">
              <div className="font-mono text-[11px] font-semibold text-teal-700">{pub.venue}</div>
              <div className="mt-1 text-sm font-medium text-slate-900">{pub.title}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Honors & Awards */}
      <section className="mt-14">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-slate-950">
          <Award className="h-5 w-5 text-amber-600" />
          Honors, Fellowships &amp; Awards
        </h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {HONORS_AND_AWARDS.map((aw) => (
            <div key={aw.title} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-serif text-base font-semibold text-slate-950">{aw.title}</span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                  {aw.year}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{aw.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Google News Editorial Standards & Personal Views Disclaimer */}
      <section className="mt-14 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-semibold text-slate-950">
          <ShieldCheck className="h-5 w-5 text-teal-600" />
          Editorial Standards &amp; Verification Policy (Google News Compliance)
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Every monograph published on <strong>anubhavelhence.com</strong> follows strict empirical verification standards:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
          <li>
            <strong>First-Hand Hardware Evidence:</strong> All latency, VRAM, power-draw, and physics numbers are measured
            directly on physical GPUs (e.g., NVIDIA B300 SXM6 AC, NVIDIA TITAN Xp, Xilinx Kria/Zynq FPGAs) and backed by
            raw JSON/CSV logs and reproducible Python scripts.
          </li>
          <li>
            <strong>Transparent Corrections:</strong> Any errata, driver/NVRTC updates, or benchmark revisions are explicitly
            dated and logged in the article header&apos;s <code className="font-mono">updated_at</code> metadata.
          </li>
          <li>
            <strong>Personal Publication Disclaimer:</strong> All essays, benchmarks, code repositories, and opinions
            published on <strong>anubhavelhence.com</strong> represent my independent personal research and engineering
            work, and do not reflect the views, products, or positions of Google or any previous employer.
          </li>
          <li>
            <strong>Contact &amp; Inquiries:</strong> Reach me directly at{" "}
            <a href={`mailto:${AUTHOR_PROFILE.email}`} className="text-blue-600 hover:underline">
              {AUTHOR_PROFILE.email}
            </a>{" "}
            or via{" "}
            <a href={AUTHOR_PROFILE.linkedin} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
              LinkedIn
            </a>
            .
          </li>
        </ul>
      </section>

      <div className="mt-12">
        <NewsletterBox />
      </div>
    </div>
  );
}
