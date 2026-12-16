"""Extract active decision trials from the Neuromatch Steinmetz release."""

import hashlib
import io
import json
import subprocess
import sys
import time
from collections import Counter
from datetime import date
from pathlib import Path

import numpy as np

SOURCE = json.loads(Path(__file__).with_name("sources.json").read_text())
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "trials.json"
COLUMNS = ["mouse", "session", "trial", "left", "right", "choice", "feedback", "rt", "speed"]
CHOICE = {1: "L", -1: "R", 0: "N"}


def compact(value):
    return json.dumps(value, separators=(",", ":"), allow_nan=False)


def peak_mib():
    if sys.platform == "win32":
        return None
    import resource

    scale = 1024**2 if sys.platform == "darwin" else 1024
    return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / scale, 1)


def download(part):
    raw = subprocess.check_output([
        "curl", "--fail", "--silent", "--show-error", "--location", "--proto", "=https",
        "--connect-timeout", "20", "--max-time", "2400", "--retry", "2", "--max-filesize", str(part["bytes"]),
        part["url"],
    ])
    if len(raw) != part["bytes"] or hashlib.sha256(raw).hexdigest() != part["sha256"]:
        raise ValueError(f"{part['name']}: rejected {len(raw)} bytes, SHA-256 {hashlib.sha256(raw).hexdigest()}")
    return io.BytesIO(raw)


def scalar_text(value):
    x = np.asarray(value).item()
    return (x.decode() if isinstance(x, bytes) else str(x)).strip()


def number(x):
    return int(x) if float(x).is_integer() else float(x)


def extract_session(dat, counts):
    mouse = scalar_text(dat["mouse_name"])
    day = date.fromisoformat(scalar_text(dat["date_exp"])[:10]).isoformat()
    label = f"{mouse} {day}"
    choices = np.asarray(dat["response"]).ravel()
    feedback = np.asarray(dat["feedback_type"]).ravel()
    n = len(choices)
    contrast = np.column_stack([np.ravel(dat[k]) for k in ("contrast_left", "contrast_right")])
    rt = np.asarray(dat["reaction_time"], dtype=float)
    wheel = np.asarray(dat["wheel"], dtype=float)
    if wheel.ndim == 3 and wheel.shape[0] == 1:
        wheel = wheel[0]
    if not mouse or not n or feedback.size != n or contrast.shape != (n, 2) or rt.shape != (n, 2):
        raise ValueError(f"{label}: inconsistent trial arrays {n}, {feedback.shape}, {contrast.shape}, {rt.shape}")
    if not np.isin(choices, list(CHOICE)).all() or not np.isin(feedback, [-1, 1]).all():
        raise ValueError(f"{label}: unknown choices or feedback {np.unique(choices)}, {np.unique(feedback)}")
    if not np.isfinite(contrast).all() or contrast.min() < 0 or contrast.max() > 100:
        raise ValueError(f"{label}: invalid stimulus contrast")
    if contrast.max() <= 1:
        contrast = contrast.astype(float) * 100
    if not np.isclose(np.asarray(dat["bin_size"]).item(), 0.01):
        raise ValueError(f"{label}: expected 10 ms bins")
    if wheel.ndim != 2 or wheel.shape[0] != n or wheel.shape[1] < 90:
        raise ValueError(f"{label}: invalid wheel shape {wheel.shape}")

    # Bins begin 500 ms before the stimulus.
    motion = np.abs(wheel[:, 50:])
    speed = motion[:, :40].mean(axis=1)
    detected = rt[:, 1] != 0
    latency = rt[detected, 0]
    if not np.isfinite(speed).all() or not np.isfinite(rt[:, 1]).all():
        raise ValueError(f"{label}: missing wheel speed or movement direction")
    if not np.isfinite(latency).all() or np.any((latency < 0) | (latency > motion.shape[1] * 10)):
        raise ValueError(f"{label}: invalid movement onset in ms")

    left, right = contrast.T
    unequal = left != right
    correct = ((left > right) & (choices == 1)) | ((right > left) & (choices == -1))
    for name, mask in {
        "unequal": unequal,
        "blank": (left == 0) & (right == 0),
        "nonzero_tie": (left == right) & (left > 0),
        "feedback_disagreements_unequal": unequal & (correct != (feedback == 1)),
        "no_response": choices == 0,
        "no_response_with_movement": (choices == 0) & detected,
        "choice_without_movement": (choices != 0) & ~detected,
        "movement": detected,
    }.items():
        counts[name] += int(mask.sum())
    for rule, crossing in (("ge5", motion >= 5), ("gt5", motion > 5)):
        match = (crossing.any(axis=1) == detected) & (~detected | (crossing.argmax(axis=1) * 10 == rt[:, 0]))
        counts[f"wheel_{rule}_matches"] += int(match.sum())
    counts["trials"] += n
    counts["sessions"] += 1
    return [
        [mouse, day, i, number(left[i]), number(right[i]), CHOICE[choices[i]], int(feedback[i]),
         number(rt[i, 0]) if detected[i] else None, round(float(speed[i]), 4)]
        for i in range(n)
    ]


def extract_part(part):
    start = time.monotonic()
    counts = Counter()
    with download(part) as raw:
        elapsed = time.monotonic() - start
        with np.load(raw, allow_pickle=True) as archive:
            sessions = [extract_session(dat, counts) for dat in archive["dat"].flat]
    audit = dict(part, download_s=round(elapsed, 2), elapsed_s=round(time.monotonic() - start, 2),
                 peak_mib=peak_mib(), verified=True, checks=counts)
    return audit, sessions


def main():
    start = time.monotonic()
    counts = Counter()
    sessions = []
    for i, part in enumerate(SOURCE["parts"]):
        print(compact({"fetch": part["name"]}), flush=True)
        # A fresh process releases the neural arrays before the next download.
        result = subprocess.check_output([sys.executable, __file__, str(i)])
        audit, batch = json.loads(result)
        print(compact(audit), flush=True)
        counts.update(audit["checks"])
        sessions.extend(batch)

    mice = {batch[0][0] for batch in sessions}
    if len(mice) != SOURCE["mice"] or len(sessions) != SOURCE["sessions"]:
        raise ValueError(f"Unexpected coverage: {len(mice)} mice, {len(sessions)} sessions")
    dates = Counter(batch[0][1] for batch in sessions)
    rows = []
    for i, batch in enumerate(sessions, 1):
        day = batch[0][1]
        if dates[day] > 1:
            for row in batch:
                row[1] = f"{day}-{i:02d}"
        rows.extend(batch)
    payload = (compact({"columns": COLUMNS, "rows": rows}) + "\n").encode()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUTPUT.with_suffix(".tmp")
    temp.write_bytes(payload)
    temp.replace(OUTPUT)
    print(compact({
        "mice": len(mice), "totals": counts, "contrasts": sorted({x for row in rows for x in row[3:5]}),
        "source_bytes": sum(part["bytes"] for part in SOURCE["parts"]),
        "elapsed_s": round(time.monotonic() - start, 2), "numpy": np.__version__, "python": sys.version.split()[0],
        "output_bytes": len(payload), "sha256": hashlib.sha256(payload).hexdigest(),
    }))


if __name__ == "__main__":
    if len(sys.argv) == 1:
        main()
    else:
        print(compact(extract_part(SOURCE["parts"][int(sys.argv[1])])))
