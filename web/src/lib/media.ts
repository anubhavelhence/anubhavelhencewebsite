const BASE =
  "https://ifdpgpqubiwmnyexinlx.supabase.co/storage/v1/object/public/anubhavelhencewebsite";

export const MEDIA = {
  profile: {
    avatarLocal: "/anubhav-avatar.webp",
    photoCdn: `${BASE}/profile/anubhav-profile-photo.png`,
    avatarCdn: `${BASE}/profile/anubhav-avatar.webp`,
    cvPdf: `${BASE}/docs/CV_Anubhav_Elhence.pdf`,
  },
  // Transparent chroma-keyed isometric hardware cutouts
  cutouts: {
    blackwellB300: `${BASE}/cutouts/cutout_gpu_blackwell_b300.png`,
    titanXp: `${BASE}/cutouts/cutout_gpu_titan_xp.png`,
    unitreeG1: `${BASE}/cutouts/cutout_unitree_g1.png`,
    vlaBrainChip: `${BASE}/cutouts/cutout_vla_brain_chip.png`,
    nvmeVsHdd: `${BASE}/cutouts/cutout_nvme_vs_hdd.png`,
  },
  // 10 Handwritten engineering notebook sketchnotes
  sketchnotes: {
    s01Floats: `${BASE}/sketchnotes/01_float_bit_layouts_fp32_fp16_bf16.jpg`,
    s02Attention: `${BASE}/sketchnotes/02_gpu_silicon_pascal_vs_ampere_flashattn.jpg`,
    s03Alpamayo: `${BASE}/sketchnotes/03_alpamayo2_vla_architecture.jpg`,
    s04SimLoop: `${BASE}/sketchnotes/04_closed_loop_dual_env_simulation.jpg`,
    s05Linux: `${BASE}/sketchnotes/05_linux_storage_partition_architecture.jpg`,
    s06SmSilicon: `${BASE}/sketchnotes/06_inside_gpu_sm_cuda_vs_tensor_cores.jpg`,
    s07Roofline: `${BASE}/sketchnotes/07_gpu_memory_bandwidth_roofline_vla.jpg`,
    s08FlowMatching: `${BASE}/sketchnotes/08_flow_matching_ode_vs_mse_multimodal.jpg`,
    s09G1Hardware: `${BASE}/sketchnotes/09_unitree_g1_hardware_control_hierarchy.jpg`,
    s10BusTopology: `${BASE}/sketchnotes/10_pc_hardware_bus_topology_nvme_hdd_pcie.jpg`,
  },
  // Real B300 empirical plots & frames
  b300: {
    gpuTrace: `${BASE}/b300/b300_gpu_utilization_trace.png`,
    precisionChart: `${BASE}/b300/b300_precision_chart.png`,
    rooflineScaling: `${BASE}/b300/b300_roofline_scaling.png`,
    closedLoopStoryboard: `${BASE}/b300/closed_loop_vla_storyboard.png`,
    g1Telemetry: `${BASE}/b300/g1_physics_telemetry.png`,
    offroadMultimoment: `${BASE}/b300/offroad_multimoment_analysis.png`,
    offroadTrajectory: `${BASE}/b300/offroad_open_loop_trajectory.png`,
    sftVramBreakdown: `${BASE}/b300/sft_vram_breakdown.png`,
    vqaErqa: `${BASE}/b300/vqa_erqa_item6.png`,
    vqa1306: `${BASE}/b300/vqa_frame_1306.png`,
    vqa3049: `${BASE}/b300/vqa_frame_3049.png`,
  },
  // Real B300 MuJoCo humanoid MP4 videos
  videos: {
    closedLoopVla: `${BASE}/videos/unitree_g1_closed_loop_vla.mp4`,
    g1MujocoWalk: `${BASE}/videos/unitree_g1_mujoco_walk.mp4`,
  },
} as const;

export const SKETCHNOTE_LIST = [
  { id: "01", title: "IEEE-754 Float Layouts (FP32 / FP16 / BF16)", url: MEDIA.sketchnotes.s01Floats, chapter: "Ch. 1" },
  { id: "06", title: "Inside a GPU SM: Pascal sm_61 vs Ampere+ Tensor Cores", url: MEDIA.sketchnotes.s06SmSilicon, chapter: "Ch. 1" },
  { id: "02", title: "Standard Attention HBM Wall vs FlashAttention-2 SRAM Tiling", url: MEDIA.sketchnotes.s02Attention, chapter: "Ch. 2" },
  { id: "07", title: "The Roofline Model & 12 GB Shared-GPU VRAM Budget", url: MEDIA.sketchnotes.s07Roofline, chapter: "Ch. 3" },
  { id: "03", title: "NVIDIA Alpamayo 2 Edge (2.634B) VLA Architecture", url: MEDIA.sketchnotes.s03Alpamayo, chapter: "Ch. 4" },
  { id: "08", title: "Why Flow Matching ODEs Beat MSE Regression", url: MEDIA.sketchnotes.s08FlowMatching, chapter: "Ch. 4" },
  { id: "04", title: "Dual-Environment Closed-Loop Humanoid Simulation", url: MEDIA.sketchnotes.s04SimLoop, chapter: "Ch. 5" },
  { id: "09", title: "Unitree G1 (29-DOF) Hardware & 3-Tier Real-Time Control Pyramid", url: MEDIA.sketchnotes.s09G1Hardware, chapter: "Ch. 5" },
  { id: "05", title: "Linux Workstation Storage Engineering: Before vs After", url: MEDIA.sketchnotes.s05Linux, chapter: "Ch. 7" },
  { id: "10", title: "Motherboard Bus Topology: CPU, PCIe, GPU, NVMe vs SATA HDD", url: MEDIA.sketchnotes.s10BusTopology, chapter: "Ch. 7" },
];
