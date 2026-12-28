# Map Backdrop in the live woodland

Built locally on `feat/multi-2d-satellite-backdrop-wiring-20261228` from `aed74120cb2d133e0fcd34a9919999e80631ce61`. No push, merge, acceptance or integration claim. Two inherited checks remain red, detailed below.

## Player behaviour

Open Overlays → Map Backdrop. Clean Woodland starts selected. Choose **Load local imagery**, select one JPEG or PNG and one location JSON together, and choose **Satellite / Map Backdrop**. Either order works. **Backdrop Opacity** starts at 65% and goes from 0% to 100%. Once focused, the selector and slider respond to arrow keys, Home and End. Enter activates the file picker. There is a keyboard navigation limitation in this page. Enter on Overlays focuses the panel, then Tab returns focus to the stand instead of visiting the controls. The tests focus individual controls directly. Page-wide key handling is unchanged.

Image credit is plain text in a wrapping row below the lens bar. Clicks pass through to the stand. Credit disappears at 0%, on Clean Woodland and if the stand loses its graphics context.

A missing location, incomplete pair, unreadable file or unavailable map display gives a short message in the panel. A refused replacement normally leaves the image and selection alone. If you switch to Clean Woodland and back to Satellite while a bad file is being read, the ground can stay clean after the refusal. Switching styles again restores the previous image (review note N-2). No file goes to the server. Only style and integer opacity go into sessionStorage under `ccf.map-backdrop`. Reload keeps those settings but clears the files. Another woodland drops the files even if its layout is identical. A rack change inside the same woodland keeps them. No save format, simulation, server API or localStorage change.

## Location file

Example only, using a synthetic test anchor. The app supplies no coordinates. Use your own surveyed values and imagery you have permission to use.

```json
{
  "geoAnchor": {
    "originKind": "site-origin",
    "lonDeg": -8,
    "latDeg": 52,
    "localOriginXM": 0,
    "localOriginZM": 0,
    "bearingDeg": 23
  },
  "bounds": { "minXM": -4, "minZM": -4, "maxXM": 44, "maxZM": 44 },
  "attribution": "Synthetic test image"
}
```

- UTF-8 JSON, maximum 8 KiB. All fields shown are required. Numbers must be finite JSON numbers. The player explicitly binds the files to the current session ID and woodland polygon data. A file cannot override that binding.
- `originKind` is `survey-corner`, `survey-point` or `site-origin`. WGS84 longitude and latitude identify the point at the stated local X and Z in metres. Bearing is the clockwise angle of local +Z from true north, within ±360°. Optional ellipsoid `heightM` defaults to zero, within ±10,000 m. A centroid is not an anchor. The adapter rejects footprints crossing the date line or Web Mercator latitude limit, including its 50 m safety margin.
- The photo must already be aligned with the woodland’s local axes. Right is +X and top is +Z. The bounds place its edges in local metres. The anchor coordinates and bearing locate the footprint geographically. They do not rotate the photo relative to the woodland or correct a misaligned export. Each span must be 1–10,000 m, with the lower corner within 20,000 m of the anchor along each axis. The bounding rectangles of image and woodland must overlap. This check cannot prove the supplied survey is accurate or that every point inside an irregular boundary is covered.
- Attribution is a nonblank single line of up to 120 characters, subject to the adapter's existing text policy. JPEG (.jpg or .jpeg) and PNG (.png) have the same limits of 24 MiB, 8,192 pixels per side and 16,777,216 pixels total. The file signature and header determine the format before decode. A PNG renamed .jpg still uses the PNG dimension check. Source canvas size is capped at the smaller of 4,096 pixels and the live GPU texture limit. The snapshot needs 1,536 pixels per side. Very wide or narrow images and close zooms can lose detail.

### Stored pixels and orientation

The bounds describe stored pixel rows and columns. For JPEG, the reader walks at most 512 segments within the first 1 MiB, checks the lengths of the frame and first scan headers and accepts 8-bit sequential or progressive frames (SOF0, SOF1, SOF2). Missing dimensions, a truncated header, unsupported frame types or an excessive metadata prefix are refused before decoding. The decoder still checks the compressed image itself.

For JPEG the browser receives an in-memory copy with APP1 metadata removed before the first scan. This explicitly ignores EXIF rotation and mirroring. The original file is untouched. If an export depends on an orientation tag, bake its orientation into the pixels before supplying the corresponding bounds.

For PNG the reader walks at most 8,192 chunks in the bounded file. It checks lengths, type codes, checksums, image data continuity and the final chunk. The decode copy keeps only image, palette, transparency and colour information. It drops eXIf and text chunks, including compressed raw EXIF profiles, without decompressing them. Chromium handles the compressed pixel data. These checks do not certify every aspect of a PNG or JPEG as standards compliant.

