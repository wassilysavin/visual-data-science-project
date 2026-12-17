# Visual Decisions in Mice

An offline Windows x64 dashboard for exploring how stimulus contrast relates to accuracy, response choices and reaction time.

![Visual Decisions dashboard with an accuracy heatmap, reaction time box plots, response outcomes and a scatterplot of accuracy versus reaction time across 39 sessions](docs/dashboard.png)

Filter by mouse, session or contrast. Select a chart mark to focus the dashboard. Select it again to clear the filter.

## Run

Download `VisualDecisions-windows-x64` from the [Windows workflow](https://github.com/wassilysavin/visual-data-science-project/actions/workflows/windows.yml), extract it and open `VisualDecisions.exe`. The app needs Microsoft Edge WebView2 Runtime. It embeds the data, fonts and interface. The executable is unsigned.

The separate `VisualDecisions-verification` artifact contains the SHA-256 checksum, browser and desktop test logs and two screenshots. Compare the checksum with `Get-FileHash .\VisualDecisions.exe -Algorithm SHA256`.

## Build and verify

Use Windows x64, Node.js 24, Go as specified in [go.mod](go.mod), Edge and WebView2. Run in PowerShell from the repository root.

```powershell
npm ci
npm test
npm run build
$env:BROWSER_CHANNEL = 'msedge'
node scripts/browser.mjs
go mod tidy -diff
$env:CGO_ENABLED = '0'
go build -mod=readonly -tags production -trimpath -buildvcs=false -ldflags="-s -w -H windowsgui" -o release/VisualDecisions.exe .
powershell -NoProfile -File scripts/smoke.ps1
```

The browser tests check all filter options, chart interactions and layout. The desktop test launches the same executable distributed to users and verifies filtering and reset through Windows UI Automation.

## Data

[Steinmetz et al. (2019)](https://doi.org/10.1038/s41586-019-1787-x) via Neuromatch Academy. The [research branch](https://github.com/wassilysavin/visual-data-science-project/tree/research) holds the analysis, full measurements, [methods](https://github.com/wassilysavin/visual-data-science-project/blob/research/docs/methods.md) and [laboratory notebook](https://github.com/wassilysavin/visual-data-science-project/blob/research/docs/lab.md). Only the [dashboard export](data/dashboard.json) is packaged.

Visual Data Science · Group 099 · Vasili Savin and Daniil Krechko
