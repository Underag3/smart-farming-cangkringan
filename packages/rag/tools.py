"""Deterministic tool-calling definitions and execution for TaniCerdas chat."""

from __future__ import annotations

import json
import math
import re
from typing import Any

from packages.agronomy.artifacts import load_summary_data
from packages.agronomy.cost_calculator import COMMODITY_ALIASES, estimate_farming_cost
from packages.agronomy.land_analyzer import analyze_land_partial

OPENAI_TOOLS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "calculate_farming_cost",
            "description": (
                "Hitung rincian biaya usaha tani (RAB) eksak dari Cost_Data untuk salah satu dari "
                "6 komoditas (Padi, Jagung, Cabai Merah, Tomat, Bawang Merah, Salak Pondoh) dan luas lahan dalam hektar."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "commodity": {"type": "string", "description": "Nama komoditas, mis. Padi atau Salak Pondoh."},
                    "area_ha": {"type": "number", "description": "Luas lahan dalam hektar (>0 sampai 100).", "default": 1.0},
                    "target_yield_ton_per_ha": {
                        "type": "number",
                        "description": "Opsional asumsi hasil panen pengguna (ton/ha) untuk hitung titik impas.",
                    },
                },
                "required": ["commodity"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "analyze_land_partial",
            "description": (
                "Analisis segmen eksploratif lahan dan diagnosis tanah meskipun pengguna hanya menyebut "
                "sebagian parameter (misalnya hanya elevasi, pH, dan NDVI tanpa C-organik)."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "elevation_m": {"type": "number", "description": "Elevasi lahan dalam meter dpl."},
                    "soil_ph": {"type": "number", "description": "pH tanah (0 sampai 14)."},
                    "organic_carbon": {"type": "number", "description": "Karbon organik tanah dalam persen."},
                    "ndvi": {"type": "number", "description": "Indeks vegetasi NDVI (-1 sampai 1)."},
                    "irrigation": {
                        "type": "string",
                        "enum": ["Teknis", "Semi Teknis", "Tadah Hujan"],
                        "description": "Jenis irigasi lahan bila disebutkan.",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_region_or_pest_summary",
            "description": (
                "Ambil data terverifikasi mengenai 5 kalurahan Cangkringan, irigasi, pola curah hujan 60 bulan, "
                "catatan hama (30 baris), atau acuan harga BPS/Bapanas."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "desa": {
                        "type": "string",
                        "description": "Nama kalurahan opsional: Umbulharjo, Argomulyo, Wukirsari, Glagaharjo, Kepuharjo.",
                    },
                    "topic": {
                        "type": "string",
                        "enum": ["regions", "weather", "pest", "benchmarks"],
                        "description": "Topik ringkasan data terstruktur.",
                    },
                },
            },
        },
    },
]


def _get_region_or_pest_summary(desa: str | None = None, topic: str | None = None) -> dict[str, Any]:
    summary = load_summary_data()
    if desa:
        for reg in summary["regions"]:
            if reg["desa"].lower() == desa.strip().lower():
                return {"region": reg, "source": "Land_Data & GIS_Data (100 lahan sampel)"}
    if topic == "weather":
        return {"weather_summary": summary["weather_summary"], "source": "Weather_Data (60 bulan)"}
    if topic == "pest":
        return {"pest_summary": summary["pest_summary"], "source": "Pest_Disease_Data (30 baris)"}
    if topic == "benchmarks":
        return {
            "official_bps_benchmarks": summary["audit_findings"]["official_bps_benchmarks"],
            "price_rejection_note": (
                "Price_Data (Rp 41.827-52.082/kg) tidak realistis dan dilarang dipakai menghitung pendapatan."
            ),
            "yield_rejection_note": (
                "Prediksi hasil panen ditolak karena uji pada ML_Dataset menghasilkan R2 sangat rendah dan negatif "
                "(Linear Regression R2 0,0071 dan Random Forest R2 -0,0756)."
            ),
        }
    if topic == "regions":
        return {
            "regions": summary["regions"],
            "source": "Land_Data & GIS_Data (100 lahan sampel)",
        }
    return {
        "regions": summary["regions"],
        "pest_summary": summary["pest_summary"],
        "source": "Land_Data, GIS_Data, & Pest_Disease_Data",
    }


