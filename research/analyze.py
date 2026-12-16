"""Reproduce the behavioral audit and paired mouse estimates."""

import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import iqr
from statsmodels.stats.proportion import proportion_confint


ROOT = Path(__file__).resolve().parents[1]
COLUMNS = ["mouse", "session", "trial", "left", "right", "choice", "feedback", "rt", "speed"]
CONDITIONS = {"hard": [100, 50], "easy": [100, 25]}
METRICS = ("accuracy", "error", "omission", "rt")
DRAWS, SEED = 10_000, 42


def prepare(payload):
    if payload["columns"] != COLUMNS:
        raise ValueError("Unexpected columns")
    data = pd.DataFrame(payload["rows"], columns=COLUMNS)
    if data.empty or data[COLUMNS[:-2]].isna().any().any():
        raise ValueError("Missing trials or required values")
    if data.duplicated(["mouse", "session", "trial"]).any():
        raise ValueError("Duplicate trial")
    if not (data.trial.ge(0) & data.trial.mod(1).eq(0)).all():
        raise ValueError("Invalid trial index")
    if not data.choice.isin(["L", "R", "N"]).all() or not data.feedback.isin([-1, 1]).all():
        raise ValueError("Invalid choice or feedback")
    if not (data.left.between(0, 100) & data.right.between(0, 100)).all():
        raise ValueError("Invalid contrast")
    for key in ["rt", "speed"]:
        data[key] = pd.to_numeric(data[key], errors="raise").astype(float)
        if np.isinf(data[key]).any():
            raise ValueError(f"Infinite {key}")
    if data.speed.lt(0).any():
        raise ValueError("Negative absolute speed")

    data["high"] = np.maximum(data.left, data.right)
    data["low"] = np.minimum(data.left, data.right)
    data["gap"] = data.high - data.low
    data["no_response"] = data.choice.eq("N")
    data["correct"] = ((data.left > data.right) & data.choice.eq("L")) | (
        (data.right > data.left) & data.choice.eq("R")
    )
    data["wrong"] = data.gap.gt(0) & ~data.correct & ~data.no_response
    data["latency"] = data.rt.where(~data.no_response & data.rt.ge(0))
    return data


def spread(series):
    values = series.dropna().to_numpy()
    if not len(values):
        return {"n": 0}
    quantiles = np.percentile(values, [0, 25, 50, 75, 100])
    return {
        "n": len(values),
        **dict(zip(["min", "p25", "median", "p75", "max"], quantiles)),
        "iqr": iqr(values),
    }


def audit(data, trials):
    blank = data[data.high.eq(0)]
    ties = data[data.gap.eq(0) & data.high.gt(0)]
    responded = trials[~trials.no_response]
    return {
        "records": len(data),
        "mice": data.mouse.nunique(),
        "sessions": len(data[["mouse", "session"]].drop_duplicates()),
        "missing": data[COLUMNS].isna().sum().to_dict(),
        "choices": data.choice.value_counts().sort_index().to_dict(),
        "blank": {
            "n": len(blank),
            "correct_withholds": blank.no_response.sum(),
            "feedback_disagreements": (blank.no_response != blank.feedback.eq(1)).sum(),
        },
        "nonzero_ties": {"n": len(ties), "rewarded": ties.feedback.eq(1).sum()},
        "unequal": {
            "n": len(trials),
            "mice": trials.mouse.nunique(),
            "sessions": len(trials[["mouse", "session"]].drop_duplicates()),
            "feedback_disagreements": (trials.correct != trials.feedback.eq(1)).sum(),
            "responses": len(responded),
            "responses_missing_rt": responded.rt.isna().sum(),
            "responses_negative_rt": responded.rt.lt(0).sum(),
            "omissions_with_movement": (trials.no_response & trials.rt.notna()).sum(),
            "valid_response_rt_ms": spread(trials.latency),
            "correct_rt_ms": spread(trials.loc[trials.correct, "latency"]),
            "wrong_rt_ms": spread(trials.loc[trials.wrong, "latency"]),
            "mean_absolute_wheel_speed": spread(trials.speed),
        },
    }


def summary(group):
    n = len(group)
    counts = {key: int(group[key].sum()) for key in ["correct", "wrong", "no_response"]}
    if sum(counts.values()) != n:
        raise ValueError("Outcome counts do not exhaust unequal trials")
    valid = group.latency.dropna()
    return {
        "n": n,
        **counts,
        "accuracy_pct": 100 * counts["correct"] / n if n else None,
        "rt_n": len(valid),
        "median_rt_ms": valid.median() if len(valid) else None,
    }


def groups(trials, keys):
    for key, group in trials.groupby(keys, sort=True):
        yield dict(zip(keys, key if isinstance(key, tuple) else (key,))), group


def breakdown(trials, keys):
    return [{**key, **summary(group)} for key, group in groups(trials, keys)]


def paired(group):
    arms = {
        name: summary(group[group.high.eq(high) & group.low.eq(low)])
        for name, (high, low) in CONDITIONS.items()
    }
    hard, easy = arms["hard"], arms["easy"]
    delta = dict.fromkeys(METRICS)
    if hard["n"] and easy["n"]:
        for metric, count in zip(METRICS, ["correct", "wrong", "no_response"]):
            delta[metric] = 100 * (hard[count] / hard["n"] - easy[count] / easy["n"])
    if hard["rt_n"] and easy["rt_n"]:
        delta["rt"] = hard["median_rt_ms"] - easy["median_rt_ms"]
    return {**arms, "delta": delta}


def sign_counts(values):
    return {
        "negative": sum(x < 0 for x in values),
        "zero": sum(x == 0 for x in values),
        "positive": sum(x > 0 for x in values),
    }


