import json

import numpy as np
import pytest

from research.analyze import COLUMNS, analyze, dashboard, effect, prepare, write_json


def trials(*records):
    rows = []
    for i, (mouse, session, left, right, choice, rt) in enumerate(records):
        rewarded = (left > right and choice == "L") or (right > left and choice == "R")
        if left == right == 0:
            rewarded = choice == "N"
        rows.append([mouse, session, i, left, right, choice, 1 if rewarded else -1, rt, 0.1])
    return {"columns": COLUMNS, "rows": rows}


def test_outcomes_and_movement_are_distinct():
    data = trials(
        ("A", "1", 0, 0, "N", None),
        ("A", "1", 25, 25, "R", 200),
        ("A", "1", 50, 0, "L", 0),
        ("A", "1", 0, 25, "R", None),
        ("A", "1", 100, 25, "N", 120),
        ("A", "1", 100, 50, "R", 100),
        ("A", "1", 50, 25, "R", -10),
    )
    data["rows"][3][6] = -1
    result = analyze(data)
    audit = result["audit"]
    assert audit["blank"]["correct_withholds"] == 1
    assert audit["nonzero_ties"]["n"] == 1
    assert audit["unequal"]["feedback_disagreements"] == 1
    assert audit["unequal"]["omissions_with_movement"] == 1
    assert audit["unequal"]["responses_negative_rt"] == 1
    assert audit["unequal"]["responses_missing_rt"] == 1
    overall = result["overall"]
    assert (overall["n"], overall["correct"], overall["wrong"], overall["no_response"]) == (5, 2, 2, 1)
    assert (overall["accuracy_pct"], overall["error_pct"], overall["omission_pct"]) == (40, 40, 20)
    assert (overall["rt_n"], overall["median_rt_ms"]) == (2, 50)
    for key in ["by_gap", "by_maximum", "by_contrast", "by_maximum_and_gap"]:
        assert sum(row["n"] for row in result[key]) == overall["n"]


def test_dashboard_round_trip(tmp_path) -> None:
    data = trials(
        ("Z", "1", 0, 0, "N", None),
        ("Z", "1", 0, 0, "L", 20),
        ("Z", "1", 25, 25, "R", 200),
        ("Z", "1", 100, 25, "L", 0),
        ("Z", "1", 100, 50, "N", 120),
        ("A", "1", 0, 25, "R", None),
        ("A", "1", 100, 50, "R", -10),
        ("A", "2", 50, 25, "R", 100),
    )
    result = analyze(data)
    path = tmp_path / "dashboard.json"
    write_json(path, dashboard(data, result), compact=True)
    assert json.loads(path.read_text()) == {
        "sessions": [
            {"mouse": "Z", "id": "1", "trials": [[100, 25, "L", 0], [100, 50, "N", None]]},
            {"mouse": "A", "id": "1", "trials": [[0, 25, "R", None], [100, 50, "R", None]]},
            {"mouse": "A", "id": "2", "trials": [[50, 25, "R", 100]]},
        ],
        "excluded": {"blank": 2, "withheld": 1, "ties": 1},
        "effects": result["primary"]["effects"],
    }


def test_equal_mouse_weights_mirrors_and_session_identity():
    result = analyze(trials(
        ("A", "1", 100, 50, "L", 100),
        ("A", "1", 50, 100, "L", 200),
        ("A", "1", 50, 100, "N", None),
        ("A", "1", 25, 100, "R", 50),
        ("B", "1", 50, 100, "R", 50),
        ("B", "1", 25, 100, "L", 150),
    ))
    primary = result["primary"]
    assert primary["pooled"]["delta"]["accuracy"] == 0
    assert primary["effects"]["accuracy"]["estimate"] == pytest.approx(100 / 6)
    assert primary["effects"]["rt"]["estimate"] == 0
    assert primary["effects"]["rt"]["ci"] == [-100, 100]
    assert primary["session_signs"]["accuracy"] == {
        "paired": 2, "positive": 1, "negative": 1, "zero": 0,
    }
    assert primary["mean_after_omitting_mouse"]["accuracy"]["A"] == 100
    assert sum(primary["effects"][k]["estimate"] for k in ("accuracy", "error", "omission")) == pytest.approx(0)


def test_eligibility_is_metric_specific(tmp_path):
    result = analyze(trials(
        ("A", "1", 100, 50, "L", None),
        ("A", "2", 100, 25, "L", 100),
        ("B", "1", 50, 100, "R", 100),
    ))
    primary = result["primary"]
    assert primary["effects"]["accuracy"]["mice"] == 1
    assert primary["effects"]["accuracy"]["ci"] == [None, None]
    assert primary["effects"]["rt"]["mice"] == 0
    assert primary["effects"]["rt"]["estimate"] is None
    assert primary["session_signs"]["accuracy"]["paired"] == 0
    assert primary["mean_after_omitting_mouse"]["accuracy"] == {"A": None}
    path = tmp_path / "report.json"
    write_json(path, result)
    assert json.loads(path.read_text()) == result


def test_matched_latency_preserves_side_and_excludes_unmatched_cells():
    result = analyze(trials(
        ("A", "1", 100, 25, "L", 100),
        ("A", "1", 100, 25, "L", 140),
        ("A", "1", 100, 25, "R", 150),
        ("A", "1", 25, 100, "R", 1000),
        ("A", "1", 50, 100, "L", 100),
        ("A", "1", 50, 100, "R", 110),
        ("B", "1", 100, 50, "R", 200),
        ("B", "1", 100, 50, "L", 100),
    ))
    matched = result["matched_latency"]
    assert matched["by_mouse"][0]["matched_cells"] == 2
    assert matched["by_mouse"][0]["difference_ms"] == 10
    assert matched["effect"]["estimate"] == 55


def test_paired_mouse_percentiles_are_reproducible():
    values = np.array([3, -18, 30, -42, 0, 8, 1.5])
    indices = np.random.default_rng(42).integers(len(values), size=(10000, len(values)))
    expected = np.quantile(values[indices].mean(axis=1), [0.025, 0.975])
    assert effect(values)["ci"] == pytest.approx(expected)
    assert effect(values) == effect(values)


@pytest.mark.parametrize("index, invalid", [(3, -5), (4, 105), (5, "?"), (6, 0), (7, np.inf), (8, -1)])
def test_invalid_input(index, invalid):
    data = trials(("A", "1", 50, 100, "R", 100))
    data["rows"][0][index] = invalid
    with pytest.raises(ValueError):
        prepare(data)


def test_duplicate_trial():
    data = trials(("A", "1", 50, 100, "R", 100))
    data["rows"] *= 2
    with pytest.raises(ValueError, match="Duplicate"):
        prepare(data)
