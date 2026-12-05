from __future__ import annotations
from fastapi import APIRouter
from app.data.telemetry_loader import MEDIA_URLS, load_gpu_trace_series, load_json

router = APIRouter(prefix="/api/telemetry", tags=["telemetry"])


@router.get("/all")
async def get_all_telemetry():
    return {
        "media": MEDIA_URLS,
        "precision_benchmark": load_json("b300_precision_benchmark.json"),
        "roofline_and_relu2": load_json("b300_roofline_and_relu2.json"),
        "gpu_trace": load_gpu_trace_series(),
        "g1_mujoco": load_json("g1_mujoco_telemetry.json"),
        "closed_loop_vla": load_json("closed_loop_vla_telemetry.json"),
        "sft_smoke_test": load_json("sft_smoke_test.json"),
        "notebooks": load_json("notebooks_summary.json"),
    }


@router.get("/gpu-trace")
async def get_gpu_trace():
    return load_gpu_trace_series()


@router.get("/precision")
async def get_precision():
    return load_json("b300_precision_benchmark.json")


@router.get("/roofline")
async def get_roofline():
    return load_json("b300_roofline_and_relu2.json")


@router.get("/g1")
async def get_g1():
    return {
        "episode17": load_json("g1_mujoco_telemetry.json"),
        "closed_loop_obstacle": load_json("closed_loop_vla_telemetry.json"),
    }


@router.get("/sft")
async def get_sft():
    return load_json("sft_smoke_test.json")
