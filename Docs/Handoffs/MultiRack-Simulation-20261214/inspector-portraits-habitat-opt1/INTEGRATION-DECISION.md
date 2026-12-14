# Independent Review & Integration Decision — Tree Inspector Portraits (Habitat Option 1 & Revised Crop Tree)

```text
INTEGRATION DECISION
Status: APPROVED
Gate: G2 ACCEPTANCE, G3 MEASUREMENT INTEGRITY (independent feature-branch review of Tree Inspector portraits; G4 integration/merge into integration/2d-sim remains pending per owner stop-before-merge instruction)
Reviewed branch: feat/multi-2d-inspector-portraits-habitat-opt1-20261214
Reviewed HEAD: 7c3e9c6ba4577b96613763681d05ed12b095df43
Context commit: 9d69b0eaee81f1d222ff6c139ecb2ab885afde1d
Reasons:
- Exact 6 intended SVG replacements (revised clear-stem Crop Tree and Habitat Tree Option 1 across Sitka spruce, Sessile oak, and European beech) match the approved source SVGs byte-for-byte after only the required inline-sizing removal and deterministic local ID/reference prefixing.
- All 6 existing Standard woodland and Pruned lower stem Version A SVGs match integration base f14993fea328c8273a3661e77ee08e52f12b8c66 byte-for-byte.
- SVG ID hygiene and per-mount namespacing are verified: 69 globally unique source IDs across all 12 vectors, zero unresolved fragment references, zero external hrefs, zero CSP-disallowed inline style/script constructs, and disjoint ccf-portrait-<n>- IDs on repeated DOM mounts.
- Accessibility, Crop muted gold accent (#e4c384 / #a58955aa), Habitat calm emerald accent (#3f9b54 / #6fbf73), neutral default frame, 12 px card/frame radii, responsive 64x76 / 56x66 slots, #insp-role wrapping, engine-driven priority (Habitat > Crop > pruned > woodland), and clean omission guards for dead/felled/unsupported/unknown-species trees all pass code audit, unit tests, and live browser checks.
- Strict file fence is clean (5 in-scope code/test files + 2 handoff files; inspector.js, simulator Core, saves, Unity, and all protected paths untouched), git diff --check is clean, privacy/host-path audit is clean, protected origin/main (bdeb6a324acaf4129c10fb0846faac8b64974360), pinned SitkaLab.Core.dll (9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3), and offline preview/artwork sources remain unchanged.
- All required independent reproduction gates passed cleanly: Release UI build (.NET 8.0.133, 0 warnings, 0 errors), module-graph.mjs (default Node heap, 46 acyclic modules, 1 module script), portrait unit suite (25 passed, 0 failed), and live /multi headless Chromium checks at both 1920x1080 (11 passed, 0 failed) and 1280x720 (11 passed, 0 failed) with visual inspection of captured PNGs.
Required fixes / remaining gates:
- None for feature-branch portrait acceptance.
- Remaining downstream gates outside this review: G4 integration/merge into integration/2d-sim when authorised by owner/coordinator, dashboard synchronization if applicable, and any later milestone-level Unity/broad simulator qualification (explicitly skipped for this bounded 2D portrait packet).
Integration target: integration/2d-sim (verified live tip f14993fea328c8273a3661e77ee08e52f12b8c66; not merged by reviewer)
Integrated HEAD: <pending integration>
Post-integration verification:
- Re-confirm Release UI build, module-graph.mjs, and targeted portrait checks after any future integration merge into integration/2d-sim.
```

## Review Scope & Starting State

| Item | Verified Value |
| --- | --- |
| Review branch (docs-only) | `review/multi-2d-inspector-portraits-habitat-opt1-20261214` |
| Reviewed feature branch | `feat/multi-2d-inspector-portraits-habitat-opt1-20261214` |
| Reviewed feature HEAD | `7c3e9c6ba4577b96613763681d05ed12b095df43` (code commit `75dcc399211e3a5e6a1a21963eb59ad835789aba`, handoff commit `7c3e9c6ba4577b96613763681d05ed12b095df43`) |
| Integration base (`origin/integration/2d-sim`) | `f14993fea328c8273a3661e77ee08e52f12b8c66` (verified ancestor of reviewed feature HEAD) |
| Protected `origin/main` | `bdeb6a324acaf4129c10fb0846faac8b64974360` (verified untouched on remote) |
| Repository context commit | `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d` |
| External reviewer evidence archive | `Files/CCF/Verification/Tree-Inspector-Portraits-Habitat-Opt1-20261214-Review/` (20 full-viewport PNGs, 2 logs, `SHA256SUMS`; builder evidence untouched) |

