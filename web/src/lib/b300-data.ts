export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://anubhavelhence.com";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export const AUTHOR_PROFILE = {
  name: "Anubhav Elhence",
  slug: "anubhav-elhence",
  role: "Software Engineer — Data Center Infrastructure Management (PIE)",
  affiliation: "Google · Bangalore (Ex-AMD · Ph.D., BITS Pilani)",
  shortBio:
    "Software Engineer at Google in the Data Center Infrastructure Management (PIE) organization, specializing in backend systems orchestration, hermetic integration testing, and agentic GenAI workflows (LLMs, A2A, MCP) for autonomous data center operations. Previously Co-founder & CTO at KVGAI Tech, Ph.D. scholar & Lab In-Charge (IoT Tinker Lab) at BITS Pilani, Australia-India Fellow at La Trobe University, Research Intern at CISCO-NUS Corporate Lab, and Design Engineer at AMD (DPU IP & RTL verification). Author of 11 peer-reviewed IEEE/ACM/Elsevier papers and 1 filed FPGA patent.",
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

export const EXPERIENCE_TIMELINE = [
  {
    org: "Google",
    role: "Software Engineer — Data Center Infrastructure Management (PIE)",
    location: "Bangalore, India",
    period: "Mar 2026 – Present",
    current: true,
    highlights: [
      "Research, map-analyze, and optimize hardware, compute platforms, and complex infrastructure routes deployed across scalable data centers.",
      "Architect hermetic integration testing environments and end-to-end operational workflows to guarantee reliability of complex data center turnups and decommissioning routes.",
      "Build, test, and productionize intelligent agentic workflows and evaluation pipelines (LLMs, Agent-to-Agent / A2A protocols) for automated turnups, autonomous incident fault triage, and hardware decommissioning.",
    ],
  },
  {
    org: "KVGAI Tech Pvt. Ltd.",
    role: "Co-founder & Chief Technology Officer (CTO)",
    location: "Pilani, India",
    period: "Oct 2024 – Mar 2025",
    current: false,
    highlights: [
      "Spearheaded Smart QnA and Aviator (Answer Script Vision Evaluator), a multimodal vision-language SaaS platform automating handwritten exam script evaluation (text, equations, diagrams, tables).",
      "Led LLM fine-tuning for rubric-based grading and scaled production infrastructure on FastAPI, PostgreSQL (RDS), and React/Tailwind across university pilots.",
    ],
  },
  {
    org: "La Trobe University (Cisco LaTrobe Centre for AI & IoT)",
    role: "Australia-India Research Fellow",
    location: "Melbourne, Australia",
    period: "May 2023 – Aug 2023",
    current: false,
    highlights: [
      "Awarded the $10,000 Australia-India Research Fellowship (top 30 Ph.D. scholars across India) to design and validate a hardware-backed mutual authentication scheme for UAV-to-UAV and UAV-to-ground communication.",
    ],
  },
  {
    org: "National University of Singapore (CISCO-NUS Corporate Lab)",
    role: "Research Intern",
    location: "Singapore",
    period: "Jun 2022 – Sep 2023",
    current: false,
    highlights: [
      "Built AI + blockchain frameworks for health insurance operations and secure minor medical teleconsultation, resulting in two peer-reviewed IEEE journal publications.",
    ],
  },
  {
    org: "BITS Pilani",
    role: "Ph.D. Scholar & Lab In-Charge, IoT Tinker Lab",
    location: "Pilani, India",
    period: "Jan 2022 – Jun 2025",
    current: false,
    highlights: [
      "Full-time Ph.D. under the SERB-DST ASEAN-India Collaborative Project (BITS Pilani, NUS Singapore, HUST Vietnam): \"Enabling Drone Driven Smart Cities: Real-time computer vision, Secure Communication, and Data Fusion for Drones.\"",
      "Managed the IoT Tinker Lab (₹80 Lakhs INR research funding), mentored 20+ students, and co-instructed Hardware-Software Codesign (EEE G616), IoT (EEE F414), Microprocessors (CS F211, 600 students), Computer Architecture (CS F212), and Digital Design (EEE F212).",
    ],
  },
  {
    org: "Advanced Micro Devices, Inc. (AMD / Xilinx)",
    role: "Design Engineer",
    location: "Hyderabad, India",
    period: "Jul 2020 – Feb 2022",
    current: false,
    highlights: [
      "Verified RTL IPs for high frame-rate video processing, real-time signal processing, and high-bandwidth IO, and earned the Xilinx Innovator Award (2021) for automating regression testing.",
      "Worked extensively on the Deep Learning Processing Unit (DPU) IP (register configure, data controller, convolution compute engine) and integrated DPU IP with DDR memory for CNN acceleration (VGG, ResNet, YOLO, SSD, MobileNet, FPN).",
    ],
  },
];