def execute_tool(name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    """Execute a registered deterministic tool safely and return JSON-serializable output."""
    try:
        if name == "calculate_farming_cost":
            return estimate_farming_cost(
                commodity=str(arguments.get("commodity", "")),
                area_ha=float(arguments.get("area_ha", 1.0)),
                target_yield_ton_per_ha=(
                    float(arguments["target_yield_ton_per_ha"])
                    if arguments.get("target_yield_ton_per_ha") is not None
                    else None
                ),
            )
        if name == "analyze_land_partial":
            elev_raw = arguments.get("elevation_m")
            ph_raw = arguments.get("soil_ph")
            oc_raw = arguments.get("organic_carbon")
            ndvi_raw = arguments.get("ndvi")

            def _checked(val: Any, lo: float, hi: float, label: str) -> float | None:
                if val is None:
                    return None
                num = float(val)
                if not math.isfinite(num) or num < lo or num > hi:
                    raise ValueError(f"{label} harus berupa angka antara {lo} dan {hi}.")
                return num

            return analyze_land_partial(
                elevation_m=_checked(elev_raw, 0.0, 3000.0, "elevation_m"),
                soil_ph=_checked(ph_raw, 0.0, 14.0, "soil_ph"),
                organic_carbon=_checked(oc_raw, 0.0, 20.0, "organic_carbon"),
                ndvi=_checked(ndvi_raw, -1.0, 1.0, "ndvi"),
                irrigation=arguments.get("irrigation"),
            )
        if name == "get_region_or_pest_summary":
            return _get_region_or_pest_summary(
                desa=arguments.get("desa"),
                topic=arguments.get("topic"),
            )
        return {"error": f"Tool '{name}' tidak dikenal."}
    except Exception as exc:  # pragma: no cover - defensive boundary
        return {"error": str(exc)}


def _parse_locale_number(raw: str) -> float | None:
    """Parse Indonesian or standard numeric strings (e.g. '1.000', '1.250,5', '0,4', '0.4')."""
    s = raw.strip()
    if not s:
        return None
    if "," in s and "." in s:
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "," in s:
        if re.fullmatch(r"\d{1,3}(?:,\d{3})+", s):
            s = s.replace(",", "")
        else:
            s = s.replace(",", ".")
    elif "." in s and re.fullmatch(r"\d{1,3}(?:\.\d{3})+", s):
        s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


def _extract_number(pattern: str, text: str) -> float | None:
    match = re.search(pattern, text, flags=re.IGNORECASE)
    if not match:
        return None
    return _parse_locale_number(match.group(1))


def _detect_commodity_in_text(text: str) -> str | None:
    lower = text.lower()
    for alias in sorted(COMMODITY_ALIASES.keys(), key=len, reverse=True):
        if re.search(rf"\b{re.escape(alias)}\b", lower):
            return COMMODITY_ALIASES[alias]
    return None


def _extract_area_ha(text: str) -> float | None:
    ha_val = _extract_number(r"(\d+(?:[.,]\d+)*)\s*(?:ha|hektar)\b", text)
    if ha_val is not None:
        return ha_val
    m2_val = _extract_number(r"(\d+(?:[.,]\d+)*)\s*(?:m2|m²|meter\s*persegi)\b", text)
    if m2_val is not None:
        return round(m2_val / 10000.0, 4)
    return None


def heuristic_tool_dispatch(
    question: str,
    history: list[dict[str, str]] | None = None,
) -> list[dict[str, Any]]:
    """Run deterministic tools from regex/keyword patterns (used for fallback and pre-grounding)."""
    q_lower = question.lower()
    dispatched: list[dict[str, Any]] = []

    # 1. Partial or full land analysis detection (do not match meter persegi / m2 / m²)
    elev = _extract_number(r"elevasi\s*(?:sekitar|di|=\s*)?(\d+(?:[.,]\d+)?)", q_lower)
    if elev is None:
        elev = _extract_number(
            r"(\d{3,4})\s*(?:mdpl\b|m\s+dpl\b|meter\s+dpl\b|m\b(?!\s*(?:2|²|persegi))|meter\b(?!\s*(?:persegi|kuadrat)))",
            q_lower,
        )
    ph = _extract_number(r"\bph\s*(?:tanah|saya|=)?\s*(\d+(?:[.,]\d+)?)", q_lower)
    oc = _extract_number(r"(?:karbon\s*organik|c[- ]organik)\s*(?:=)?\s*(\d+(?:[.,]\d+)?)", q_lower)
    ndvi = _extract_number(r"\bndvi\s*(?:=)?\s*(-?\d+(?:[.,]\d+)?)", q_lower)

    if any(val is not None for val in (elev, ph, oc, ndvi)):
        args = {
            k: v
            for k, v in {
                "elevation_m": elev,
                "soil_ph": ph,
                "organic_carbon": oc,
                "ndvi": ndvi,
            }.items()
            if v is not None
        }
        dispatched.append({"name": "analyze_land_partial", "args": args, "result": execute_tool("analyze_land_partial", args)})

    # 2. Cost calculation detection (check current question and recent history for follow-ups)
    commodity = _detect_commodity_in_text(q_lower)
    area_ha = _extract_area_ha(q_lower)
    explicit_per_ha = bool(re.search(r"\bper\s*(?:ha|hektar)\b", q_lower))
    follow_up_cues = ("diganti", "kalau", "luas yang sama", "ukuran yang sama", "lahan tadi")
    if area_ha is None and not explicit_per_ha and history and any(w in q_lower for w in follow_up_cues):
        for msg in reversed(history):
            if msg.get("role") == "user":
                area_ha = _extract_area_ha(msg.get("content", "").lower())
                if area_ha is not None:
                    break
        if area_ha is None:
            for msg in reversed(history):
                area_ha = _extract_area_ha(msg.get("content", "").lower())
                if area_ha is not None:
                    break
    if commodity is None and history and any(w in q_lower for w in (*follow_up_cues, "berapa biaya", "modal")):
        for msg in reversed(history):
            commodity = _detect_commodity_in_text(msg.get("content", "").lower())
            if commodity is not None:
                break

    asks_cost = any(w in q_lower for w in ("biaya", "modal", "ongkos", "anggaran", "rab", "rupiah", "rp"))
    if commodity and (asks_cost or area_ha is not None):
        chosen_area = 1.0 if area_ha is None else area_ha
        c_args = {"commodity": commodity, "area_ha": chosen_area}
        dispatched.append({"name": "calculate_farming_cost", "args": c_args, "result": execute_tool("calculate_farming_cost", c_args)})

    # 3. Region / pest / weather / rejection checks
    matched_desas = [
        desa
        for desa in ("Umbulharjo", "Argomulyo", "Wukirsari", "Glagaharjo", "Kepuharjo")
        if desa.lower() in q_lower
    ]
    if len(matched_desas) == 1:
        r_args = {"desa": matched_desas[0]}
        dispatched.append({"name": "get_region_or_pest_summary", "args": r_args, "result": execute_tool("get_region_or_pest_summary", r_args)})
    elif len(matched_desas) > 1 or any(w in q_lower for w in ("kalurahan", "desa", "tadah hujan", "irigasi", "ndvi terendah", "ndvi tertinggi")):
        dispatched.append({"name": "get_region_or_pest_summary", "args": {"topic": "regions"}, "result": execute_tool("get_region_or_pest_summary", {"topic": "regions"})})

    if re.search(r"\b(?:curah\s+hujan|musim\s+hujan|cuaca|klimatologi|suhu|kelembapan|kemarau)\b", q_lower):
        dispatched.append({"name": "get_region_or_pest_summary", "args": {"topic": "weather"}, "result": execute_tool("get_region_or_pest_summary", {"topic": "weather"})})

    if any(w in q_lower for w in ("hama", "wereng", "penyakit", "peringatan dini")):
        dispatched.append({"name": "get_region_or_pest_summary", "args": {"topic": "pest"}, "result": execute_tool("get_region_or_pest_summary", {"topic": "pest"})})

    if any(w in q_lower for w in ("untung", "laba", "pendapatan", "prediksi hasil panen", "tonase", "harga jual")):
        dispatched.append({"name": "get_region_or_pest_summary", "args": {"topic": "benchmarks"}, "result": execute_tool("get_region_or_pest_summary", {"topic": "benchmarks"})})

    return dispatched


def format_tool_results_for_prompt(dispatched: list[dict[str, Any]]) -> str:
    """Serialize executed tool payloads compactly for LLM context."""
    return json.dumps(dispatched, ensure_ascii=False, indent=2)