## Change Fence & Integrity Audits

- **Feature diff (`git diff --name-only f14993fea328c8273a3661e77ee08e52f12b8c66..7c3e9c6ba4577b96613763681d05ed12b095df43`):**
  1. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/multi.css`
  2. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/tree-illustrations.js`
  3. `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/tree-portrait.js`
  4. `Tools/MultiRackSitkaP1Lab/tests/inspector-portraits/browser-check.mjs`
  5. `Tools/MultiRackSitkaP1Lab/tests/inspector-portraits/inspector-portraits.test.mjs`
  6. `Docs/Handoffs/MultiRack-Simulation-20261214/inspector-portraits-habitat-opt1/BUILD-HANDOFF.md`
  7. `Docs/Handoffs/MultiRack-Simulation-20261214/inspector-portraits-habitat-opt1/routing-ledger.jsonl`
- **Do-not-touch fence:** `inspector.js`, `map/view25d/**`, `tutorial/**`, `dialogs/**`, `multi.html`, `main.js`, `store.js`, `src/Core/**`, `tests/Core.Tests/**`, `src/Ui/wwwroot/**`, `SitkaP1.Ui.csproj`, `MultiRoutes.cs`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**`, `2D_Simulator_Strategic_Roadmap.md`, `.p0ref`, and `origin/main` have zero tracked changes.
- **Whitespace / patch hygiene:** `git diff --check` returned exit 0 with zero findings.
- **Privacy / host-path audit:** Scanned full feature diff and commit metadata for personal names, host usernames, and local filesystem paths; zero hits.

### Vector, Preview & Binary Pin Verification

All hashes below matched both before and after reviewer verification runs:

| Artifact | Verified SHA-256 | Result |
| --- | --- | --- |
| `crop-tree-portraits-preview.html` (read-only offline source) | `f42cafb22427bfc492dc6d7acc18c933c7c63743e000ee06cff26803d245b378` | Untouched |
| `habitat-portraits-closeup-preview.html` (read-only offline source) | `54164ac3370f87a97f679d9cb63b906b49fa9f3646e7bab9bf6d1ad00c3c4855` | Untouched |
| `crop-sitka-spruce.svg` | `5b371c0729442fcf545eb988dbd0f13bfe83cddeb3a1eb86880224ff3a9e7328` | Exact transform match |
| `crop-sessile-oak.svg` | `8d4b95199a0ef993bc4cb643f85410077a76b86de5477adfa6aa606883ac9afa` | Exact transform match |
| `crop-european-beech.svg` | `96ded1b8f2f8c750e3418eb42b95a89e430eda8b443556dbc450c1dca00bb81c` | Exact transform match |
| `habitat-1-sitka-spruce.svg` | `087bb0122585bbe44a8d62674393a41032421bb96a16258c07f73a28cd51fe67` | Exact transform match |
| `habitat-1-sessile-oak.svg` | `710b79c5604a861948d030c2b3108a1611e99e774e527f718e0cc8bcf804ce7b` | Exact transform match |
| `habitat-1-european-beech.svg` | `0f1653a4f5ccdbaf31f98d86a15d4e73266de27bce00fccbf460f6cea86343ad` | Exact transform match |
| Base `sitka-spruce` `woodland` / `pruned` | `ca493743360c66b6ad7e304b964ccb148a568e3242fa4688fa71709b64a5d156` / `5718f8cd0d9bdfc7b4ebed560bb6df43bd3f8ea0539359c7e0241bdb17912739` | Byte-identical to base |
| Base `sessile-oak` `woodland` / `pruned` | `91ea1a530dbbce0a8c1bbbc3667406aeb6e7ee61430b6908d01526f579b17842` / `8b819cf41b0ec21b89ef2371a81b264a425f134b43df2c47d2d8c7d9985225a3` | Byte-identical to base |
| Base `beech` `woodland` / `pruned` | `b432fca95e2cfdd97d7942f2d08b3435fb771691cd4e3c71b9f1feb47c7b30c1` / `3437921931ac0e16a571c6f125881ad475920eb14daca0a94205870e75a1a8be` | Byte-identical to base |
| Pinned `.p0ref/SitkaLab.Core.dll` (installed `0444` read-only in ignored `.p0ref/`) | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` | Verified untouched |

