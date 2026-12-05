from __future__ import annotations
from fastapi import APIRouter
from app.db import store
from app.models import SubscribeRequest, SubscribeResponse

router = APIRouter(prefix="/api/newsletter", tags=["newsletter"])


@router.post("/subscribe", response_model=SubscribeResponse)
async def subscribe(req: SubscribeRequest):
    persisted = await store.record_subscriber(req.email, req.source)
    return SubscribeResponse(
        status="subscribed",
        message="You're subscribed to Anubhav Elhence's Physical AI & Hardware Engineering dispatches.",
        persisted_to_supabase=persisted,
    )
