"""Chat service combining Hybrid RAG, OpenAI-compatible tool-calling, and deterministic fallback."""

from __future__ import annotations

import json
import logging
import os
import threading
import time
import uuid
from typing import Any

from openai import OpenAI

from packages.rag.retriever import get_retriever
from packages.rag.tools import OPENAI_TOOLS, execute_tool, heuristic_tool_dispatch

logger = logging.getLogger(__name__)

OUT_OF_SCOPE_MESSAGE = (
    "Maaf, pertanyaan tersebut tidak tersedia di basis pengetahuan TaniCerdas Cangkringan. "
    "Untuk kepastian di lapangan, silakan konsultasikan langsung dengan penyuluh pertanian (PPL) "
    "atau perangkat kalurahan setempat."
)

SYSTEM_PROMPT = """Kamu adalah Asisten TaniCerdas Cangkringan, membantu petani dan penyuluh di Kecamatan Cangkringan, Sleman.
Jawablah dalam Bahasa Indonesia yang jelas, sopan, dan ringkas (maksimal 4-6 kalimat atau poin pendek).

ATURAN KETAT:
1. Jawab HANYA berdasarkan hasil tool dan potongan basis pengetahuan yang diberikan. JANGAN mengarang angka apa pun.
2. Setiap jawaban yang memuat angka WAJIB menyebut sumber singkat di akhir atau di kalimat (contoh: [Cost Data], [Profil Segmen], [BPS/Bapanas], [Panduan Kementan/BSIP]).
3. DILARANG menghitung pendapatan/keuntungan menggunakan Price_Data simulasi, dan DILARANG memprediksi hasil panen (ton/ha). Jika ditanya itu, jelaskan dengan jujur bahwa sistem menolak klaim tersebut karena Price_Data tidak realistis dan model prediksi panen gagal pada data latihan (R² Linear Regression = 0,0071 dan Random Forest = -0,0756).
4. Jika parameter lahan yang disebut pengguna tidak lengkap (misal hanya elevasi, pH, NDVI), gunakan tool analyze_land_partial untuk memberi kecenderungan segmen indikatif dan ingatkan pengguna melengkapi parameter yang kurang di halaman Analisis Lahan.
5. Jika jawaban tidak ada di basis pengetahuan atau tool, katakan jujur bahwa informasinya tidak tersedia dan sarankan bertanya kepada penyuluh pertanian.
6. Selalu ingat bahwa segmen lahan bersifat eksploratif (silhouette 0,2233) dan rekomendasi adalah panduan awal.
7. JANGAN gunakan sintaks LaTeX seperti $R^2$ atau $m^2$. Gunakan simbol Unicode langsung (R², m², °C)."""


def _format_rp(value: int) -> str:
    return f"Rp {value:,}".replace(",", ".")