## Code, Accessibility, Layout & Harness Audit

- **SVG IDs & References (`tree-illustrations.js`, `tree-portrait.js`):** Independent static audit confirmed 69 globally unique source IDs across all 12 SVGs, zero `xlink:` attributes, zero single-quoted or quoted `url(...)` edge cases, zero inline `style=`/`<style>`/`<script>`/event handlers, and zero unresolved fragment references. `svgForRender()` prefixes every `id`, `href="#..."`, `url(#...)`, and `aria-labelledby` token with a monotonic `ccf-portrait-<n>-` namespace per mount so repeated instances or state switches never collide in the document.
- **Accessibility & Guards (`tree-portrait.js`):** Both `#insp-portrait` and the mounted `<svg>` carry `aria-hidden="true"`, and `<svg>` carries `focusable="false"`. Priority order remains `habitat` > `crop` > `pruned` > `woodland` derived strictly from engine records. Dead (`!tree.isLiving`), felled (`item.status === 'Felled'`), unsupported species, and unloaded/empty ecology maps remove `#insp-portrait` from the DOM so `.ref-id` sits flush left with no empty slot or stale SVG.
- **Styling & Layout (`multi.css`):** Matches approved muted gold Crop tokens (`border-color: #e4c384; outline: 1px solid #a58955aa; outline-offset: -2px`), calm emerald Habitat tokens (`border-color: #3f9b54; outline: 1px solid #6fbf73; outline-offset: -2px`), neutral default border (`var(--edge)`), `12px` radius on `#tree-panel .ref-card` and `#tree-panel .tree-portrait`, `64px × 76px` desktop and `56px × 66px` laptop slots (`@media (min-width: 1024px) and (max-height: 820px)`), and `#tree-panel .ref-id #insp-role` wrapping (`white-space: normal; overflow-wrap: anywhere`) to prevent horizontal overflow at narrow widths.
- **Harness Scrutiny (`inspector-portraits.test.mjs`, `browser-check.mjs`):** Audited prior to execution. Unit tests verify all 12 vector hashes, ID uniqueness/resolution, CSP hygiene, CSS tokens, priority order, guards, decorative attributes, and disjoint per-mount IDs without mutating repo files. Browser harness launches the built `Release` `/multi` server with isolated temp `XDG_DATA_HOME`, rejects reserved ports (`5187`, `33767`, `43649`, `46593`), drives real UI flows on `ma-1-mixed` (`MA-B`), verifies computed colors/sizes/radii/overflow/SVG DOM IDs/refs, exercises real engine `Felled` and `NaturalDead` transitions and remount ID uniqueness, stops its ephemeral server on `SIGTERM`, and deletes its temp scratch directory.

## Independent Reviewer Gate Results

| Gate | Command / Environment | Actual Result |
| --- | --- | --- |
| Release UI build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (`.NET SDK 8.0.133` via `global.json`) | Exit 0, **0 Warning(s), 0 Error(s)** (built `sitkap1-ui.dll` SHA-256 `304c363fa6a107e9863f0f45d72459633ce20991d06d8e1dc9826bd6cd7a083e`) |
| Module graph | `NODE_OPTIONS=--no-warnings node build/2d-gate/module-graph.mjs` (Linux Node `v26.15.0`, default heap) | **1 passed, 0 failed** — `46` modules, acyclic, all reachable from `main.js`, `1` module script tag |
| Portrait unit suite | `node tests/inspector-portraits/inspector-portraits.test.mjs` (Linux Node `v26.15.0`) | **25 passed, 0 failed** |
| Real `/multi` Chromium `1920x1080` | `browser-check.mjs 1920x1080` (Chromium `156.0.8078.79`, Playwright `1.65.2`) | **11 passed, 0 failed** (0 console, 0 page, 0 HTTP errors; `64 × 76` frame, `12px` radii, 0 overflow) |
| Real `/multi` Chromium `1280x720` | `browser-check.mjs 1280x720` (Chromium `156.0.8078.79`, Playwright `1.65.2`) | **11 passed, 0 failed** (0 console, 0 page, 0 HTTP errors; `56 × 66` frame, `12px` radii, 0 overflow) |
| Visual screenshot inspection | Direct inspection of reviewer PNGs across all 6 new portraits + `Felled` & `NaturalDead` states | Clean Botanical Ink & Wash rendering, crisp muted gold/emerald frames, readable wrapped labels, zero clipping, clean blank-state alignment |
| Server cleanup & port safety | Post-run process and listener check | Zero leftover `sitkap1-ui.dll` processes; protected ports `33767`, `43649`, `46593` untouched |

