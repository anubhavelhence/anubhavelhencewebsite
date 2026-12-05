# anubhavelhence.com — Physical AI, GPU Silicon & Robotics Publication Monorepo

Production monorepo powering **[anubhavelhence.com](https://anubhavelhence.com)** — interactive WebGL hardware explainers, empirical NVIDIA Blackwell B300 & Pascal silicon benchmarks, closed-loop Unitree G1 MuJoCo humanoid simulations, and a live GPU-powered repository sandbox.

## Architecture (2 Railway Services + Supabase)
- **`web/`** — Next.js 15 App Router (TypeScript, Tailwind CSS v4, Three.js WebGL, KaTeX, Recharts) with Google News `NewsArticle` JSON-LD, `/news-sitemap.xml`, `/sitemap.xml`, and `/rss.xml`.
- **`api/`** — Production FastAPI backend (Python 3.11) serving empirical B300 telemetry, live NumPy IEEE-754 `relu2` overflow probes (`/api/sandbox/float-probe`), Server-Sent Events GPU Sandbox execution (`/api/sandbox/run`), repository browser, and Supabase newsletter persistence.
- **`supabase/migrations/001_initial_schema.sql`** — Postgres 17 schema + RLS policies for `authors`, `articles`, `sandbox_runs`, and `newsletter_subscribers`.
- **Supabase Public Storage (`anubhavelhencewebsite`)** — Hosts all 28 CDN assets (5 chroma-keyed transparent hardware cutouts, 10 handwritten lecture sketchnotes, 11 empirical B300 plots/frames, and 2 MuJoCo MP4 videos).

## Local Development
```bash
# 1. Start FastAPI Backend (port 8000)
cd api && ./.venv/bin/uvicorn app.main:app --reload --port 8000

# 2. Start Next.js Frontend (port 3000)
cd web && npm run dev
```
