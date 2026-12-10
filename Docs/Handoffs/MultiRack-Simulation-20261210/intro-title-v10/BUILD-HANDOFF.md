# Build handoff: Opening Title Screen v10 (softer glow, smaller title, more painted detail)

Status: **built, pushed, not merged.** Ready for an independent review and then single-integrator combine.

| | |
|---|---|
| Feature branch | `feat/multi-2d-intro-title-v10-detail-v1` |
| Base | `origin/integration/2d-sim` at `2f75a026063da98b36fe35d12dcec6de64944125` (the combined option-3 title screen) |
| `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360`, not touched |
| `.p0ref` | `SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, copied from an existing worktree; `build-p0-core-ref.sh` was not run |
| Builder | Claude Opus 5.5. The builder also did the worktree setup and gate runs in the same session. |

## What changed for the player

Only the opening title screen (page 0) changes. It shows the same painting, composition, words, layout and behaviour
as before, with three changes the owner asked for and then approved on 2026-12-10:

1. **Softer sun glow.** The bright sunlit haze in the upper left is about half as strong. A soft hint of morning
   light stays behind the pines.
2. **Smaller title.** "Continuous / Cover" is about 10% smaller: 8.64cqw, down from 9.6cqw. "THE", "FORESTER" and
   their gold rules follow its narrower width. The lockup keeps its anchor at left 5.2cqw and bottom 12cqw, so it
   shrinks toward the lower left.
3. **More painted detail.** The painting is the same scene re-rendered at 4800×2700 (was 3200×1800). It is then
   finished with finer brush sizes (5 / 11 px; was 7 / 16 px at 3200). At the 2560×1440 runtime size, pine needles,
   Sitka spires, ferns, bark and grass are noticeably crisper, and it still reads as a painting. The broadleaf crowns
   gain less, because their loose shape comes from the tree models.

Pages 1–3, the buttons, Escape behaviour and the Starting Menu hand-off are unchanged.

## Files changed

| File | Change |
|---|---|
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/art/ccf-intro-page-0-title-2560x1440.webp` | v10 painting (below) |
| `Tools/MultiRackSitkaP1Lab/src/Ui/multi/intro/intro.css` | `.pv .title0 .t-main` font-size 9.6cqw → 8.64cqw, plus a comment |
| `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/check-intro-contract.mjs` | page 0 art pin (bytes and SHA-256); t-main rule string |
| `Tools/MultiRackSitkaP1Lab/tests/intro-three-page/run-intro-three-page.mjs` | page 0 served-bytes pin; t-main and lockup size bounds |
| `Docs/Handoffs/MultiRack-Simulation-20261210/intro-title-v10/BUILD-HANDOFF.md` | this document |

No other runtime code, markup, routes or tests changed.

### Page 0 art

| File | Bytes | KiB | SHA-256 |
|---|---|---|---|
| `ccf-intro-page-0-title-2560x1440.webp` (v10, this branch) | 689346 | 673.2 | `cba3eb764eba3b9b2874ff83e7b8d999c7060992d062de1e35e8987972591b94` |
| `ccf-intro-page-0-title-2560x1440.webp` (v8, base) | 596974 | 583.0 | `6b282d90bb96da4b82d29b1b3eeb4354f70bec7810ce29dc33b0b48cfd43c2c9` |

The file is still 2560×1440 WebP, within the 300–800 KB per-page budget.

Provenance: the page 0 C3 art workshop on the Files drive, `CCF-Intro-Page0-C3-Workshop-20261209` (outside Git, like
the earlier page 0 art):

- Scene: `tools/title_scene_c3_v8.py`, a frozen copy of the owner-kept v8 scene, so the composition is identical.
- Render: Blender Cycles at 4800×2700 into `renders/v8hd`.
- Finishing: `tools/finish_c3_hd.sh` with the sunlit-mist veil at 0.40 (was 0.72) and Kuwahara brushes 5 / 11 px,
  output in `renders/v8hd_b`.

The read-only artwork handoff folder was not modified.

### Size checks

At 8.64cqw the two-line main title is 15.55cqw tall and the whole lockup about 22.8cqw. The browser check now requires
the main title to be 1.9–2.1 × (8.64cqw × 0.9) and the lockup 21–24cqw. The old size (17.28 / 24.5cqw) falls outside
both bounds.

That was confirmed by a mutation run: the CSS was set back to 9.6cqw and rebuilt, and the browser test failed exactly
that check at both viewports (1920×1080: main 331.75 px, lockup 471.1 px). The CSS was then restored and rebuilt, and
the full browser test re-run green.

## Gates (run on this branch)

Toolchain: `/usr/bin/dotnet` (SDK 8.0.133), Node with `NODE_OPTIONS=--no-warnings`, and Playwright Chromium 1223 via
`CHROME`.

| Gate | Result |
|---|---|
| `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` | 0 warnings, 0 errors |
| `build/2d-gate/module-graph.mjs` | PASS, 41 modules, acyclic |
| `tests/intro-three-page/check-intro-contract.mjs` | 142 checks, 0 failed |
| `tests/intro-three-page/run-intro-three-page.mjs` | PASS, viewports=2, pages=4, 188 checks |
| `tests/intro-three-page/run-intro-race.mjs` | PASS, 15 checks |
| `tests/theme/theme.test.mjs` | PASS, 27 checks |
| `tests/view25d-slice/test-intro-opening-helper.mjs` | PASS, 9 assertions |
| Mutation: t-main back at 9.6cqw | browser size check FAILS at both viewports (expected), then restored |

Evidence, including logs and page screenshots at both viewports, is in
`/media/jer/Files/CCF/Media/CCF-Intro-Page0-C3-Workshop-20261209/gate-evidence-v10/`.

The full 2D suites were not run. The change is limited to one image, one CSS value and the intro tests that pin them.

## Not verified

- Visual sign-off covers the 1920×1080 preview. The 1280×720 viewport was checked by the browser test and screenshot only.
- No Unity work is involved. Unity was not run.

## Next step

An independent review of this branch, then the single-integrator combine onto `integration/2d-sim`. No PR, tag, force-push or rebase.
