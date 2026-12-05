from __future__ import annotations
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import articles, newsletter, sandbox, telemetry

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Production FastAPI backend for anubhavelhence.com — Physical AI telemetry, interactive GPU sandbox, and editorial API.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list + ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(articles.router)
app.include_router(telemetry.router)
app.include_router(sandbox.router)
app.include_router(newsletter.router)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "anubhavelhence-api",
        "storage_bucket": settings.supabase_bucket,
    }


@app.get("/")
async def root():
    return {
        "name": settings.app_name,
        "docs": "/docs",
        "endpoints": [
            "/api/articles",
            "/api/telemetry/all",
            "/api/telemetry/gpu-trace",
            "/api/sandbox/tree",
            "/api/sandbox/commands",
            "/api/sandbox/run",
            "/api/sandbox/float-probe",
            "/api/newsletter/subscribe",
        ],
    }
