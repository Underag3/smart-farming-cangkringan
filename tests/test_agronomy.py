"""Unit tests for biophysical segmentation, OOD guard, suitability, and cost calculator."""

from __future__ import annotations

import pytest

from packages.agronomy.artifacts import load_segment_profiles
from packages.agronomy.cost_calculator import estimate_farming_cost, normalize_commodity_name
from packages.agronomy.land_analyzer import analyze_land, analyze_land_partial, check_ood_warnings
from packages.agronomy.suitability import diagnose_soil


def test_centroids_map_back_to_own_segments() -> None:
    profiles = load_segment_profiles()
    for seg in profiles["segments"]:
        c = seg["centroid"]
        res = analyze_land(
            elevation_m=c["elevation_m"],
            soil_ph=c["soil_ph"],
            organic_carbon=c["organic_carbon"],
            ndvi=c["ndvi"],
            area_ha=1.0,
        )
        assert res["exploratory_segment"]["id"] == seg["id"]
        assert res["ood_warnings"] == []


def test_ood_guard_flags_extreme_inputs() -> None:
    warnings = check_ood_warnings(
        elevation_m=1500.0,
        soil_ph=4.2,
        organic_carbon=6.0,
        ndvi=0.2,
        area_ha=15.0,
    )
    assert len(warnings) == 5


def test_partial_land_analysis_handles_3_features() -> None:
    res = analyze_land_partial(elevation_m=800.0, soil_ph=5.8, ndvi=0.75)
    assert res["is_partial"] is True
    assert res["missing_features"] == ["organic_carbon"]
    assert res["closest_segment"]["id"] == "B"


def test_cost_calculator_proportional_and_bep() -> None:
    res = estimate_farming_cost("padi", area_ha=0.5, target_yield_ton_per_ha=4.635)
    sc = res["scaled_cost"]
    assert sc["seed"] + sc["fertilizer"] + sc["pesticide"] + sc["labor"] == sc["total"]
    assert sc["total"] == 7159217
    assert res["break_even"] is not None
    assert res["break_even"]["break_even_price_rp_per_kg"] > 0


def test_cost_calculator_rejects_unknown_commodity() -> None:
    with pytest.raises(ValueError):
        estimate_farming_cost("durian", area_ha=1.0)


def test_cost_calculator_aliases_nan_and_scaling() -> None:
    assert normalize_commodity_name("brambang") == "Bawang Merah"
    with pytest.raises(ValueError):
        normalize_commodity_name("bawang putih")
    with pytest.raises(ValueError):
        normalize_commodity_name("cabai rawit")

    with pytest.raises(ValueError):
        estimate_farming_cost("padi", area_ha=float("nan"))
    with pytest.raises(ValueError):
        estimate_farming_cost("padi", area_ha=1.0, target_yield_ton_per_ha=float("inf"))

    res_quarter = estimate_farming_cost("padi", area_ha=0.25)
    assert res_quarter["scaled_cost"]["total"] == 3579608

    res_one = estimate_farming_cost("padi", area_ha=1.0, target_yield_ton_per_ha=4.635)
    assert res_one["break_even"]["break_even_price_rp_per_kg"] == 3089

    res_two = estimate_farming_cost("padi", area_ha=2.0)
    assert res_two["scaled_cost"]["total"] == 28636868


def test_suitability_cost_matches_cost_calculator_and_irrigation_case() -> None:
    res_lower = analyze_land(700.0, 6.2, 2.5, 0.7, area_ha=0.37, irrigation="teknis")
    res_upper = analyze_land(700.0, 6.2, 2.5, 0.7, area_ha=0.37, irrigation="Teknis")
    assert res_lower["commodity_suitability"] == res_upper["commodity_suitability"]

    for item in res_upper["commodity_suitability"]:
        expected = estimate_farming_cost(item["commodity"], area_ha=0.37)["scaled_cost"]["total"]
        assert item["estimated_cost_for_area"] == expected

    diag = diagnose_soil(elevation_m=750.0, soil_ph=5.2, organic_carbon=1.8, ndvi=0.50)
    assert len(diag) == 4


def test_land_analyzer_rejects_nan_and_partial_errors() -> None:
    with pytest.raises(ValueError):
        analyze_land(float("nan"), 6.2, 2.5, 0.7)
    with pytest.raises(ValueError):
        analyze_land_partial()

    partial_res = analyze_land_partial(elevation_m=650.0, soil_ph=6.4, irrigation="Teknis")
    assert partial_res["is_partial"] is True
    assert "Teknis" in partial_res["closest_segment"]["note"]


def test_suitability_hard_cap_for_out_of_tolerance_inputs() -> None:
    from packages.agronomy.cost_calculator import get_cost_lookup
    from packages.agronomy.suitability import score_commodities

    cl = get_cost_lookup()
    # Puncak gunung (2.900 m) -> semua komoditas wajib "Perlu Penyesuaian" & skor <= 49
    high_elev = score_commodities(2900.0, 6.2, 2.5, 0.7, 1.0, "Teknis", cl)
    assert all(item["tier"] == "Perlu Penyesuaian" and item["score"] <= 49 for item in high_elev)

    # Tanah sangat masam (pH 3.0) -> semua komoditas wajib "Perlu Penyesuaian" & skor <= 49
    low_ph = score_commodities(600.0, 3.0, 2.5, 0.7, 1.0, "Teknis", cl)
    assert all(item["tier"] == "Perlu Penyesuaian" and item["score"] <= 49 for item in low_ph)

    # Dua faktor di luar toleransi -> skor <= 35
    both_out = score_commodities(2900.0, 3.0, 2.5, 0.7, 1.0, "Teknis", cl)
    assert all(item["tier"] == "Perlu Penyesuaian" and item["score"] <= 35 for item in both_out)
