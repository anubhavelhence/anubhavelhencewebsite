# anubhavelhence.com — Physical AI, GPU Silicon & Robotics Publication

Production monorepo powering **[anubhavelhence.com](https://anubhavelhence.com)** — an interactive technical publication, WebGL hardware explainer studio, and empirical robotics benchmark lab by **Anubhav Elhence** (Software Engineer at Google — Data Center Infrastructure Management · Ex-AMD · Ph.D., BITS Pilani).

Built so that **on any fresh computer** you can reproduce both the full production web stack (**Next.js 15 + FastAPI + Supabase + Railway + Cloudflare**) and the underlying **NVIDIA Blackwell B300 / Alpamayo 2 Edge VLA / Unitree G1 MuJoCo** experiments, while preserving a consistent editorial and visual identity across every future monograph.

---

## Live Production Endpoints

| Surface | URL |
| :--- | :--- |
| **Primary Website** | https://anubhavelhence.com |
| **Flagship Monograph** | https://anubhavelhence.com/articles/nvidia-alpamayo-2-edge-b300-hardware-to-humanoid |
| **Interactive GPU Repo Sandbox** | https://anubhavelhence.com/lab |
| **Author Bio & Editorial Standards** | https://anubhavelhence.com/about |
| **FastAPI Backend Health** | https://api-production-2394a672.up.railway.app/health |
| **RSS 2.0 Feed (Google News)** | https://anubhavelhence.com/rss.xml |
| **Google News Sitemap** | https://anubhavelhence.com/news-sitemap.xml |
| **Standard XML Sitemap** | https://anubhavelhence.com/sitemap.xml |
| **Curriculum Vitae (PDF CDN)** | https://ifdpgpqubiwmnyexinlx.supabase.co/storage/v1/object/public/anubhavelhencewebsite/docs/CV_Anubhav_Elhence.pdf |

---

## 1. What We Built & Did (Complete Engineering Log)

This repository captures a full silicon-to-humanoid research sprint and turns every empirical artifact into an interactive educational platform:

### A. Empirical Hardware, ML & Robotics Experiments
All 7 benchmark/simulation scripts and 10 raw telemetry logs are bundled inside `api/app/assets_bundle/` so results are permanently inspectable and reproducible:
1. **Blackwell Ultra `sm_103` Bring-Up Fix**: Resolved PyTorch 2.8.0+cu128 ATen NVRTC crash (`invalid value for --gpu-architecture`) on **NVIDIA B300 SXM6 AC (275 GB HBM3e, cap `(10, 3)`)** by upgrading only `nvidia-cuda-nvrtc-cu12` (`12.8.93 → 12.9.86`) while keeping `libnvrtc.so.12` ABI intact — passing **60/60 pytest assertions in 9.02s**.
2. **Precision & `relu2` FP16 Overflow Proof (`run_benchmark.py`, `run_roofline_and_relu2.py`)**:
   - Benchmarked all **2,634,369,779 parameters** of `nvidia/Alpamayo2-Edge-Robotics` across `BF16` (**218.72 ms**, 5.16 GB peak VRAM), `FP16` (230.93 ms), and `FP32` (379.31 ms, 10.3 GB).
   - Proved live inside `Cosmos3EdgeTextMLP` that `hidden_act="relu2"` ($\max(0, x)^2$) overflows FP16's 65,504 ceiling at $x = 260.0$ (`ValueError: nonfinite waypoints`), while BF16 remains stable.
3. **10 Hz Live GPU Telemetry & Roofline Scaling (`capture_gpu_trace.py`)**:
   - Captured real 10 Hz `nvidia-smi` power, SM utilization, HBM utilization, and VRAM waveforms across Idle (129 W), BS=1 Infer (35–44% GPU), BS=16 Infer (46% GPU — revealing the Python `for row in range(BS)` loop in `joint_attention.py`), and Single-GPU SFT BS=4/BS=8 (up to **100% compute & 539.1 W**).
   - Documented the BS=1 Amdahl's Law inversion: the 198.8M Action Expert took **156.1 ms (85% of GPU time)** vs. 28.4 ms for the 12.2× larger 2.436B VLM backbone due to 280 sequential Euler ODE decoder stages.
4. **Single-GPU SFT Memory Algebra (`run_sft_smoke_test.py`)**:
   - Reconciled byte-exact VRAM at `BS=4` (**77.31 GiB alloc / 78.80 GiB reserved**, explaining why an 80 GB H100 requires ZeRO-2) and unsharded `BS=8` (**128.52 GiB**, 7.90 samples/s = 1.36× H100+FA2).
5. **Official VQA & Off-Road Evaluation (`run_notebooks.py`)**:
   - Executed `embodied_vqa.ipynb` (DeepMind ERQA exact match `'B'`) and `offroad_open_loop.ipynb` on TartanDrive 2.0 (**ADE = 0.30 m**, **4 s FDE = 0.85 m**).
6. **29-DOF Unitree G1 Open-Loop & Closed-Loop MuJoCo Physics (`run_g1_mujoco_demo.py`, `run_closed_loop_vla.py`)**:
   - Coupled Alpamayo 2 Edge (5 Hz) → **NVIDIA GEAR-SONIC** ONNX whole-body tracker (50 Hz, 2.49 ms/step) → **MuJoCo** (200 Hz).
   - Ran 10 zero-shot closed-loop obstacle-avoidance cycles around a red sofa (**5.10 m walked, 0 falls, 0 collisions**) and documented the **+88.6° monocular 68° FOV heading overshoot** failure mode in Cycles 7–8.
7. **Local Workstation Triage (Core i9-12900 + Pascal TITAN Xp `sm_61`)**:
   - Audited PCIe/NVMe vs. 7200 RPM SATA HDD random 4K IOPS (~1,000× gap), relocated Docker `data-root` to `/home/docker-data`, lazy-loaded Xilinx Vivado/Vitis scripts into `use_xilinx()`, and performed zero-reboot online `ext4` partition expansions (`/` `46 GB → 75 GB`, `/home` `458 GB → 1.8 TB`).

### B. Interactive Web Publication & Cloud Infrastructure
- **Frontend (`web/`)**: Next.js 15 App Router (standalone Docker build) featuring:
  - **6 Interactive Labs**: 3D WebGL GPU SM cutaway (`WebGLGpuSmScene`), live IEEE-754 `relu2` bit-flip & RMSNorm lab (`InteractiveFloatLab`), 3D WebGL FlashAttention SRAM vs. HBM tiling visualizer (`WebGLAttentionSramScene`), 10 Hz B300 telemetry explorer (`B300TelemetryExplorer`), interactive Flow-Matching vs. MSE 2D ODE trajectory canvas (`FlowMatchingCanvasLab`), and Unitree G1 split-screen video + 68° FOV heading simulator (`UnitreeG1SimTheater`).
  - **Interactive GPU Repo Sandbox (`/lab` & Chapter 7)**: Browse real B300 Python scripts, click **Power Up GPU & Run**, stream real-time SSE telemetry/logs from FastAPI, and inspect materialized plots/videos inside `outputs/`.
  - **Global Fullscreen Image Lightbox (`GlobalImageLightbox`)**: Click any diagram, chart, sketchnote, or portrait to inspect fullscreen with zoom/pan, caption, Escape close, and Original link.
  - **Instant Profile Avatar & Browser Favicons**: Preloaded 14.9 KB local WebP avatar (`/anubhav-avatar.webp`) + multi-size `favicon.ico`, `icon.png` (192×192), `apple-icon.png` (180×180).
  - **Google News / Publisher Center Ready**: `NewsArticle` + `TechArticle` + `Person` JSON-LD with square publisher logo, `/rss.xml`, `/news-sitemap.xml`, `/sitemap.xml`, `/robots.txt`, and editorial standards page (`/about`).
- **Backend (`api/`)**: Python 3.11 FastAPI service with live NumPy IEEE-754 float probes, SSE GPU sandbox execution, telemetry loaders, and Supabase REST newsletter persistence.
- **Storage & Database (Supabase)**: Project `ifdpgpqubiwmnyexinlx` — Postgres 17 schema (`supabase/migrations/001_initial_schema.sql`) + public storage bucket `anubhavelhencewebsite` hosting **31 CDN assets** (5 transparent hardware cutouts, 10 handwritten sketchnotes, 11 empirical B300 plots/frames, 2 MuJoCo MP4 videos, CV PDF, and profile photos).
- **Hosting & DNS (Railway + Cloudflare)**: Two Railway services (`web` on `PORT=3000`, `api` on `PORT=8000`) fronted by Cloudflare DNS records (`anubhavelhence.com` + `www.anubhavelhence.com`) with valid HTTPS TLS.

---

## 2. Architecture & Repository Map

```text
                        ┌──────────────────────────────────────────┐
                        │   Cloudflare DNS (anubhavelhence.com)    │
                        └────────────────────┬─────────────────────┘
                                             │ HTTPS
                    ┌────────────────────────┴────────────────────────┐
                    ▼                                                 ▼
┌───────────────────────────────────────┐         ┌──────────────────────────────────────┐
│  Railway Service: `web` (PORT=3000)   │  REST/  │  Railway Service: `api` (PORT=8000)  │
│  Next.js 15 Standalone · Node 22      │◄──SSE──►│  FastAPI · Python 3.11 · NumPy       │
│  Three.js · KaTeX · Recharts · TW v4  │         │  Bundled B300 Scripts & Telemetry    │
└───────────────────┬───────────────────┘         └──────────────────┬───────────────────┘
                    │ CDN Assets (Images/MP4/PDF)                    │ REST / Postgres
                    └────────────────────────┬───────────────────────┘
                                             ▼
                    ┌────────────────────────────────────────────────┐
                    │       Supabase (`ifdpgpqubiwmnyexinlx`)        │
                    │  Postgres 17 (RLS) + Public Bucket CDN (31)    │
                    └────────────────────────────────────────────────┘
```

```text
anubhavelhencewebsite/
├── README.md                              # This master guide & reproducibility runbook
├── supabase/
│   └── migrations/001_initial_schema.sql  # Postgres tables (authors, articles, sandbox_runs, newsletter) + RLS
├── api/                                   # FastAPI Backend (Railway service: `api`, PORT=8000)
│   ├── Dockerfile                         # python:3.11-slim container
│   ├── requirements.txt                   # FastAPI, Uvicorn, Pydantic v2, email-validator, NumPy, httpx
│   └── app/
│       ├── main.py                        # FastAPI entrypoint, CORS, /health
│       ├── config.py                      # Environment settings (Supabase URL/keys, CORS)
│       ├── db.py                          # Supabase REST helper for newsletter & run logs
│       ├── routers/
│       │   ├── articles.py                # Author & article metadata endpoints
│       │   ├── newsletter.py              # POST /api/newsletter/subscribe
│       │   ├── sandbox.py                 # SSE /api/sandbox/run, /api/sandbox/float-probe, repo browser
│       │   └── telemetry.py               # Empirical B300 CSV/JSON telemetry endpoints
│       └── assets_bundle/
│           ├── scripts/                   # All 7 original B300 Python experiment scripts
│           └── telemetry/                 # All 10 raw B300 JSON, CSV, and pytest/SFT logs
└── web/                                   # Next.js 15 Frontend (Railway service: `web`, PORT=3000)
    ├── Dockerfile                         # Multi-stage node:22-alpine standalone build (copies public + .next/static)
    ├── next.config.ts                     # output: "standalone", images: { unoptimized: true }
    ├── public/
    │   └── anubhav-avatar.webp            # Instant-loading 14.9 KB circular portrait avatar
    └── src/
        ├── lib/
        │   ├── b300-data.ts               # Author profile, CV/avatar URLs, chapter TOC, benchmark tables
        │   └── media.ts                   # Single source of truth for all Supabase CDN asset URLs
        ├── app/
        │   ├── layout.tsx                 # Fonts, Person JSON-LD, avatar preload, GlobalImageLightbox
        │   ├── globals.css                # Warm editorial canvas, dark lab grid, scoped prose-editorial
        │   ├── favicon.ico / icon.png / apple-icon.png
        │   ├── page.tsx                   # Editorial landing page + floating hardware stack + featured monograph
        │   ├── articles/page.tsx          # Editorial archive
        │   ├── articles/[slug]/page.tsx   # Flagship interactive monograph + NewsArticle JSON-LD
        │   ├── lab/page.tsx               # Standalone GPU Repo & Filesystem Sandbox
        │   ├── about/page.tsx             # Author bio, CV download, Google News editorial standards
        │   ├── rss.xml/route.ts           # RSS 2.0 feed with publisher <image> & <media:content>
        │   ├── news-sitemap.xml/route.ts  # Google News XML sitemap
        │   ├── sitemap.ts                 # Standard XML sitemap
        │   └── robots.ts                  # robots.txt pointing to both sitemaps
        └── components/
            ├── GlobalImageLightbox.tsx    # Site-wide click-to-fullscreen image viewer
            ├── Navbar.tsx / Footer.tsx / AuthorBioCard.tsx
            ├── MathBlock.tsx              # KaTeX display & inline equation renderer
            ├── WebGLGpuSmScene.tsx        # 3D Three.js Pascal vs. Blackwell SM cutaway
            ├── WebGLAttentionSramScene.tsx# 3D Three.js FlashAttention SRAM tiling vs. HBM wall
            ├── InteractiveFloatLab.tsx    # Live IEEE-754 FP32/FP16/BF16 relu2 & RMSNorm lab
            ├── B300TelemetryExplorer.tsx  # Recharts 10 Hz power/VRAM/utilization explorer
            ├── FlowMatchingCanvasLab.tsx  # Interactive 2D Flow-Matching ODE vs. MSE collision lab
            ├── UnitreeG1SimTheater.tsx    # Real MuJoCo video player + 68° FOV overshoot simulator
            ├── GpuRepoSandboxExplorer.tsx # Interactive IDE + SSE GPU runner + live outputs/ viewer
            └── SketchnoteGallery.tsx      # 10-note visual lecture deck gallery
```

---

## 3. Editorial & Visual Writing Style Guide

Follow these principles for every future article, monograph, or lab so `anubhavelhence.com` maintains a cohesive, unmistakable technical brand (inspired by **Distill.pub**, **Stripe Engineering**, and a **Ph.D. hardware lab notebook**):

### Voice & Narrative Structure
1. **The "Accessible to Rigorous" Rule**: Every explanation must be intuitive enough for a bright undergraduate reading it for the first time, yet mathematically and empirically airtight for a Ph.D. defense or systems review.
2. **Start with a Concrete Hardware Failure or Puzzle**: Never open with generic AI hype ("AI is transforming robotics..."). Open with a real, measurable engineering mystery (e.g., *"Plug a 2.6B VLA into a 12 GB TITAN Xp and it crashes on line 1—not from OOM, but from three exponent bits..."*).
3. **First-Hand Numbers Over Adjectives**: Replace vague adjectives ("fast", "huge", "unstable") with measured quantities, exact parameter counts, clock rates, byte budgets, and reproducible commands (`218.72 ms`, `77.31 GiB alloc`, `539.1 W`, `0.30 m ADE`).
4. **Equation → Intuition → Interactive Proof**: Whenever introducing a key formula (KaTeX `MathDisplay`), follow it immediately with plain-English physical intuition and either an interactive control or a measured hardware plot.
5. **Honest Failure Analysis**: Always document what *broke* (NVRTC `sm_103` mismatch, `joint_attention.py` Python loop bottleneck, +88.6° monocular FOV overshoot). Readers and engineers trust honest root-cause forensics far more than cherry-picked demos.

### Visual & UI Design System
- **Color Palette**:
  - Editorial reading canvas: warm archival paper `#FAF9F5` with slate-950/slate-600 typography.
  - Hardware lab & telemetry modules: deep obsidian `#0B0F19` cards with crisp `slate-800` borders and semantic accents (`teal-400` / `cyan-300` for compute/GPU, `emerald-400` for safe/verified physics, `rose-500` for overflow/faults, `blue-600` for primary CTAs).
- **Typography**:
  - `Newsreader` (serif) for titles, chapter headings, and editorial authority.
  - `Inter` (sans) for crisp UI controls and body paragraphs.
  - `JetBrains Mono` for equations captions, metrics, registers, code, and telemetry labels.
- **Purposeful Motion Only**: Never add gratuitous scroll-jacking or distracting parallax. Every animation must **teach a concept** (3D WebGL warp/Tensor Core matrix tiles, SRAM tile streaming, live ODE velocity vectors, subtle float on hardware cutouts, real-time SSE GPU gauges).
- **Three Signature Visual Asset Types**:
  1. **Transparent Hardware Cutouts** (`cutouts/*.png`): Chroma-keyed floating hardware illustrations (GPUs, humanoids, dual-chip diagrams, NVMe vs. HDD) used to anchor section intros.
  2. **Handwritten Engineering Sketchnotes** (`sketchnotes/*.jpg`): Warm paper-toned, hand-lettered visual lecture summaries (16:9) distilled from each core concept — ideal for LinkedIn carousels and reader retention.
  3. **Real Empirical Plots & Videos** (`b300/*.png`, `videos/*.mp4`): Unedited Matplotlib/telemetry charts and simulator recordings directly from hardware runs.
- **Global Fullscreen Lightbox Conventions**:
  - Every `<img>` inside `<main>` (≥ 56px, outside `<a>`/`<button>`) automatically opens fullscreen on click via `GlobalImageLightbox.tsx`.
  - Add `data-no-lightbox="true"` to decorative UI avatars/icons that should not zoom.
  - Add `data-lightbox="true"` + `data-full-src="https://..."` on small thumbnails (like the author portrait) that should zoom to a higher-resolution source image.
  - Wrap technical figures in `<figure><img ... /><figcaption>...</figcaption></figure>` — the lightbox automatically pulls `<figcaption>` as the fullscreen caption.

### Google News & Publisher Center Standards
Every new article must include:
- `NewsArticle` + `TechArticle` JSON-LD with `headline`, `datePublished`, `dateModified`, `image` (≥ 1200px wide), `author` (`Person` + `sameAs` links), and `publisher` (`Organization` + 500×500 `logo`).
- Exact canonical URL (`alternates.canonical`), OpenGraph `type: "article"`, and Twitter `summary_large_image`.
- Entry added to `web/src/app/rss.xml/route.ts`, `web/src/app/news-sitemap.xml/route.ts`, and `web/src/app/sitemap.ts`.
- Explicit `dateModified` updates whenever benchmark numbers or errata are revised.

---

## 4. Reproduce on Any Computer (Zero-to-Live Setup)

### Prerequisites
- **Git**
- **Node.js 22.x** (recommended via `nvm install 22 && nvm use 22`; Node 20.17+ works locally with pinned `tailwindcss@4.0.17`, while Docker uses `node:22-alpine`)
- **Python 3.11+** (with `venv` or `uv`)
- Optional CLIs for cloud deploys & storage management: `gh` (GitHub CLI), `railway` (`npm i -g @railway/cli`), `supabase` CLI

### Step 1: Clone the Repository
```bash
git clone https://github.com/anubhavelhence/anubhavelhencewebsite.git
cd anubhavelhencewebsite
```

### Step 2: Configure Environment Variables (Local)
Never commit `.env` or `.env.local` files to Git.

Create **`api/.env`**:
```env
ENVIRONMENT=development
SUPABASE_URL=https://ifdpgpqubiwmnyexinlx.supabase.co
SUPABASE_BUCKET=anubhavelhencewebsite
SUPABASE_ANON_KEY=<your-supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>
DATABASE_URL=<your-supabase-pooler-postgres-url>
CORS_ORIGINS=http://localhost:3000,https://anubhavelhence.com,https://www.anubhavelhence.com
```
*(Tip: Even without Supabase keys locally, the FastAPI telemetry, repo browser, NumPy float probe, and SSE GPU sandbox all run 100% offline using `api/app/assets_bundle/`!)*

Create **`web/.env.local`**:
```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

### Step 3: Run the FastAPI Backend (`localhost:8000`)
```bash
cd api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
Verify backend health and live NumPy IEEE-754 probe:
```bash
curl -s http://127.0.0.1:8000/health
curl -s "http://127.0.0.1:8000/api/sandbox/float-probe?x=260.0"
```

### Step 4: Run the Next.js 15 Frontend (`localhost:3000`)
In a second terminal:
```bash
cd web
npm install
npm run dev
```
Open `http://localhost:3000` (and test production compilation anytime with `npm run build`).

### Step 5: Reproduce the Hardware / ML Benchmarks (Optional GPU Machine)
To re-run the empirical experiments on any CUDA GPU (e.g., rented Blackwell B300, H100, A100, or RTX 4090):
1. Clone NVIDIA's `alpamayo2-edge-robotics` repo and download checkpoint `nvidia/Alpamayo2-Edge-Robotics` (`revision="633166207f038c0f2f986b98bb2237e081f07c0d"`).
2. If running on **Blackwell Ultra (`sm_103`)** with PyTorch 2.8.0+cu128, apply the one-line NVRTC fix first:
   ```bash
   pip install --upgrade nvidia-cuda-nvrtc-cu12==12.9.86
   ```
3. Copy and execute the scripts directly from **`api/app/assets_bundle/scripts/`**:
   - `run_benchmark.py` — BF16 vs. FP16 vs. FP32 latency, VRAM, and drift
   - `run_roofline_and_relu2.py` — Batch scaling roofline + live `relu2` FP16 overflow hook
   - `capture_gpu_trace.py` — 10 Hz `nvidia-smi` telemetry recorder
   - `run_sft_smoke_test.py` — Single-GPU SFT BS=4/BS=8 VRAM breakdown
   - `run_notebooks.py` — Official Embodied VQA & TartanDrive 2.0 notebooks
   - `run_g1_mujoco_demo.py` & `run_closed_loop_vla.py` — 29-DOF Unitree G1 + GEAR-SONIC + MuJoCo videos

---

## 5. Maintenance & Publishing Workflows

### A. How to Publish a New Interactive Monograph
1. **Upload visuals** (plots, sketchnotes, transparent cutouts, videos) to Supabase public bucket `anubhavelhencewebsite` (see Step B below) and register their URLs in `web/src/lib/media.ts`.
2. **Add empirical data constants** in `web/src/lib/` (or bundle raw JSON/CSV telemetry in `api/app/assets_bundle/telemetry/`).
3. **Create the article route** under `web/src/app/articles/<your-slug>/page.tsx` (or extend `[slug]/page.tsx`) with `NewsArticle` + `TechArticle` JSON-LD, sticky chapter TOC, `<MathDisplay>`, interactive lab components, `<NewsletterBox />`, and `<AuthorBioCard />`.
4. **Update discovery & Google News feeds**:
   - `web/src/app/page.tsx` (feature on Home if flagship)
   - `web/src/app/articles/page.tsx` (add card to archive)
   - `web/src/app/rss.xml/route.ts` (add `<item>` with `<media:content>`)
   - `web/src/app/news-sitemap.xml/route.ts` (add recent `<url>` with `<news:news>`)
   - `web/src/app/sitemap.ts` (add route entry)
   - `api/app/routers/articles.py` (register article metadata)
5. **Verify build locally (`cd web && npm run build`)**, commit, push to `main`, and deploy to Railway.

### B. How to Upload/Update Assets (CV PDF, Sketchnotes, Videos) in Supabase Storage
Get your Supabase `service_role` key via the Supabase Dashboard or CLI (`supabase projects api-keys --project-ref ifdpgpqubiwmnyexinlx -o json`) and upload with `x-upsert: true`:
```bash
# Example: Update CV PDF in place (URL stays identical everywhere on the site!)
curl -sS -X POST \
  "https://ifdpgpqubiwmnyexinlx.supabase.co/storage/v1/object/anubhavelhencewebsite/docs/CV_Anubhav_Elhence.pdf" \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
  -H "apikey: $SUPABASE_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/pdf" \
  -H "x-upsert: true" \
  --data-binary "@path/to/new_CV.pdf"
```

### C. How to Update Profile Photo & Browser Favicons
Replace the source circular PNG and regenerate the instant-loading WebP + favicons using Python Pillow:
```bash
python3 - <<'PY'
from PIL import Image
im = Image.open("anubhav-profile-photo.png").convert("RGBA")
im.resize((256, 256), Image.LANCZOS).save("web/public/anubhav-avatar.webp", "WEBP", quality=88, method=6)
im.resize((192, 192), Image.LANCZOS).save("web/src/app/icon.png", "PNG", optimize=True)
im.resize((180, 180), Image.LANCZOS).save("web/src/app/apple-icon.png", "PNG", optimize=True)
im.save("web/src/app/favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
PY
```
Then upload the full-resolution `anubhav-profile-photo.png` to `profile/anubhav-profile-photo.png` in Supabase Storage.

### D. Deploying to Railway (`web` & `api`)
Link the repo once on any new machine (`railway login && railway link` → project `anubhavelhencewebsite`):
```bash
# Deploy Frontend (web service)
railway up --path-as-root --service web ./web

# Deploy Backend (api service)
railway up --path-as-root --service api ./api
```
**Required Railway Environment Variables:**
- **`web` service**: `PORT=3000`, `NEXT_PUBLIC_SITE_URL=https://anubhavelhence.com`, `NEXT_PUBLIC_API_URL=https://api-production-2394a672.up.railway.app`
- **`api` service**: `PORT=8000`, `ENVIRONMENT=production`, `SUPABASE_URL`, `SUPABASE_BUCKET=anubhavelhencewebsite`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `CORS_ORIGINS=http://localhost:3000,https://anubhavelhence.com,https://www.anubhavelhence.com`

### E. Database Migrations (Supabase Postgres)
Apply `supabase/migrations/001_initial_schema.sql` via Supabase SQL Editor or CLI (`supabase db push`) when provisioning a fresh database. Tables created: `authors`, `articles`, `sandbox_runs`, and `newsletter_subscribers` (all with Row Level Security enabled).

### F. Cloudflare DNS Reference (`anubhavelhence.com`)
Managed in Cloudflare DNS (`DNS only` / gray cloud so Railway manages ACME TLS cleanly):
- `CNAME` `@` → Railway `web` custom domain target
- `TXT` `_railway-verify` → Railway root domain verification token
- `CNAME` `www` → Railway `web` custom domain target
- `TXT` `_railway-verify.www` → Railway `www` verification token

---

## 6. Known Pitfalls & Hard-Won Production Guardrails

Do **not** undo these fixes when upgrading packages or migrating machines:
1. **Tailwind v4 + Node 20 ESM Conflict**: `@tailwindcss/postcss@4.2+` throws `ERR_REQUIRE_ESM` on `magic-string` under Node 20.17. Keep `next@15.5.12`, pin `tailwindcss@4.0.17` + `@tailwindcss/postcss@4.0.17`, and keep `node:22-alpine` in `web/Dockerfile`.
2. **Railway Port Binding (502 Prevention)**: Railway defaults to injecting `PORT=8080`, whereas the Railway service domain proxies target `3000` (`web`) and `8000` (`api`). Always keep `PORT=3000` explicitly set on `web` and `PORT=8000` explicitly set on `api`.
3. **Next.js Standalone Static Assets**: `web/next.config.ts` uses `output: "standalone"`. `web/Dockerfile` **must** retain both `COPY --from=builder /app/public ./public` and `COPY --from=builder /app/.next/static ./.next/static` — otherwise `/anubhav-avatar.webp` or CSS/JS chunks will 404 in production.
4. **Scoped Editorial Typography**: In `web/src/app/globals.css`, `.prose-editorial` rules are scoped to direct section children (`.prose-editorial > section > p/h2/h3`) so dark interactive cards like `<NewsletterBox />` inside `<article className="prose-editorial">` never inherit dark-on-dark text colors.
5. **FastAPI `EmailStr` Dependency**: `api/requirements.txt` must keep `email-validator==2.2.0` for Pydantic v2 `EmailStr` validation on `/api/newsletter/subscribe`.

---

## License & Attribution

All original engineering monographs, empirical B300/TITAN Xp telemetry datasets, handwritten sketchnotes, and interactive visualizers are © **Anubhav Elhence**. Feel free to reference or cite empirical benchmarks with attribution to [anubhavelhence.com](https://anubhavelhence.com).
