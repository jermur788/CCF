# MapLibre Display Adapter: Part 1 integration staging contract

- **Status:** **DO NOT MERGE PART 1 ALONE.**
- **Machine-readable version:** [`integration-staging.json`](integration-staging.json).
- **Checker:** `Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/verify-staging.mjs` (matrix case B32, and step 4 of `run.sh`).
- **Added:** repair cycle 7, 2026-11-28.

## Why Part 1 cannot be merged alone

Part 1 adds seven `.js` modules under `src/Ui/multi/map/maplibre/`. The live `/multi` module-graph gate is `build/2d-gate/module-graph.mjs` (read at `integration/2d-sim` `135b8561`, SHA-256 `baf9c9be…935d3`). It lists every `.js` file under `src/Ui/multi/`, and for each one it requires all of the following:

1. a route `"multi/<file>"` in `MultiRoutes.cs`;
2. `<EmbeddedResource Include="multi/<file>" LogicalName="SitkaP1.Ui.multi.<file, with / replaced by .>" />` in `SitkaP1.Ui.csproj`;
3. reachability from `main.js` through static imports;
4. no dynamic `import()`, no re-exports, and only static, single-line, top-of-file named imports whose `./` or `../` `.js` specifiers stay inside `src/Ui/multi/`;
5. LF line endings only, with no CR byte and no BOM.

Repair cycle 7 makes the Part 1 modules satisfy rules 4 and 5 by themselves. To get there:

- The dynamic MapLibre `import()` is gone. A same-origin `<script type="module">` loader replaces it; see below.
- The multi-line import is now a single line.
- The two re-exports are now plain local exports.

Rules 1–3 need files outside the Part 1 fence: `MultiRoutes.cs`, `SitkaP1.Ui.csproj` and `main.js`. They therefore belong to Part 2.

A direct merge of Part 1 fails the gate immediately. On this branch the first failure is `module map/maplibre/adapter.js missing allow-listed route multi/map/maplibre/adapter.js in MultiRoutes.cs`.

## What Part 2 must add (the exact list)

### Gate-visible modules

Each module below needs one route and one embedded resource. Its content type is `text/javascript; charset=utf-8`.

| Module (under `src/Ui/multi/`) | `MultiRoutes.cs` route key | `EmbeddedResource` Include | LogicalName |
|---|---|---|---|
| `map/maplibre/adapter.js` | `multi/map/maplibre/adapter.js` | `multi/map/maplibre/adapter.js` | `SitkaP1.Ui.multi.map.maplibre.adapter.js` |
| `map/maplibre/clean-woodland.js` | `multi/map/maplibre/clean-woodland.js` | `multi/map/maplibre/clean-woodland.js` | `SitkaP1.Ui.multi.map.maplibre.clean-woodland.js` |
| `map/maplibre/frame-projector.js` | `multi/map/maplibre/frame-projector.js` | `multi/map/maplibre/frame-projector.js` | `SitkaP1.Ui.multi.map.maplibre.frame-projector.js` |
| `map/maplibre/geo-anchor.js` | `multi/map/maplibre/geo-anchor.js` | `multi/map/maplibre/geo-anchor.js` | `SitkaP1.Ui.multi.map.maplibre.geo-anchor.js` |
| `map/maplibre/imagery-policy.js` | `multi/map/maplibre/imagery-policy.js` | `multi/map/maplibre/imagery-policy.js` | `SitkaP1.Ui.multi.map.maplibre.imagery-policy.js` |
| `map/maplibre/layer-stack.js` | `multi/map/maplibre/layer-stack.js` | `multi/map/maplibre/layer-stack.js` | `SitkaP1.Ui.multi.map.maplibre.layer-stack.js` |
| `map/maplibre/overlay-layers.js` | `multi/map/maplibre/overlay-layers.js` | `multi/map/maplibre/overlay-layers.js` | `SitkaP1.Ui.multi.map.maplibre.overlay-layers.js` |

### Required static import edge

Add exactly one line to the top import block of `main.js`:

```js
import { createMapLibreAdapter } from './map/maplibre/adapter.js';
```

`adapter.js` reaches the other six modules through its own static imports. The line may go into a different module instead, provided that module is already reachable from `main.js` and the specifier is adjusted to its folder.

### Static assets

The gate does not scan these files because they are not `.js`. The satellite style still needs every one of them at runtime.

Their URLs resolve relative to `adapter.js`, so each route key is `multi/` followed by the path below `src/Ui/multi/`. Each needs a route serving its exact content type and an `EmbeddedResource` with LogicalName `SitkaP1.Ui.multi.<path, with / replaced by .>`.