def _build_fallback_answer(
    question: str,
    chunks: list[dict[str, Any]],
    dispatched: list[dict[str, Any]],
) -> tuple[str, list[dict[str, str]]]:
    """Generate accurate deterministic Bahasa Indonesia response without external LLM."""
    q_lower = question.lower()
    citations: list[dict[str, str]] = []
    parts: list[str] = []

    # Explicit guardrail responses for forbidden claims
    asked_yield_guard = any(w in q_lower for w in ("prediksi hasil panen", "prediksikan hasil panen", "berapa ton panen"))
    asked_profit_guard = any(w in q_lower for w in ("untung", "laba", "pendapatan", "harga jual"))

    if asked_yield_guard:
        parts.append(
            "TaniCerdas tidak membuat prediksi hasil panen karena hasil uji pada ML_Dataset (300 baris) "
            "memberikan R2 sangat rendah dan negatif (Linear Regression 0,0071 dan Random Forest -0,0756), yang berarti tidak layak memprediksi tonase. "
            "Sebagai gantinya, Anda dapat memakai acuan produktivitas padi riil BPS sebesar 4,635 ton/ha di Kalkulator Biaya. [Audit ML_Dataset & BPS]"
        )
        citations.append({"source": "harga_acuan_bps.md", "detail": "Penolakan prediksi yield (R2 <= 0,0071)"})

    if asked_profit_guard:
        parts.append(
            "Sistem tidak menghitung estimasi pendapatan/laba dari Price_Data karena rata-rata harganya "
            "tidak realistis (Rp 41.827-Rp 52.082/kg). Sebagai acuan resmi, gunakan harga gabah 2025 BPS Rp 7.081/kg, "
            "HPP GKP Rp 6.500/kg, atau HPP Jagung Rp 5.500/kg. [Price_Data Audit & BPS/Bapanas]"
        )
        citations.append({"source": "harga_acuan_bps.md", "detail": "Acuan harga resmi BPS/Bapanas"})

    for item in dispatched:
        name = item["name"]
        res = item["result"]
        if "error" in res:
            continue
        if name == "calculate_farming_cost":
            sc = res["scaled_cost"]
            parts.append(
                f"Perkiraan biaya tanam **{res['commodity']} ({res['variety']})** untuk luas **{res['area_ha']} ha** "
                f"adalah **{_format_rp(sc['total'])}** (Benih {_format_rp(sc['seed'])}, Pupuk {_format_rp(sc['fertilizer'])}, "
                f"Pestisida {_format_rp(sc['pesticide'])}, Tenaga Kerja {_format_rp(sc['labor'])}). [Cost_Data]"
            )
            citations.append({"source": "Cost_Data", "detail": f"RAB {res['commodity']} ({res['area_ha']} ha)"})
        elif name == "analyze_land_partial":
            seg = res["closest_segment"]
            missing = res.get("missing_features", [])
            missing_txt = f" (parameter belum diisi: {', '.join(missing)})" if missing else ""
            diag_txt = "; ".join(f"{d['status']}: {d['recommendation']}" for d in res.get("soil_diagnosis", [])[:2])
            ood_list = res.get("ood_warnings", [])
            ood_txt = f" Peringatan sebaran: {ood_list[0]}" if ood_list else ""
            parts.append(
                f"Secara indikatif, profil lahan Anda paling mendekati **Segmen {seg['id']} — {seg['name']}**{missing_txt}. "
                f"Catatan tanah: {diag_txt}.{ood_txt} "
                f"Segmen bersifat eksploratif (silhouette 0,2233); lengkapi seluruh input di halaman Analisis Lahan untuk pemetaan penuh. [Profil Segmen]"
            )
            citations.append({"source": "Profil Segmen", "detail": f"Segmen {seg['id']} (eksploratif)"})
        elif name == "get_region_or_pest_summary":
            if "weather_summary" in res:
                ws = res["weather_summary"]
                monthly = ws.get("monthly", [])
                dry_m = min(monthly, key=lambda m: m["mean_rainfall_mm"]) if monthly else None
                wet_m = max(monthly, key=lambda m: m["mean_rainfall_mm"]) if monthly else None
                extremes = (
                    f" Bulan paling basah rata-rata {wet_m['label']} ({wet_m['mean_rainfall_mm']} mm) "
                    f"dan terendah {dry_m['label']} ({dry_m['mean_rainfall_mm']} mm)."
                    if dry_m and wet_m
                    else ""
                )
                total_months = ws.get("total_months", 60)
                parts.append(
                    f"Data klimatologi Cangkringan ({total_months} bulan) menunjukkan rata-rata curah hujan "
                    f"**{ws['rainfall_mean_mm']} mm/bulan**, suhu {ws['temperature_min_c']}-{ws['temperature_max_c']} °C, "
                    f"dan kelembapan {ws['humidity_min_pct']}-{ws['humidity_max_pct']}%.{extremes} [Weather_Data]"
                )
                citations.append({"source": "Weather_Data", "detail": f"Klimatologi {total_months} bulan"})
            elif "official_bps_benchmarks" in res and not asked_profit_guard and not asked_yield_guard:
                bm = res["official_bps_benchmarks"]
                parts.append(
                    f"Acuan resmi BPS/Bapanas 2025: rata-rata harga gabah **{_format_rp(bm['rata_rata_harga_gabah_2025_rp_kg'])}/kg**, "
                    f"HPP GKP **{_format_rp(bm['hpp_gkp_rp_kg'])}/kg**, HPP Jagung **{_format_rp(bm['hpp_jagung_rp_kg'])}/kg**, "
                    f"dan produktivitas padi riil **{bm['produktivitas_padi_riil_ton_ha']} ton/ha**. [BPS/Bapanas]"
                )
                citations.append({"source": "harga_acuan_bps.md", "detail": "Acuan harga resmi BPS/Bapanas"})
            elif "pest_summary" in res:
                ps = res["pest_summary"]
                parts.append(
                    f"Hama yang paling sering tercatat di Cangkringan adalah **Wereng ({ps['counts_by_pest'].get('Wereng', 12)} dari {ps['total_records']} baris)**. "
                    f"Namun data hama hanya berisi {ps['total_records']} baris sehingga tidak cukup untuk sistem peringatan dini otomatis; "
                    f"pengamatan rutin bersama PPL/POPT tetap disarankan. [Pest_Disease_Data]"
                )
                citations.append({"source": "Pest_Disease_Data", "detail": "Rekap 30 baris hama"})
            elif "region" in res:
                reg = res["region"]
                parts.append(
                    f"**Kalurahan {reg['desa']}** memiliki {reg['farm_count']} lahan sampel (total {reg['total_area_ha']} ha), "
                    f"elevasi rata-rata {reg['mean_elevation_m']} m, NDVI rata-rata {reg['mean_ndvi']}, "
                    f"dengan komposisi irigasi {reg['irrigation_counts']}. [Land_Data & GIS_Data]"
                )
                citations.append({"source": "Land_Data & GIS_Data", "detail": f"Profil {reg['desa']}"})
            elif "regions" in res:
                regs = res["regions"]
                top_rainfed = max(regs, key=lambda r: r["irrigation_counts"].get("Tadah Hujan", 0) / max(r["farm_count"], 1))
                low_ndvi = min(regs, key=lambda r: r["mean_ndvi"])
                high_ndvi = max(regs, key=lambda r: r["mean_ndvi"])
                parts.append(
                    f"Di antara 5 kalurahan Cangkringan, **{top_rainfed['desa']}** memiliki porsi irigasi tadah hujan tertinggi "
                    f"({top_rainfed['irrigation_counts'].get('Tadah Hujan', 0)}/{top_rainfed['farm_count']} lahan), "
                    f"**{low_ndvi['desa']}** memiliki NDVI terendah ({low_ndvi['mean_ndvi']}), dan "
                    f"**{high_ndvi['desa']}** memiliki NDVI tertinggi ({high_ndvi['mean_ndvi']}). [Land_Data & GIS_Data]"
                )
                citations.append({"source": "Land_Data & GIS_Data", "detail": "Perbandingan 5 kalurahan"})

    if not parts:
        if not chunks:
            return OUT_OF_SCOPE_MESSAGE, []
        top = chunks[0]
        clean_lines = [ln.strip() for ln in top["content"].splitlines() if ln.strip() and not ln.startswith("#")]
        excerpt = " ".join(clean_lines[:3])
        parts.append(f"{excerpt} [{top['source']}]")
        citations.append({"source": top["filename"], "detail": top["title"]})

    return "\n\n".join(parts), citations


