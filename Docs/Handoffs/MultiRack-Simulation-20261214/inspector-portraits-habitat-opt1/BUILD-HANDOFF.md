# Tree Inspector portraits build handoff

Builder qualification passed. Independent review and integration are pending.

| Item | Value |
| --- | --- |
| Branch | `feat/multi-2d-inspector-portraits-habitat-opt1-20261214` |
| Live integration base at preflight | `f14993fea328c8273a3661e77ee08e52f12b8c66` |
| Code and browser harness commit | `75dcc399211e3a5e6a1a21963eb59ad835789aba` |
| Repository context commit | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| Protected main at preflight | `bdeb6a324acaf4129c10fb0846faac8b64974360` |

## Implementation

- Version A uses revised clear-stem 3 for Crop and Habitat Option 1 for Sitka spruce, Sessile oak and European beech. The six approved SVGs keep `viewBox="0 0 112 132"` and the default aspect-preserving SVG fit. Inline integration removes the preview root width and height and prefixes local IDs and references. All six Standard woodland and Pruned lower stem SVG strings match the integration base byte for byte.
- The existing engine record priority remains Habitat over Crop over a recorded pruning lift over Standard woodland. A fresh SVG mount namespaces its IDs and references again. The frame and SVG are decorative, and a dead, felled or unsupported tree has no portrait element in the header.
- The Crop frame uses `#e4c384` with `#a58955aa`. Habitat uses `#3f9b54` with `#6fbf73`. Standard woodland and Pruned lower stem use the neutral frame. Card and frame radii are 12 px. The role and species line wraps at narrow widths so the full label fits beside the frame.
- Scope covers the portrait data, component, inspector CSS and two focused test files. The simulator, saves, `inspector.js`, toolchain, and Unity remain at the base.

## Builder gates

| Gate | Actual result |
| --- | --- |
| Release UI build with .NET SDK 8.0.133 | Exit 0, 0 warnings, 0 errors |
| Module graph with Linux Node 26.15.0 and default heap | 1 passed, 0 failed. 46 modules, acyclic, all reachable, 1 module script |
| Node portrait suite | 25 passed, 0 failed. Pins all 12 vectors and covers source and per-mount references, engine priority, guards, exact frame tokens and decorative attributes |
| Real `/multi` Chromium at 1920 × 1080 | 11 passed, 0 failed. 64 × 76 px frame, 12 px radii, zero header clipping or horizontal overflow in the measured cases, zero console, page or HTTP errors |
| Real `/multi` Chromium at 1280 × 720 | 11 passed, 0 failed. 56 × 66 px frame, 12 px radii, zero header clipping or horizontal overflow in the measured cases, zero console, page or HTTP errors |

The Node portrait command emitted Node 26 warnings for module type detection and for the unavailable browser storage API in plain Node. The browser checks used the actual server, embedded assets, engine responses and inspector in Chromium 156.0.8078.79 on Linux, driven by Playwright 1.65.2. The harness asserts that the 2.5D stand canvas is visible.

Each viewport started a fresh `--multi-experiment=ma-1-mixed` host with scratch saves and a fresh browser context. After the intro, **Just Show Me the Controls** exposed the startup stand. The harness dispatched Enter on the exact-ID field to select each tree and used the page controls for marking, felling and time advance. All cases ran in the synthetic mixed rack `MA-B`, initially 73 living trees. Sitka spruce `MA-B-001`, Sessile oak `MA-B-002` and European beech `MA-B-003` each went from a Crop designation through its removal to a Habitat designation. The mark types are mutually exclusive in the engine, so precedence for simultaneous role facts is covered in the Node suite.

The harness used Fell this tree, Work Plan approval and Execute to obtain `Felled` on `MA-B-004`. Advancing twice produced an engine-recorded `NaturalDead` tree, `MA-B-005`, in year 2. Each blank-state check selected a living Habitat tree, selected the felled or dead witness, then reselected the living tree. It checked the missing element and title position before verifying a fresh SVG namespace on return. Unsupported species were exercised in the Node suite. The harness shut down its own OS-assigned listeners and used separate scratch save directories.

External evidence in `Files/CCF/Verification/Tree-Inspector-Portraits-Habitat-Opt1-20261214/` contains 20 full-viewport PNGs, two check logs and `SHA256SUMS`. The build served UI assembly SHA-256 `78ea0d743dbcf54ac30eb92bc2e82f076e106e80ad6f83465a4f78bf43e63293`.

