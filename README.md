# Visual Decisions in Mice

[**Open the interactive dashboard**](https://wassilysavin.github.io/visual-data-science-project/)

Explore how stimulus contrast relates to accuracy, response choices and reaction time across 6,729 trials in 10 mice. The dashboard runs entirely in your browser.

[![Dashboard with an accuracy heatmap, reaction time box plots, response outcomes and a scatterplot of 39 sessions](docs/dashboard.png)](https://wassilysavin.github.io/visual-data-science-project/)

Filter by mouse, session or contrast. Select a chart mark to focus the dashboard. Select it again to clear the filter. Open **Methods** for the paired comparison and confidence intervals.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

## Verify and publish

```sh
npm test
npm run build
npx playwright install --only-shell chromium
node scripts/browser.mjs
```

The [Pages workflow](.github/workflows/pages.yml) runs unit and browser tests on changes to the application in `main`. Only the static files in `dist/` are deployed. Use `npm run preview` to inspect a local build.

## Data

[Steinmetz et al. (2019)](https://doi.org/10.1038/s41586-019-1787-x) via Neuromatch Academy. The [research branch](https://github.com/wassilysavin/visual-data-science-project/tree/research) holds the analysis, full measurements, [methods](https://github.com/wassilysavin/visual-data-science-project/blob/research/docs/methods.md) and [laboratory notebook](https://github.com/wassilysavin/visual-data-science-project/blob/research/docs/lab.md). The dashboard uses a [compact export](data/dashboard.json).

Visual Data Science · Group 099 · Vasili Savin and Daniil Krechko