Explicitly skipped per owner dispatch: `Core.Tests`, `Phase1Save.Tests`, `selftest.sh`, full `2d-gate.sh`, `pack-trees.py`, and Unity.

## Routing Provenance & Metadata Gap Audit

| Role / Phase | Provider | Thread ID | Run ID | Requested | Selected | Resolved | Executed | Evidence & Metadata Gaps |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Coordinator — preflight & worktree bootstrap | `codex` | `53c9746a-bb05-4b91-838c-6a78c9360af4` | `run:thread:53c9746a-bb05-4b91-838c-6a78c9360af4:ordinal:7` | `gpt-6.2-sol` / `medium` | `gpt-6.3-astra` / `null` | `null` / `null` | `gpt-6.3-astra` / `medium` | Requested per owner dispatch; executed model from T3 `executedModel`; effort attested in coordinator dispatch packet (gap: T3 run record does not expose `selected.effort`, `resolved`, or `executed.effort`). |
| Coordinator — builder dispatch | `codex` | `53c9746a-bb05-4b91-838c-6a78c9360af4` | `run:thread:53c9746a-bb05-4b91-838c-6a78c9360af4:ordinal:8` | `gpt-6.2-sol` / `medium` | `gpt-6.2-sol` / `null` | `null` / `null` | `gpt-6.2-sol` / `medium` | Requested per owner dispatch; executed model from T3 `executedModel`; effort attested in coordinator continuation/dispatch packet (same T3 run-record effort/resolved gap). |
| Builder — implementation & verification | `codex` | `thread:delegated-task:command%3Amcp%3A7d3e08cf-2053-4f6a-b6eb-10b7e2841f24%3Adelegate-task%3A2f17f2c6-c966-43b9-be87-ff4adac7382b` | `run:thread:thread%3Adelegated-task%3Acommand%253Amcp%253A7d3e08cf-2053-4f6a-b6eb-10b7e2841f24%253Adelegate-task%253A2f17f2c6-c966-43b9-be87-ff4adac7382b:ordinal:1` | `gpt-6.2-sol` / `high` | `gpt-6.2-sol` / `high` | `gpt-6.2-sol` / `high` | `gpt-6.2-sol` / `high` | T3 delegate input/output and `executedModel` confirm `gpt-6.2-sol`; builder Codex runtime (`codexSessionId: 01a2758e-5e3e-7463-8f23-f0c2ee4a3213`) attested `high` effort (gap: T3 `recentRuns` does not carry a separate executed-effort field). |
| Coordinator — reviewer dispatch | `codex` | `53c9746a-bb05-4b91-838c-6a78c9360af4` | `run:thread:53c9746a-bb05-4b91-838c-6a78c9360af4:ordinal:9` | `gpt-6.2-sol` / `medium` | `gpt-6.2-sol` / `null` | `null` / `null` | `gpt-6.2-sol` / `medium` | Verified from T3 `recentRuns` (`model: gpt-6.2-sol`, `executedModel: gpt-6.2-sol`); effort attested in dispatch packet (gap: T3 run record omits effort/resolved fields). |
| Reviewer — independent review | `antigravity` | `mcp:launch:1e199b2c4b9c3a2e6380342b53dcaa0e8752a432df6304ee5a416b2374a96d38` | `run:thread:mcp%3Alaunch%3A1e199b2c4b9c3a2e6380342b53dcaa0e8752a432df6304ee5a416b2374a96d38:ordinal:1` | `gemini-4-neon` / `high` | `gemini-4-neon` / `high` | `gemini-4-neon` / `high` | `gemini-4-neon` / `high` | Requested per owner/coordinator dispatch; selected/resolved confirmed by coordinator `t3_thread_launch` input & output (`instanceId: antigravity`, `model: gemini-4-neon`, `options: [{"id":"thought_level","value":"high"}]`); executed model/effort attested by active Antigravity harness runtime (`gemini-4-neon`, `Gemini 4 Neon (High)`, conversation `eb95ef1e-f21c-4155-9098-8dcbbe3d461b`). Metadata gap: T3 `t3_thread_read` omits `executedModel` and effort on an in-progress run prior to completion. |