def effect(values):
    values = np.asarray(values, dtype=float)
    n = len(values)
    ci = [None, None]
    if n >= 2:
        # The unit of resampling is a paired mouse.
        draws = np.random.default_rng(SEED).choice(values, size=(DRAWS, n))
        ci = np.percentile(draws.mean(axis=1), [2.5, 97.5]).tolist()
    return {
        "estimate": values.mean() if n else None,
        "ci": ci,
        "mice": n,
        **sign_counts(values),
    }


def deltas(rows, metric):
    return [row["delta"][metric] for row in rows if row["delta"][metric] is not None]


def primary(trials):
    mice = [{**key, **paired(group)} for key, group in groups(trials, ["mouse"])]
    sessions = [
        {**key, **paired(group)} for key, group in groups(trials, ["mouse", "session"])
    ]
    effects = {**CONDITIONS, "seed": SEED, "draws": DRAWS}
    signs, sensitivity = {}, {}
    for metric in METRICS:
        effects[metric] = effect(deltas(mice, metric))
        shifts = deltas(sessions, metric)
        signs[metric] = {"paired": len(shifts), **sign_counts(shifts)}
        sensitivity[metric] = {}
        for row in mice:
            if row["delta"][metric] is None:
                continue
            others = deltas([m for m in mice if m is not row], metric)
            sensitivity[metric][row["mouse"]] = np.mean(others) if others else None
    return {
        "definition": (
            "Hard minus easy, pooling left/right mirrors within mouse. "
            "Equal mouse weights. Rates in percentage points, median latency in ms. "
            "95% percentile bootstrap over paired mice. Eligibility is metric-specific."
        ),
        "effects": effects,
        "pooled": paired(trials),
        "by_mouse": mice,
        "by_session": sessions,
        "session_signs": signs,
        "mean_after_omitting_mouse": sensitivity,
    }


def secondary(trials):
    rows = []
    for mouse, group in trials.groupby("mouse", sort=True):
        shifts = []
        right_n = wrong_n = 0
        cells = 0
        for _, pair in groups(group, ["left", "right"]):
            cells += 1
            correct = pair.loc[pair.correct, "latency"].dropna()
            wrong = pair.loc[pair.wrong, "latency"].dropna()
            if len(correct) and len(wrong):
                shifts.append(wrong.median() - correct.median())
                right_n += len(correct)
                wrong_n += len(wrong)
        rows.append({
            "mouse": mouse,
            "observed_cells": cells,
            "matched_cells": len(shifts),
            "correct_rt_n": right_n,
            "wrong_rt_n": wrong_n,
            "difference_ms": np.mean(shifts) if shifts else None,
        })
    differences = [row["difference_ms"] for row in rows if row["difference_ms"] is not None]
    return {
        "definition": (
            "Exploratory. Wrong minus correct median latency in ms within mouse "
            "and ordered contrast pair. Equal matched cell weights within mouse, "
            "then equal mouse weights. Same mouse bootstrap as primary."
        ),
        "effect": effect(differences),
        "by_mouse": rows,
    }


def analyze(payload):
    data = prepare(payload)
    trials = data[data.gap.gt(0)]
    if trials.empty:
        raise ValueError("No unequal trials")
    pooled = summary(trials)
    return {
        "audit": audit(data, trials),
        "overall": {
            **pooled,
            "error_pct": 100 * pooled["wrong"] / pooled["n"],
            "omission_pct": 100 * pooled["no_response"] / pooled["n"],
            "descriptive_wilson_95_pct": {
                name: [100 * bound for bound in proportion_confint(pooled[name], len(trials), method="wilson")]
                for name in ("correct", "wrong", "no_response")
            },
            "scope": "Pooled Wilson intervals ignore clustering. Use paired mouse intervals for comparisons.",
        },
        "by_contrast": breakdown(trials, ["left", "right"]),
        "by_gap": breakdown(trials, ["gap"]),
        "by_maximum": breakdown(trials, ["high"]),
        "by_maximum_and_gap": breakdown(trials, ["high", "gap"]),
        "by_mouse": breakdown(trials, ["mouse"]),
        "by_session": breakdown(trials, ["mouse", "session"]),
        "primary": primary(trials),
        "matched_latency": secondary(trials),
    }


def dashboard(payload: dict, result: dict) -> dict:
    sessions = {}
    for mouse, session, _, left, right, choice, _, rt, _ in payload["rows"]:
        if left == right:
            continue
        latency = rt if choice != "N" and rt is not None and rt >= 0 else None
        sessions.setdefault((mouse, session), []).append([left, right, choice, latency])
    audit = result["audit"]
    return {
        "sessions": [
            {"mouse": mouse, "id": session, "trials": rows}
            for (mouse, session), rows in sessions.items()
        ],
        "excluded": {
            "blank": audit["blank"]["n"],
            "withheld": audit["blank"]["correct_withholds"],
            "ties": audit["nonzero_ties"]["n"],
        },
        "effects": result["primary"]["effects"],
    }


def write_json(path: Path, result: dict, *, compact: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    style = {"separators": (",", ":")} if compact else {"indent": 2}
    text = json.dumps(result, allow_nan=False, default=lambda x: x.item(), **style)
    path.write_text(text + "\n", encoding="utf-8")


def main() -> None:
    raw = (ROOT / "data/trials.json").read_bytes()
    payload = json.loads(raw)
    result = analyze(payload)
    result["trials_sha256"] = hashlib.sha256(raw).hexdigest()
    write_json(ROOT / "reports/results.json", result)
    write_json(ROOT / "data/dashboard.json", dashboard(payload, result), compact=True)
    print(f'{result["overall"]["n"]}/{result["audit"]["records"]} unequal trials')


if __name__ == "__main__":
    main()
