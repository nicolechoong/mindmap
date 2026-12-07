# App icon

Three candidates built in the One Dot Lab system, read directly off
`onedotlab.com/utilities/webcam-viewer/icon.svg`:

- 512x512 canvas, `rx=128` (25% corners), full bleed
- ground `#27272a` (zinc-800)
- inset white keyline: 4px inset, `rx=124`, 8px stroke
- flat colour only, no gradients; circles and rounded rects only
- accent `#f97316` (orange-500) as the dot, `#10b981` (emerald-500) secondary
- heavy strokes (~26-32px on a 512 canvas)

The connectors are drawn by the app's own `elbowPath()`, vendored into
`elbow-geometry.js` from `src/components/canvas/MindMapCanvas.tsx`. Re-extract
that file if the routing changes.

## Files

| File | What |
|---|---|
| `icon-A.svg` | Branch — one root dot, two elbows out. **Recommended.** |
| `icon-B.svg` | Three out — adds a straight middle branch in emerald |
| `icon-C.svg` | Both ways — branches left and right |
| `icon-sheet.svg` / `.png` | All three, large + 72/48/32/20/16px, on dark and light |
| `generate.js` | Rebuilds every SVG above: `node generate.js` |

Nothing here is wired into the build yet — `forge.config.ts` has no
`packagerConfig.icon`, so the app still ships the default Electron icon.
