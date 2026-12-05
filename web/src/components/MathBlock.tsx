"use client";

import { useMemo } from "react";
import katex from "katex";

export function MathInline({ tex }: { tex: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { throwOnError: false, displayMode: false });
    } catch {
      return tex;
    }
  }, [tex]);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export function MathDisplay({ tex, caption }: { tex: string; caption?: string }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, { throwOnError: false, displayMode: true });
    } catch {
      return tex;
    }
  }, [tex]);

  return (
    <div className="my-6 overflow-x-auto rounded-xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
      <div dangerouslySetInnerHTML={{ __html: html }} />
      {caption && (
        <p className="mt-2 text-center font-mono text-xs text-slate-500">{caption}</p>
      )}
    </div>
  );
}
