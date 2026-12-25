# Tana

An offline-first wardrobe app. It answers three questions: what do I wear today, is this worth buying, and what is my wardrobe missing?

No account, no server, no tracking. Photos and data stay on your device.

## Install it on a phone
1. Open the published address in Chrome on Android.
2. Menu, then **Add to Home screen**, then **Install**.
3. In Tana, go to **You, Backup and restore** and tap **Download now** (about 33 MB) if you want photo tools without internet. Everything else works offline after the first visit.
4. Save a backup now and then. Clearing browser data deletes your wardrobe.

## Run it
Node 22.12 or newer.
```sh
npm ci
npm run dev        # development
npm run build      # type check, build, size budget
npm run preview    # serve the build on port 4173
```

## Publish it
In the repository, choose **Settings, Pages, Source: GitHub Actions**. Every push to `main` then lints, tests, builds with the right base path and deploys.

## Checks
| Command | What it does |
|---|---|
| `npm test` | Colour, outfit, buy-check, gap, planning, backup and mask logic |
| `npm run e2e` | Real user flows on the build, offline included. Fails if any request leaves the origin |
| `node scripts/shots.mjs [--dark] [--big]` | Screenshots at 360x800 and 1440x900 with axe. `--big` is 200% text |
| `node scripts/lighthouse.mjs` | Lighthouse, fails below 95 for accessibility |
| `node scripts/vision-check.mjs <folder>` | Runs the real models on your own photos |
| `npm run i18n` | Lists every string in `locales/template.json` |

The browser checks need Chrome or a Playwright Chromium. Set `CHROME_PATH` if it is not found.

## Design
`design/DESIGN.md` is the authority. The reference pictures that came with it use invented brands and are kept out of the repository and the app.

## Change the rules
Garment types: `src/data/taxonomy.ts`. Dress codes: `src/data/dresscodes.ts` (also editable in the app). What pairs with what, rest days and weights: `src/data/rules.ts`. To add a language, translate `locales/template.json` and register it in `loaders` in `src/lib/i18n.ts`.

## Known limits
**Not tested**
- On a real phone. All testing used desktop Chrome for Testing at phone size. The camera, the system share sheet, installing, and model speed and memory on Android are unverified.
- With a real screen reader. Automated checks and keyboard flows pass, which is not the same thing.
- In Safari and Firefox.
- The live site. The build passes on GitHub, but Pages has to be switched on in the repository settings before anything is published.

**Rough by nature**
- Type suggestions come from a general image model that does not know kurtas or sarees well. Tana asks when it is unsure, and that will be often.
- Cut-outs struggle with low contrast, busy backgrounds and fabric that fills the frame. Tap and brush are there to fix them.
- Undertone and proportions are coarse rules checked on one photo each. They have not been validated across skin tones or bodies. They move a score by 3% at most and can be corrected or removed.
- The gap planner's list is close to the shortest, not proven to be. Its prices are guesses to edit, from a fixed currency table.
- Outfit scores are hand-tuned rules, not a trained model.
- The preview is a flat collage, not a try-on.

**Not built**
- Translations. The app is ready for them but ships in English. Automatic item names are saved in English.
- Weather lookup. It would need the internet, so you set the weather yourself.
- Sync between devices. Move a wardrobe with a backup file. Restoring replaces, it does not merge.
- Profiles are not password protected.

## Credits
Colour combinations: *A Dictionary of Colour Combinations* by Sanzo Wada, through [dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations) (MIT) by Matt DesLauriers, from data by Dain M. Blodorn Kim. Vision: MediaPipe and its models (Apache-2.0). Type: Instrument Sans (OFL 1.1). Sample clothes: public-domain photos from Wikimedia Commons, listed in [public/sample/CREDITS.md](public/sample/CREDITS.md). Icons: Lucide (ISC). Tana is MIT licensed.
