# Independent re-review of UI Redesign Slice 1

- **Reviewer** · OpenAI Codex GPT-6.2 Sol, independent re-reviewer on the cross-family route from the Claude Opus 5.5 builder
- **Date** · 2026-12-05
- **Repair candidate** · `f6b2481b8d0e4bd0b3cd034c987d790ddebfce36`
- **Previously reviewed candidate** · `6c36d7b3a7e7489f9ede0e742246cf8fb37a0f6c`
- **Pre-Slice comparison** · `5660315cc0a77783fc8b4e22e9f13b7fa111ed36`
- **Review worktree at start** · `f91da567a0c8e48a2be049cbe2120642b77e7585` on `review/multi-2d-ui-visual-foundation-v1`. Its only tree difference from the repair candidate is the [first independent review](INDEPENDENT-REVIEW.md).

The scope is the first review’s three findings and regressions attributable to their repairs. The repair changes `multi.css` and `theme.test.mjs`. The CSS changes affect font inheritance inside the intro, ring painting, and the theme comment. The repair diff contains no layout, sizing, positioning, geometry, HTML ID, asset, or application logic edits. `git diff --check` was clean.

## Finding dispositions

- **Intro page 3 typography — RESOLVED.** At 1920×1080 and 1280×720, the native Next controls led to page 3, where **Initial state**, **Key idea**, and **Target state** all computed to Figtree. All three titles, `.state`, all four `.principles li`, both `.plan3 .sub` elements, `.idea p`, `.mid3 i`, and all three `.foot p` elements computed to Newsreader. Edge loaded all three bundled font faces. The visible inspector `h2` and a temporary `h4` inserted into `.side` both computed to Newsreader. The current workspace has no native `h4` outside the intro, so the latter measures the workspace cascade. I inspected the introduction at both sizes. All six full viewport captures of the three pages matched the corresponding pre-Slice Edge PNG byte for byte. [Scoped font rule](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L131)
- **Mist & Ink spacing-ring legibility — RESOLVED.** Marking edge tree `MA-A-0269` in the built-in starter woodland rendered a 10 m radius circle at both sizes. The normal and one-step-in projected radii were 183.00 and 210.22 px at 1920×1080, and 107.88 and 123.92 px at 1280×720. The circle retained gold `#f5d57a`, 1.5 px non-scaling stroke, `6 5` dash and `pointer-events: none`. Mist & Ink computed `.9` opacity and four `drop-shadow(0 0 .08px #12302B)` casings. Ink, Charcoal and Spruce computed `.55` opacity and `filter: none` at both zooms. In the native-size captures and crops, I could follow the thin gold dashes across woodland and pale surround, with a dark edge visible against the mist. The dark edge provides most of the contrast there. [Ring geometry](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/map/renderer-svg.js#L1688) · [Ring style](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L1109)
- **Stale default-theme comment — RESOLVED.** The comment identifies Charcoal as the CSS baseline and Mist & Ink as the shipped default. Both fresh Edge profiles started on `mist-ink`. [Theme comment](../../../../Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css#L18)

## Rendered ring contrast

I inspected and reran the builder’s Edge DevTools Protocol driver against the locally built simulator. It opens the real page, creates a woodland, clicks and marks an edge tree, clicks Zoom in, reads the circle’s screen transform and computed CSS, and captures browser PNGs at device scale factor 1. My scratch copy also reports the dark edge’s 10th percentile directly. The sampler uses half-degree radial profiles with a detected gold dash and a pale, locally steady surround. It compares the darkest pixel in the 0–6 px band outside the nominal ring radius to the pale sample 11 px out. This measures a rendered dash boundary, including anti-aliasing. It selects qualifying profiles and does not measure continuous circumferential coverage.

| Viewport | Zoom | Qualifying profiles | Dark edge vs mist median | 10th percentile | Minimum | Gold vs mist median |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1920×1080 | Normal | 16 | 5.37:1 | 4.07:1 | 3.72:1 | 1.42:1 |
| 1920×1080 | One step in | 11 | 4.84:1 | 4.16:1 | 3.88:1 | 1.86:1 |
| 1280×720 | Normal | 21 | 4.67:1 | 3.83:1 | 3.52:1 | 1.79:1 |
| 1280×720 | One step in | 16 | 4.76:1 | 3.54:1 | 2.76:1 | 1.68:1 |

The 2.76:1 minimum at 1280×720 one step in is acceptable for this 1.5 px teaching aid. The 10th percentile remained at least 3.54:1 in each view, and the arc remained traceable through the visible dashes at native size. These ratios characterize the sampled boundary and do not certify every pixel or every stand.

## Gate matrix

| Gate | Command | Observed result |
| --- | --- | --- |
| File fence and whitespace | `git diff --name-status 6c36d7b3..f6b2481b`<br>`git diff --check 6c36d7b3..f6b2481b`<br>`git diff --name-status f6b2481b HEAD` | Exit 0. `M` for exactly `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css` and `Tools/MultiRackSitkaP1Lab/tests/theme/theme.test.mjs`. The whitespace check was silent. `INDEPENDENT-REVIEW.md` was the only addition between candidate and review start. |
| Release build | `DOTNET_CLI_HOME="$review_build" /home/jer/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj -c Release -p:P0CorePath="$review_p0" -p:UseArtifactsOutput=true -p:ArtifactsPath="$review_build/artifacts"` | Exit 0. `Build succeeded.` / `0 Warning(s)` / `0 Error(s)`. |
| Module graph | `/home/jer/.local/bin/node Tools/MultiRackSitkaP1Lab/build/2d-gate/module-graph.mjs` | Exit 0. `MODULE-GRAPH PASS: 33 modules, acyclic, all reachable from main.js, 1 module script tag`. |
| Theme suite | `'/mnt/c/Program Files/nodejs/node.exe' tests/theme/theme.test.mjs` from the Windows scratch mirror below | Exit 0. `PASS 27 checks`. Existing contrast, font, storage and layout assertions remain intact. The allowlist adds exactly two ring tokens, tested for absence from Ink, Spruce and the shared block, with baseline values asserted. Minimum asserted chrome text ratio remains 4.64:1. |
| Intro contract | `/home/jer/.local/bin/node Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs` | Exit 0. `INTRO-CONTRACT-SUMMARY checks=127 failed=0`. |
| Packet Edge driver | Windows Node invocation below, tag `packet`, at 1920×1080 and 1280×720 | Exit 0. `30 passed, 0 failed` at each size. |
| Supplemental Edge checks | Same invocation, tag `candidate`, with the scratch copy `edge-recheck.mjs`. Repeat with the pre-Slice assembly and tag `baseline`. | Exit 0. `49 passed, 0 failed` per candidate viewport, `21 passed, 0 failed` per baseline viewport. Mist & Ink, Ink, Charcoal and Spruce applied immediately and persisted after a full reload. I inspected all eight theme captures. At both candidate sizes, zero console errors or warnings, page exceptions, CSP messages, HTTP 4xx/5xx, or failed or canceled loads were recorded across intro, ring, theme changes and reloads. Edge reported version `158.0.0.0`. |
| Pre-Slice intro image comparison | `cmp -s "$review_evidence/candidate/candidate-intro-page$page-$size.png" "$review_evidence/baseline/baseline-intro-page$page-$size.png"` for pages `1 2 3` and sizes `1920x1080 1280x720` | All six exit 0. Baseline Release build also succeeded with zero warnings and errors. |

Commands used WSL Ubuntu as `jer`. Build and runtime output, saved-game data, tests, and screenshots were isolated outside the review worktree. The Windows scratch directory also holds the local screenshots, logs and supplemental driver.

```bash
review_build=/home/jer/.cache/ccf-ui-recheck-wREQzy
review_p0=/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UI-VisualFoundation-20261205/Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
review_evidence=/mnt/c/Users/hp/AppData/Local/Temp/opencode/ccf-ui-recheck.wREQzy
mkdir -p "$review_evidence/src/Ui" "$review_evidence/tests"
cp -r Tools/MultiRackSitkaP1Lab/src/Ui/multi "$review_evidence/src/Ui/"
cp -r Tools/MultiRackSitkaP1Lab/tests/theme "$review_evidence/tests/"
(cd "$review_evidence" && '/mnt/c/Program Files/nodejs/node.exe' tests/theme/theme.test.mjs)

# Start a loopback simulator for the candidate and copy its printed /multi URL into review_url.
review_host=$(mktemp -d "$review_build/host-candidate.XXXXXX")
mkdir "$review_host/fixtures" "$review_host/localdata"
cp Tools/MultiRackSitkaP1Lab/fixtures/derived/p1d-30m-sitka-adult-v1.sitkap1fx.json "$review_host/fixtures/"
XDG_DATA_HOME="$review_host/localdata" /home/jer/.dotnet/dotnet \
  "$review_build/artifacts/bin/SitkaP1.Ui/release/sitkap1-ui.dll" \
  "$review_host/fixtures" --multi-experiment=ma-1

# In another shell, run each driver at 1920 1080 and 1280 720.
review_script=/mnt/c/Users/hp/AppData/Local/Temp/opencode/ui-vf-repair/verify-repair.mjs
review_tag=packet
'/mnt/c/Program Files/nodejs/node.exe' "$(wslpath -w "$review_script")" \
  --url "$review_url" --out "$(wslpath -w "$review_evidence/$review_tag")" \
  --width "$review_width" --height "$review_height" --tag "$review_tag"
# Repeat with review_script="$review_evidence/edge-recheck.mjs" and review_tag=candidate.
# For baseline, build the archive of 5660315c with the same options and a separate output directory.
# The archive included the lab and its linked SimulationRandom.cs and SitkaGrowthModel.cs sources.
# Point the same scratch driver at that assembly's own isolated session and use review_tag=baseline.
```

## Residual risks

| Residual | Disposition |
| --- | --- |
| Zoom-scaled casing | Non-blocking. The blur is specified in SVG map units, so its apparent spread varies with zoom. The gold core retains its 1.5 px screen width. The sampled zoom step showed no visible offset duplicate or loss of the dash pattern. Further zoom levels were outside this check. |
| One stand and one edge tree | Non-blocking for the focused repair. The sample crosses both surfaces at both sizes. The inspector obscures part of the eastern arc, and the contrast sampler covers only exposed pale segments. Other stands, edge trees and backgrounds remain unmeasured. |
| Edge-only measurements | Non-blocking for the checked desktop sizes. The computed CSS values and PNGs came from Edge on Windows at device scale factor 1. Rasterization in other engines or at other scale factors remains unverified. |
| Brighter ring inside woodland | Non-blocking. In the inspected captures the ring is more visible across crowns, while the thin dashes remain visually distinct from the heavier numbered competitor callouts and selection marks. Woodland contrast was assessed visually. |

Dashboard publication was outside the review handoff and remains unverified.

INTEGRATION DECISION: APPROVE
