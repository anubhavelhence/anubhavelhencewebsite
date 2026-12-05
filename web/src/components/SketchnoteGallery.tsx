"use client";

import { useState } from "react";
import { X, ZoomIn } from "lucide-react";
import { SKETCHNOTE_LIST } from "@/lib/media";

export function SketchnoteGallery() {
  const [active, setActive] = useState<(typeof SKETCHNOTE_LIST)[number] | null>(null);

  return (
    <div className="my-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SKETCHNOTE_LIST.map((item) => (
          <button
            key={item.id}
            onClick={() => setActive(item)}
            className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xs transition hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md"
          >
            <div className="relative aspect-video overflow-hidden bg-[#FAF8F2]">
              <img
                src={item.url}
                alt={item.title}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <div className="absolute right-2 bottom-2 rounded-full bg-slate-900/80 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                <ZoomIn className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="p-3">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-teal-700">
                Diagram #{item.id} · {item.chapter}
              </div>
              <div className="mt-0.5 text-xs font-semibold text-slate-900 line-clamp-2">
                {item.title}
              </div>
            </div>
          </button>
        ))}
      </div>

      {active && (
        <div
          onClick={() => setActive(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] max-w-6xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="font-mono text-xs font-semibold text-teal-300">
                Diagram #{active.id} — {active.title}
              </span>
              <button
                onClick={() => setActive(null)}
                className="rounded-full bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={active.url}
              alt={active.title}
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