| File (under `src/Ui/multi/`) | Content type | Role |
|---|---|---|
| `map/maplibre/adapter.css` | `text/css; charset=utf-8` | Adapter styles. Also add `<link rel="stylesheet" href="multi/map/maplibre/adapter.css">` to `multi.html`. |
| `map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl-loader.mjs` | `text/javascript; charset=utf-8` | CCF-authored loader, appended as an external module script on the first satellite frame. |
| `map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl.mjs` | `text/javascript; charset=utf-8` | Vendored MapLibre bundle. Only the loader's static import fetches it. |
| `map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl-worker.mjs` | `text/javascript; charset=utf-8` | Same-origin module worker. |
| `map/maplibre/vendor/maplibre-gl-6.20.0/maplibre-gl.css` | `text/css; charset=utf-8` | MapLibre styles, added as a `<link>` on the first satellite frame. |

### CSP (`PlayerApi.cs` `PagePolicy`)

The policy must include:

- `script-src 'self'`
- `worker-src 'self'` (if `worker-src` is absent, the browser falls back to `script-src`)
- `style-src 'self'`
- `img-src data: blob: 'self'`
- `connect-src 'self'`

It must not include `'unsafe-inline'`, `'unsafe-eval'`, `'wasm-unsafe-eval'`, `blob:` in `script-src` or `worker-src`, or any other host.

At `135b8561` the policy has `img-src data:` only. Part 2 must add `blob:` and `'self'`.

## How MapLibre is loaded (gate- and CSP-compatible)

A fresh Clean Woodland session loads no MapLibre file. MapLibre is loaded only when a satellite frame with a valid geo-anchor arrives:

1. `adapter.js` (`loadVendoredMapLibre`) appends one external `<script type="module" src=".../maplibre-gl-loader.mjs">`. `script-src 'self'` allows this.
2. The loader's only import is the static `import * as maplibregl from './maplibre-gl.mjs';`. The loader publishes the namespace under the non-enumerable, read-only global `Symbol.for('ccf.maplibre-gl.6.20.0')`.
3. The script's `load` event fires after the module has evaluated. The adapter then reads the symbol, calls `setWorkerUrl(<vendored worker URL>)` and only then calls `new Map`.

The approach uses no inline script, no `eval`, no dynamic `import()` and no blob worker. A fetch failure fires the `error` event. That removes the element, permits a later retry and ends in the existing display fallback. The fault-injection option `loadMapLibre` is unchanged.

The `.mjs` files are outside the gate's module list, so the lazy load never puts MapLibre into the `/multi` module graph.

## Combine order

1. Part 1: this branch, unchanged.
2. Part 2, in the same integration change, adds:
   - the seven module routes and embedded resources;
   - the five static assets with their content types;
   - the `main.js` import line;
   - the `adapter.css` link;
   - the CSP image sources.
3. Run `node Tools/MultiRackSitkaP1Lab/tests/maplibre-adapter/verify-staging.mjs --candidate <combined checkout>`. It must print `integration=INTEGRATED` and exit 0. Then run the full 2D gate and `tests/maplibre-adapter/run.sh`.

The only alternative to step 2 is an explicit, recorded waiver approved by the integrator. Without step 2 or that waiver, Part 1 must not be merged.

## How the checker behaves

- **Branch mode** (default; also `run.sh` step 4 and B32):
  - Part 1 shape problems, such as a dynamic import, a re-export, a CR or BOM byte, a bad specifier, or a manifest that misses or duplicates a module, are **FAIL** (exit 1).
  - Every missing Part 2 registration is listed as **PENDING**, followed by `DIRECT MERGE NOT AUTHORISED: N Part 2 registration(s) pending`. On this branch N is 27.
  - The exit code is 0, because Part 1 cannot add those files itself.
  - `--require-integrated` turns PENDING into FAIL.
- **Candidate mode** (`--candidate <repo or lab root>`): every registration must be present; any missing one is a FAIL with its exact text.
- **Proof that the manifest is complete:** `tests/maplibre-adapter/simulate-part2.mjs <temp copy>` applies the manifest to a disposable copy, and refuses any path outside the temp directory.
  - On a copy of `135b8561`, the candidate check then reports INTEGRATED.
  - The unmodified live `module-graph.mjs` reports `MODULE-GRAPH PASS: 24 modules`. That run was manual evidence for repair cycle 7; the gate itself was not edited.
  - B32 repeats the simulation in every run, against this checkout's own shell files.
