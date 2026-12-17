"""Agronomy AI chat and anonymous feedback endpoints."""

from __future__ import annotations

import logging

from fastapi import APIRouter

from apps.api.schemas import ChatRequest, FeedbackRequest
from apps.api.storage.telemetry import log_chat_turn, log_feedback
from packages.rag.chat_service import answer_question

logger = logging.getLogger(__name__)
uvicorn_logger = logging.getLogger("uvicorn.error")
router = APIRouter(tags=["chat"])


@router.post("/chat")
def post_chat(payload: ChatRequest) -> dict:
    """Answer user farming question using Hybrid RAG + Tool-Calling."""
    history = [{"role": m.role, "content": m.content} for m in payload.history]
    land_ctx = payload.land_context.model_dump(exclude_none=True) if payload.land_context else None
    result = answer_question(
        question=payload.question,
        history=history,
        land_context=land_ctx,
    )
    uvicorn_logger.info(
        "Chat %s | mode=%s | model=%s | tools=%s",
        result["message_id"],
        result["mode"],
        result.get("model_used") or "fallback",
        result["tools_used"],
    )
    try:
        log_chat_turn(
            message_id=result["message_id"],
            question=payload.question,
            answer=result["answer"],
            mode=result["mode"],
            tools_used=result["tools_used"],
        )
    except Exception as exc:
        logger.warning("Gagal mencatat telemetri chat (%s): %s", result["message_id"], exc)
    return result


@router.post("/feedback")
def post_feedback(payload: FeedbackRequest) -> dict:
    """Save anonymous user rating for a chat response."""
    try:
        log_feedback(
            message_id=payload.message_id,
            rating=payload.rating,
            comment=payload.comment,
        )
    except Exception as exc:
        logger.warning("Gagal mencatat feedback (%s): %s", payload.message_id, exc)
        return {"status": "skipped", "message_id": payload.message_id}
    return {"status": "recorded", "message_id": payload.message_id}
