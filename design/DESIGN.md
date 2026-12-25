# Tana design spec

Order of authority: this file, then `reference/` (approved screens), then `stitch/`
(earlier exploration, useful for layout and components of the other screens).
Where they disagree, the higher one wins.

## Idea
The app is a quiet linen-and-walnut room. The outfit brings the colour.
Every outfit stands on flat blocks of its own matched combination from
*A Dictionary of Color Combinations*. Colour blocks appear only behind outfits,
never as decoration elsewhere.

## Rules
1. Garments are the user's own photos, cut out with transparent edges. Never show a
   cut-out inside its original photo rectangle. No `mix-blend-mode` tricks.
   If a cut-out fails, show the cropped original filling the whole tile.
2. Today fits one screen at 360x800 with no scrolling: header, outfit, one-sentence
   reason, actions, navigation. The outfit area takes the remaining height.
3. Never crop a garment in an outfit. Keep relative sizes believable.
4. Pick which block goes behind which garment by contrast. Do not put a garment on a
   block close to its own colour.
5. Show the combination that was actually matched, with its number. Never show a
   colour that is not in that combination.
6. Plain labels. Say Kurta, Trousers, Shoes. No "Rail 04", "Look 04", "Shelf",
   "Cedar rail", "Add to rail", "Evening closet". Describe a garment's colour correctly.
7. Sentence case everywhere. No all-caps headings.
8. No fake data. The app is offline, so it has no live weather: the user sets
   Hot / Mild / Cold / Rain. Never show an invented temperature or percentage.
9. No body or skin judgements. No gender assumed anywhere.

## Tokens
Colour, light: bg #F6F2EB, tile #E6DFD2, tile-dark #CFC3AF, line #CBBFA9,
ink #241E18, muted #5C5145, accent #8C5A3C, button #241E18 on #FFFFFF.
Colour, dark: bg #1A1511, tile #CFC3AF, tile-dark #6A5A4B, line #473C32,
ink #EFEAE0, muted #CBBFA9, accent #D59A75, button #EFEAE0 on #241E18.
(Stitch's #8C5A3C accent is too dim on the dark background. Do not use it there.)
Wardrobe tiles: use tile or tile-dark, whichever contrasts more with the garment.

Type: Instrument Sans variable, self-hosted (`@fontsource-variable/instrument-sans`).
Title 26/30 600 -0.6px. Section 20/24 600. Reason 16/22 500. Body 15/21 400.
Small 13/18 400. Nav and tile labels 12/14 500. Nothing below 12px. Scales with system text size.

Space: 4, 8, 16, 20 (page edge), 24, 32, 40. Radius 0. Hairlines 1px.
Shadows only under garment cut-outs. Touch targets at least 48px.

## Navigation
Today, Wardrobe, Add, Shop, You.
Shop holds Buy check and Gap planner. On desktop the bar becomes a left rail,
and Today shows the outfit beside its details.

## Screens
- Today: tap the title to change occasion and weather. Swipe or use buttons for the
  next outfit. Swap locks the other pieces and cycles the tapped one.
- Wardrobe: see reference. Filters for type and colour, plus search. Multi-select.
- Outfit detail: based on stitch/outfit_detail, but on colour blocks as in Today, with a
  lock and swap per piece, the dress code it meets, and why.
- Add item: based on stitch/add_item. Camera or upload many, then cut-out with
  erase/restore brush, then details with guesses already filled in. Every step skippable.
- Buy check: based on stitch/buy_check. Add price, a clear Buy / Maybe / Skip verdict with
  reasons, near-duplicates the user owns, and outfits unlocked shown as real cut-outs.
- Gap planner: based on stitch/gap_planner. Add the target (outfits per dress code), budget,
  and "you have X, you would have Y". Order by most outfits gained per purchase.
- You: based on stitch/profile. Add profiles, optional body and colour scan, dress codes,
  preferences, theme, backup and restore. No invented name, city or statistics.
- Empty wardrobe: one sentence, "Add clothes" and "Try sample clothes".

## Motion
State change 220ms ease-out. Enter 420ms cubic-bezier(.22,1,.36,1). Exit 300ms.
Next outfit: blocks slide and recolour first, garments follow 40ms apart.
Wardrobe tile to detail: the garment itself moves (shared element).
Swipe follows the finger. Transform and opacity only. Respect reduced motion.

## Do not copy from the exports
Tailwind CDN, Google Fonts links and Material Symbols links all break offline.
Garment photos here are AI-made layout samples with invented brand names: use them for
comparison only, do not ship them. The 5 reference screens show layout, not logic.