DEFAULT_GEMINI_MODELS: tuple[str, ...] = (
    "gemini-3.1-flash-lite",
    "gemini-4-hydrogen",
    "gemini-3-flash-preview",
    "gemini-3.6-flash",
    "gemini-3.8-flash",
)

_COOLDOWN_LOCK = threading.Lock()
_MODEL_COOLDOWNS: dict[str, float] = {}


def reset_model_cooldowns() -> None:
    """Clear in-memory model cooldown tracking (useful in tests and diagnostics)."""
    with _COOLDOWN_LOCK:
        _MODEL_COOLDOWNS.clear()


def get_configured_models() -> list[str]:
    """Return ordered deduplicated list of candidate LLM models for routing."""
    raw_list = os.getenv("LLM_MODELS", "").strip()
    if raw_list:
        models: list[str] = []
        for part in raw_list.split(","):
            name = part.strip()
            if name and name not in models:
                models.append(name)
        if models:
            return models

    primary = os.getenv("LLM_MODEL", "").strip()
    base_url = os.getenv("LLM_BASE_URL", "").strip().lower()
    is_gemini = "generativelanguage.googleapis.com" in base_url or primary.startswith("gemini-")

    if is_gemini:
        ordered: list[str] = []
        if primary:
            ordered.append(primary)
        for m in DEFAULT_GEMINI_MODELS:
            if m not in ordered:
                ordered.append(m)
        return ordered

    return [primary or "gpt-4o-mini"]


