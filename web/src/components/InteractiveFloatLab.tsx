"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Sliders } from "lucide-react";
import { API_URL } from "@/lib/b300-data";

interface FormatRow {
  dtype: string;
  exponent_bits: number;
  mantissa_bits: number;
  max_finite: string;
  x_quantized: number | null;
  relu2_val: number | null;
  relu2_status: "finite" | "overflow_inf" | "nan";
  rmsnorm_x4_status: "finite" | "overflow_inf" | "silent_zero" | "nan";
  sign_bit: number;
  exponent_bin: string;
  mantissa_bin: string;
  hex_repr: string;
}

interface ProbeResponse {
  input_x: number;
  exact_relu2: number;
  fp16_threshold: number;
  fp16_crashed: boolean;
  bf16_safe: boolean;
  formats: FormatRow[];
  engineering_note: string;
}

function localProbe(x: number): ProbeResponse {
  const exact = Math.max(0, x) ** 2;
  const f32Buf = new ArrayBuffer(4);
  const f32View = new DataView(f32Buf);
  f32View.setFloat32(0, x, false);
  const u32 = f32View.getUint32(0, false);
  const b32 = u32.toString(2).padStart(32, "0");

  // BF16 upper 16 bits
  const u16bf = (u32 + 0x7fff + ((u32 >>> 16) & 1)) >>> 16;
  const bbf = (u16bf & 0xffff).toString(2).padStart(16, "0");

  // FP16 approx
  const fp16Overflow = exact > 65504;
  const rmsSilentZero = !fp16Overflow && exact * exact > 65504;

  // Approximate FP16 bits for display
  const sign = x < 0 ? 1 : 0;
  const absX = Math.abs(x);
  let exp16 = 0;
  let mant16 = 0;
  if (absX > 0) {
    const e = Math.floor(Math.log2(absX));
    exp16 = Math.max(0, Math.min(31, e + 15));
    const norm = absX / Math.pow(2, e) - 1;
    mant16 = Math.max(0, Math.min(1023, Math.round(norm * 1024)));
  }
  const u16fp = (sign << 15) | (exp16 << 10) | mant16;
  const b16 = u16fp.toString(2).padStart(16, "0");

  let note = `Safe zone: x=${x.toFixed(1)} → relu2(x)=${exact.toLocaleString(undefined, { maximumFractionDigits: 1 })} stays below both the FP16 RMSNorm x⁴ cliff (~16.0) and the hard FP16 relu2 overflow cliff (255.94).`;
  if (fp16Overflow) {
    note = `OVERFLOW CRASH! Because Alpamayo 2 Edge uses squared ReLU (relu2(x) = max(0,x)²), x=${x.toFixed(1)} produces ${exact.toLocaleString(undefined, { maximumFractionDigits: 1 })} > 65,504 (FP16 max) → +Inf → RMSNorm NaN → WaypointPolicy raises ValueError('nonfinite waypoints')! BF16 keeps all 8 FP32 exponent bits and stays rock-solid.`;
  } else if (rmsSilentZero) {
    note = `SILENT RMSNORM ZEROING ZONE! relu2(${x.toFixed(1)}) = ${exact.toLocaleString(undefined, { maximumFractionDigits: 1 })} fits in FP16 (< 65,504), but squaring it again inside un-upcast FP16 RMSNorm computes x⁴ = ${(exact * exact).toExponential(2)} → +Inf, silently collapsing y / √(+Inf) to 0.0!`;
  }

  return {
    input_x: x,
    exact_relu2: exact,
    fp16_threshold: 255.9375,
    fp16_crashed: fp16Overflow,
    bf16_safe: true,
    engineering_note: note,
    formats: [
      {
        dtype: "FP32",
        exponent_bits: 8,
        mantissa_bits: 23,
        max_finite: "3.40 × 10³⁸",
        x_quantized: x,
        relu2_val: exact,
        relu2_status: "finite",
        rmsnorm_x4_status: "finite",
        sign_bit: Number(b32[0]),
        exponent_bin: b32.slice(1, 9),
        mantissa_bin: b32.slice(9),
        hex_repr: `0x${u32.toString(16).toUpperCase().padStart(8, "0")}`,
      },
      {
        dtype: "FP16",
        exponent_bits: 5,
        mantissa_bits: 10,
        max_finite: "65,504",
        x_quantized: x,
        relu2_val: fp16Overflow ? null : exact,
        relu2_status: fp16Overflow ? "overflow_inf" : "finite",
        rmsnorm_x4_status: fp16Overflow ? "nan" : rmsSilentZero ? "silent_zero" : "finite",
        sign_bit: Number(b16[0]),
        exponent_bin: b16.slice(1, 6),
        mantissa_bin: b16.slice(6),
        hex_repr: `0x${u16fp.toString(16).toUpperCase().padStart(4, "0")}`,
      },
      {
        dtype: "BF16",
        exponent_bits: 8,
        mantissa_bits: 7,
        max_finite: "3.39 × 10³⁸",
        x_quantized: x,
        relu2_val: exact,
        relu2_status: "finite",
        rmsnorm_x4_status: "finite",
        sign_bit: Number(bbf[0]),
        exponent_bin: bbf.slice(1, 9),
        mantissa_bin: bbf.slice(9),
        hex_repr: `0x${(u16bf & 0xffff).toString(16).toUpperCase().padStart(4, "0")}`,
      },
    ],
  };
}

