# How we measured visual decisions

## What the task tests

Mice saw one or two gratings and turned a wheel to select the side with higher contrast. On a blank trial the correct action was to withhold a response. On trials with two equally visible nonzero gratings the rewarded side was random. These conditions answer different questions.

The [original experiment](https://doi.org/10.1038/s41586-019-1787-x) reports a behavioral sample of 9,538 trials. The [Neuromatch release](https://github.com/NeuromatchAcademy/course-content/blob/main/projects/neurons/load_steinmetz_decisions.ipynb) contains 10,050 task trials in 39 sessions from 10 mice. We retained the release as supplied and applied the rules below. The reason for the count difference was not established. We do not claim to reproduce the paper's exact analysis cohort.

| Trial type | Count | Treatment |
|---|---:|---|
| Different contrasts | 6,729 | Main decision analysis |
| Blank screen | 2,649 | Separate control, 1,768 correct withholds (66.7%) |
| Equal nonzero contrast | 672 | Excluded from discrimination scoring, 295 rewarded |
| All task trials | 10,050 | Preserved for audit |

The project uses the behavioral arrays. Passive presentations and neural data do not enter any reported effect. The [manifest](../research/sources.json) pins three OSF version 5 files by URL, byte length and SHA-256. The extractor verifies the files before reading their NumPy object arrays. Peak extraction memory was about 2.7 GiB. Downloading and processing each part in its own process limits peak memory.

## Measurement rules

The [trial file](../data/trials.json) contains the ordered column names and one array per observation. The primary key is mouse, session and zero-based trial number. A session is the recording date, with an archive-order suffix when dates repeat. Contrasts are percentages.

| Field | Interpretation |
|---|---|
| `left`, `right` | Stimulus contrasts of 0, 25, 50 or 100% |
| `choice` | L for Neuromatch +1, R for −1, N for 0 |
| `feedback` | +1 reward or −1 negative feedback, retained for audit |
| `rt` | First detected wheel movement in milliseconds or null if no movement |
| `speed` | Mean absolute wheel ticks per 10 ms bin in the first 400 ms, rounded to four decimals |

**Accuracy** divides correct higher-side choices by all unequal-contrast trials in a selection. The two remaining outcomes are a choice of the lower-contrast side and no registered choice. These shares have the same denominator. In the full sample, 4,860 were correct, 446 were wrong-side choices and 1,423 were unanswered. Scoring from the stimulus and response agreed with feedback in all 6,729 trials.

**Reaction time** uses the first column of `reaction_time`, conditional on a nonzero movement direction in the second column. The [curator's definition](https://neurostars.org/t/steinmetz-et-al-2019-dataset-questions/14539?page=6) places zero at stimulus onset. We independently located the first 10 ms bin with at least five wheel ticks in absolute value. This matched all 10,050 rows, including the absence of a detection. The later `response_time` follows a go cue and measures a different event.

Timing summaries additionally require a registered side choice. Of 5,306 such choices, 36 lacked a detected movement, leaving 5,270 timed responses. Of 1,423 omissions, 186 showed wheel movement but no registered choice. Zero milliseconds counts as a valid detection within the first bin. No clipping, imputation or exclusion by percentile was applied. The median was 250 ms and the middle half ranged from 190 to 450 ms. The dashboard shows 10th and 90th percentiles as whiskers to keep long tails visible. Quartiles use linear interpolation.

## The prespecified comparison

A smaller absolute contrast gap can indicate a harder choice, but stimulus visibility also matters. To hold the higher contrast fixed and keep both stimuli present we compared 100% vs 50% with 100% vs 25%. Mirrored left and right placements were pooled within each mouse. The direction throughout is the smaller gap minus the larger gap.

| Condition | Correct | Wrong side | No response | Median time |
|---|---:|---:|---:|---:|
| 100% vs 25% | 1,036 / 1,467 | 84 / 1,467 | 347 / 1,467 | 250 ms (1,113 timed) |
| 100% vs 50% | 415 / 617 | 131 / 617 | 71 / 617 | 250 ms (543 timed) |

For each outcome, compute the rate difference for each eligible mouse. For timing, subtract the two medians within each eligible mouse. Average these differences with **equal mouse weights**. Require both conditions and, for timing, at least one valid latency in each. All ten mice qualified. A bootstrap draw samples ten complete mouse differences with replacement and takes their mean. Use the 2.5th and 97.5th percentiles of 10,000 draws from NumPy's default generator with seed 42. The same procedure applies to each endpoint. No adjustment for multiple outcomes was applied.

| Endpoint | Mean difference | 95% mouse bootstrap interval | Mice with increase | Sessions with increase |
|---|---:|---:|---:|---:|
| Accuracy | −0.24 pp | −7.48 to +7.33 pp | 5 / 10 | 17 / 39 |
| Wrong side | +13.08 pp | +10.04 to +16.86 pp | 10 / 10 | 34 / 39 |
| No response | −12.83 pp | −18.13 to −8.11 pp | 1 / 10 | 9 / 39 |
| Median reaction time | −37.5 ms | −123.0 to +15.5 ms | 4 / 10 | 13 / 39 |

The rate unit pp means percentage points. The wrong-side increase nearly offset the fall in omissions. The predicted reduction in accuracy and increase in reaction time were both inconclusive. The intervals include zero, so they also leave room for meaningful changes. When one mouse was removed in turn, the accuracy difference ranged from −2.50 to +1.70 pp. The corresponding latency difference ranged from −49.4 to +1.7 ms.

The chart and scorecard answer a trial-level question. For example, 415/617 and 1,036/1,467 give 67.3% and 70.6%, a pooled difference of −3.36 pp. That difference gives greater weight to animals with more trials. The headline describes the paired estimate, where each mouse contributes equally. The exploratory Wilson intervals in the raw report ignore clustering and are unsuitable for comparing mice.

## Exploratory results and limits

| Contrast gap | Trials | Accuracy | Median latency | Timed responses |
|---|---:|---:|---:|---:|
| 25 pp | 1,331 | 64.4% | 290 ms | 1,013 |
| 50 pp | 2,042 | 76.0% | 250 ms | 1,704 |
| 75 pp | 1,467 | 70.6% | 250 ms | 1,113 |
| 100 pp | 1,889 | 75.0% | 230 ms | 1,440 |

Accuracy did not rise at every step. A 50 pp gap can mean 50% against a blank or 100% against 50%. The respective accuracies were 1,136/1,425 (79.7%) and 415/617 (67.3%). Holding the gap fixed does not make the visual conditions interchangeable.

For the comparison of wrong and correct choices, we matched the exact left and right contrasts within mouse. In each eligible cell we subtracted the median correct latency from the median wrong latency. We averaged cells equally within mouse and then weighted mice equally. The 98/120 matched cells contained 3,841 correct and 441 wrong timed responses. The mean difference was +267.6 ms (95% mouse interval +194.4 to +341.5). All ten mouse-level differences were positive. Cells with very few errors can strongly affect the result. It differs from the pooled median gap of 100 ms (350 vs 250 ms).

The sample has only ten independent animals. Sessions are repeated observations and timing depends on responding. Filters are exploratory and do not recalculate confirmatory intervals. The analysis does not identify a causal effect or provide an independent replication. The [notebook](lab.md) separates planned comparisons, failures, observations and interpretation. The [machine-readable report](../reports/results.json) includes the complete per-session and per-mouse breakdowns.
