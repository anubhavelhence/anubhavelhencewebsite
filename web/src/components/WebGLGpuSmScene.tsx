"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Cpu, Zap } from "lucide-react";
import { MEDIA } from "@/lib/media";

type ArchMode = "blackwell" | "pascal";

export function WebGLGpuSmScene() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [arch, setArch] = useState<ArchMode>("blackwell");
  const archRef = useRef<ArchMode>(arch);
  archRef.current = arch;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = 370;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f19);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(8.5, 7.2, 9.5);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Lighting
    const amb = new THREE.AmbientLight(0xdbeafe, 0.75);
    scene.add(amb);
    const dir = new THREE.DirectionalLight(0x38bdf8, 1.3);
    dir.position.set(10, 14, 8);
    scene.add(dir);
    const rim = new THREE.PointLight(0x14b8a6, 2.2, 30);
    rim.position.set(-6, 5, -6);
    scene.add(rim);

    // Subtle silicon substrate base
    const baseGeo = new THREE.BoxGeometry(10.5, 0.3, 6.8);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.65,
      roughness: 0.35,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.25;
    scene.add(baseMesh);

    const gridHelper = new THREE.GridHelper(18, 24, 0x1e293b, 0x111827);
    gridHelper.position.y = -0.42;
    scene.add(gridHelper);

    // Group for dynamic SM blocks
    const smGroup = new THREE.Group();
    scene.add(smGroup);

    const cudaCores: THREE.Mesh[] = [];
    const tensorCores: THREE.Mesh[] = [];
    const fp16Tiny: THREE.Mesh[] = [];
    const hbmStacks: THREE.Mesh[] = [];

    // 8 HBM3e / GDDR stacks flanking the SM die
    const hbmGeo = new THREE.BoxGeometry(0.95, 1.45, 0.95);
    for (let side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x0f766e,
          emissiveIntensity: 0.35,
          metalness: 0.7,
          roughness: 0.25,
        });
        const m = new THREE.Mesh(hbmGeo, mat);
        m.position.set(side * 4.3, 0.62, -2.1 + i * 1.4);
        smGroup.add(m);
        hbmStacks.push(m);
      }
    }

    // 8x6 Scalar FP32 CUDA Cores on left/center
    const coreGeo = new THREE.BoxGeometry(0.42, 0.32, 0.42);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x2563eb,
          emissive: 0x1d4ed8,
          emissiveIntensity: 0.3,
          metalness: 0.4,
          roughness: 0.3,
        });
        const m = new THREE.Mesh(coreGeo, mat);
        m.position.set(-2.9 + c * 0.58, 0.12, -1.7 + r * 0.68);
        smGroup.add(m);
        cudaCores.push(m);
      }
    }

    // 4x4 Systolic Tensor Core Tiles on right (active in Blackwell, hidden in Pascal)
    const tcGeo = new THREE.BoxGeometry(0.72, 0.56, 0.72);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x14b8a6,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.65,
          metalness: 0.3,
          roughness: 0.2,
        });
        const m = new THREE.Mesh(tcGeo, mat);
        m.position.set(0.95 + c * 0.96, 0.24, -1.05 + r * 1.05);
        smGroup.add(m);
        tensorCores.push(m);
      }
    }

    // Tiny crimson 1:64 FP16 units (visible in Pascal mode)
    const fp16Geo = new THREE.BoxGeometry(0.52, 0.38, 0.52);
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        emissive: 0xef4444,
        emissiveIntensity: 0.8,
        metalness: 0.3,
        roughness: 0.3,
      });
      const m = new THREE.Mesh(fp16Geo, mat);
      m.position.set(1.4 + i * 0.85, 0.15, 0);
      smGroup.add(m);
      fp16Tiny.push(m);
    }

    let animId = 0;
    let isDragging = false;
    let prevX = 0;
    let rotY = -0.35;

    const onDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      rotY += (e.clientX - prevX) * 0.008;
      prevX = e.clientX;
    };
    const onUp = () => {
      isDragging = false;
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const isBlackwell = archRef.current === "blackwell";

      if (!isDragging) rotY += 0.0028;
      smGroup.rotation.y = rotY;

      // Animate CUDA cores (scalar lockstep pulse)
      cudaCores.forEach((m, idx) => {
        const wave = Math.sin(t * 3.5 + idx * 0.25);
        m.scale.y = isBlackwell ? 1 + 0.15 * Math.max(0, wave) : 1 + 0.55 * Math.max(0, wave);
        (m.material as THREE.MeshStandardMaterial).emissiveIntensity = isBlackwell
          ? 0.22 + 0.2 * Math.max(0, wave)
          : 0.35 + 0.65 * Math.max(0, wave);
      });

      // Animate Tensor Cores (systolic diagonal matrix wave in Blackwell!)
      tensorCores.forEach((m, idx) => {
        m.visible = isBlackwell;
        if (isBlackwell) {
          const r = Math.floor(idx / 3);
          const c = idx % 3;
          const systolic = Math.sin(t * 5.0 - (r + c) * 0.85);
          m.position.y = 0.28 + Math.max(0, systolic) * 0.35;
          m.scale.y = 1 + Math.max(0, systolic) * 0.65;
          (m.material as THREE.MeshStandardMaterial).emissiveIntensity =
            0.4 + Math.max(0, systolic) * 1.1;
        }
      });

      // Animate Pascal 1:64 tiny FP16 units
      fp16Tiny.forEach((m, idx) => {
        m.visible = !isBlackwell;
        if (!isBlackwell) {
          const blink = 0.5 + 0.5 * Math.sin(t * 7 + idx * 1.5);
          (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + blink * 1.1;
        }
      });

      // HBM bandwidth glow
      hbmStacks.forEach((m, idx) => {
        const mat = m.material as THREE.MeshStandardMaterial;
        const pulse = 0.5 + 0.5 * Math.sin(t * (isBlackwell ? 6 : 2) + idx * 0.6);
        mat.emissive.setHex(isBlackwell ? 0x06b6d4 : 0xd97706);
        mat.emissiveIntensity = 0.2 + pulse * (isBlackwell ? 0.75 : 0.35);
      });

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="my-8 overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F19] text-slate-100 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Cpu className="h-4 w-4 text-teal-400" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-300">
            Interactive WebGL 3D · Inside a GPU Streaming Multiprocessor (SM)
          </span>
        </div>
        <div className="flex rounded-full bg-slate-900 p-1 ring-1 ring-slate-700">
          <button
            type="button"
            onClick={() => setArch("blackwell")}
            aria-pressed={arch === "blackwell"}
            className={`cursor-pointer rounded-full px-3.5 py-1 font-mono text-xs font-semibold transition ${
              arch === "blackwell"
                ? "bg-teal-400 text-slate-950 shadow-sm"
                : "bg-transparent text-slate-400 hover:text-white"
            }`}
          >
            Blackwell B300 (sm_103)
          </button>
          <button
            type="button"
            onClick={() => setArch("pascal")}
            aria-pressed={arch === "pascal"}
            className={`cursor-pointer rounded-full px-3.5 py-1 font-mono text-xs font-semibold transition ${
              arch === "pascal"
                ? "bg-amber-400 text-slate-950 shadow-sm"
                : "bg-transparent text-slate-400 hover:text-white"
            }`}
          >
            TITAN Xp Pascal (sm_61)
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12">
        <div className="relative lg:col-span-8">
          <div ref={mountRef} className="h-[370px] w-full cursor-grab active:cursor-grabbing" />
          <div className="pointer-events-none absolute bottom-3 left-4 rounded-md bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] text-slate-400 backdrop-blur">
            Drag horizontally to orbit 3D SM die ·{" "}
            {arch === "blackwell"
              ? "Cyan tiles = Systolic Tensor Cores (16×8×16 MMA/clk)"
              : "Red blocks = 1:64 FP16 units (No Tensor Cores, No BF16)"}
          </div>
        </div>

        <div className="flex flex-col justify-between border-t border-slate-800 bg-slate-950/60 p-5 lg:col-span-4 lg:border-t-0 lg:border-l">
          <div>
            <div className="flex items-center justify-center rounded-xl border border-slate-800/80 bg-slate-900/50 p-3">
              <img
                src={arch === "blackwell" ? MEDIA.cutouts.blackwellB300 : MEDIA.cutouts.titanXp}
                alt={arch === "blackwell" ? "NVIDIA Blackwell B300 SXM6 Cutout" : "NVIDIA TITAN Xp Cutout"}
                className="animate-float-slow h-28 w-auto object-contain drop-shadow-[0_12px_20px_rgba(20,184,166,0.28)]"
              />
            </div>

            <h4 className="mt-4 font-serif text-lg font-semibold text-white">
              {arch === "blackwell"
                ? "NVIDIA B300 SXM6 AC (sm_103)"
                : "NVIDIA TITAN Xp (GP102, sm_61)"}
            </h4>

            <dl className="mt-3 space-y-2 font-mono text-xs">
              <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                <dt className="text-slate-400">VRAM Capacity</dt>
                <dd className="font-semibold text-teal-300">
                  {arch === "blackwell" ? "275 GB HBM3e" : "12 GB GDDR5X"}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                <dt className="text-slate-400">Native BF16 Silicon</dt>
                <dd className={arch === "blackwell" ? "text-emerald-400" : "text-rose-400"}>
                  {arch === "blackwell" ? "YES (Tensor Core)" : "NO (Missing ISA)"}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-800/80 pb-1.5">
                <dt className="text-slate-400">Attention Kernel</dt>
                <dd className="text-sky-300">
                  {arch === "blackwell" ? "FA2 / SDPA (188.5 ms)" : "PyTorch SDPA Only"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Single-GPU SFT</dt>
                <dd className={arch === "blackwell" ? "text-emerald-400" : "text-amber-400"}>
                  {arch === "blackwell" ? "128.5 GiB @ BS=8" : "OOM (Infer Only)"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/80 p-3 text-xs leading-relaxed text-slate-300">
            <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>
              {arch === "blackwell"
                ? "Systolic Tensor Cores execute 64–256 FMAs per clock cycle and keep all 8 FP32 exponent bits in BF16—immunity against relu2 overflow."
                : "GP102 executes FP16 at 1:64 rate vs FP32, yet halving weights from 10.4 GB -> 5.2 GB is the only way a 2.6B VLA shares 12 GB VRAM with Habitat-Sim."}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