### Reproduce

Run from `Tools/MultiRackSitkaP1Lab`. Use the approved reference DLL and .NET 8.0.133 or 8.0.134 as selected by `global.json`. The focused browser harness uses an existing Playwright installation.

```sh
dotnet build src/Ui/SitkaP1.Ui.csproj -c Release
NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs
node tests/inspector-portraits/inspector-portraits.test.mjs

export PLAYWRIGHT_MODULE='<existing Playwright index.mjs path>'
export BROWSER="$(command -v chromium)"
portrait_evidence='<evidence directory>'
node tests/inspector-portraits/browser-check.mjs 1920x1080 "$portrait_evidence"
node tests/inspector-portraits/browser-check.mjs 1280x720 "$portrait_evidence"
```

### Reference and source audits

| File | SHA-256 before and after the builder gates |
| --- | --- |
| `crop-tree-portraits-preview.html` | `f42cafb22427bfc492dc6d7acc18c933c7c63743e000ee06cff26803d245b378` |
| `habitat-portraits-closeup-preview.html` | `54164ac3370f87a97f679d9cb63b906b49fa9f3646e7bab9bf6d1ad00c3c4855` |
| Pinned `SitkaLab.Core.dll` | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` |

The previously absent ignored `.p0ref` copy was installed read-only (`0444`) from the approved pin. All six approved input SVG hashes also matched the preflight hashes. The portrait test records those exact source pins.

## Routing provenance

The adjacent `routing-ledger.jsonl` records each route stage, evidence source, available IDs, and metadata gaps:

- **Coordinator (`53c9746a-bb05-4b91-838c-6a78c9360af4`):** Owner dispatch requested `codex/gpt-6.2-sol` at `medium` effort. T3 recorded actual execution of `gpt-6.3-astra` for preflight and worktree bootstrap (`ordinal:7`), followed by `gpt-6.2-sol` for builder dispatch (`ordinal:8`) and reviewer dispatch (`ordinal:9`) on the same thread. Coordinator effort is `medium` across these runs per the dispatch packet; T3 run records do not expose separate `selected.effort`, `resolved`, or `executed.effort` fields.
- **Builder (`thread:delegated-task:command%3Amcp%3A7d3e08cf-2053-4f6a-b6eb-10b7e2841f24%3Adelegate-task%3A2f17f2c6-c966-43b9-be87-ff4adac7382b`, run `ordinal:1`):** Requested, selected, resolved, and executed as `codex/gpt-6.2-sol` with `high` reasoning effort. T3 reported executed `gpt-6.2-sol` and the builder Codex runtime (`codexSessionId: 01a2758e-5e3e-7463-8f23-f0c2ee4a3213`) attested `high` effort (T3 `recentRuns` does not emit a separate executed-effort field).
- **Independent Reviewer (`mcp:launch:1e199b2c4b9c3a2e6380342b53dcaa0e8752a432df6304ee5a416b2374a96d38`, run `run:thread:mcp%3Alaunch%3A1e199b2c4b9c3a2e6380342b53dcaa0e8752a432df6304ee5a416b2374a96d38:ordinal:1`):** Launched on a distinct fresh worktree/thread (`review/multi-2d-inspector-portraits-habitat-opt1-20261214`). Requested `antigravity/gemini-4-neon` at `high` effort; coordinator `t3_thread_launch` input selected `antigravity/gemini-4-neon` with `thought_level: "high"` and T3 launch output resolved `antigravity/gemini-4-neon` with `[{"id":"thought_level","value":"high"}]`; active Antigravity runtime attested `gemini-4-neon` with `Gemini 4 Neon (High)` (conversation `eb95ef1e-f21c-4155-9098-8dcbbe3d461b`). Metadata gap: T3 `t3_thread_read` omits `executedModel` and effort while the reviewer run is still in progress. Independent review results and verbatim `INTEGRATION DECISION: APPROVED` are published in `INTEGRATION-DECISION.md` with reviewer evidence archived separately under `Files/CCF/Verification/Tree-Inspector-Portraits-Habitat-Opt1-20261214-Review/`.

Unity, broad simulator suites, owner playtest, dashboard synchronization, and G4 integration/merge into `integration/2d-sim` remain outside this feature/review verification.