export const EDUCATION_HISTORY = [
  {
    institution: "BITS Pilani",
    degree: "Ph.D. — Electrical & Electronics Engineering (SERB-DST ASEAN-India Project)",
    period: "Jan 2022 – Jun 2025",
    detail: "Real-time computer vision, FPGA/GPU hardware-software co-design, secure communication, and data fusion for autonomous UAVs.",
  },
  {
    institution: "BITS Pilani",
    degree: "B.E. Electronics & Instrumentation + M.Sc. (Hons) Physics",
    period: "Aug 2015 – May 2020",
    detail: "Dual Degree · GPA: 9.20 / 10.00 in both degrees (Computer Architecture, Hardware-Software Codesign, Embedded Systems, Deep Learning, Quantum Computing).",
  },
];

export const SELECTED_PUBLICATIONS = [
  {
    venue: "IEEE Transactions on Consumer Electronics (Under Review)",
    title: "Sparse Attention Optimized RoBERTa Acceleration on FPGA for Low-Power Edge AI Applications",
  },
  {
    venue: "IEEE Transactions on Intelligent Transportation Systems · Oct 2025",
    title: "HARP-UNet: A Hardware-Accelerated TinyML Framework for Pothole Segmentation and Road Quality Assessment using UAVs",
  },
  {
    venue: "IEEE Transactions on Vehicular Technologies · Sep 2025",
    title: "Voronoi-Based Collaborative Target Tracking with Drone Swarms: Edge Prediction and Data Fusion for Enhanced Efficiency",
  },
  {
    venue: "Elsevier Computers & Electrical Engineering · Jan 2025",
    title: "HardSecUAV: A Hardware-Based Mutual Authentication Protocol Using Physical Unclonable Functions",
  },
  {
    venue: "IEEE Transactions on Instrumentation and Measurement · Nov 2024",
    title: "FPGA-Accelerated YOLOX with Enhanced Attention Mechanisms for Real-Time Wildfire Detection on UAVs",
  },
  {
    venue: "Patent Application 202511054073 (Filed 2025)",
    title: "Method and System for FPGA-Based AXI-Enabled Quantization and Dithering for Real-Time Image Processing",
  },
  {
    venue: "IEEE T-CSS (2023) · IEEE IoT Journal (2022) · ACM SenSys '21 · IEEE T-IA (2021) · Elsevier JNCA (2021) · IEEE Access (2020)",
    title: "6 additional peer-reviewed papers spanning ML on FPGA, AI + Blockchain teleconsultation, IoT Agriculture 4.0, and RF safety.",
  },
];

export const HONORS_AND_AWARDS = [
  { year: "2023", title: "Australia-India Research Fellow", detail: "$10,000 grant — Top 30 Ph.D. research scholars across India (Dept. of Education, Australia)" },
  { year: "2023", title: "BITS-Postman API Global Hackathon — 1st Place", detail: "End-to-end bird detection system (Feathered Friends)" },
  { year: "2021", title: "Xilinx Innovator Award (AMD)", detail: "Automated RTL regression testing framework with analytics GUI" },
  { year: "2021", title: "GATE 2021 — All India Rank 621", detail: "Electronics and Communication Engineering (ECE)" },
  { year: "2020", title: "RoboFest-Gujarat 4.0 — 3rd Place (₹5,00,000 Prize)", detail: "Drone Starling autonomous multi-UAV swarm coordination" },
  { year: "2018", title: "Sakura Science Scholar (JST Japan)", detail: "Japan Science and Technology Agency collaborative research fellowship" },
  { year: "2016", title: "KVPY Scholar (IISc Bangalore)", detail: "Dept. of Science and Technology national scientific research fellowship" },
];
