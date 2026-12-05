from __future__ import annotations
from fastapi import APIRouter, HTTPException
from app.data.telemetry_loader import MEDIA_URLS
from app.db import store
from app.models import ArticleSummaryOut, AuthorOut

router = APIRouter(prefix="/api/articles", tags=["articles"])

AUTHOR = AuthorOut(
    slug="anubhav-elhence",
    name="Anubhav Elhence",
    role="Ph.D. Researcher in Physical AI, Robotics & Hardware-Software Codesign",
    affiliation="BITS Pilani — Lab In-Charge, IoT Tinker Lab",
    bio=(
        "Ph.D. researcher at BITS Pilani under the SERB-DST ASEAN-India Collaborative Project, "
        "leading the IoT Tinker Lab (20+ mentored students, ₹80L funded research). Works across "
        "GPU microarchitecture, FPGAs (Vivado/Vitis), real-time computer vision, Vision-Language-Action "
        "models, and closed-loop humanoid robotics."
    ),
    email="elhenceanubhav@gmail.com",
    linkedin_url="https://www.linkedin.com/in/anubhavelhence",
    github_url="https://github.com/anubhavelhence",
    youtube_url="https://www.youtube.com/@AIoTBlocks",
    researchgate_url="https://www.researchgate.net/profile/Anubhav-Elhence",
    website_url="https://anubhavelhence.com",
)

ARTICLES_BASE = [
    {
        "slug": "nvidia-alpamayo-2-edge-b300-hardware-to-humanoid",
        "title": "From Silicon Bits to Walking Humanoids: Dissecting NVIDIA Alpamayo 2 Edge (2.6B VLA) on Blackwell B300 & Pascal Silicon",
        "subtitle": (
            "An interactive, hardware-first monograph spanning IEEE-754 relu2 overflow proofs, GPU SM Tensor Cores, "
            "SRAM-tiled attention, Flow-Matching ODEs, 50 Hz GEAR-SONIC MuJoCo humanoid physics, and live Linux ext4 systems engineering."
        ),
        "summary": (
            "Complete empirical dissection of NVIDIA Alpamayo 2 Edge for Robotics (2.634B VLA) benchmarked live on a "
            "275 GB NVIDIA B300 SXM6 AC (sm_103) and contrasted against a 12 GB Pascal TITAN Xp (sm_61)—with live "
            "closed-loop Unitree G1 MuJoCo videos, 10 Hz GPU power/VRAM traces, single-GPU SFT memory algebra, and an interactive GPU repo sandbox."
        ),
        "category": "Physical AI & GPU Systems",
        "tags": [
            "NVIDIA Alpamayo",
            "VLA",
            "Blackwell B300",
            "GPU Architecture",
            "BF16",
            "Flow Matching",
            "Unitree G1",
            "MuJoCo",
            "GEAR-SONIC",
            "Linux Systems",
        ],
        "hero_image_url": MEDIA_URLS["closed_loop_vla_storyboard"],
        "reading_time_minutes": 35,
        "word_count": 7400,
        "published_at": "2026-12-06T00:00:00Z",
        "updated_at": "2026-12-06T04:00:00Z",
        "is_featured": True,
    },
]


def _hydrate(a: dict) -> ArticleSummaryOut:
    views, claps = store.get_engagement(a["slug"])
    return ArticleSummaryOut(
        **a,
        author=AUTHOR,
        views_count=views,
        claps_count=claps,
    )


@router.get("", response_model=list[ArticleSummaryOut])
async def list_articles(category: str | None = None, tag: str | None = None):
    items = [_hydrate(a) for a in ARTICLES_BASE]
    if category:
        items = [a for a in items if a.category.lower() == category.lower()]
    if tag:
        items = [a for a in items if any(t.lower() == tag.lower() for t in a.tags)]
    return items


@router.get("/author/profile", response_model=AuthorOut)
async def get_author():
    return AUTHOR


@router.get("/{slug}", response_model=ArticleSummaryOut)
async def get_article(slug: str):
    for a in ARTICLES_BASE:
        if a["slug"] == slug:
            store.increment_view(slug)
            return _hydrate(a)
    raise HTTPException(status_code=404, detail="Article not found")


@router.post("/{slug}/clap")
async def clap_article(slug: str):
    for a in ARTICLES_BASE:
        if a["slug"] == slug:
            claps = store.increment_clap(slug)
            return {"slug": slug, "claps_count": claps}
    raise HTTPException(status_code=404, detail="Article not found")
