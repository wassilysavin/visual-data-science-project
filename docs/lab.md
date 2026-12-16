# Laboratory notebook

Visual Decisions · Group 099 · All times UTC. Records are chronological. Amendments are appended. Git history preserves earlier versions.

## 2026-12-16 · Protocol · before data access

**Context.** The project proposal and public [Neuromatch specification](https://github.com/NeuromatchAcademy/course-content/blob/main/projects/neurons/load_steinmetz_decisions.ipynb) informed these choices. Before registration we read the metadata and the study, checked download headers and inspected the development environment. We had not computed any statistics from the archives. This is a retrospective, descriptive reanalysis of an existing experiment. No independent replication cohort, fitted predictive model or train/test split. No neural or passive recordings enter the analysis.

**Environment.** macOS arm64, Darwin 27.0, Python 3.9.6, NumPy 2.0.2, pandas 2.3.3, SciPy 1.13.1. Planned statsmodels 0.14.5. Git revision and run details will accompany each measurement. Scripts run from the project root. Computational failures trigger a recorded correction and rerun. Unexpected scientific results never trigger a change to the primary comparison.

### VD-01 · Source and integrity audit

- **Question and expectation.** Can the release support an accurate behavioral reconstruction? Expect three archived parts, 39 recording sessions and ten mice. The 9,538 trials in the paper refer to a particular analysis, not a row-count target.
- **Inputs.** [Part 1](https://osf.io/agvxh/download), [part 2](https://osf.io/uv3mw/download), [part 3](https://osf.io/ehmw2/download), with source integrity checks before loading. Retain all task trials, including blanks and positive ties. One row per mouse, session and trial. Measure mean absolute wheel speed over the first 400 ms for audit. No seed or model.
- **Controls.** Verify array alignment, unique keys, contrast levels, missingness, choice mapping, feedback agreement, coverage, distributions and timing units. Check both mirrored stimulus directions. Blank trials are a separate withholding control. Reward on positive ties does not measure discrimination.
- **Run.** `python3 research/extract.py`. Success requires traceable counts with valid keys, encodings and usable movement timing. Stop on source integrity failure or unresolved schema, direction or time-unit ambiguity. Resolve and document differences in coverage before interpreting results.

### VD-02 · Prespecified descriptive comparison

- **Hypothesis.** When both stimuli are visible and the stronger one stays at 100%, increasing its competitor from 25% to 50% is associated with lower accuracy and longer median time to first movement. Holding maximum contrast fixed reduces confounding by peak visibility. This does not isolate a causal effect.
- **Estimand.** Harder minus easier. Pool mirrored sides within each mouse and condition. Use the mean of paired mouse differences with equal mouse weights. Report complete pairs for each endpoint. Accuracy = correct / all unequal-contrast trials in a condition. Wrong side and no response form two separate error components, both on that denominator. Use percentage points. For median latency in ms, require a registered side choice and valid detected movement at or after stimulus onset. Use Neuromatch wheel onset, never choice registration time. Do not assign zero to missing movements.
- **Uncertainty.** Resample eligible mice with replacement, preserving each pair, 10,000 replicates, seed 42, central 95% percentile intervals. Intervals describe sensitivity to mouse composition. No trial-level independence assumption for these intervals. Report both signs and magnitudes even when intervals include zero.
- **Checks.** Per-mouse and per-session consistency, leave-one-mouse-out sensitivity. Descriptive support requires the estimated direction and an interval on the hypothesized side of zero for that endpoint. Mixed or inconclusive evidence is a valid result. No early stopping or data-dependent comparison selection. With fewer than two eligible mice suppress the interval.
- **Run.** `python3 research/analyze.py`. Pass if denominators reconcile and the contrast can be audited against mouse-level measurements. Stop publication on inconsistent totals or nonreproducible outputs.

### VD-03 · Exploratory breakdowns

Same input, run and eligibility rules as VD-02. Explore whether wrong-side choices and omissions differ by stimulus combination, whether latency differs between correct and incorrect responses for identical left/right contrasts within mice, and how sessions vary. Summarize by exact pair, gap and maximum contrast. Expect a smaller gap to make selection harder but allow departures due to visibility. Keep blank and tied trials separate. Compare the pooled view with within-mouse effects. Preserve negative results and sparse cells. No independent confirmation or causal claim. Stop if outcome components fail to sum to their denominator.

### QA-01 · Verification protocol

Deterministic software checks, not a second experimental sample. Test synthetic edge cases and independently recompute headline counts and contrasts from trial rows. Check consistent selection across four charts, tooltip counts, missing data, blank and tie handling, reset, keyboard operation and layout at 1366 × 768 and 1920 × 1080. Build Windows x64 on GitHub Actions, launch the release binary with WebView2, exercise selection and reset, record its screenshot and SHA-256. A failure blocks delivery until resolved and retested. Commands and versions will be logged with results.

### 2026-12-16 17:23 · Execution note before CI

The local VD-01 run at `975dcba` is waiting for OSF. Schedule VD-01b, VD-02, VD-03 and QA-01 on a GitHub-hosted Ubuntu 24.04 runner with Python 3.11 and pinned analytical packages. Run the same extraction and analysis commands and `python -m pytest -q`. Record Git SHA, package versions, POSIX timing, peak RSS and all source checks in the Research artifact. Use the first fully verified run, compare files byte-for-byte on rerun. This checks implementation reproducibility on the same observations. It does not create independent scientific evidence.

### 2026-12-16 17:26 · VD-01 and VD-01b · failed acquisition

- Local `975dcba` stopped after 300.17 s, peak RSS 44,384,256 bytes, curl exit 28, first part incomplete (19,578,880 / 87,542,157 bytes). [Research run 49858292074](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49858292074) at `3cf309c` stopped at the size/hash guard before decoding. Zero of three files accepted on either attempt. No scientific observations.
- **Diagnosis.** OSF HEAD responses carried version 1 lengths even with version 5 metadata. The archive returned by GET and the OSF version API agree on smaller v5 lengths, totalling 222,040,199 bytes. The OSF file API supplied the same SHA-256 values as before.
- **VD-01c, before retry.** Pin the direct version 5 URLs and version-specific sizes in the manifest, keep all SHA-256 checks and eligibility rules, allow longer downloads. Retry the registered workflow. QA-01 synthetic tests on macOS at `3cf309c` passed 12/12 in 1.04 s with `python3 -m pytest -q tests/test_research.py`. Local system timing lacked permission for clock-rate accounting. No response data entered these tests.
