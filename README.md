# Visual Decisions in Mice

**Mice made more wrong choices and skipped fewer trials when the two stimuli were closer in contrast.** Those changes nearly canceled out. Across ten mice, the estimated difference in accuracy was −0.24 percentage points. Neither accuracy nor reaction time showed a clear change in the prespecified comparison.

[Tested Windows build](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49861532582) · [Methods](docs/methods.md) · [Lab notebook](docs/lab.md) · [Results](reports/results.json)

![Windows dashboard with a contrast heatmap, latency distributions, response shares and session outcomes](docs/dashboard-1366x768.png)

## Open the dashboard

On Windows x64, download the **VisualDecisions-windows-x64** artifact from the [verified run](https://github.com/wassilysavin/visual-data-science-project/actions/runs/49861532582/artifacts/17028583980) and extract it. If the artifact has expired, rerun the [Windows workflow](https://github.com/wassilysavin/visual-data-science-project/actions/workflows/windows.yml). Open **VisualDecisions.exe**. The charts, data and fonts are embedded. The executable runs offline with the Microsoft Edge WebView2 Runtime installed. The app is unsigned. The accompanying SHA256SUMS file identifies the tested binary.

To verify a copy in PowerShell, compare the displayed digest with the checksum supplied in the same artifact. The [verification record](reports/SHA256SUMS) covers the tested build at `36310d1`.

```powershell
Get-FileHash .\VisualDecisions.exe -Algorithm SHA256
```

## Explore the evidence

1. Choose either striped stimulus pair beside the headline. Both orientations are included. The comparison holds the stronger stimulus at 100% and changes its competitor from 25% to 50%.
2. Select a heatmap cell for a specific left/right combination. A bar or box selects the absolute contrast gap. The heatmap keeps neighboring conditions visible.
3. Choose a session dot or a mouse name. Expand the session chart to zoom with the wheel and drag to pan. The session menu provides exact access to overlapping dots.
4. Open **Methods** for the paired estimates, eligibility rules and uncertainty. Use **Reset** to return to the full sample. The main controls are keyboard accessible.

| Main comparison | Smaller gap minus larger gap | 95% mouse bootstrap interval |
|---|---:|---:|
| Accuracy | −0.24 pp | −7.48 to +7.33 pp |
| Wrong side | +13.08 pp | +10.04 to +16.86 pp |
| No response | −12.83 pp | −18.13 to −8.11 pp |
| Median reaction time | −37.5 ms | −123.0 to +15.5 ms |

The headline gives each mouse equal weight. The dashboard's scorecard counts trials. It includes 6,729 trials with unequal contrasts, of which 5,270 had a side choice and a measurable movement onset. See the [full-size screenshot](docs/dashboard-1920x1080.png).

## Reproduce the analysis

The repository includes the [trial table](data/trials.json) and [input manifest](research/sources.json). Use Python 3.11 in an isolated environment. The first command below uses uv to prepare the dependencies.

```sh
uv venv --python 3.11
uv pip install -r requirements.txt
uv run --no-project python research/analyze.py
uv run --no-project python -m pytest -q
```

To reconstruct the table from [Neuromatch](https://github.com/NeuromatchAcademy/course-content/blob/main/projects/neurons/load_steinmetz_decisions.ipynb), run `uv run --no-project python research/extract.py` before the analysis. It needs curl, network access and enough memory for the uncompressed arrays. Each archive is checked against its pinned SHA-256 before deserialization. The [Research workflow](.github/workflows/research.yml) performs extraction, analysis and verification in a fresh environment.

## Run locally

Use Node.js 24 and the committed npm lockfile. A development server is optional.

```sh
npm ci
npm test
npm run build
npm run dev
```

For a single offline HTML preview on macOS, run `node tools/preview.mjs` and open `outputs/VisualDecisions.html`. Run `node tools/check-preview.mjs` to test the preview offline. After a production build, `node scripts/browser.mjs` checks the linked charts and controls. Both tests use a locally installed Chrome by default.

## Build the executable

The [Windows workflow](.github/workflows/windows.yml) pins Node and the Go version from go.mod, verifies dependencies, builds the frontend and embeds it using Wails. On Windows x64, after `npm run build`, use PowerShell with Go 1.27.5.

```powershell
$env:CGO_ENABLED = "0"
$env:GOARCH = "amd64"
go mod tidy -diff
go build -mod=readonly -tags production -trimpath -buildvcs=false -ldflags="-s -w -H windowsgui" -o release/VisualDecisions.exe .
node scripts/smoke.mjs release/VisualDecisions.exe
```

The smoke harness starts the executable from an isolated profile, enables local debugging only in test mode and verifies the WebView2 content. It checks two viewport sizes, trial totals, mouse selection, reset, external resource requests and JavaScript errors. The [smoke log](reports/windows.log) records the source revision.

## Credits

Visual Data Science · Group 099 · Vasili Savin and Daniil Krechko

Steinmetz, N. A., Zatka-Haas, P., Carandini, M. and Harris, K. D. (2019). [Distributed coding of choice, action and engagement across the mouse brain](https://doi.org/10.1038/s41586-019-1787-x). *Nature* 576, 266–273. [Original data on Figshare](https://figshare.com/articles/dataset/Dataset_from_Steinmetz_et_al_2019/9598406).
