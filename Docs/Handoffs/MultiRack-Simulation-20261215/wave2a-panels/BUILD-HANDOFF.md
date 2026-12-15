# Wave 2A screen-only build handoff

The implementation is ready for independent review on `feat/multi-2d-wave2a-panels-rack-extend-review-20261215`. The handoff commit changes only this document and its routing ledger. Review the published tip against the base below. Integration and owner playtesting remain pending.

| Reference | Commit |
| --- | --- |
| Canonical context | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Clean feature base and remote integration/2d-sim | `0768512ecad84572b2e5d1f09b0e2c9224da51dc` |
| Tested source and tests | `ab1ca9b7fdd22cc8740058e3eac8558524867fdc` |
| Protected remote main | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

## Implementation choices

- Rack uses the same active rack as Q/E and the map. The two candidate switches share per-rack session state with Overlays. G keeps its single-list cycle. The targeted candidate-cycling s1 assertion now exercises both independent switches from all four states. Its former exclusivity requirement conflicted with Wave 2A.
- Extend occupies its own pane. The existing panel module keeps the registered route and tutorial entry point. The first read supplies all verdicts and cards. Each nonempty selection gets its own server preview, including on Preview again. The existing API command runner sends its fence, preview key, source and selected IDs. The older all-target command export remains unwired in the protected commands module.
- Leaving Extend clears the selection and restores ordinary halos. Dismiss returns to Rack. Accept opens Work Plan after the command succeeds. Target cards scroll within the inspector while the totals and actions stay visible. The overlay uses the renderer's existing dashed ring and cross geometries with the preview materials.
- The latest recorded thinning on each rack supplies the before and post-cut values, removal count and quadratic mean DBH baseline. The SVG adds available annual observations and the current reading. The diameter tile compares current and before-cut quadratic means. Crown space is the current complement of geometric cover. No historic canopy opening is inferred. Missing data and unclassified moisture are distinguished. The detailed History drawer remains separate.

## Reproduction and evidence

Run from `Tools/MultiRackSitkaP1Lab` with .NET SDK 8.0.133, Linux Node v26.15.0 and Chromium 156.0.8078.79. Set `EVIDENCE` to an external evidence directory. The durable verification directory is identified by `MultiRack-Simulation-20261215/wave2a-panels`. The coordinator owns its external routing ledger. All builder outputs below are separate.

```sh
export NODE_OPTIONS=--no-warnings
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/wave1-controls-colours-workplan/controls.test.mjs
node tests/candidate-cycling/candidate-cycling.test.mjs
node tests/time-safety-shortcuts/time-safety-shortcuts.test.mjs
node tests/wave2a-panels/panels.test.mjs
CCF_ANGLE=gl node tests/wave2a-panels/drive-wave2a.mjs "$EVIDENCE/builder-final" 1280x720 1920x1080
git diff --check 0768512ecad84572b2e5d1f09b0e2c9224da51dc HEAD
git diff --name-only 0768512ecad84572b2e5d1f09b0e2c9224da51dc HEAD
git ls-files '.p0ref/*'
sha256sum .p0ref/SitkaLab.Core.dll
```

| Gate | Final result | Output |
| --- | --- | --- |
| Release build | 0 warnings, 0 errors | builder-build.log |
| Module graph | 46 reachable modules, acyclic, one module script | builder-graph.log |
| Wave 1 controls | 4 passed, 0 failed | builder-controls.log |
| Candidate cycling | 81 passed, 0 failed | builder-candidate-cycling.log |
| Time safety and shortcuts | 60 passed, 0 failed | builder-time-safety-shortcuts.log |
| Wave 2A | 6 passed, 0 failed | builder-panels.log |
| Chromium 1280 × 720 | 12 passed, 0 failed, 320 px inspector | builder-final.log |
| Chromium 1920 × 1080 | 12 passed, 0 failed, 380 px inspector | builder-final.log |
| Committed scope | 6 UI files and 3 tests, plus 2 handoff files at publication | builder-scope-code.log and builder-scope-final.log |