export function InteractiveFloatLab() {
  const [x, setX] = useState<number>(260);
  const [data, setData] = useState<ProbeResponse>(() => localProbe(260));
  const [backendSynced, setBackendSynced] = useState(false);

  useEffect(() => {
    setData(localProbe(x));
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`${API_URL}/api/sandbox/float-probe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ x }),
        signal: ctrl.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) {
            setData(d);
            setBackendSynced(true);
          }
        })
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [x]);

  const presets = [
    { label: "x = 12 (Safe)", val: 12 },
    { label: "x = 50 (Silent RMSNorm 0)", val: 50 },
    { label: "x = 255.0 (Safe Edge)", val: 255 },
    { label: "x = 260.0 (Live B300 Crash!)", val: 260 },
    { label: "x = 500.0 (Deep Outlier)", val: 500 },
  ];

  return (
    <div className="my-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-blue-600" />
          <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-800">
            Interactive IEEE-754 Bit Inspector &amp; Live relu2(x) = max(0,x)² Overflow Lab
          </h4>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
          {backendSynced ? "FastAPI NumPy Verified" : "Live Client IEEE-754"}
        </span>
      </div>

      {/* Controls */}
      <div className="mt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label className="font-mono text-sm font-semibold text-slate-900">
            Pre-activation input <span className="text-blue-600">x = {x.toFixed(1)}</span>
          </label>
          <span className="font-mono text-xs text-slate-500">
            Exact relu2(x) ={" "}
            <strong className={data.fp16_crashed ? "text-rose-600" : "text-slate-900"}>
              {data.exact_relu2.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </strong>{" "}
            (FP16 cliff at x = 255.94)
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={500}
          step={0.5}
          value={x}
          onChange={(e) => setX(parseFloat(e.target.value))}
          className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-blue-600"
        />

        <div className="mt-3 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.val}
              onClick={() => setX(p.val)}
              className={`rounded-full border px-3 py-1 font-mono text-xs transition ${
                Math.abs(x - p.val) < 0.1
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bit layout rows */}
      <div className="mt-6 space-y-3">
        {data.formats.map((row) => {
          const isCrash = row.relu2_status !== "finite";
          const isSilent = row.rmsnorm_x4_status === "silent_zero";
          return (
            <div
              key={row.dtype}
              className={`rounded-xl border p-4 transition ${
                isCrash
                  ? "border-rose-300 bg-rose-50/70"
                  : isSilent
                  ? "border-amber-300 bg-amber-50/70"
                  : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="rounded-md bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                    {row.dtype}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    1 sign · {row.exponent_bits} exp · {row.mantissa_bits} mantissa · Max {row.max_finite}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs font-semibold">
                  <span className="text-slate-500">{row.hex_repr}</span>
                  {isCrash ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-white">
                      <AlertTriangle className="h-3 w-3" /> +Inf → NaN CRASH
                    </span>
                  ) : isSilent ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-slate-950">
                      <AlertTriangle className="h-3 w-3" /> RMSNorm x⁴ → 0.0
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-white">
                      <CheckCircle2 className="h-3 w-3" />{" "}
                      {row.relu2_val !== null
                        ? row.relu2_val.toLocaleString(undefined, { maximumFractionDigits: 1 })
                        : "Finite"}
                    </span>
                  )}
                </div>
              </div>

              {/* Actual binary bit boxes */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                <span className="rounded bg-slate-300 px-1.5 py-0.5 font-bold text-slate-900" title="Sign bit">
                  {row.sign_bit}
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-bold tracking-wider ${
                    row.exponent_bits === 5
                      ? "bg-rose-200 text-rose-950"
                      : "bg-blue-200 text-blue-950"
                  }`}
                  title="Exponent bits (Dynamic Range)"
                >
                  {row.exponent_bin}
                </span>
                <span
                  className="rounded bg-teal-100 px-2 py-0.5 tracking-wider text-teal-950"
                  title="Mantissa bits (Precision)"
                >
                  {row.mantissa_bin}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Engineering Verdict */}
      <div
        className={`mt-5 rounded-xl border p-4 text-sm leading-relaxed ${
          data.fp16_crashed
            ? "border-rose-200 bg-rose-50 text-rose-950"
            : "border-slate-200 bg-slate-50 text-slate-800"
        }`}
      >
        <strong className="font-mono text-xs uppercase tracking-wider">Engineering Verdict: </strong>
        {data.engineering_note}
      </div>
    </div>
  );
}
