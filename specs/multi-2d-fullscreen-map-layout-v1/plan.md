# PLAN — Full-Screen Map-First Layout (multi-2d-fullscreen-map-layout-v1)

## 1. Display transform (R3)

The renderer keeps all of its existing world maths in map units `(U, V)`:

- multi-rack: `U = x`, `V = maxZ - z`
- one-rack woodland: `U = x - minX`, `V = minZ + side - z`

All world layers move into one group, `<g id="map-world" transform="rotate(90)">`, which maps `(U, V)` to the display
point `(X, Y) = (-V, U)`. This is a rotation, so circles stay circles of the same radius and every distance is unchanged.

- **Camera box.** The camera box stays in world units, but the screen axes swap. The visible U extent is `pxH / scale` and
  the visible V extent is `pxW / scale`. The `<svg>` viewBox is the display rectangle `[-(box.y + box.h), box.x, box.h, box.w]`.
- **Screen to world.** `screenOf(u, v) = ((box.y + box.h - v) * scale, (u - box.x) * scale)`. A click uses `getScreenCTM()`
  to get the display point `(X, Y)`, then `displayToWorld(X, Y) = (U = Y, V = -X)`. That point goes unchanged into the
  existing `resolveMapPoint` and `api/multi/hit`.
- **Orientation.** North points right, east points down, and Rack 1 (west-most) is at the top. The pan pad keeps the
  mockup layout (buttons at top, right, bottom and left) but each button is labelled with the true compass direction on that
  side (top W, right N, bottom E, left S), and a small "N →" arrow is shown. Labelling the top button "N" would be false
  geography once north points right.
- **Upright text.** Text and pills that must stay readable are drawn in an unrotated display layer,
  `<g id="map-display">`: rack-name pills, the ruler, map callouts (rank leaders, PENDING/APPROVED pills) and the selected
  tree's short label tag. Badges, icons and saplings left in the world layer get a local `rotate(-90 cx cy)` so they stay
  upright.
- **Gutters.** The fit keeps fixed pixel gutters: a left gutter for the rack names, a top gutter under the floating pills
  and small right and bottom gutters. The SVG itself fills the whole map pane, so the floating overlays float over the map,
  as in the mockup.

## 2. DOM / CSS structure

```
body (100vh, overflow hidden)
└─ main#workspace.fullscreen (flex row, height 100vh)
   ├─ section.map-panel (flex 1)
   │  └─ #map-pane (position relative, 100% of the panel)
   │     ├─ svg#map (inset 0)  ├─ #rank-layer  ├─ #map-hover-tag
   │     ├─ .map-overlay.ov-top-left  (pointer-events none)
   │     │     .ov-pill actions [New][Saves][History][Learn][⋯]   .ov-pill #lens-bar   .ov-pill tools row
   │     ├─ .map-overlay.ov-top-right (pointer-events none)
   │     │     .ov-pill status: Year | Cash | Hours | Avg DBH | BA | [⚠ n] | [Advance Year]
   │     ├─ .map-overlay.ov-top-centre: #alert toast + #tutorial-prompt
   │     ├─ .map-overlay.ov-bottom-left: compact legend pill + scale
   │     └─ .map-overlay.ov-bottom-right: #map-nav (+/−/fit, W/N/E/S pad)  #woodland-minimap
   └─ aside#side.inspector (width 320/290, collapsible)  + #inspector-toggle («/»)
dialog#details-dialog  (Woodland details: badge, notice, economy strip, rack summary, Money toggle, Inspect real woodland,
                        Skip to review, Re-read, provenance links)
```

- Every element ID that the JS uses stays (e.g. `year-value`, `stand-chip`, `economy-cash`, `advance`, `reread`,
  `view-plan`, `area-cards`, `disclosure`). Ones that are no longer shown move into the details dialog, so no render path
  breaks.
- `#map-dock`, `#area-switch`, `#zoom-state`, `.map-orient`, the solid `.topbar`, `.summary`, `.notice`, `.map-toolbar`,
  `.map-foot` and the SVG `<title>` are deleted. JS touching `area-switch` / `zoom-state` / `map-dock` is null-guarded or
  removed.
- **Overlay pointer events:** `.map-overlay { pointer-events: none }` and `.ov-pill, #woodland-minimap, #map-nav, #alert
  { pointer-events: auto }`. Empty space between pills passes clicks, drags and hovers through to the SVG.

## 3. Inspector collapse (R5)

`state.inspectorCollapsed` (UI only). The toggle sets `#workspace[data-inspector="collapsed"]`, which hides `#side`
(width 0) and swaps the button glyph « / ». `showPane()` and `chooseTree()` call `expandInspector()`, so a tree click, Work
Plan, Learn or the plan shortcut opens it again. The map re-fits through the existing `ResizeObserver` on `#map-pane`.

## 4. Label helper (R6)

`store.js` gets `treeLabel(treeId)` → `R3-215` and `treeTitle(treeId)` → `Rack 3 · Tree 215`.

- The rack number is `rackIndex(areaOfTree(id)) + 1`, falling back to the area prefix of the ID. The tree number is
  `parseInt` of the trailing digit run. A `PL-` promoted sapling becomes `R<n>-P<num>`.
- Used in the inspector header, the competitor rows, the Work Plan rows, the receipt, the overlap list, the tree table, the
  map selection tag, the hover tag, the execute dialog lists and the rank-button aria labels.
- Raw IDs stay in `data-*`, payloads and the exact-ID search box. The search box also accepts the short label.

## 5. Removed map clutter (R7)

`statusMarks` no longer pushes a `completed` pill or a completed icon badge for `Felled`. Only the stump disc, rings and ×
are drawn. The `completed` entry is removed from `STATUS_PILL`. PENDING / APPROVED pills still come only from live
pending/approved orders, so they vanish on Execute.

## 6. Verification

The new driver `tests/fullscreen-layout-ui/drive-fullscreen-layout.mjs` and its runner `run-fullscreen-layout-edge.sh`
follow the crown-ui pattern: real headless Edge over CDP, Windows `node.exe`, a WSL server on 127.0.0.1, the capability URL
parsed from stdout, fixture copy, and evidence outside the repo. The run covers the 5-rack preset with Rack 3 focused at
1920x1080 and 1280x720 and prints a measured PASS/FAIL per gate per viewport. It writes `summary.json` and 4 screenshots.
