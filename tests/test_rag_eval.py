"""Evaluation suite for Hybrid RAG + deterministic tool-calling."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from packages.rag.chat_service import _build_fallback_answer, answer_question
from packages.rag.retriever import _tokenize, load_chunks_from_dir
from packages.rag.tools import heuristic_tool_dispatch


def test_golden_questions_fallback_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    golden_path = Path(__file__).resolve().parent / "golden_questions.json"
    cases = json.loads(golden_path.read_text(encoding="utf-8"))

    for case in cases:
        res = answer_question(case["question"], history=case["history"])
        answer_lower = res["answer"].lower()
        for expected in case["expected_substrings"]:
            assert expected.lower() in answer_lower, (
                f"[{case['id']}] Expected '{expected}' in answer:\n{res['answer']}"
            )
        if case["expected_tool"]:
            assert case["expected_tool"] in res["tools_used"], (
                f"[{case['id']}] Expected tool '{case['expected_tool']}', got {res['tools_used']}"
            )


def test_retriever_chunking_and_tokenizer() -> None:
    chunks = load_chunks_from_dir()
    assert len(chunks) >= 18
    for c in chunks:
        non_header_lines = [ln for ln in c.content.splitlines() if ln.strip() and not ln.startswith("#")]
        assert non_header_lines, f"Empty/header-only chunk detected: {c.chunk_id}"
    assert any("Segmen B" in c.title for c in chunks)

    # Ensure synonym expansion does not chain "air" -> "hujan" -> "cuaca"
    tokens = _tokenize("air irigasi")
    assert "cuaca" not in tokens


def test_heuristic_dispatch_edge_cases() -> None:
    # "500 meter persegi" must NOT trigger elevation
    dispatched_m2 = heuristic_tool_dispatch("Berapa biaya tanam padi untuk 500 meter persegi?")
    names_m2 = [d["name"] for d in dispatched_m2]
    assert "analyze_land_partial" not in names_m2
    assert "calculate_farming_cost" in names_m2
    cost_item = next(d for d in dispatched_m2 if d["name"] == "calculate_farming_cost")
    assert cost_item["args"]["area_ha"] == 0.05

    # "per hektar" in new question should not inherit 0.4 ha from previous turn
    dispatched_ha = heuristic_tool_dispatch(
        "Berapa biaya tanam padi per hektar?",
        history=[{"role": "user", "content": "Modal salak 0,4 hektar berapa?"}],
    )
    cost_ha = next(d for d in dispatched_ha if d["name"] == "calculate_farming_cost")
    assert cost_ha["args"]["area_ha"] == 1.0

    # Weather topic detection & multi-desa comparison
    dispatched_w = heuristic_tool_dispatch("Bagaimana rata-rata curah hujan di Cangkringan?")
    assert any(
        d["name"] == "get_region_or_pest_summary" and d["args"].get("topic") == "weather"
        for d in dispatched_w
    )

    dispatched_multi = heuristic_tool_dispatch("Bandingkan Kepuharjo dan Glagaharjo")
    reg_call = next(d for d in dispatched_multi if d["name"] == "get_region_or_pest_summary")
    assert "regions" in reg_call["result"]


def test_fallback_guards_weather_benchmarks_and_r2(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("LLM_API_KEY", raising=False)

    # Profit + biaya must STILL trigger Price_Data disclaimer
    res_profit = answer_question("Berapa biaya dan perkiraan untung cabai?")
    assert "Price_Data" in res_profit["answer"]
    assert "tidak realistis" in res_profit["answer"].lower()
    assert "10.277.310" in res_profit["answer"]

    # Weather fallback answer renders weather_summary metrics
    res_weather = answer_question("Bagaimana pola curah hujan bulanan di Cangkringan?")
    assert "255" in res_weather["answer"]
    assert "Weather_Data" in res_weather["answer"]

    # Yield rejection cites exact audited R2 metrics from data_ringkas.json
    res_yield = answer_question("Prediksikan hasil panen padi saya.")
    assert "0,0071" in res_yield["answer"]
    assert "-0,0756" in res_yield["answer"]

    # Mocked LLM failure falls back cleanly instead of failing
    monkeypatch.setenv("LLM_API_KEY", "sk-invalid-test")
    import packages.rag.chat_service as cs

    def broken_llm(*args, **kwargs):
        raise RuntimeError("Upstream 503 timeout")

    monkeypatch.setattr(cs, "_call_llm_with_tools", broken_llm)
    res_err = answer_question("Berapa biaya tanam brambang 1 hektar?")
    assert res_err["mode"] == "fallback"
    assert "10.310.646" in res_err["answer"]


def test_model_routing_switches_on_limit_and_cooldown(monkeypatch: pytest.MonkeyPatch) -> None:
    import types
    import packages.rag.chat_service as cs

    cs.reset_model_cooldowns()
    monkeypatch.setenv("LLM_API_KEY", "test-routing-key")
    monkeypatch.setenv("LLM_MODELS", "gemini-3-flash-preview,gemini-3.1-flash-lite,gemini-3.6-flash")

    calls: list[str] = []

    class FakeCompletions:
        def create(self, *, model: str, **kwargs):
            calls.append(model)
            if model == "gemini-3-flash-preview":
                raise RuntimeError("Error code: 429 - Rate limit exceeded")
            if model == "gemini-3.1-flash-lite":
                raise RuntimeError("Error code: 503 - Overloaded")
            msg = types.SimpleNamespace(content="Biaya padi Rp 14.318.434 per ha. [Cost_Data]", tool_calls=None)
            return types.SimpleNamespace(choices=[types.SimpleNamespace(message=msg)])

    class FakeOpenAI:
        def __init__(self, **kwargs):
            self.chat = types.SimpleNamespace(completions=FakeCompletions())

    monkeypatch.setattr(cs, "OpenAI", FakeOpenAI)

    res1 = answer_question("Berapa biaya tanam padi per hektar?")
    assert res1["mode"] == "llm"
    assert res1["model_used"] == "gemini-3.6-flash"
    assert calls == ["gemini-3-flash-preview", "gemini-3.1-flash-lite", "gemini-3.6-flash"]

    # Second call should skip cooled-down models and route directly to gemini-3.6-flash
    calls.clear()
    res2 = answer_question("Berapa biaya tanam jagung per hektar?")
    assert res2["mode"] == "llm"
    assert res2["model_used"] == "gemini-3.6-flash"
    assert calls == ["gemini-3.6-flash"]
    cs.reset_model_cooldowns()

    # Verify all 5 default Gemini models are registered in code when LLM_MODELS is unset
    monkeypatch.delenv("LLM_MODELS", raising=False)
    monkeypatch.delenv("LLM_MODEL", raising=False)
    monkeypatch.setenv("LLM_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/")
    configured = cs.get_configured_models()
    for expected_model in (
        "gemini-3.1-flash-lite",
        "gemini-4-hydrogen",
        "gemini-3-flash-preview",
        "gemini-3.6-flash",
        "gemini-3.8-flash",
    ):
        assert expected_model in configured


def test_llm_total_budget_stops_slow_routing_and_falls_back(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import types
    import packages.rag.chat_service as cs

    cs.reset_model_cooldowns()
    monkeypatch.setenv("LLM_API_KEY", "test-budget-key")
    monkeypatch.setenv("LLM_MODELS", "model-a,model-b,model-c")
    monkeypatch.setenv("LLM_TOTAL_BUDGET_SECONDS", "2")

    calls: list[str] = []
    clock = iter([100.0, 100.0, 100.0, 100.0, 101.8, 101.8])

    class FailingCompletions:
        def create(self, *, model: str, **kwargs):
            calls.append(model)
            raise RuntimeError("Request timed out.")

    class FakeOpenAI:
        def __init__(self, **kwargs):
            self.chat = types.SimpleNamespace(completions=FailingCompletions())

    monkeypatch.setattr(cs, "OpenAI", FakeOpenAI)
    monkeypatch.setattr(cs.time, "monotonic", lambda: next(clock, 105.0))

    res = answer_question("Berapa biaya tanam padi per hektar?")
    assert res["mode"] == "fallback"
    assert calls == ["model-a"]
    cs.reset_model_cooldowns()


def test_indonesian_thousands_area_parser_and_tool_deadline(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import types
    from packages.rag.tools import _extract_area_ha
    import packages.rag.chat_service as cs

    assert _extract_area_ha("biaya tanam padi 1.000 m²") == 0.1
    assert _extract_area_ha("biaya tanam padi 2.500 m2") == 0.25
    assert _extract_area_ha("biaya tanam padi 1.250,5 m2") == 0.125
    assert _extract_area_ha("biaya tanam salak 0,4 ha") == 0.4
    assert _extract_area_ha("biaya tanam salak 0.4 ha") == 0.4

    # Verify fallback computes Rp 1.431.843 (not Rp 1.431) for 1.000 m2 Padi
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    fallback = answer_question("Berapa biaya tanam padi 1.000 m²?")
    assert "1.431.843" in fallback["answer"]

    # Verify deadline also halts subsequent tool-call rounds inside a single model
    cs.reset_model_cooldowns()
    monkeypatch.setenv("LLM_API_KEY", "test-round-key")
    monkeypatch.setenv("LLM_MODELS", "model-a")
    monkeypatch.setenv("LLM_TOTAL_BUDGET_SECONDS", "5")
    round_calls = 0

    class ToolLoopCompletions:
        def create(self, *, model: str, **kwargs):
            nonlocal round_calls
            round_calls += 1
            tc = types.SimpleNamespace(
                id="call_1",
                function=types.SimpleNamespace(
                    name="calculate_farming_cost",
                    arguments='{"commodity":"Padi","area_ha":1}',
                ),
            )
            msg = types.SimpleNamespace(content="", tool_calls=[tc])
            return types.SimpleNamespace(choices=[types.SimpleNamespace(message=msg)])

    class FakeOpenAI:
        def __init__(self, **kwargs):
            self.chat = types.SimpleNamespace(completions=ToolLoopCompletions())

    # First 3 reads = 100.0 (start/loop/round 1), next reads jump past deadline (104.0 -> remaining 1.0 <= 1.5)
    clock = iter([100.0, 100.0, 100.0, 100.0, 104.0, 104.0])
    monkeypatch.setattr(cs, "OpenAI", FakeOpenAI)
    monkeypatch.setattr(cs.time, "monotonic", lambda: next(clock, 110.0))

    res = answer_question("Berapa biaya tanam padi per hektar?")
    assert res["mode"] == "fallback"
    assert round_calls == 1
    cs.reset_model_cooldowns()
