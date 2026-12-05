"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Layers } from "lucide-react";

type AttnMode = "flash" | "standard";

export function WebGLAttentionSramScene() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<AttnMode>("flash");
  const modeRef = useRef<AttnMode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = 340;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f19);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 6.2, 10.5);
    camera.lookAt(0, 0.5, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xe2e8f0, 0.8));
    const dl = new THREE.DirectionalLight(0x38bdf8, 1.4);
    dl.position.set(6, 12, 8);
    scene.add(dl);

    // Bottom Slab: Slow large GPU HBM (VRAM)
    const hbmMesh = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.65, 4.0),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
    );
    hbmMesh.position.set(0, -1.6, 0);
    scene.add(hbmMesh);

    // Top Chip: Ultra-fast On-Chip SRAM inside SM
    const sramMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.55, 2.2),
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        emissive: 0x14b8a6,
        emissiveIntensity: 0.45,
        metalness: 0.4,
        roughness: 0.2,
      })
    );
    sramMesh.position.set(0, 2.1, 0);
    scene.add(sramMesh);

    // Giant N×N Attention Matrix in HBM (shown in standard mode -> red memory wall!)
    const nxnGroup = new THREE.Group();
    const cellGeo = new THREE.BoxGeometry(0.32, 0.22, 0.32);
    const nxnCells: THREE.Mesh[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const m = new THREE.Mesh(
          cellGeo,
          new THREE.MeshStandardMaterial({
            color: 0xdc2626,
            emissive: 0xef4444,
            emissiveIntensity: 0.55,
          })
        );
        m.position.set(-1.35 + c * 0.39, -0.95, -1.35 + r * 0.39);
        nxnGroup.add(m);
        nxnCells.push(m);
      }
    }
    scene.add(nxnGroup);

    // Streaming Q, K, V tiles flowing cleanly up into SRAM (FlashAttention-2 mode)
    const tiles: THREE.Mesh[] = [];
    const tileColors = [0x3b82f6, 0x06b6d4, 0xf59e0b];
    const tileGeo = new THREE.BoxGeometry(0.55, 0.32, 0.55);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        tileGeo,
        new THREE.MeshStandardMaterial({
          color: tileColors[i % 3],
          emissive: tileColors[i % 3],
          emissiveIntensity: 0.6,
        })
      );
      scene.add(m);
      tiles.push(m);
    }

    let animId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const isFlash = modeRef.current === "flash";

      nxnGroup.visible = !isFlash;
      if (!isFlash) {
        nxnCells.forEach((cell, idx) => {
          const pulse = Math.sin(t * 4.5 + idx * 0.2);
          cell.position.y = -0.95 + Math.max(0, pulse) * 0.55;
        });
      }

      tiles.forEach((tile, i) => {
        const lane = (i % 3) - 1;
        const phase = (t * (isFlash ? 1.15 : 0.45) + i * 0.25) % 1;
        if (isFlash) {
          // Clean upward tiles streaming into SRAM, fused, then compact O drops right side
          const isOut = i >= 9;
          if (!isOut) {
            tile.position.set(lane * 1.1 - 0.8, -1.1 + phase * 3.0, Math.sin(phase * Math.PI) * 0.4);
          } else {
            tile.position.set(2.3, 1.9 - phase * 3.0, 0);
          }
          tile.scale.setScalar(1.0);
        } else {
          // Slow heavy round-trips bouncing back to HBM
          const y = -1.1 + Math.sin(phase * Math.PI) * 2.9;
          tile.position.set(lane * 2.5, y, 0.9);
          tile.scale.setScalar(0.85);
        }
      });

      sramMesh.rotation.y = Math.sin(t * 0.4) * 0.08;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="my-8 overflow-hidden rounded-2xl border border-slate-800 bg-[#0B0F19] text-slate-100 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-sky-400" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-300">
            Interactive WebGL 3D · Attention Memory Hierarchy (HBM vs On-Chip SRAM)
          </span>
        </div>
        <div className="flex rounded-full bg-slate-900 p-1 ring-1 ring-slate-700">
          <button
            onClick={() => setMode("flash")}
            className={`rounded-full px-3.5 py-1 font-mono text-xs font-semibold transition ${
              mode === "flash" ? "bg-teal-500 text-slate-950" : "text-slate-400 hover:text-white"
            }`}
          >
            FlashAttention-2 (SRAM Tiling)
          </button>
          <button
            onClick={() => setMode("standard")}
            className={`rounded-full px-3.5 py-1 font-mono text-xs font-semibold transition ${
              mode === "standard" ? "bg-rose-500 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Standard Attention (N×N HBM Wall)
          </button>
        </div>
      </div>

      <div ref={mountRef} className="h-[340px] w-full" />

      <div className="grid gap-4 border-t border-slate-800 bg-slate-950/70 px-5 py-4 text-xs sm:grid-cols-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">HBM I/O Complexity</div>
          <div className="mt-1 font-mono text-sm font-bold text-white">
            {mode === "flash" ? "O(N² d² / M) — Linear Memory" : "Θ(Nd + N²) — Quadratic Wall"}
          </div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">N×N Matrix Materialized?</div>
          <div className={`mt-1 font-mono text-sm font-bold ${mode === "flash" ? "text-emerald-400" : "text-rose-400"}`}>
            {mode === "flash" ? "NEVER — Fused Online Softmax" : "YES — 2× Full HBM Round-Trips"}
          </div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Hardware Requirement</div>
          <div className="mt-1 font-mono text-sm font-bold text-sky-300">
            {mode === "flash" ? "Ampere+ (sm_80+ MMA & cp.async)" : "Universal (PyTorch SDPA Math)"}
          </div>
        </div>
      </div>
    </div>
  );
}
