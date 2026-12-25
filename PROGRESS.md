# Progress
Updated 25 December 2026. To resume: read SPEC.md, design/DESIGN.md and DECISIONS.md, then run the checks in README.md.

## Done
Every feature of the original brief works in the tested browser. The interface was rebuilt to `design/DESIGN.md` on the branch `tana-redesign`: tokens and shared parts, Today, Wardrobe, Outfit, Add item, Buy check, Gap planner, You, empty states, desktop and motion. No garment is drawn any more.

## Checked
- 360x800 in light and dark, compared with the reference using the design's own garments on this machine.
- 0, 5, 13, 100 and 300 pieces. A wardrobe and a backup made in the old version both open in the new one. Very tall, very wide, tiny, see-through, huge and empty photos.
- axe on every screen in light, dark and 200% text; Lighthouse accessibility 100 on seven screens; initial JS 174 KB gzipped (budget 250).
- Every screen reloads offline, and no request leaves the app's own address.

## Next
1. Turn on GitHub Pages: Settings, Pages, Source: GitHub Actions
2. Test on a real Android phone: camera, install, share, model speed
3. Test with TalkBack
4. First translation