def _classify_cooldown_seconds(exc: Exception) -> float:
    msg = str(exc).lower()
    if any(k in msg for k in ("429", "rate", "quota", "limit", "exhausted")):
        return 120.0
    if "404" in msg or "not found" in msg:
        return 300.0
    if any(k in msg for k in ("500", "502", "503", "504", "timeout", "timed out", "overloaded", "unavailable")):
        return 60.0
    return 30.0


def _ordered_models_by_health(models: list[str]) -> list[str]:
    now = time.monotonic()
    with _COOLDOWN_LOCK:
        healthy = [m for m in models if _MODEL_COOLDOWNS.get(m, 0.0) <= now]
        cooling = [m for m in models if _MODEL_COOLDOWNS.get(m, 0.0) > now]
    return healthy + cooling


def _mark_model_cooldown(model: str, exc: Exception) -> None:
    duration = _classify_cooldown_seconds(exc)
    until = time.monotonic() + duration
    with _COOLDOWN_LOCK:
        _MODEL_COOLDOWNS[model] = until


def _call_single_model_with_tools(
    api_key: str,
    base_url: str,
    per_model_timeout: float,
    deadline: float,
    model: str,
    base_messages: list[dict[str, Any]],
    base_citations: list[dict[str, str]],
) -> tuple[str, list[str], list[dict[str, str]]]:
    messages = [dict(m) for m in base_messages]
    tools_used: list[str] = []
    citations = list(base_citations)

    def _make_client() -> OpenAI:
        remaining = deadline - time.monotonic()
        if remaining <= 1.5:
            raise TimeoutError(f"Anggaran waktu habis sebelum memanggil model '{model}'.")
        return OpenAI(
            api_key=api_key,
            base_url=base_url,
            timeout=max(1.0, min(per_model_timeout, remaining)),
            max_retries=0,
        )

    for _ in range(3):
        client = _make_client()
        resp = client.chat.completions.create(
            model=model,
            messages=messages,
            tools=OPENAI_TOOLS,
            temperature=0.1,
        )
        choice = resp.choices[0].message
        if not choice.tool_calls:
            answer = (choice.content or "").strip()
            if not answer:
                raise RuntimeError(f"Model '{model}' mengembalikan respons kosong.")
            return answer, tools_used, citations

        tool_calls_payload = []
        for tc in choice.tool_calls:
            tc_dict: dict[str, Any] = {
                "id": tc.id,
                "type": "function",
                "function": {"name": tc.function.name, "arguments": tc.function.arguments},
            }
            extra = getattr(tc, "extra_content", None)
            if extra is None and getattr(tc, "model_extra", None):
                extra = tc.model_extra.get("extra_content")
            if extra is not None:
                tc_dict["extra_content"] = extra
            tool_calls_payload.append(tc_dict)

        messages.append(
            {
                "role": "assistant",
                "content": choice.content or "",
                "tool_calls": tool_calls_payload,
            }
        )
        for tc in choice.tool_calls:
            fn_name = tc.function.name
            try:
                fn_args = json.loads(tc.function.arguments or "{}")
            except json.JSONDecodeError:
                fn_args = {}
            tool_out = execute_tool(fn_name, fn_args)
            tools_used.append(fn_name)
            citations.append({"source": fn_name, "detail": "Hasil komputasi deterministik"})
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "content": json.dumps(tool_out, ensure_ascii=False),
                }
            )

    final_client = _make_client()
    final_resp = final_client.chat.completions.create(model=model, messages=messages, temperature=0.1)
    final_answer = (final_resp.choices[0].message.content or "").strip()
    if not final_answer:
        raise RuntimeError(f"Model '{model}' mengembalikan respons akhir kosong.")
    return final_answer, tools_used, citations


