"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Maximize2, Minimize2, X } from "lucide-react";

interface ActiveImage {
  src: string;
  alt: string;
  caption?: string;
}

export function GlobalImageLightbox() {
  const [active, setActive] = useState<ActiveImage | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.tagName !== "IMG") return;

      const img = target as HTMLImageElement;
      if (img.dataset.noLightbox === "true") return;
      // Skip tiny UI avatars/icons inside links or buttons unless explicitly marked zoomable
      if (img.closest("a") && img.dataset.lightbox !== "true") return;
      if (img.closest("button") && img.dataset.lightbox !== "true") return;
      const rect = img.getBoundingClientRect();
      if (rect.width < 56 && rect.height < 56 && img.dataset.lightbox !== "true") return;

      const src = img.dataset.fullSrc || img.currentSrc || img.src;
      if (!src) return;

      const fig = img.closest("figure");
      const figcaption = fig?.querySelector("figcaption")?.textContent?.trim();

      e.preventDefault();
      e.stopPropagation();
      setZoomed(false);
      setActive({
        src,
        alt: img.alt || "Fullscreen technical figure",
        caption: figcaption || img.alt || undefined,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={active.alt}
      onClick={() => setActive(null)}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-slate-950/92 p-3 backdrop-blur-md sm:p-6"
    >
      {/* Top Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-3 flex w-full max-w-7xl items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-slate-200 shadow-lg"
      >
        <div className="truncate font-mono text-xs text-teal-300">
          {active.caption || active.alt}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:bg-slate-700"
            title={zoomed ? "Fit to screen" : "Zoom in"}
          >
            {zoomed ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {zoomed ? "Fit" : "Zoom"}
          </button>
          <a
            href={active.src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-200 hover:bg-slate-700"
          >
            Original <ExternalLink className="h-3 w-3" />
          </a>
          <button
            type="button"
            onClick={() => setActive(null)}
            className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-rose-600 hover:text-white"
            aria-label="Close fullscreen image"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Image Viewport */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          setZoomed((z) => !z);
        }}
        className={`flex max-h-[86vh] w-full max-w-7xl rounded-2xl border border-slate-800/80 bg-slate-900/60 p-2 ${
          zoomed
            ? "cursor-zoom-out items-start justify-start overflow-auto"
            : "cursor-zoom-in items-center justify-center overflow-hidden"
        }`}
      >
        <img
          src={active.src}
          alt={active.alt}
          data-no-lightbox="true"
          className={
            zoomed
              ? "h-auto w-[140%] max-w-none shrink-0 rounded-xl bg-white/5 sm:w-[130%]"
              : "max-h-[82vh] w-auto max-w-full rounded-xl object-contain transition-transform duration-200"
          }
        />
      </div>

      <div className="mt-2 font-mono text-[11px] text-slate-400">
        Click image to toggle zoom · Press Esc or click outside to close
      </div>
    </div>
  );
}
