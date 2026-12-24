# Almi: spec

Almi (from *almirah / almari / alamari*, the household word for a clothes cupboard across much of South Asia) is an offline-first wardrobe app. It answers three questions:

1. **What do I wear today?** (Today)
2. **Is this worth buying?** (Shop, buy check)
3. **What is my wardrobe missing?** (Shop, gap planner)

Success: a new user gets a useful outfit within 3 minutes with as few as 5 items.

## Principles
- No accounts, backend, analytics or runtime calls to other hosts. Photos never leave the device.
- Gender is never asked. People choose which clothing categories they see.
- No body scores, no weight talk, no "can't wear". Suggestions are optional and explained.
- If a detector is unsure, the app asks. Manual entry always works.
- Rules (garment types, dress codes, outfit structures) are data.

## Model
| Entity | Notes |
|---|---|
| Profile | name, visible categories, preferences, optional scan result |
| Item | type, colours with shares, pattern, fabric, fit, formality 1-5, warmth 0-3, coverage, price, laundry state, image |
| Image | compressed blob, separate table so lists stay light |
| CustomType | user type that borrows a slot and a silhouette |
| DressCode | built-in or custom; an edit to a built-in is saved as an override |
| Wear, Plan | dated sets of items |
| Feedback | like or reject for a set of items |

## Outfits
An outfit fills one *structure*: separates (top + bottom), one-piece, or draped (saree + blouse). Optional slots: layer, footwear, headwear, scarf, belt, neckwear, bag, jewellery.

**Filter:** fabrics to avoid, coverage, dress code, weather, laundry, worn recently.
If nothing survives, the filters relax in a fixed order (recent wear, weather, formality, laundry) and the app says which one was relaxed. Coverage and fabrics to avoid are never relaxed.

**Rank:** colour 34%, formality 22%, pattern 12%, fit 10%, preference 14%, weather 8%. Disliked colours are marked down heavily rather than banned, so a small wardrobe still gets an outfit. Likes and rejects shift the final score. A profile scan can move a score by at most 3%.

**Colour:** garments are compared with the 348 combinations from Sanzo Wada's book in OKLab with a tolerance. Neutrals and denim are handled separately. A combination is only shown when every chromatic garment matches a different colour in it and at least two garments match overall.

## Counting outfits (gap planner, buy check)
Two outfits are different when their *main pieces* differ: the top and bottom, the one-piece, or the saree and blouse. Shoes, layers and accessories do not count. A dress code that requires shoes or a layer counts zero until a suitable one exists.
