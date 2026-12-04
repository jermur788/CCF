# Coordinator rendered check — theme selector header fit and persistence

Who ran it: orchestrator (coordination role, read-only on source). This file is coordinator evidence, not a builder or
reviewer claim.

## What was checked and why

The builder could not run a browser and reported the status-pill fit and the no-white-flash / persistence behaviour as
NOT TESTED. The owner packet requires that "no UI layout breaking occurs", so the coordinator measured the changed
surface in a real renderer.

## Method

- Fixture: the committed candidate's real `multi.html`, `multi.css` and `store.js` copied to a static directory, plus a
  two-line stub `multi/main.js` that only imports `./store.js` (the real `main.js` needs the loopback server and a
  session). This isolates exactly the changed surface: static header markup, theme tokens, and the theme bootstrap.
- Server: `python3 -m http.server` on `127.0.0.1`, static only.
- Renderer: headless Chromium 1255 (Playwright cache, `chrome-linux64/chrome`), CDP over WebSocket, deterministic
  viewport via `Emulation.setDeviceMetricsOverride` at 1280x720 and 1920x1080, deviceScaleFactor 1.
- Ready-state: `main.js` hides the header chrome while no woodland exists (`#workspace[data-blank-start]`); the
  attribute was removed to measure the state the player sees with a woodland loaded. This mirrors what `main.js` does
  when a session exists.
- Interaction: set `#theme-select.value` and dispatch a bubbled `change` event; then reload and re-measure to test
  persistence.

## Results (raw values in `rendered-check.json`)

| viewport | theme | body background | pill background | pill rect (left..right) | map panel right | select (w x h) | horizontal overflow |
|---|---|---|---|---|---|---|---|
| 1280x720 | dark-graphite | rgb(11, 21, 35) | rgba(12, 23, 37, .8) | 565.9..982.0 | 990.0 | 88.2 x 32 | none |
| 1280x720 | spruce-forest | rgb(10, 24, 17) | rgba(10, 24, 17, .8) | 565.9..982.0 | 990.0 | 88.2 x 32 | none |
| 1920x1080 | dark-graphite | rgb(11, 21, 35) | rgba(12, 23, 37, .8) | 1112.2..1592.0 | 1600.0 | 88.2 x 32 | none |
| 1920x1080 | spruce-forest | rgb(10, 24, 17) | rgba(10, 24, 17, .8) | 1112.2..1592.0 | 1600.0 | 88.2 x 32 | none |

- `document.documentElement.dataset.theme` is `dark-graphite` on first measure and `spruce-forest` after the change event.
- The status pill stays fully inside the map panel at both target sizes (`pillInsideMap: true`), with 8 px clearance at
  1280 and 8 px at 1920; `document.documentElement.scrollWidth === innerWidth` (no horizontal scrollbar).
- The spruce override of the overlay token reaches the pill: background changes from `rgba(12,23,37,.8)` to
  `rgba(10,24,17,.8)`; body background and select colours follow the tokens.
- Persistence: after switching to spruce and reloading, `dataset.theme = spruce-forest`, `localStorage['ccf-theme'] =
  spruce-forest`, body background `rgb(10,24,17)`. No white paint colour appears in any measured state.

## PASS / FAIL against the packet criterion

- Header fit at 1280x720 and 1920x1080: **PASS (measured)**.
- Theme switch reaches `document.documentElement`: **PASS (measured)**.
- `localStorage` persists the choice across reload: **PASS (measured)**.
- No white/unstyled background in any measured state: **PASS (measured colours only)**.

## What this does NOT prove

- It is a static fixture, not the running loopback app: the map canvas is empty, so interactions between the pill and
  map overlays, alert strip and tutorial card are not exercised.
- First-paint ordering (whether a spruce reload shows one graphite frame before the module runs) is **not measured**;
  only the settled background colour is.
- Zoomed text, OS/browser UI (native `<select>` popup styling), forced-colours mode and 200% zoom are not tested.
- This is not an owner playtest and does not replace one.