## Rendering and lifetime

The live renderer remains three.js. The adapter's new imagery-only entry point uses its local loader, worker URL, display probe, ellipsoidal bridge and a worker-tiled footprint. The browser reads and decodes the selected files locally even if the style changes during the read. Once Satellite is selected with a valid pair, MapLibre renders a single north-up, transparent view in an inert off-screen host. The adapter captures the raster and four projected corners, then removes the map and its WebGL context immediately. A 15-second deadline covers a stalled module or worker. Switching to Clean Woodland aborts map preparation. A newer selection or a new woodland invalidates any earlier file read. Losing the stand context also drops the files and prevents new rendering until reload.

The existing flat and relief floor materials map local X and negated scene Z into the projected image. The shader blends just the surface colour before lighting and shadows. This keeps the original meshes, terrain elevations, picking, tree geometry, rack surfaces, ground overlays, contour lines and camera. Clean Woodland restores the original material hooks and disposes the extra texture. The decoded source can be reused on this page. The static graph still loads the small adapter modules and adapter CSS. The vendor bundle, loader, vendor CSS and worker load only on demand. No flat map or SVG crowns are mounted.

On 2026-12-28 the owner confirmed the scope of one local image plus its location file. External and separate local tile servers are out of scope. The current connection policy also blocks other ports. The page uses no remote provider, location lookup, imagery URL or blob fetch. The policy is unchanged. The local-file workflow works offline while the simulator itself is running locally.

## Changes since the adapter approval

Commit `e8b2f0b91` copied only the two approved directories, with one changed line in the 30 files from `5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa`. The sole difference is the default evidence path in `tests/maplibre-adapter/run.sh`, which now uses the temporary directory. No vendored byte changed. Subsequent changes within those directories are limited to the following files.

- `map/maplibre/adapter.js` adds the one-shot canvas renderer. The original flat renderer remains unused by the live page.
- `map/maplibre/imagery-policy.js` exports its existing credit filter for reuse.
- `tests/maplibre-adapter/drive-maplibre-cdp.mjs` honours CCF_ANGLE and records the existing B01 contract exception as a failure so B02–B32 also run.
- `tests/maplibre-adapter/verify-staging.mjs` accepts the external manifest path via CCF_MAPLIBRE_MANIFEST for B32. No condition or expected result changed.

Outside those directories, the lab changes are static registrations in `src/Ui/MultiRoutes.cs` and `src/Ui/SitkaP1.Ui.csproj`, controls and binding in `src/Ui/multi/{main.js,multi.html,multi.css,map/backdrop.js}`, floor support in `src/Ui/multi/map/view25d/{adapter.js,geometry.js}` and `tests/satellite-backdrop/{unit.mjs,e2e.mjs,credit.mjs,png.mjs}`.

## Verification

Release build and real loopback server, .NET 8.0.133, Chromium with CCF_ANGLE=gl and a 180-second timeout per browser process. The only test imagery is synthetic. The original evidence is in `~/ccf-scratch/overnight-2d-20261228-evidence/t1`. The second repair's build, module graph, unit, browser and fault logs and screenshots are in the sibling `t1-repair2` folder. Adapter and regression sweep results below are from earlier runs. No protected listener or personal save was used.

| Check | Result |
| --- | --- |
| Release UI build | PASS, 0 warnings, 0 errors |
| Module graph | PASS, 63 modules (55 on base), acyclic, all reachable, 1 module script |
| Vendor integrity / geo oracle / B24 attempts / split-session cancellation | PASS 18/18, 38/38, 31/31, 16/16 |
| Standalone adapter browser matrix | **31/32**, B01 fails on the changed contract. B02–B32 pass. Zero console errors, policy violations, failed requests, non-loopback requests or skipped self-tests |
| Staging, branch mode | Part 1 PASS, 7/7 modules. Integration pending 1, problems 0 |
| Staging, candidate mode | **FAIL**, 30/31 present, 1 pending, 1 problem. Exact diagnostic below |
| Backdrop unit checks | PASS 96/96 |
| Live /multi at 1280×720 and 1920×1080 | PASS 77/77 twice at each size, 47–49 seconds per run. Zero console errors, page exceptions, policy violations, HTTP errors or requests outside loopback |
| Credit paint faults in served CSS | 13/13 detected, 7 at 1280×720 and 6 at 1920×1080. See B-1 below |
| Original faults in served test responses only, 1280×720 | Both detected, each exit 1. Horizontal reflection gives [0,0,0,0,0] matching samples at the first pose. Leaving the credit visible fails “0% hides attribution” |
| Existing Node regression scripts | PASS 58/58 on base and candidate, same exit and PASS-line counts (2,017 PASS lines per sweep). 44 view25d test scripts plus 14 tests covering the panel, overlay controls or Map Key |

