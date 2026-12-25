"""Agronomy AI chat and anonymous feedback endpoints."""

from __future__ import annotations

import logging
import os
import threading
import time
from collections import deque

from fastapi import APIRouter, HTTPException, Request

from apps.api.schemas import ChatRequest, FeedbackRequest
from apps.api.storage.telemetry import log_chat_turn, log_feedback
from packages.rag.chat_service import answer_question

logger = logging.getLogger(__name__)
uvicorn_logger = logging.getLogger("uvicorn.error")
router = APIRouter(tags=["chat"])

_RATE_LOCK = threading.Lock()
_REQUEST_LOG: dict[str, deque[float]] = {}
_RATE_WINDOW_SECONDS = 60.0


def reset_rate_limiter() -> None:
    """Clear in-memory chat rate-limit counters (used in tests)."""
    with _RATE_LOCK:
        _REQUEST_LOG.clear()


def _client_key(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _enforce_chat_rate_limit(request: Request) -> None:
    limit = int(os.getenv("CHAT_RATE_LIMIT_PER_MIN", "20"))
    if limit <= 0:
        return
    now = time.monotonic()
    key = _client_key(request)
    with _RATE_LOCK:
        bucket = _REQUEST_LOG.setdefault(key, deque())
        while bucket and now - bucket[0] >= _RATE_WINDOW_SECONDS:
            bucket.popleft()
        if len(bucket) >= limit:
            raise HTTPException(
                status_code=429,
                detail="Terlalu banyak permintaan chat dalam waktu singkat. Silakan tunggu sebentar lalu coba lagi.",
            )
        bucket.append(now)


@router.post("/chat")
def post_chat(payload: ChatRequest, request: Request) -> dict:
    """Answer user farming question using Hybrid RAG + Tool-Calling."""
    _enforce_chat_rate_limit(request)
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
