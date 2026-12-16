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

### 2026-12-16 17:28 · VD-01c, VD-02, VD-03 · observed

[Research run 49858904310](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49858904310), code `3285d2e`, [runtime](../reports/environment.txt), [archive verification](../reports/extract.jsonl), [trial measurements](../data/trials.json), [results](../reports/results.json), [paired estimates](https://github.com/wassilysavin/visual-data-science-project/blob/1253ce2/data/effects.json). Commands as registered. Research artifact SHA-256 `1381dfc296c57ea41f1ebf2f253e7604023ee1c39df5c20cdbe896ae80737b62`.

- **VD-01c.** Verified 3/3 parts, 10/10 mice, 39/39 sessions. Of 10,050 unique trials, 6,729 involved unequal contrast, 2,649 were blank and 672 were positive ties. Correct withholding on blanks 1,768/2,649. Feedback agreed on 6,729/6,729 unequal trials. Wheel onset at ≥5 absolute ticks per 10 ms matched 10,050/10,050 trials, compared with 5,205/10,050 at >5. There were 2,578 absent movement measurements overall. Unequal trials included 186/1,423 omissions with movement and 36/5,306 side choices without a detected movement. No negative latencies among those choices.
- **VD-02.** 4,860/6,729 correct, 446/6,729 wrong, 1,423/6,729 unanswered. Median 250 ms, IQR 190–450, based on 5,270/5,306 choices. The harder arm had 415 correct, 131 wrong, 71 unanswered out of 617 and median 250 ms across 543 timed choices. The easier arm had 1,036, 84 and 347 out of 1,467 and median 250 ms across 1,113 timed choices.
- **Paired results.** All 10 mice and 39 sessions contributed to each comparison. Mean accuracy difference −0.24 pp (95% interval −7.48 to +7.33), lower for 5/10 mice and 22/39 sessions. Median latency difference averaged −37.5 ms (−123.0 to +15.5), higher for 4/10 mice and 13/39 sessions. Wrong choices rose 13.08 pp (+10.04 to +16.86), positive in 10/10 mice and 34/39 sessions. Omissions fell 12.83 pp (−18.13 to −8.11), negative in 9/10 mice and 27/39 sessions. Leaving out one mouse at a time gave −2.50 to +1.70 pp accuracy and −49.4 to +1.7 ms latency.
- **VD-03.** Median latency was 290 ms at a gap of 25 pp (1,013/1,331 timed) and 230 ms at 100 pp (1,440/1,889 timed). These groups mix visibility and difficulty. For matched ordered contrasts, wrong minus correct latency averaged +267.6 ms across mice (+194.4 to +341.5), positive for 10/10 mice. Sparse error cells and equal cell weighting limit this comparison.
- **Interpretation.** Neither predicted primary direction met its criterion. A larger fraction of wrong choices coincided with fewer omissions. The paired accuracy and timing intervals span zero. This does not establish equivalence. Session observations are nested within mice. The processed release count differs from the paper's sample. No undocumented exclusions were imposed.
- **Resources and validation.** [Extraction](../reports/extraction.txt) 33.20 s, 2,831,900 KiB peak RSS. [Analysis](../reports/analysis.txt) 0.94 s, 148,252 KiB peak. [Checks](../reports/tests.txt) 15/15 passed in 0.80 s. No model fitted. Next compare the frozen output on macOS, then expose the distinction between wrong choices and omissions in the display.

### 2026-12-16 17:29 · QA-01 · local repeat

macOS repeat at `3285d2e` with `PYTHONPATH=work/pydeps` and Python 3.9.6. Analysis took 1.05 s. Both JSON results were byte-identical to the Ubuntu artifact (2/2). Initial local pytest discovery included temporary third-party packages and was interrupted. Added a project test path and reran `python3 -m pytest -q tests`. All 15/15 passed in 0.81 s. An unrelated urllib3 warning identified LibreSSL in the system Python. Downloading uses curl. Next verify rendered chart values against the same measurements.

### 2026-12-16 17:33 · QA-01 · interface and packaging

Post-run detail for the interrupted pytest discovery above: it reached 53 passes, 287 third-party setup errors and 352 warnings in 34.07 s. Those packages are outside the project suite. The first dependency installation was interrupted and npm subsequently reported insufficient disk space. Cleaning locally generated npm metadata and using the cross-platform lock resolved it. Initial Chrome review at 1366×768, 1920×1080 and 1280×720 showed four charts without document overflow. A missing favicon caused an HTTP 404. Added the local mark and increased axis text for large panels.

At `1caef80` plus the tests committed with this entry, `npm test` passed 7/7 in 267 ms. Compared results with Python by mouse, session, contrast pair, gap and both primary arms. `npm run build` passed (1.59 s Vite stage). Environment Node 25.6.1, npm 11.9.0, Vitest 3.2.7 and Vite 7.3.8.

**Before Windows verification.** Run the Windows workflow with Node 24, Go 1.27.5, Wails 3.1.0, x64, no CGO. Local attempts to download the Go toolchain timed out. Use CI to finish and verify the module lock. Run `node scripts/smoke.mjs release/VisualDecisions.exe` with an isolated WebView2 profile and a test-only loopback debugging port. Apply the QA-01 acceptance criteria, preserve screenshots and verify the downloaded digest. Repeat on the locked revision.

### 2026-12-16 17:36 · QA-01 · linked views

The first automated scatter click landed on an overlapping marker. The next run reached the keyboard test, where ArrowDown did not commit the macOS selector. The subsequent run caught five delayed tooltip callbacks after chart disposal. Switched to the outermost marker for a deterministic click, added zoom and pan to the enlarged scatterplot, selected the mouse by typing its initial and removed the tooltip delay. Overlapping marks remain at the default scale. Every session can also be selected by name.

`npm run build && node scripts/browser.mjs`, Chrome 159.0.8154.60 with Playwright 1.66.0 on macOS, passed after these changes. Verified all 10/10 mice, 39/39 sessions, 12/12 unequal cells, 2/2 paired arms, 4/4 chart interactions and enlarged views, zoom, reset, keyboard selection and the methods table. Four plots fit each of three viewports (1280×720, 1366×768, 1920×1080). No external requests or JS errors. No performance benchmark. Source revision is the commit containing this entry. Next rerun the Windows smoke test with the dependency graph locked from the first build.

[First Windows job](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49860486637) at `4c91b11` passed the actual EXE launch check. It predates the browser fixes. Its module artifact SHA-256 `53e8660cc55f18b6253ad1df262c539f0c0517f14dd7ba0d763a0242b45741c8` was verified before adopting the lock.

### 2026-12-16 17:38 · QA-02 · preview protocol

Prepare a single-file local preview for macOS from the same React source and fixed data as the Windows build. Run `node tools/preview.mjs`, then open the HTML via file URL with Playwright and Chrome offline. Expect four rendered plots, a readable local mark, 6,729 initial trials, 617 in the 100% vs 50% comparison, then 6,729 after reset. Stop on any external request, script error or mismatch. This is a deterministic packaging test, with no scientific changes.

**QA-02 observations.** The preview built in 1.67 s. All four plots rendered, 6,729 → 617 → 6,729 matched and the mark loaded. Zero external requests or script errors in the offline Chrome check. The preview is supplementary, with the same frozen inputs.

**QA-01 Windows retry.** [Run 49861108800](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49861108800) at `5c9eef6` passed the frontend checks and stopped before the executable build. All 23 lines in the Go checksum file appeared changed after checkout on Windows. Set explicit LF endings for Go files. Keep the strict lock check and rerun the same smoke protocol. No changes to data or analysis.

### 2026-12-16 17:40 · QA-03 · clean reproduction

Before the final check, dispatch the registered [Research workflow](../.github/workflows/research.yml) against the committed measurements at `36310d1`. Re-extract the same v5 release on a fresh runner. Use the same statistics, eligibility, seed, environment and commands as VD-01c to VD-03. Require 3/3 accepted archives, 15/15 tests and zero Git differences in the trial table, paired estimates and report. Any discrepancy blocks the reproducibility claim. This repeats the same source, not a held-out experiment.

**QA-03 observations.** [Clean reproduction](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49861840581) succeeded on 2026-12-16. The job took 52 seconds per the hosted runner. [Environment](../reports/repeat/environment.txt) matched the original package versions. [Extraction](../reports/repeat/extraction.txt) took 29.78 s, peak 2,831,700 KiB. [Analysis](../reports/repeat/analysis.txt) took 0.86 s, peak 148,476 KiB. All 3/3 [archives](../reports/repeat/extract.jsonl) passed integrity checks. Recovered 10,050/10,050 observations and 6,729 unequal trials. [Tests](../reports/repeat/tests.txt) passed 15/15 in 0.62 s. Verified the downloaded artifact digest `84ded3d7a8d1a7bec38f3a5092445f050e0f55cb231129637337f80a22dfa18b`. All 3/3 JSON files matched the repository byte for byte with `cmp`. This supports reproducibility of the calculations only.

**QA-02 repeat.** The committed test harness `node tools/check-preview.mjs` reproduced the offline result on the final preview. The full browser test, 15/15 Python checks and 7/7 TypeScript checks also passed locally. A temporary copy of actionlint had been removed before a repeat lint command on the Windows trigger edit. YAML parsing passed and GitHub accepted the workflow.

### 2026-12-16 17:44 · QA-01 · Windows release verification

[Windows run 49861532582](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49861532582) at `36310d18f49fbd20afaf0d8d978227a82d6c3a12` passed. Windows Server 2025 x64, WebView2 158.0.4370.61, Node 24.24.0, Go 1.27.5, Wails 3.1.0, pinned npm and Go dependencies. [Commands](https://github.com/wassilysavin/visual-data-science-project/blob/1253ce2/.github/workflows/windows.yml) and [launch log](../reports/windows.log). Hosted job duration 205 s including setup, 41 s Go compilation and 10 s launch check. Peak RAM was not reported by the Windows job.

- 4/4 charts appeared without scrolling at both [1366 × 768](dashboard-1366x768.png) and [1920 × 1080](dashboard-1920x1080.png). Visual review confirmed readable labels and intact layouts at both sizes. Selection totals matched 6,729 → 450 (Cori) → 6,729. No external dashboard requests or uncaught errors.
- [Artifact 17028583980](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49861532582/artifacts/17028583980) SHA-256 `0c037ef883e0d95211c883079996b3a38d4dd3a7221bbb36ade7663be3f33d32` matched the download. The 11,918,848-byte binary has a PE32+ x64 GUI header. [EXE SHA-256](../reports/SHA256SUMS) verified locally with `shasum -a 256 -c SHA256SUMS.txt`.
- **Conclusion.** The delivery criteria passed for this revision. The executable is unsigned and needs WebView2. Windows testing used an isolated WebView2 profile on the hosted runner. Availability of the runtime on a separate grading PC is unknown. A future study could examine the same prespecified comparison in an independent cohort.

### 2026-12-16 19:28 UTC · QA-04 · production separation protocol

**Before checks.** Baseline application and full audit snapshot `1253ce2`. Put research, measurements and this notebook on the research branch. Keep the application and its build tests on main. The research branch will export only the fields used for display. Hypothesis: omitting per-trial audit columns, passive outcomes, repeated identifiers and non-scored rows from the runtime data will reduce bytes with no change to any displayed estimate. No new scientific hypothesis, model, split or data selection.

- **Control.** Freeze all 10,050 original rows and the VD-02/03 report. Compare 6,729 unequal trials in original order, 39 sessions and 10 mice, both mirrored comparison arms, every condition, counts, medians, quantiles and missingness. Keep aggregate counts for blank trials and ties. Preserve the 10,000-draw seed-42 comparison.
- **Commands.** Python 3.9.6 with previously pinned packages. Run `python3 research/analyze.py`, `python3 -m pytest -q` and compare the raw report byte for byte with the baseline. For the app run `npm test`, `npm run build`, browser tests and the Windows workflow. Measure bytes of production inputs and packaged assets, test clean buildability of the source archive, verify executable checksums, both viewports and local-only resources. Source and artifact revisions will be recorded after execution.
- **Stop.** Any disagreement in the selected data or estimates, failed test, missing required source file, missing history or additional production files requires correction before delivery. Retain all prior records regardless of outcome.

**Local result.** The exporter in the commit containing this entry took 2.67 s. The full scientific report remained byte-identical to `1253ce2`. Passed 17/17 checks in 0.87 s including equality of all 6,729/6,729 scoring rows, missing reaction times and aggregate exclusions. The input shipped with the dashboard fell from 511,994 to 112,026 bytes (78.1% reduction). [Runtime data](../data/dashboard.json) SHA-256 `668032bb0d1b0e4d333320e8b9ff4eb56f8314f31d12d75fc082f9dc2ecd1a49`. All 10,050 original observations remain available on this branch. No re-estimation rule changed. Next reproduce the branch from OSF on a clean runner.
