# Almi: design

## One idea: the outfit is a colour plate
Sanzo Wada's book prints each combination as flat blocks of dyed colour. Almi treats every outfit the same way. The outfit lies on a wall tinted by its own colours, and down one edge runs a **plate strip**: solid blocks of the Wada combination it matched. The interface itself has no decorative colour, so the only colour on screen comes from somebody's clothes.

The strip is the one bold element. Everything else is quiet.

## Colour
| Token | Light | Dark | Use |
|---|---|---|---|
| wall | `#E6E9EB` | `#171C22` | page, a cool plastered wall |
| cloth | `#F7F8F9` | `#212830` | sheets, inputs, tiles |
| fold | `#CBD2D6` | `#36414C` | decorative edges |
| edge | `#6F7C86` | `#8493A0` | control borders (3:1) |
| ink | `#18222D` | `#EEF2F4` | text |
| wash | `#4B5863` | `#AAB6C0` | secondary text (4.5:1) |
| indigo | `#24386B` | `#C3D0F2` | actions and focus: indigo dye |
| madder | `#9C2B3A` | `#F2A7AE` | destructive and errors only |

Never cream and terracotta, never black with one neon accent.

## Type
**Anek Latin** (Ek Type, OFL), a variable family with sister cuts for Tamil, Devanagari, Bengali, Gujarati and more, so a translation keeps the same voice. The width axis carries hierarchy, not a second typeface.
- Display 32/34, weight 600, width 112
- Title 22/26, weight 600, width 106
- Body 16/24, weight 400
- Small 14/20, weight 450. Nothing below 13px. Sizes are in rem so large text works.

Sentence case everywhere. No all-caps labels, no eyebrow text, no arrows appended to buttons.

## Layout
4px base; 4 8 12 16 24 32 48. Left aligned. Garments sit directly on the wall in the wardrobe, with no card behind them. Radius: controls 10, sheets 20 at the top, plates 4 (they are printed paper).

```
phone                      desktop
+------------------+       +----+--------------+----------+
| Today        (P) |       |nav | plate        | reason   |
| chips            |       |    |              | pieces   |
| +--------------+ |       |    |              | actions  |
| |   outfit   |#| |       +----+--------------+----------+
| |            |#| |
| +--------------+ |
| one sentence     |
| [ Wear this ][>] |
| nav nav nav nav  |
+------------------+
```

Bottom navigation on phones, side navigation from 900px. Bottom sheets become centred dialogs on desktop. Touch targets are 48px.

## Motion
150-300ms, `cubic-bezier(.2,.8,.2,1)`, transform and opacity only. The one orchestrated moment: when the outfit changes, garments settle onto the plate in the order you would put them on, 40ms apart. Reduced motion swaps instantly.

## Writing
Plain verbs. Buttons say what happens ("Wear this" gives "Marked as worn"). Errors say what to do next. Undo instead of "are you sure". Bodies are never graded.

## Reviewed against the default
First draft had rounded white cards for each garment, a purple accent and a serif display. That is any wardrobe app. Cards went, garments now sit on the wall, the accent became indigo dye, and the plate strip took the only loud role.
