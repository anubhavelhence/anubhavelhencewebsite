"use client";

import { useState } from "react";
import { Compass, Film, ShieldCheck } from "lucide-react";
import { MEDIA } from "@/lib/media";

export function UnitreeG1SimTheater() {
  const [videoTab, setVideoTab] = useState<"closed" | "episode17">("closed");
  const [yawDeg, setYawDeg] = useState<number>(88.6);

  // Compute if the goal rug (located ahead-left at angle ~22° relative to world X) stays inside 68° FOV (±34°)
  const goalAngleDeg = 18;
  const deltaAngle = Math.abs(yawDeg - goalAngleDeg);
  const rugVisible = deltaAngle <= 34;

  // SVG cone math
  const rad = (d: number) => (d * Math.PI) / 180;
  const cx = 110;
  const cy = 135;
  const coneLen = 155;
  const leftA = rad(-yawDeg - 34);
  const rightA = rad(-yawDeg + 34);
  const x1 = cx + coneLen * Math.cos(leftA);
  const y1 = cy + coneLen * Math.sin(leftA);
  const x2 = cx + coneLen * Math.cos(rightA);
  const y2 = cy + coneLen * Math.sin(rightA);

  return (
    <div className="my-8 space-y-6">
      {/* Real B300 MuJoCo MP4 Theater */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F19] text-slate-100 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-emerald-400" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Real B300 MuJoCo + 50 Hz GEAR-SONIC Simulation Recordings
            </span>
          </div>
          <div className="flex rounded-full bg-slate-900 p-1 ring-1 ring-slate-700">
            <button
              onClick={() => setVideoTab("closed")}
              className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition ${
                videoTab === "closed" ? "bg-emerald-500 text-slate-950" : "text-slate-400 hover:text-white"
              }`}
            >
              Closed-Loop Obstacle VLA (Split-Screen)
            </button>
            <button
              onClick={() => setVideoTab("episode17")}
              className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition ${
                videoTab === "episode17" ? "bg-sky-500 text-slate-950" : "text-slate-400 hover:text-white"
              }`}
            >
              Episode 17 Curved Walk (4.56m)
            </button>
          </div>
        </div>

        <div className="p-4">
          <video
            key={videoTab}
            src={videoTab === "closed" ? MEDIA.videos.closedLoopVla : MEDIA.videos.g1MujocoWalk}
            controls
            playsInline
            muted
            loop
            className="mx-auto aspect-video w-full rounded-xl border border-slate-800 bg-black"
          />
          <div className="mt-3 grid gap-3 text-xs sm:grid-cols-4">
            {videoTab === "closed" ? (
              <>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">VLA REPLANNING</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-teal-300">10 Cycles · 253.7 ms</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">COLLISIONS / FALLS</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400">0 Falls · 0 Hits</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">PELVIS STABILITY</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-sky-300">Min Z 0.747m · 6.73°</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">CLOSED-LOOP FINDING</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">+88.6° FOV Blind-Spot</div>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">DISTANCE / GOAL ERR</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400">4.56 m · 9.3 cm err</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">50 Hz ONNX TRACKER</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-teal-300">2.49 ms (8× RT margin)</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">PEAK JOINT TORQUE</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-amber-300">42.44 N·m (RMS 7.23)</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-3">
                  <div className="font-mono text-[10px] text-slate-400">DOUBLE SUPPORT</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-sky-300">48.4% Stance · 335 N</div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Interactive 68° Monocular FOV Blind-Spot & Unitree G1 Hardware Explainer */}
      <div className="grid items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-12">
        <div className="flex flex-col items-center justify-center lg:col-span-4">
          <img
            src={MEDIA.cutouts.unitreeG1}
            alt="Unitree G1 29-DOF Humanoid Cutout"
            className="animate-float-slow h-64 w-auto object-contain drop-shadow-[0_14px_22px_rgba(13,148,136,0.22)]"
          />
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 font-mono text-[11px] font-semibold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" /> 29-DOF QDD Actuators · Head D455 (68° FOV)
          </div>
        </div>

        <div className="lg:col-span-8">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-slate-800">
            <Compass className="h-4 w-4 text-blue-600" />
            Interactive Lab · Why +88.6° Heading Overshoot Blinded the Monocular Camera
          </div>
          <p className="mt-2 text-sm text-slate-600">
            In Cycles 7–8 of our real B300 closed-loop run, two consecutive <code className="font-mono">+45°</code> left-turn commands rotated the G1&apos;s torso to <strong>+88.6°</strong>—sweeping the emerald goal rug completely out of its <strong>68° horizontal RealSense D455 FOV</strong>. Drag the yaw slider to reproduce the exact blind-spot failure!
          </p>

          <div className="mt-4 grid items-center gap-4 sm:grid-cols-2">
            <svg viewBox="0 0 320 220" className="w-full rounded-xl border border-slate-200 bg-slate-950">
              {/* Goal rug at world (245, 90) -> angle ~18° */}
              <rect
                x={235}
                y={74}
                width={42}
                height={34}
                rx={4}
                fill={rugVisible ? "#10b981" : "#334155"}
                stroke="#6ee7b7"
                strokeWidth={2}
              />
              <text x={233} y={66} fill="#6ee7b7" fontSize={9} fontFamily="monospace">
                GOAL RUG
              </text>

              {/* 68° FOV cone */}
              <polygon
                points={`${cx},${cy} ${x1},${y1} ${x2},${y2}`}
                fill={rugVisible ? "rgba(20, 184, 166, 0.25)" : "rgba(244, 63, 94, 0.22)"}
                stroke={rugVisible ? "#14b8a6" : "#f43f5e"}
                strokeWidth={1.5}
              />
              {/* G1 body */}
              <circle cx={cx} cy={cy} r={10} fill="#38bdf8" />
              <text x={cx - 6} y={cy + 3} fill="#0f172a" fontSize={8} fontWeight="bold" fontFamily="monospace">
                G1
              </text>
              <text x={14} y={204} fill="#cbd5e1" fontSize={10} fontFamily="monospace">
                Yaw = +{yawDeg.toFixed(1)}° | 68° Monocular FOV
              </text>
            </svg>

            <div className="space-y-3">
              <div>
                <label className="font-mono text-xs font-semibold text-slate-700">
                  Robot Heading Yaw: <span className="text-blue-600">+{yawDeg.toFixed(1)}°</span>
                </label>
                <input
                  type="range"
                  min={-15}
                  max={110}
                  step={0.2}
                  value={yawDeg}
                  onChange={(e) => setYawDeg(parseFloat(e.target.value))}
                  className="mt-1.5 w-full accent-blue-600"
                />
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => setYawDeg(20)}
                    className="rounded-full border border-slate-200 px-2.5 py-0.5 font-mono text-[11px] hover:bg-slate-100"
                  >
                    Cycle 6 (+20° Locked)
                  </button>
                  <button
                    onClick={() => setYawDeg(88.6)}
                    className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-[11px] text-rose-700 hover:bg-rose-100"
                  >
                    Cycle 8 (+88.6° Blind!)
                  </button>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3 font-mono text-xs ${
                  rugVisible
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-rose-200 bg-rose-50 text-rose-900"
                }`}
              >
                {rugVisible
                  ? "✓ GOAL RUG INSIDE 68° FOV — VLA tracks landmark cleanly toward doorway."
                  : "✕ BLIND SPOT! Goal rug rotated outside 68° FOV — closed-loop drift begins! Fix: multi-camera surround rig or yaw-damped waypoint horizon."}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
