# Playtest UI Controls — Independent Delta Re-review (R3)

**APPROVED**

G2 delta review of candidate `edc57d922942c982fc692dfcbdccddd5c35a1c23` against `33a82d9e08592741e212eb2b21b496999dae0491`. The sole R2 blocker was raw batch-prune exclusion codes in visible text. No new blocking defect was found in the delta.

## Delta evidence

- **Batch-prune wording — PASS.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js:220` maps `PruneIntervalTooShort` to `pruned too recently`. Lines 224–226 use `Object.hasOwn` to accept only mapped codes and return `another reason` for unknown codes, including inherited property names. Lines 274–276 route the displayed count and wording through the formatter and put the raw codes in `data-excluded-codes`. Lines 256–259 clear the summary and remove the attribute when the quote is unavailable.
- **In-process probe — PASS.** Windows Node executed the candidate formatter and `renderBatchPrune` in a VM with stubbed DOM methods. `PruneIntervalTooShort`, `SomeFutureCode`, `toString`, and `__proto__` produced `Left out: 1 pruned too recently · 2 another reason · 1 another reason · 1 another reason.` The diagnostic attribute retained the four codes. An empty quote showed `No Crop Tree is left out.` and set the attribute to an empty string. A failed quote cleared both the text and the attribute.
- **Delta fence — PASS.** `git diff --name-status 33a82d9e..edc57d92` lists only `Tools/MultiRackSitkaP1Lab/src/Ui/multi/panels/work-plan.js` and `Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/HANDOFF-IMPLEMENTATION.md`. The quote request and lock checks (lines 228–255), server eligibility count (line 267), blocked-state copy and queue-button rule (lines 277–280) are unchanged. The diff leaves the R2 threshold, Tutorial Step 11, quick-release drag, and alert, announcement, lock and live-region paths outside this change. `git diff --check 33a82d9e..edc57d92` passed.

## Observed gates

- **Release build — PASS.** `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` using SDK 8.0.134 reported 0 warnings and 0 errors.
- **Module graph — PASS.** `node build/2d-gate/module-graph.mjs` reported 39 modules, all reachable from `main.js`, an acyclic graph and one module script tag.
- **Theme — PASS.** `node --test tests/theme/theme.test.mjs` on Windows Node via `Z:` reported `PASS 27 checks`, with 1 test passed and 0 failed.
- **Static CSP — PASS.** Parsing `src/Ui/multi/multi.html` found one external module script (`multi/main.js`), zero inline style attributes and zero inline event attributes.
- **Pinned reference — PASS.** `.p0ref/SitkaLab.Core.dll` SHA-256 was `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` before and after the build, matching R2. The pin was not rebuilt.

## Review boundary and publication

**No browser/rendered verification.** The review ran without Edge, browser matrices, `selftest.sh`, Core.Tests, Unity or use of ports 33767, 43649 and 46593. The existing untracked `REVIEW-BRIEF-R3.md` was left in place.

The final review head is the docs-only commit adding this verdict. Resolve its SHA with `git log -1 --format=%H origin/review/multi-2d-playtest-ui-controls-v1-r3 -- Docs/Handoffs/MultiRack-Simulation-20261207/playtest-ui-controls/REVIEW-VERDICT-R3.md`. The delivery message records the literal SHA because the commit includes this file.
