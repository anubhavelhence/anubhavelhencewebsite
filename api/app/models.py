from __future__ import annotations
from typing import Any, Literal
from pydantic import BaseModel, EmailStr, Field


class AuthorOut(BaseModel):
    slug: str
    name: str
    role: str
    affiliation: str
    bio: str
    email: str
    linkedin_url: str
    github_url: str
    youtube_url: str
    researchgate_url: str
    website_url: str


class ArticleSummaryOut(BaseModel):
    slug: str
    title: str
    subtitle: str
    summary: str
    category: str
    tags: list[str]
    author: AuthorOut
    hero_image_url: str
    reading_time_minutes: int
    word_count: int
    published_at: str
    updated_at: str
    is_featured: bool
    views_count: int
    claps_count: int


class FloatProbeRequest(BaseModel):
    x: float = Field(..., ge=-2000.0, le=2000.0, description="Input pre-activation value x")
    hidden_dim: int = Field(default=2048, ge=4, le=8192)


class FloatFormatResult(BaseModel):
    dtype: str
    exponent_bits: int
    mantissa_bits: int
    max_finite: str
    x_quantized: float | None
    relu2_val: float | None
    relu2_status: Literal["finite", "overflow_inf", "nan"]
    rmsnorm_x4_status: Literal["finite", "overflow_inf", "silent_zero", "nan"]
    sign_bit: int
    exponent_bin: str
    mantissa_bin: str
    hex_repr: str


class FloatProbeResponse(BaseModel):
    input_x: float
    exact_relu2: float
    fp16_threshold: float
    fp16_crashed: bool
    bf16_safe: bool
    formats: list[FloatFormatResult]
    engineering_note: str


class SandboxCommandMeta(BaseModel):
    id: str
    label: str
    command: str
    category: str
    description: str
    hardware_target: str
    estimated_duration_s: float
    creates_files: list[str]


class SandboxRunRequest(BaseModel):
    command_id: str


class SubscribeRequest(BaseModel):
    email: EmailStr
    source: str = "website"


class SubscribeResponse(BaseModel):
    status: str
    message: str
    persisted_to_supabase: bool
