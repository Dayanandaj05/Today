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
| 8 | Only Latin fonts ship | No Tamil or Hindi translation exists yet; names in those scripts use system fonts. |
| 9 | Replaced by 21 | |
| 10 | Prices in the gap planner are rough editable guesses, scaled per currency by a fixed table | No live prices offline. |
| 11 | MediaPipe is pinned to 0.10.35 instead of 1.5.0 | Measured on the same photos: 0.1 s per tap and a 6 MB model, against 3 s and 30 MB. Phones come first. Specks are removed by keeping only the piece under the tap. |
| 12 | The worker loads the MediaPipe factory itself before each model | The library clears it after first use, so a second model in the same worker would fail. |
| 13 | The page, not only the service worker, writes the photo-tools cache | On a first visit no service worker controls the page yet, so tools would be missing offline later. |
| 14 | Shirts, kurtas, chinos and similar pieces also count one step less dressy | Otherwise a button-up shirt was never "casual". |
| 15 | Religious and cultural headwear passes every dress code | It should never be filtered out by formality. |
| 16 | Buy check never says "Buy it" when a near-duplicate is owned | A high colour score is not a reason to own it twice. |
| 17 | Shared images carry no names or dates | Sharing should not leak anything. |
| 18 | Navigation labels stop growing at about 14px on narrow phones | Five labels cannot fit at 200%. Everything else scales and reflows. |
| 19 | No pull request was opened | It needs a GitHub repository and sign-in, and neither exists here. See README for the commands. |
| 20 | The app is now called Tana, but its database and backup format keep their old internal name | Renaming them would have lost everyone's saved wardrobe and old backups. |
| 21 | Nothing is drawn. A piece without a photo is a plain card in its own colour with its name | The design asks for real garments only, and a colour card does not pretend to be one. |
| 22 | Sample clothes are 13 public-domain photos from Wikimedia Commons, several from museum collections | The design's own samples are not to be shipped. Sources are in `public/sample/CREDITS.md`. |
| 23 | `design/DESIGN.md` is committed, but the reference pictures are ignored by git | This repository is public, and those pictures contain garments with invented brand names that are not to be shipped. |
| 24 | Weather is Hot, Mild or Cold, with Rain; each stands for a typical temperature inside the engine | Showing a number would suggest a forecast the app does not have. Older saved values still work. |
| 25 | When only part of an outfit is in a combination, the app says "Closest to" | Otherwise the number would claim a match that is not there. With no close combination the background stays plain. |
| 26 | Block colours are arranged for the most contrast with what stands on them | If every colour in the combination is close to the garment, the shadow is what separates them. |
| 27 | Previous and next buttons sit beside "1 of 12" | The reference shows only the count, but swiping needs a button alternative. |
| 28 | Every step of adding a piece can be skipped. Such a piece says "Needs details" and stays out of outfits | Guessing its type silently would be fake data. |
| 29 | Plan, laundry, insights and combinations moved under You | The design has five places and none of them is Plan. |
| 30 | Background left inside an outline, such as between trouser legs, is cleared by colour, but not when the garment is close to the background colour | Found with real photos. Eating into a white shoe is worse than leaving a little wall. |
| 31 | The backup reminder is a mark on You | Today has to fit one screen without scrolling. |