The reference is ignored and untracked. Its SHA-256 remained `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. No protected file changed. No unrelated worktree changes were present.

## Browser observations

Both runs used a fresh fixture, browser profile and ephemeral loopback server. Both servers stopped cleanly on SIGINT with empty stderr. The two events files in `builder-final` contain empty arrays. Five tabs fit one row at both widths with zero page overflow. The driver checked Q/E wrap, the selector, the rack border, live metrics and the exact candidate identities on the map. It captured Rack and Extend for two and five racks and Results after two annual advances at each size.

| Scenario | Crop | Habitat | Removals |
| --- | ---: | ---: | ---: |
| Scenario 1 Replica, one selected target | 1 | 1 | 2 |
| Replica, no selected target | 0 | 0 | 0 |
| Five-rack Woodland Builder, four selected | 3 | 3 | 8 |
| Five-rack Woodland Builder, three selected | 2 | 2 | 6 |

Each subtotal and drawn proposal identity matched the selected payload. The test confirmed the key, fence and selected IDs on Accept, preservation of manual marks, the exact new marks and six pending Fells. Approval stayed empty and neither the event count nor year changed. The driver exercised both leaving and dismissing Extend. The plug-in unit check covered the gold and green dashes and orange crosses.

After a real two-stem cut and two advances, the replica's before, post-cut, annual and current basal areas were 51.069662912408155, 50.40661995379159, 52.736030887392204 and 55.10871625358565 m²/ha. Both viewports matched all raw SVG points, the +0.96 cm gain, removal count, current opening and the no-cut state. Neither Results DOM contained the executed-work list or tree serial codes in these runs.

Earlier development runs caught a missing tutorial import, an active Controls lesson that gated Extend and a start-menu timing issue. The entry point was restored and the driver now enters free play after readiness. A slow software-rendered attempt was stopped and its server shut down. Final browser evidence uses GL. Browser coverage is limited to the two- and five-rack free-play cases above. Three through eight racks were exercised by selection unit tests. The full guided lesson, other browser engines, Unity, dashboard synchronization and wider suites were outside this verification.

## Routing receipts

The external coordinator ledger records `MultiRack-Simulation-20261215.wave2a-panels.coordination` and `MultiRack-Simulation-20261215.wave2a-panels.screen-only-builder`. T3 thread reads confirmed the distinct parent and child IDs. The builder's live runtime identifies model and effort. A completed-run executedModel field is UNKNOWN during this turn. The companion JSONL records the same observations.

| Role | Requested model / effort | Selected model / effort | Resolved model / effort | Executed model / effort |
| --- | --- | --- | --- | --- |
| Coordinator | gpt-6.2-sol / medium | gpt-6.2-sol / medium | gpt-6.2-sol / medium | gpt-6.2-sol / medium |
| Builder | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high |
| Independent reviewer, planned | gemini-4-neon / high | UNKNOWN / UNKNOWN | UNKNOWN / UNKNOWN | UNKNOWN / UNKNOWN |

- Coordinator thread `3183b500-73dd-413d-99cd-bdf9df600745`
- Builder thread `thread:delegated-task:command%3Amcp%3A0eeb5653-8bf0-42e7-91b1-fd58242105f1%3Adelegate-task%3Awave2a-screen-only-builder-2026-12-15T110750.977524-0000`
- Reviewer thread `UNKNOWN`. Fresh Gemini 4 Neon High is planned. Medium is the authorized fallback. No launch or review verdict is claimed.

## Final routing observations

The T3 host confirmed the completed builder route and the two independent reviewer routes after the builder handoff. The High review ended for lack of memory before issuing a verdict. The authorized Medium fallback published `INTEGRATION DECISION: APPROVED` for feature HEAD `08c35da4bfe4612efc5580dd70c3ac21faecae4f` in review commit `4a6a58c143f976767305a3afdb86717c1aa601cf`. Both review attempts used fresh worktrees.

| Role | Requested | Selected | Resolved | Executed |
| --- | --- | --- | --- | --- |
| Builder | `gpt-6.3-astra` / high | `gpt-6.3-astra` / high | `gpt-6.3-astra` / high | `gpt-6.3-astra` / high |
| Independent review high | `gemini-4-neon` / high | `gemini-4-neon` / high | `gemini-4-neon` / high | `gemini-4-neon` / high |
| Independent review medium | `gemini-4-neon` / medium | `gemini-4-neon` / medium | `gemini-4-neon` / medium | `gemini-4-neon` / medium |

- Builder T3 thread `thread:delegated-task:command%3Amcp%3A0eeb5653-8bf0-42e7-91b1-fd58242105f1%3Adelegate-task%3Awave2a-screen-only-builder-2026-12-15T110750.977524-0000`
- Independent review high T3 thread `thread:delegated-task:command%3Amcp%3A0eeb5653-8bf0-42e7-91b1-fd58242105f1%3Adelegate-task%3Awave2a-screen-only-review-2026-12-15T112725.313281-0000`
- Independent review medium T3 thread `thread:delegated-task:command%3Amcp%3A0eeb5653-8bf0-42e7-91b1-fd58242105f1%3Adelegate-task%3Awave2a-screen-only-review-medium-2026-12-15T114319.267072-0000`
- The approved reviewer also reported its provider runtime thread as `bdf50396-bee9-44d8-a1d4-458b94b85565`.
