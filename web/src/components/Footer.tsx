import Link from "next/link";
import { AUTHOR_PROFILE } from "@/lib/b300-data";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src={AUTHOR_PROFILE.avatarUrl}
                alt={AUTHOR_PROFILE.name}
                width={32}
                height={32}
                loading="eager"
                decoding="sync"
                data-no-lightbox="true"
                className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-300"
              />
              <span className="font-serif text-lg font-semibold text-slate-900">
                anubhavelhence.com
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Interactive systems monographs & empirical hardware benchmarks by{" "}
              <strong className="text-slate-900">{AUTHOR_PROFILE.name}</strong> —{" "}
              {AUTHOR_PROFILE.affiliation}.
            </p>
          </div>

          <div>
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500">
              Publication & Feeds
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link href="/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid" className="hover:text-slate-900">
                  Flagship: NVIDIA Alpamayo 2 Edge on B300
                </Link>
              </li>
              <li>
                <Link href="/lab" className="hover:text-slate-900">
                  Interactive GPU Repo & Filesystem Sandbox
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-slate-900">
                  Author Biography & Editorial Policy
                </Link>
              </li>
              <li className="flex gap-3 pt-1 font-mono text-xs">
                <Link href="/rss.xml" className="text-teal-700 hover:underline">
                  RSS 2.0
                </Link>
                <Link href="/news-sitemap.xml" className="text-teal-700 hover:underline">
                  Google News Sitemap
                </Link>
                <Link href="/sitemap.xml" className="text-teal-700 hover:underline">
                  Sitemap
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500">
              Connect & Research Profiles
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <a href={AUTHOR_PROFILE.cvUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-teal-700 hover:underline">
                  Curriculum Vitae — Download CV (PDF)
                </a>
              </li>
              <li>
                <a href={AUTHOR_PROFILE.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-blue-600">
                  LinkedIn — /in/anubhavelhence
                </a>
              </li>
              <li>
                <a href={AUTHOR_PROFILE.github} target="_blank" rel="noopener noreferrer" className="hover:text-slate-900">
                  GitHub — @anubhavelhence
                </a>
              </li>
              <li>
                <a href={AUTHOR_PROFILE.researchgate} target="_blank" rel="noopener noreferrer" className="hover:text-teal-700">
                  ResearchGate — Anubhav Elhence
                </a>
              </li>
              <li>
                <a href={AUTHOR_PROFILE.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-red-600">
                  YouTube — @AIoTBlocks
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <span>© {new Date().getFullYear()} Anubhav Elhence. Built for deep technical education.</span>
          <span className="font-mono">Next.js 15 · FastAPI · Supabase · Three.js WebGL</span>
        </div>
      </div>
    </footer>
  );
}
