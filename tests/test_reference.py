"""Verify the shipped findings directly from trial rows using the standard library."""

import json
from collections import defaultdict, namedtuple
from functools import lru_cache
from hashlib import sha256
from math import isclose, isfinite
from pathlib import Path
from statistics import mean, median


ROOT = Path(__file__).resolve().parents[1]
Trial = namedtuple("Trial", "mouse session trial left right choice feedback rt speed")
METRICS = ("accuracy", "error", "omission", "rt")


def strict_json(raw):
    def reject(token):
        raise ValueError(f"Nonfinite JSON number: {token}")

    def unique(pairs):
        result = dict(pairs)
        assert len(result) == len(pairs)
        return result

    return json.loads(raw, parse_constant=reject, object_pairs_hook=unique)


@lru_cache(maxsize=1)
def snapshot() -> tuple[list[Trial], dict, dict]:
    raw = (ROOT / "data/trials.json").read_bytes()
    data = strict_json(raw)
    report = strict_json((ROOT / "reports/results.json").read_bytes())
    dashboard = strict_json((ROOT / "data/dashboard.json").read_bytes())
    assert sha256(raw).hexdigest() == report["trials_sha256"]
    assert dashboard["effects"] == report["primary"]["effects"]
    assert tuple(data["columns"]) == Trial._fields
    return [Trial(*row) for row in data["rows"]], report, dashboard


def outcomes(rows):
    hits = omissions = 0
    times = []
    for row in rows:
        direction = {"L": 1, "N": 0, "R": -1}[row.choice]
        hits += direction * (row.left - row.right) > 0
        omissions += direction == 0
        if direction and row.rt is not None and row.rt >= 0:
            times.append(row.rt)
    return hits, len(rows) - hits - omissions, omissions, times


def test_frozen_population() -> None:
    rows, report, dashboard = snapshot()
    effects = dashboard["effects"]
    assert len({r[:3] for r in rows}) == len(rows) == report["audit"]["records"]
    assert len({r.mouse for r in rows}) == report["audit"]["mice"] == 10
    assert len({r[:2] for r in rows}) == report["audit"]["sessions"] == 39
    assert all(r.rt is None or isfinite(r.rt) for r in rows)
    assert effects["seed"] == 42 and effects["draws"] == 10_000
    assert effects["hard"] == [100, 50] and effects["easy"] == [100, 25]


def test_dashboard_parity() -> None:
    rows, report, dashboard = snapshot()
    assert set(dashboard) == {"sessions", "excluded", "effects"}
    blanks = [r for r in rows if r.left == r.right == 0]
    excluded = dashboard["excluded"]
    assert excluded == {
        "blank": len(blanks),
        "withheld": sum(r.choice == "N" for r in blanks),
        "ties": sum(r.left == r.right > 0 for r in rows),
    }
    expected = []
    for r in rows:
        if r.left != r.right:
            rt = None if r.choice == "N" or r.rt is None or r.rt < 0 else r.rt
            expected.append((r.mouse, r.session, r.left, r.right, r.choice, rt))
    sessions = dashboard["sessions"]
    assert [(s["mouse"], s["id"]) for s in sessions] == list(dict.fromkeys(r[:2] for r in expected))
    decoded = []
    for session in sessions:
        assert set(session) == {"mouse", "id", "trials"}
        for values in session["trials"]:
            decoded.append((session["mouse"], session["id"], *values))
    assert decoded == expected
    assert len(decoded) == report["overall"]["n"]
    assert len(decoded) + excluded["blank"] + excluded["ties"] == len(rows)


def test_frozen_headline():
    all_rows, report, _ = snapshot()
    blanks = [r for r in all_rows if r.left == r.right == 0]
    rows = [r for r in all_rows if r.left != r.right]
    assert report["audit"]["blank"]["n"] == len(blanks)
    assert report["audit"]["blank"]["correct_withholds"] == sum(r.choice == "N" for r in blanks)
    assert report["audit"]["nonzero_ties"]["n"] == len(all_rows) - len(blanks) - len(rows)
    hits, errors, omissions, times = outcomes(rows)
    summary = report["overall"]
    assert (summary["n"], summary["correct"], summary["wrong"], summary["no_response"]) == (
        len(rows), hits, errors, omissions,
    )
    assert summary["rt_n"] == len(times)
    assert summary["median_rt_ms"] == median(times)
    for key, count in zip(("accuracy_pct", "error_pct", "omission_pct"), (hits, errors, omissions)):
        assert isclose(summary[key], count * 100 / len(rows))


def differences(rows):
    arms = []
    for competitor in (50, 25):
        arm = [r for r in rows if {r.left, r.right} == {competitor, 100}]
        if not arm:
            return {}
        hits, errors, omissions, times = outcomes(arm)
        rates = [100 * value / len(arm) for value in (hits, errors, omissions)]
        arms.append(rates + [median(times) if times else None])
    return {key: a - b for key, a, b in zip(METRICS, *arms) if a is not None and b is not None}


def test_frozen_mouse_and_session_pairs() -> None:
    rows, report, dashboard = snapshot()
    effects = dashboard["effects"]
    primary = report["primary"]
    for level, fields in [("mouse", 1), ("session", 2)]:
        groups = defaultdict(list)
        for row in rows:
            if row.left != row.right:
                groups[row[:fields]].append(row)
        reference = {key: differences(group) for key, group in groups.items()}
        reported = primary[f"by_{level}"]
        assert len(reference) == len(reported)
        for row in reported:
            expected = reference[tuple(row[field] for field in Trial._fields[:fields])]
            for key, delta in row["delta"].items():
                if key in expected:
                    assert isclose(delta, expected[key], abs_tol=1e-10)
                else:
                    assert delta is None
        for key in METRICS:
            shifts = [d[key] for d in reference.values() if key in d]
            signs = {
                "positive": sum(s > 0 for s in shifts),
                "negative": sum(s < 0 for s in shifts),
                "zero": shifts.count(0),
            }
            if level == "session":
                assert primary["session_signs"][key] == {"paired": len(shifts), **signs}
                continue
            effect = effects[key]
            assert effect["mice"] == len(shifts)
            assert all(effect[k] == n for k, n in signs.items())
            if shifts:
                assert isclose(effect["estimate"], mean(shifts), abs_tol=1e-10)
            else:
                assert effect["estimate"] is None
            if len(shifts) >= 2:
                low, high = effect["ci"]
                assert min(shifts) - 1e-10 <= low <= high <= max(shifts) + 1e-10
            else:
                assert effect["ci"] == [None, None]
