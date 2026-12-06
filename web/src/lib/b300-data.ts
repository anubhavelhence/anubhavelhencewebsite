export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://anubhavelhence.com";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export const AUTHOR_PROFILE = {
  name: "Anubhav Elhence",
  slug: "anubhav-elhence",
  role: "Ph.D. Researcher in Physical AI, Robotics & Hardware-Software Codesign",
  affiliation: "BITS Pilani — Lab In-Charge, IoT Tinker Lab",
  shortBio:
    "Ph.D. researcher at BITS Pilani (SERB-DST ASEAN-India Collaborative Project) and Lab In-Charge of the IoT Tinker Lab (20+ mentored students, ₹80L research funding). Building across GPU silicon, FPGAs, real-time computer vision, Vision-Language-Action (VLA) models, and humanoid robotics.",
  email: "elhenceanubhav@gmail.com",
  linkedin: "https://www.linkedin.com/in/anubhavelhence",
  github: "https://github.com/anubhavelhence",
  youtube: "https://www.youtube.com/@AIoTBlocks",
  researchgate: "https://www.researchgate.net/profile/Anubhav-Elhence",
  cvUrl:
    "https://ifdpgpqubiwmnyexinlx.supabase.co/storage/v1/object/public/anubhavelhencewebsite/docs/CV_Anubhav_Elhence.pdf",
  avatarUrl: "/anubhav-avatar.webp",
  photoUrl:
    "https://ifdpgpqubiwmnyexinlx.supabase.co/storage/v1/object/public/anubhavelhencewebsite/profile/anubhav-profile-photo.png",
  site: SITE_URL,
};

export const PRECISION_BENCHMARK = [
  {
    dtype: "BF16",
    endToEndMs: 218.72,
    gpuSampleMs: 188.5,
    hz: 4.57,
    staticVramGb: 4.93,
    peakVramGb: 5.16,
    maxAbsDrift: 0.002304,
    maxXyMm: 1.4,
    outlier260Status: "SAFE — [0.2548, 0.0016, 0.0015]",
  },
  {
    dtype: "FP16",
    endToEndMs: 230.93,
    gpuSampleMs: 198.59,
    hz: 4.33,
    staticVramGb: 4.94,
    peakVramGb: 5.16,
    maxAbsDrift: 0.000416,
    maxXyMm: 0.26,
    outlier260Status: "CRASH — ValueError: nonfinite waypoints",
  },
  {
    dtype: "FP32",
    endToEndMs: 379.31,
    gpuSampleMs: 348.38,
    hz: 2.64,
    staticVramGb: 9.87,
    peakVramGb: 10.3,
    maxAbsDrift: 0.0,
    maxXyMm: 0.0,
    outlier260Status: "SAFE (reference) — 1.85× slower",
  },
];

export const ROOFLINE_SCALING = [
  { bs: 1, totalMs: 191.2, msPerSample: 191.2, samplesPerSec: 5.23, vramGb: 5.16, speedup: 1.0 },
  { bs: 2, totalMs: 242.5, msPerSample: 121.3, samplesPerSec: 8.25, vramGb: 5.38, speedup: 1.58 },
  { bs: 4, totalMs: 368.7, msPerSample: 92.2, samplesPerSec: 10.85, vramGb: 5.82, speedup: 2.07 },
  { bs: 8, totalMs: 635.0, msPerSample: 79.4, samplesPerSec: 12.6, vramGb: 6.71, speedup: 2.41 },
  { bs: 16, totalMs: 1125.0, msPerSample: 70.3, samplesPerSec: 14.22, vramGb: 8.48, speedup: 2.72 },
  { bs: 32, totalMs: 2104.1, msPerSample: 65.8, samplesPerSec: 15.21, vramGb: 11.88, speedup: 2.91 },
];

export const SFT_VRAM_DATA = [
  { name: "FP32 Master Weights", bs4: 9.86, bs8: 9.86, fill: "#2563eb" },
  { name: "FP32 Gradients (2.32B)", bs4: 8.74, bs8: 8.74, fill: "#0d9488" },
  { name: "AdamW States (m, v)", bs4: 17.33, bs8: 17.33, fill: "#7c3aed" },
  { name: "Activations & Autograd", bs4: 41.38, bs8: 90.96, fill: "#d97706" },
];

export const GPU_TRACE_PHASES = [
  { phase: "1. Idle", gpuMean: 0.0, gpuMax: 0.0, memMean: 0.0, vramGib: 0.03, powerMean: 128.9, powerMax: 134.3 },
  { phase: "2. Load + Warmup", gpuMean: 4.0, gpuMax: 21.0, memMean: 0.1, vramGib: 6.0, powerMean: 182.5, powerMax: 189.9 },
  { phase: "3. Infer BS=1", gpuMean: 35.4, gpuMax: 44.0, memMean: 1.2, vramGib: 6.0, powerMean: 228.1, powerMax: 241.9 },
  { phase: "4. Infer BS=16", gpuMean: 43.3, gpuMax: 46.0, memMean: 2.0, vramGib: 6.0, powerMean: 237.2, powerMax: 240.1 },
  { phase: "5. SFT BS=4→8", gpuMean: 26.1, gpuMax: 100.0, memMean: 5.8, vramGib: 128.52, powerMean: 280.7, powerMax: 539.1 },
  { phase: "6. Cooldown", gpuMean: 1.4, gpuMax: 9.0, memMean: 0.1, vramGib: 0.79, powerMean: 184.8, powerMax: 185.7 },
];

export const CHAPTERS = [
  { id: "ch1-silicon-floats", num: "01", title: "Silicon Bits, GPU SMs & the relu2 FP16 Cliff" },
  { id: "ch2-attention-sram", num: "02", title: "Attention Kernels: SRAM Tiling vs. HBM Wall" },
  { id: "ch3-b300-roofline", num: "03", title: "Blackwell B300 Telemetry, Roofline & NVRTC sm_103" },
  { id: "ch4-vla-flow-matching", num: "04", title: "Alpamayo 2 Edge (2.634B) & Flow-Matching ODEs" },
  { id: "ch5-g1-closed-loop", num: "05", title: "Unitree G1 Physics, 50 Hz GEAR-SONIC & Closed-Loop Failures" },
  { id: "ch6-sft-vram", num: "06", title: "Single-GPU SFT Algebra: Why 80 GB H100 Needs ZeRO-2" },
  { id: "ch7-gpu-sandbox", num: "07", title: "Interactive GPU Repository & Live Filesystem Sandbox" },
  { id: "ch8-linux-systems", num: "08", title: "Workstation Systems Triage: PCIe, NVMe vs HDD & Live ext4" },
];
