"""Hugging Face Spaces (Gradio SDK) entrypoint exposing TaniCerdas FastAPI backend."""

from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

os.environ.setdefault("SQLITE_DB_PATH", "/tmp/telemetry.db")

import gradio as gr
import uvicorn

from apps.api.main import app as fastapi_app
from packages.agronomy.artifacts import load_segment_profiles
from packages.rag.retriever import get_retriever

# Biarkan "/" melayani antarmuka Gradio Space, sementara /health dan /api/v1/* tetap di FastAPI.
fastapi_app.router.routes = [
    route for route in fastapi_app.router.routes if getattr(route, "path", None) != "/"
]


def check_service_status() -> dict:
    """Return current backend readiness metrics for the Gradio status panel."""
    profil = load_segment_profiles()
    retriever = get_retriever()
    return {
        "status": "ok",
        "rag_chunks_loaded": len(retriever.chunks),
        "llm_configured": bool(os.getenv("LLM_API_KEY", "").strip()),
        "model_silhouette": profil["silhouette_score"],
    }


with gr.Blocks(title="TaniCerdas Cangkringan API") as demo:
    gr.Markdown(
        "# TaniCerdas Cangkringan API\n"
        "Backend FastAPI aktif di Hugging Face Gradio Space gratis. "
        "Endpoint REST tersedia di `/health`, `/api/v1/*`, dan `/docs`."
    )
    status_btn = gr.Button("Cek Status Backend")
    status_out = gr.JSON(label="Status Layanan")
    status_btn.click(fn=check_service_status, outputs=status_out)


app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "7860")))
