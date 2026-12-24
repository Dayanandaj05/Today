# Decisions
| # | Decision | Why |
|---|---|---|
| 1 | Name: Almi | Short, from almirah. Not trademark-checked. |
| 2 | Tested in Playwright's Chrome for Testing | Google Chrome is not installed on this Mac. Same engine. |
| 3 | Commits are local | No git remote is configured and there is no GitHub CLI. Nothing was published to an account without being told which one. |
| 4 | Weather is entered by hand | No runtime network calls are allowed, so there is no forecast. The last choice is remembered. |
| 5 | Every request outside the app's origin is blocked in the vision worker, and by CSP on the page | MediaPipe's bundle contains a Google logging endpoint. |
| 6 | Models are committed to the repo (21 MB); WASM is copied from npm at build | Reproducible builds with no third-party host. |
| 7 | English source text is the translation key | Readable code, and an extract script lists every string. |
| 8 | Only the Latin cut of Anek ships | No Tamil or Hindi translation exists yet; names in those scripts use system fonts. |
| 9 | Garments without a photo get a drawn silhouette in their own colours | Manual entry must look as good as a photo. |
| 10 | Prices in the gap planner are rough editable guesses, scaled per currency by a fixed table | No live prices offline. |
| 11 | MediaPipe is pinned to 0.10.35 instead of 1.5.0 | Measured on the same photos: 0.1 s per tap and a 6 MB model, against 3 s and 30 MB. Phones come first. Specks are removed by keeping only the piece under the tap. |
