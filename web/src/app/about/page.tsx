import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { AUTHOR_PROFILE } from "@/lib/b300-data";
import { AuthorBioCard, NewsletterBox } from "@/components/AuthorBioCard";

export const metadata: Metadata = {
  title: "About Anubhav Elhence — Biography & Editorial Standards",
  description:
    "Official author biography, BITS Pilani Ph.D. research credentials, IoT Tinker Lab leadership, and Google News editorial standards for anubhavelhence.com.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="font-mono text-xs font-bold uppercase tracking-widest text-teal-700">
        Author Profile &amp; Publisher Transparency
      </div>
      <h1 className="mt-2 font-serif text-4xl font-semibold text-slate-950">
        {AUTHOR_PROFILE.name}
      </h1>
      <p className="mt-2 text-lg font-medium text-slate-700">
        {AUTHOR_PROFILE.role} · {AUTHOR_PROFILE.affiliation}
      </p>

      <div className="mt-5">
        <a
          href={AUTHOR_PROFILE.cvUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
        >
          <FileText className="h-4 w-4" />
          Download Full Curriculum Vitae (PDF)
        </a>
      </div>

      <AuthorBioCard />

      <div className="prose-editorial mt-10">
        <h2>Research Focus &amp; Engineering Philosophy</h2>
        <p>
          I am a Ph.D. researcher at <strong>BITS Pilani</strong>, working under the{" "}
          <strong>ASEAN-India Collaborative Project funded by SERB-DST</strong>. My research sits at the intersection of
          hardware and intelligence: real-time computer vision, FPGA/GPU hardware-software codesign, Vision-Language-Action
          (VLA) foundation models, autonomous robotics, and embedded systems.
        </p>
        <p>
          As <strong>Lab In-Charge of the IoT Tinker Lab</strong> at BITS Pilani, I have mentored over 20 engineering
          students and managed ₹80 Lakhs INR in funded research infrastructure—spanning IT, R&amp;D, telecommunications,
          and defense applications.
        </p>

        <h2>Editorial Standards &amp; Verification Policy (Google News Compliance)</h2>
        <p>
          Every monograph published on <strong>anubhavelhence.com</strong> follows strict empirical verification standards:
        </p>
        <ul className="list-disc space-y-2 pl-6 text-slate-700">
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
      </div>

      <div className="mt-12">
        <NewsletterBox />
      </div>
    </div>
  );
}