The pixel test renders a PNG and replaces it with a real JPEG encoded by Chromium. The JPEG swaps the east and west colours and carries EXIF orientation 6 (90° clockwise). All four regions and the landmark match the stored pixels at both screen sizes. The test uses a 23° bearing, four distinct colour regions and a separate landmark at (12, 26) m. It reads the live WebGL framebuffer at projected world points at 9° and 42° from vertical with different headings and zooms. It compares clean, 65%, 100% and 0% and checks the image against the elevation grid on Rolling Hills. It also checks tree selection, Crop Tree marking, moisture, Map Key, minimap, contours, texture release, invalid replacements, session boundaries, WebGL refusal, a silent worker and an empty loader.

The first exploratory run using the older default-woodland helper timed out entering the woodland. A direct run succeeded and the repeatable test now creates a sparse stand through the real API before opening the page. A 1280×720 exploratory mouse click at the centre of the existing Contours button hit the navigation pill with the inspector open. The final test uses keyboard activation for Contours. This measurement predated the repair that added a credit row to the footer. The Contours test still uses Enter. A partial archive for baseline comparisons lacked the server DLL and some unchanged source references. The server-dependent west-approach baseline ran in the supplied worktree before UI edits. The other scripts ran against the base archive with the missing unchanged sources made available. An early candidate-cycling failure from DOM access during module import was fixed by binding the controls at page startup.

The first post-build regression sweep overlapping browser work lost its wrapper to SIGTERM. Two hedge tests stopped during texture-failure checks at 35/36 and 258/259. Running them alone passed 36/36 and 259/259, and a lower-concurrency rerun matched all 58 base scripts. Both attempts remain in the external evidence folder.

The pre-review privacy repair rewrote only the local task commits following the base. The seven original steps retained their identities, trailers and order. The branch patch history was checked for the local account name, repository handle and absolute home or media paths. No matches remained. The adapter runner now defaults to a folder under TMPDIR or the system temporary directory.

### Repair evidence against reviewed build 77deac5c6

The 1280×720 review probes went from 1/4 to 4/4 credit checks, 0/1 to 1/1 PNG placement checks and 8/9 to 9/9 lifecycle checks. The context-loss probe also recorded no credit, live context, worker or staging host either immediately after the loss or after the subsequent style toggle.

- At 1280×720 the lens bar covered three of four ordinary credits. The new test on the old layout failed at (256, 682) on the 71-character credit with the inspector and Overlays open. At 1920×1080 the old layout passed. The replacement row passed at both sizes with the same credit and 120 unbroken wide characters. Each size covers all four inspector and Overlays combinations for each credit. A DOM range measures every rendered line against the window and the credit box. The test checks the pointer target at each CSS pixel of those lines.
- The old build reversed north and south with PNG eXIf 3 and rotated the rows with eXIf 6. Native Chromium applied both tags. It left the tested raw EXIF profiles inside tEXt, zTXt and iTXt alone. All five filtered files decoded with the expected corner colours. Both eXIf cases also matched all four regions and the off-centre landmark on the actual ground.
- Previously, switching to Satellite immediately after choosing a 4096×4096 image lost the files and reported a missing location. The live test holds the location file read open across the style change, checks the note, releases the read and sees the chosen credit.
- The old credit remained after stand context loss and reappeared on a style toggle. A forced WebGL context loss now clears it immediately and the toggle cannot restart rendering.
- A regression run caught a stand startup failure before page controls were wired. The isolated mounting test stopped after 89 assertions because the failure handler referenced an uninitialised backdrop. The handler now tolerates missing controls. The unchanged inspection test passed all 93 assertions, including startup without WebGL2 and loss of a running context.
- The controls and ground screenshots below were recaptured after the repairs. The alignment instructions, tile limitation and Tab behaviour above describe the current page.

### Credit paint repair against 1af95e4e1 (B-1)

Test commit `113d1610c` keeps the clipping and pointer checks and adds nine paint checks per run. Both the 71-character and 120-character credits run with the inspector and Overlays independently open and closed. The ordinary JPEG credit also gets both checks. That adds ten assertions to the previous 67.

The probe places a still copy of the current WebGL frame immediately above the live canvas and below the footer so ground and tree movement cannot count as ink. It captures the actual credit with and without the text. Each non-space character needs at least two pixels with a luminance contrast ratio of 3:1 or higher against the same background. Two further captures change the credit background from black to white with the text hidden. Every pixel in every line rectangle must change by at least 153 out of 255 in each colour channel. This allows for the soft shadow of the lens bar and catches even small opaque covers that ignore clicks. A `finally` block removes the temporary canvas and stylesheet.

