"""Pydantic v2 request and response schemas for TaniCerdas API."""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

QuestionStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=600)]
CommodityStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)]
MessageIdStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=4, max_length=64)]
ChatContentStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
ShortLabelStr = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


class LandAnalyzeRequest(BaseModel):
    """Input validation for biophysical land evaluation."""

    elevation_m: float = Field(..., ge=0, le=3000, description="Elevasi lahan dalam meter dpl.")
    soil_ph: float = Field(..., ge=0, le=14, description="pH tanah (0-14).")
    organic_carbon: float = Field(..., ge=0, le=20, description="Karbon organik tanah (%).")
    ndvi: float = Field(..., ge=-1, le=1, description="Indeks vegetasi NDVI (-1 s.d. 1).")
    area_ha: float = Field(1.0, gt=0, le=100, description="Luas lahan dalam hektar (>0 s.d. 100).")
    irrigation: Literal["Teknis", "Semi Teknis", "Tadah Hujan"] | None = Field(
        default=None,
        description="Jenis irigasi opsional.",
    )


class CostEstimateRequest(BaseModel):
    """Input validation for proportional RAB & break-even calculator."""

    commodity: CommodityStr
    area_ha: float = Field(1.0, gt=0, le=100)
    target_yield_ton_per_ha: float | None = Field(default=None, gt=0, le=100)


class ChatMessage(BaseModel):
    """Single message turn in short conversation history."""

    role: Literal["user", "assistant"]
    content: ChatContentStr


class LandContextInput(BaseModel):
    """Typed structured land context to prevent arbitrary system prompt injection."""

    model_config = ConfigDict(extra="forbid")

    elevation_m: float | None = Field(default=None, ge=0, le=3000)
    soil_ph: float | None = Field(default=None, ge=0, le=14)
    organic_carbon: float | None = Field(default=None, ge=0, le=20)
    ndvi: float | None = Field(default=None, ge=-1, le=1)
    area_ha: float | None = Field(default=None, gt=0, le=100)
    irrigation: Literal["Teknis", "Semi Teknis", "Tadah Hujan"] | None = None
    segment_id: Literal["A", "B", "C"] | None = None
    segment_name: ShortLabelStr | None = None
    top_commodities: list[ShortLabelStr] | None = Field(default=None, max_length=6)


class ChatRequest(BaseModel):
    """Chat query payload with optional multi-turn history and typed land context."""

    question: QuestionStr
    history: list[ChatMessage] = Field(default_factory=list, max_length=10)
    land_context: LandContextInput | None = Field(default=None)


class FeedbackRequest(BaseModel):
    """Anonymous thumbs-up/down feedback for chat evaluation."""

    message_id: MessageIdStr
    rating: Literal[1, -1]
    comment: str | None = Field(default=None, max_length=300)