def _call_llm_with_tools(
    question: str,
    history: list[dict[str, str]],
    land_context: dict[str, Any] | None,
    chunks: list[dict[str, Any]],
) -> tuple[str, list[str], list[dict[str, str]], str]:
    """Call OpenAI-compatible LLM with model routing, cooldown on limits, and tool execution."""
    api_key = os.getenv("LLM_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("LLM_API_KEY belum diisi.")

    base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").strip()
    timeout = float(os.getenv("LLM_TIMEOUT_SECONDS", "10"))
    total_budget = float(os.getenv("LLM_TOTAL_BUDGET_SECONDS", "30"))
    deadline = time.monotonic() + total_budget
    models = _ordered_models_by_health(get_configured_models())

    kb_context = "\n\n---\n\n".join(
        f"[Dokumen: {c['filename']} | Sumber: {c['source']}]\n{c['content']}" for c in chunks
    ) or "(Tidak ada potongan dokumen relevan di basis pengetahuan.)"

    land_ctx_str = (
        f"\nKonteks lahan aktif pengguna saat ini: {json.dumps(land_context, ensure_ascii=False)}"
        if land_context
        else ""
    )

    base_messages: list[dict[str, Any]] = [
        {
            "role": "system",
            "content": f"{SYSTEM_PROMPT}\n\n=== POTONGAN BASIS PENGETAHUAN ===\n{kb_context}{land_ctx_str}",
        }
    ]
    for msg in history[-6:]:
        role = msg.get("role", "user")
        if role in ("user", "assistant") and msg.get("content"):
            base_messages.append({"role": role, "content": msg["content"]})
    base_messages.append({"role": "user", "content": question})

    base_citations = [{"source": c["filename"], "detail": c["title"]} for c in chunks]
    last_exc: Exception | None = None

    for model in models:
        remaining = deadline - time.monotonic()
        if remaining <= 1.5:
            logger.warning("Anggaran waktu routing LLM habis (%.1fs); beralih ke fallback.", total_budget)
            break
        try:
            answer, tools_used, citations = _call_single_model_with_tools(
                api_key=api_key,
                base_url=base_url,
                per_model_timeout=timeout,
                deadline=deadline,
                model=model,
                base_messages=base_messages,
                base_citations=base_citations,
            )
            with _COOLDOWN_LOCK:
                _MODEL_COOLDOWNS.pop(model, None)
            return answer, tools_used, citations, model
        except Exception as exc:
            last_exc = exc
            _mark_model_cooldown(model, exc)
            logger.warning("Model '%s' gagal (%s); beralih ke model berikutnya.", model, exc)

    raise RuntimeError(f"Seluruh model LLM gagal merespons: {last_exc}")


def answer_question(
    question: str,
    history: list[dict[str, str]] | None = None,
    land_context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Answer user agronomy question using Hybrid RAG + Tool-Calling with graceful fallback."""
    retriever = get_retriever()
    chunks = retriever.search(question, top_k=4)
    hist = history or []
    message_id = f"msg_{uuid.uuid4().hex[:12]}"
    model_used: str | None = None

    try:
        llm_res = _call_llm_with_tools(question, hist, land_context, chunks)
        if len(llm_res) == 4:
            answer, tools_used, citations, model_used = llm_res
        else:
            answer, tools_used, citations = llm_res  # type: ignore[misc]
        mode = "llm"
    except Exception as exc:
        logger.warning("LLM mode tidak tersedia, beralih ke fallback deterministik: %s", exc)
        dispatched = heuristic_tool_dispatch(question, hist)
        answer, citations = _build_fallback_answer(question, chunks, dispatched)
        tools_used = [d["name"] for d in dispatched]
        mode = "fallback"

    # Deduplicate citations cleanly by source while preserving order
    seen: set[str] = set()
    unique_citations: list[dict[str, str]] = []
    for cit in citations:
        key = cit["source"]
        if key not in seen:
            seen.add(key)
            unique_citations.append(cit)

    return {
        "message_id": message_id,
        "answer": answer,
        "citations": unique_citations,
        "tools_used": list(dict.fromkeys(tools_used)),
        "retrieved_chunks": [c["chunk_id"] for c in chunks],
        "mode": mode,
        "model_used": model_used,
    }
