"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cpu, Terminal, BookOpen, User, ArrowUpRight, Rss, FileText } from "lucide-react";
import { AUTHOR_PROFILE } from "@/lib/b300-data";

export function Navbar() {
  const pathname = usePathname();
  const nav = [
    { href: "/", label: "Home", icon: Cpu },
    { href: "/articles", label: "Research & Essays", icon: BookOpen },
    { href: "/lab", label: "GPU Repo Sandbox", icon: Terminal },
    { href: "/about", label: "Author & Bio", icon: User },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-[#FAF9F5]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3">
          <img
            src={AUTHOR_PROFILE.avatarUrl}
            alt={AUTHOR_PROFILE.name}
            width={38}
            height={38}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            data-no-lightbox="true"
            className="h-9 w-9 rounded-full object-cover shadow-sm ring-2 ring-slate-900/10 transition-transform group-hover:scale-105"
          />
          <div className="leading-tight">
            <div className="font-serif text-base font-semibold tracking-tight text-slate-900">
              Anubhav Elhence
            </div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
              Physical AI · Silicon · Robotics
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {nav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/rss.xml"
            title="RSS Feed (Google News)"
            className="hidden rounded-full border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-slate-300 hover:text-amber-600 sm:inline-flex"
          >
            <Rss className="h-3.5 w-3.5" />
          </Link>
          <a
            href={AUTHOR_PROFILE.cvUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Download Curriculum Vitae (PDF)"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-slate-900 hover:text-slate-950"
          >
            <FileText className="h-3.5 w-3.5 text-teal-700" />
            CV
          </a>
          <a
            href={AUTHOR_PROFILE.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            LinkedIn
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </header>
  );
}
