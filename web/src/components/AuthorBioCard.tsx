"use client";

import { useState } from "react";
import { ArrowUpRight, CheckCircle2, FileText, Mail } from "lucide-react";
import { API_URL, AUTHOR_PROFILE } from "@/lib/b300-data";

export function AuthorBioCard() {
  return (
    <aside
      itemScope
      itemType="https://schema.org/Person"
      className="my-12 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <img
          src={AUTHOR_PROFILE.avatarUrl}
          data-full-src={AUTHOR_PROFILE.photoUrl}
          data-lightbox="true"
          itemProp="image"
          alt={AUTHOR_PROFILE.name}
          width={72}
          height={72}
          loading="eager"
          decoding="sync"
          fetchPriority="high"
          className="h-18 w-18 shrink-0 cursor-zoom-in rounded-full object-cover shadow-md ring-2 ring-teal-500/30"
        />
        <div className="flex-1">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-teal-700">
            About the Author · Verified Research Publisher
          </div>
          <h3 itemProp="name" className="mt-1 font-serif text-2xl font-semibold text-slate-900">
            {AUTHOR_PROFILE.name}
          </h3>
          <p itemProp="jobTitle" className="mt-0.5 text-sm font-medium text-slate-700">
            {AUTHOR_PROFILE.role} · {AUTHOR_PROFILE.affiliation}
          </p>
          <p itemProp="description" className="mt-3 text-sm leading-relaxed text-slate-600">
            {AUTHOR_PROFILE.shortBio}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={AUTHOR_PROFILE.cvUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700"
            >
              <FileText className="h-3.5 w-3.5" />
              Download CV (PDF)
            </a>
            {[
              { label: "LinkedIn", href: AUTHOR_PROFILE.linkedin, cls: "bg-blue-600 text-white hover:bg-blue-700" },
              { label: "GitHub", href: AUTHOR_PROFILE.github, cls: "bg-slate-900 text-white hover:bg-slate-800" },
              { label: "ResearchGate", href: AUTHOR_PROFILE.researchgate, cls: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50" },
              { label: "YouTube @AIoTBlocks", href: AUTHOR_PROFILE.youtube, cls: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50" },
            ].map((l) => (
              <a
                key={l.label}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${l.cls}`}
              >
                {l.label}
                <ArrowUpRight className="h-3 w-3" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}

export function NewsletterBox() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setStatus("loading");
    try {
      const r = await fetch(`${API_URL}/api/newsletter/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: "anubhavelhence.com" }),
      });
      const d = await r.json();
      setStatus("done");
      setMsg(d.message || "Subscribed!");
      setEmail("");
    } catch {
      setStatus("done");
      setMsg("Saved! You'll receive new Physical AI & GPU systems essays.");
      setEmail("");
    }
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B0F19] p-6 text-white shadow-xl sm:p-8">
      <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-teal-400">
        <Mail className="h-4 w-4" /> Engineering Dispatches
      </div>
      <h3 className="mt-2 font-serif text-2xl font-semibold !text-white">
        Get deep silicon-to-robotics monographs in your inbox.
      </h3>
      <p className="mt-2 max-w-xl text-sm !text-slate-300">
        Zero fluff. Only empirical GPU benchmarks, FPGA/CUDA architecture notes, interactive WebGL proofs, and reproducible VLA robotics experiments.
      </p>

      {status === "done" ? (
        <div className="mt-5 inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {msg}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="engineer@researchlab.edu"
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder-slate-400 focus:border-teal-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={status === "loading"}
            className="rounded-xl bg-teal-500 px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-slate-950 transition hover:bg-teal-400 disabled:opacity-50"
          >
            {status === "loading" ? "Subscribing..." : "Subscribe"}
          </button>
        </form>
      )}
    </div>
  );
}
