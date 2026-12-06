-- Production Postgres 17 schema for anubhavelhence.com (Supabase)
-- Run via Supabase SQL Editor or `supabase db push`

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.authors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    affiliation TEXT NOT NULL,
    bio TEXT NOT NULL,
    email TEXT,
    linkedin_url TEXT,
    github_url TEXT,
    youtube_url TEXT,
    researchgate_url TEXT,
    website_url TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    summary TEXT NOT NULL,
    category TEXT NOT NULL,
    tags TEXT[] NOT NULL DEFAULT '{}',
    author_slug TEXT NOT NULL REFERENCES public.authors(slug),
    hero_image_url TEXT,
    reading_time_minutes INT NOT NULL DEFAULT 25,
    word_count INT NOT NULL DEFAULT 6000,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    views_count BIGINT NOT NULL DEFAULT 0,
    claps_count BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.sandbox_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    command_id TEXT NOT NULL,
    command_text TEXT NOT NULL,
    client_ip_hash TEXT,
    peak_gpu_util_pct REAL,
    peak_vram_gib REAL,
    peak_power_w REAL,
    duration_ms INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    source TEXT NOT NULL DEFAULT 'website',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (public read for published articles/authors)
ALTER TABLE public.authors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sandbox_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read authors" ON public.authors;
CREATE POLICY "Public read authors" ON public.authors FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read published articles" ON public.articles;
CREATE POLICY "Public read published articles" ON public.articles FOR SELECT USING (is_published = true);

-- Seed Anubhav Elhence author profile
INSERT INTO public.authors (
    slug, name, role, affiliation, bio, email,
    linkedin_url, github_url, youtube_url, researchgate_url, website_url
) VALUES (
    'anubhav-elhence',
    'Anubhav Elhence',
    'Software Engineer — Data Center Infrastructure Management (PIE)',
    'Google · Bangalore (Ex-AMD · Ph.D., BITS Pilani)',
    'Software Engineer at Google in the Data Center Infrastructure Management (PIE) organization, specializing in backend systems orchestration, hermetic integration testing, and agentic GenAI workflows (LLMs, A2A, MCP). Previously Co-founder & CTO at KVGAI Tech, Ph.D. scholar & Lab In-Charge (IoT Tinker Lab) at BITS Pilani, Australia-India Fellow (La Trobe), CISCO-NUS Research Intern, and Design Engineer at AMD (DPU IP & RTL verification). 11 peer-reviewed papers & 1 filed FPGA patent.',
    'elhenceanubhav@gmail.com',
    'https://www.linkedin.com/in/anubhavelhence',
    'https://github.com/anubhavelhence',
    'https://www.youtube.com/@AIoTBlocks',
    'https://www.researchgate.net/profile/Anubhav-Elhence',
    'https://anubhavelhence.com'
) ON CONFLICT (slug) DO UPDATE SET
    role = EXCLUDED.role,
    affiliation = EXCLUDED.affiliation,
    bio = EXCLUDED.bio;

-- Seed flagship interactive investigation
INSERT INTO public.articles (
    slug, title, subtitle, summary, category, tags, author_slug,
    reading_time_minutes, word_count, is_featured, is_published
) VALUES (
    'nvidia-alpamayo-2-edge-b300-hardware-to-humanoid',
    'From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 & Pascal Silicon',
    'An interactive, hardware-first engineering monograph spanning IEEE-754 relu2 overflow proofs, GPU SM tensor cores, SRAM-tiled attention, Flow-Matching ODEs, 50 Hz GEAR-SONIC MuJoCo humanoid control, and live Linux ext4 systems engineering.',
    'A complete empirical investigation of NVIDIA Alpamayo 2 Edge for Robotics (2.634B VLA) benchmarked live on a 275 GB NVIDIA B300 SXM6 AC (sm_103) and contrasted against a 12 GB Pascal TITAN Xp (sm_61)—including closed-loop Unitree G1 MuJoCo physics simulations, 10 Hz GPU telemetry, single-GPU SFT VRAM algebra, and reproducible Python code.',
    'Physical AI & GPU Systems',
    ARRAY['NVIDIA Alpamayo', 'VLA', 'Blackwell B300', 'GPU Architecture', 'BF16', 'Flow Matching', 'Unitree G1', 'MuJoCo', 'GEAR-SONIC', 'Robotics'],
    'anubhav-elhence',
    35,
    7200,
    TRUE,
    TRUE
) ON CONFLICT (slug) DO NOTHING;