Every CSS fault passed the pointer and clipping check, then exited 1 at “painted and readable” with one served edit and no page errors. Both sizes ran each fault except `second`, which targets the wrapped layout at 1280×720. The two faults from B-1 use the reviewer's exact CSS.

| BACKDROP_MUTATE | Served fault | Paint check that failed |
| --- | --- | --- |
| `transparent` | Transparent text, no background (B-1) | Insufficient text contrast, zero qualifying pixels |
| `identical` | Text and background both #262626 | Insufficient text contrast, zero qualifying pixels |
| `faded` | Credit opacity 0.01 | Obscured line 1 |
| `ancestor` | Footer opacity 0.01 | Obscured line 1 |
| `cover` | Full black click-through strip (B-1) | Obscured line 1 |
| `partial` | Six-pixel click-through strip across the lower part of the text | Obscured line 1 |
| `second` | 18×6 pixel click-through patch over the 120-character credit | Obscured line 2 at (40, 693) |

These thresholds test the supplied literal text at Chromium's 1× pixel scale. A light veil can pass, and the contrast samples cannot establish that every stroke is legible. A full accessibility assessment would require separate checks. Other fonts, complex scripts, other screen scales and the History drawer were outside this repair.

### Known adapter failures

B01 remains a known harmless failure in the standalone adapter suite. The test originally stopped the suite on `MapRenderer missing required method: hitTestClientPoint`. The current shell requires eight methods including hit testing and camera control. The original flat adapter still has its older five-method contract. No placeholder methods or contract changes were added to make B01 pass. The live renderer passes the actual contract and handles those interactions itself.

On 2026-12-28 the owner accepted the old adapter's candidate staging failure (30/31) as an exception and kept the page's stricter `img-src data:` rule. The older check expects `img-src data: blob: 'self'` for URL images. The live page draws the one locally decoded image from a canvas and uses no tile server, so it needs neither extra source. Keep `PlayerApi.cs` unchanged. The decision covers only the image rule.

The candidate check still reports the following output.

```text
FAIL    [csp] PlayerApi.cs PagePolicy img-src includes data: blob: 'self' - missing blob: 'self' (have "img-src data:")
FAIL not integrated: PlayerApi.cs PagePolicy img-src includes data: blob: 'self' - missing blob: 'self' (have "img-src data:")
DIRECT MERGE NOT AUTHORISED: 1 Part 2 registration(s) pending (see PENDING lines). Part 1 is not mergeable alone; combine it with the Part 2 registrations or obtain an integrator-approved waiver.
STAGING_SUMMARY: part1=PASS, integration=FAIL, pending=1, problems=1
```

The earlier independent review requested the repairs above. No post-repair approval, full integration gate, real survey accuracy test, cross-browser test or Clean Woodland performance benchmark is claimed. Stand Inspection is disabled in this base. Its existing Node tests ran, with no attempt to enable it. Attribution stays on while an image is enabled above zero opacity even if the player pans away from its footprint.

### Reproduction

From the repository root with the supplied environment loaded, build with `dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release` and run `NODE_OPTIONS=--no-warnings node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs`. Lab-relative browser and unit commands follow. PLAYWRIGHT_MODULE points to the Playwright folder. Run the browser command twice at each size, 1280x720 and 1920x1080. Set `BACKDROP_MUTATE` to one name in the fault table for a negative run at 1280x720. Each must exit 1 with the listed assertion. The older `mirror` and `credit` mutations exercise ground placement and credit removal at 0% respectively.

```sh
node tests/satellite-backdrop/unit.mjs
CCF_ANGLE=gl timeout 180s node tests/satellite-backdrop/e2e.mjs 1280x720
```

For the adapter, the manifest comes from `git show 5ad9d8b54cc3866da8a9ad114757b99f2c4b9ffa:specs/multi-2d-maplibre-adapter-v1/integration-staging.json` in external scratch storage. Set CCF_MAPLIBRE_MANIFEST to that exact file. Run the individual scripts from the lab to keep output within the task fence. The old run.sh writes its summary to a different handoff folder.

```sh
for check in verify-vendor test-geo-anchor test-b24-attempts test-split-session-cancel verify-staging
do
  node "tests/maplibre-adapter/$check.mjs"
done
node tests/maplibre-adapter/verify-staging.mjs --candidate . --manifest "$CCF_MAPLIBRE_MANIFEST"
CCF_ANGLE=gl timeout 180s node tests/maplibre-adapter/drive-maplibre-cdp.mjs --out "$E/adapter"
```

### Screenshots

| Viewport | Overlays at 65% | Rotated ground at 100% |
| --- | --- | --- |
| 1280×720 | [Controls](1280x720-controls.jpg) | [Ground](1280x720-ground.jpg) |
| 1920×1080 | [Controls](1920x1080-controls.jpg) | [Ground](1920x1080-ground.jpg) |
