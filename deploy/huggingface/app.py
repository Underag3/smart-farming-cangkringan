"""Hugging Face Spaces (Gradio / ZeroGPU SDK) entrypoint exposing TaniCerdas FastAPI backend."""

from __future__ import annotations

import inspect
import os
import socket
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

# Overwrite secara eksplisit (bukan setdefault) agar Node SSR Gradio tidak merebut port 7860.
os.environ["GRADIO_SSR_MODE"] = "false"
os.environ["SQLITE_DB_PATH"] = os.getenv("SQLITE_DB_PATH") or "/tmp/telemetry.db"

import spaces
import gradio as gr
import uvicorn

from apps.api.main import app as fastapi_app
from packages.agronomy.artifacts import load_segment_profiles
from packages.rag.retriever import get_retriever

# Biarkan "/" melayani antarmuka Gradio Space, sementara /health dan /api/v1/* tetap di FastAPI.
fastapi_app.router.routes = [
    route for route in fastapi_app.router.routes if getattr(route, "path", None) != "/"
]


@spaces.GPU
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
        "Backend FastAPI aktif di Hugging Face Space. "
        "Endpoint REST tersedia di `/health`, `/api/v1/*`, dan `/docs`."
    )
    status_btn = gr.Button("Cek Status Backend")
    status_out = gr.JSON(label="Status Layanan")
    status_btn.click(fn=check_service_status, outputs=status_out)


mount_kwargs: dict = {"path": "/"}
if "ssr_mode" in inspect.signature(gr.mount_gradio_app).parameters:
    mount_kwargs["ssr_mode"] = False

app = gr.mount_gradio_app(fastapi_app, demo, **mount_kwargs)


def _port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex(("127.0.0.1" if host == "0.0.0.0" else host, port)) == 0


if __name__ == "__main__":
    host = os.getenv("GRADIO_SERVER_NAME") or "0.0.0.0"
    port = int(os.getenv("GRADIO_SERVER_PORT") or os.getenv("PORT") or "7860")
    print(
        f"[TaniCerdas HF] port={port} occupied_before_uvicorn={_port_open(host, port)} "
        f"GRADIO_SSR_MODE={os.getenv('GRADIO_SSR_MODE')} "
        f"GRADIO_SERVER_PORT={os.getenv('GRADIO_SERVER_PORT')} PORT={os.getenv('PORT')}",
        flush=True,
    )
    uvicorn.run(app, host=host, port=port, reload=False)
