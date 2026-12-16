# Visual Decisions · Research

The [production application](https://github.com/wassilysavin/visual-data-science-project/tree/main) consumes a compact, deterministic export of this analysis. The [methods](docs/methods.md), [laboratory notebook](docs/lab.md), [trial table](data/trials.json) and [full results](reports/results.json) stay together on this branch.

## Reproduce

Use Python 3.11 and curl. In an isolated environment, install the pinned packages, verify the OSF archives and repeat the analysis.

```sh
python -m pip install -r requirements.txt
python research/extract.py
python research/analyze.py
python -m pytest -q
git diff --exit-code -- data/ reports/results.json
```

The extraction step needs network access and approximately 3 GiB of free RAM. Skip that command to reuse the committed measurements. The [research workflow](.github/workflows/research.yml) performs the full check. The original delivery, including screenshots and earlier checksums, is preserved at [1253ce2](https://github.com/wassilysavin/visual-data-science-project/tree/1253ce2).

## Publish data

After reviewing the report and tests, copy only `data/dashboard.json` into the main branch. Its session records contain left contrast, right contrast, choice and eligible onset in milliseconds. Non-scored trials contribute only aggregate counts. No external service or Python process is required by the dashboard.

Visual Data Science · Group 099 · Vasili Savin and Daniil Krechko
