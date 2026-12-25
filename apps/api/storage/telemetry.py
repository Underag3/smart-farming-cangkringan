"""Anonymous SQLite telemetry for chat queries and feedback (zero PII)."""

from __future__ import annotations

import json
import os
import re
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?:\+62|62|0)[\s-]?8\d{1,3}(?:[\s-]?\d{2,4}){2,3}\b")


def redact_pii(text: str) -> str:
    """Redact common Indonesian phone numbers and email addresses before logging."""
    cleaned = _EMAIL_RE.sub("[email]", text)
    return _PHONE_RE.sub("[no_telepon]", cleaned)


DEFAULT_DB_PATH = Path(__file__).resolve().parent / "telemetry.db"


def _db_path() -> Path:
    raw = os.getenv("SQLITE_DB_PATH", "").strip()
    path = Path(raw) if raw else DEFAULT_DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(_db_path(), timeout=5.0)
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout=5000;")
    return conn


def init_db() -> None:
    """Create telemetry tables if they do not exist."""
    with closing(_connect()) as conn:
        with conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS chat_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    message_id TEXT UNIQUE NOT NULL,
                    question TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    mode TEXT NOT NULL,
                    tools_used TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS chat_feedback (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    message_id TEXT NOT NULL,
                    rating INTEGER NOT NULL,
                    comment TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_chat_feedback_message_id ON chat_feedback (message_id);"
            )


def log_chat_turn(
    message_id: str,
    question: str,
    answer: str,
    mode: str,
    tools_used: list[str],
) -> None:
    """Persist an anonymized chat interaction without user identity."""
    now = datetime.now(timezone.utc).isoformat()
    with closing(_connect()) as conn:
        with conn:
            conn.execute(
                """
                INSERT OR IGNORE INTO chat_logs (message_id, question, answer, mode, tools_used, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (message_id, redact_pii(question), redact_pii(answer), mode, json.dumps(tools_used), now),
            )


def log_feedback(message_id: str, rating: int, comment: str | None = None) -> None:
    """Store anonymous thumbs-up/down rating for a chat message."""
    now = datetime.now(timezone.utc).isoformat()
    safe_comment = redact_pii(comment) if comment else None
    with closing(_connect()) as conn:
        with conn:
            conn.execute(
                """
                INSERT INTO chat_feedback (message_id, rating, comment, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (message_id, rating, safe_comment, now),
            )
