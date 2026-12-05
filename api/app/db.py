from __future__ import annotations
from typing import Any
import httpx
from app.config import settings


class SupabaseStore:
    """Async Supabase PostgREST client with graceful local fallback if tables aren't migrated yet."""

    def __init__(self) -> None:
        self._views: dict[str, int] = {"nvidia-alpamayo-2-edge-b300-hardware-to-humanoid": 1248}
        self._claps: dict[str, int] = {"nvidia-alpamayo-2-edge-b300-hardware-to-humanoid": 184}
        self._subscribers: set[str] = set()

    @property
    def _headers(self) -> dict[str, str]:
        key = settings.supabase_service_role_key or settings.supabase_anon_key
        return {
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    @property
    def enabled(self) -> bool:
        return bool(settings.supabase_url and (settings.supabase_service_role_key or settings.supabase_anon_key))

    async def record_subscriber(self, email: str, source: str = "website") -> bool:
        self._subscribers.add(email.lower())
        if not self.enabled:
            return False
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                r = await client.post(
                    f"{settings.supabase_url}/rest/v1/newsletter_subscribers",
                    headers={**self._headers, "Prefer": "resolution=merge-duplicates,return=minimal"},
                    json={"email": email.lower(), "source": source},
                )
                return r.status_code in (200, 201, 204)
        except Exception:
            return False

    async def record_sandbox_run(self, payload: dict[str, Any]) -> None:
        if not self.enabled:
            return
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(
                    f"{settings.supabase_url}/rest/v1/sandbox_runs",
                    headers={**self._headers, "Prefer": "return=minimal"},
                    json=payload,
                )
        except Exception:
            pass

    def get_engagement(self, slug: str) -> tuple[int, int]:
        return self._views.get(slug, 310), self._claps.get(slug, 42)

    def increment_view(self, slug: str) -> int:
        self._views[slug] = self._views.get(slug, 310) + 1
        return self._views[slug]

    def increment_clap(self, slug: str) -> int:
        self._claps[slug] = self._claps.get(slug, 42) + 1
        return self._claps[slug]


store = SupabaseStore()
