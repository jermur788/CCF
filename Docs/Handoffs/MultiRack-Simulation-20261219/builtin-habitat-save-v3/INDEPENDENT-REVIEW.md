# Independent review: built-in stands save Habitat Tree marks (Save Version 3)

- Role: independent read-only reviewer. I did not write this code and changed nothing in the work under review.
- Commit reviewed: `2e0747db86e7acce2a39a52fd3a31eaa91b7f96b` on `origin/feat/multi-2d-builtin-habitat-save-v3-20261219`. Checked out exactly; SHA confirmed.
- Base: `3b3e0da4020fbf0ef80d634f4e7ebbe86e9484e2` (`origin/integration/2d-sim`).
- Builder handoff read: `BUILDER-HANDOFF.md` and `evidence/` in this folder.
- Tools: .NET SDK 8.0.134 (from `global.json`), Node on Linux with `NODE_OPTIONS=--no-warnings`. No Unity, no browser, no Windows.
- Pinned P0 copied read-only: `.p0ref/SitkaLab.Core.dll` SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3` (matches). Not rebuilt, not committed.
- Probes ran in throwaway worktrees outside this branch (one at the base commit, one at the reviewed commit). They were never committed. No reserved port was used.

## Verdict in plain words

The change does what the owner asked. A built-in stand (MA-1 or MA-1-MIXED) now saves as Version 3. Habitat Tree marks, Crop marks, Work Plan orders and stand state survive Save → restart → Load. Old Version 2 built-in saves still list, load and recover as before. Forest Maker saves are byte-for-byte the same as before. A save is refused, with the live woodland unchanged, if it is loaded into the wrong stand, loaded with Money On, damaged, or edited by hand. The 9 frozen anchors and the v2 golden were not re-pinned: they pass unchanged.

I found no blocking problems. I list six notes below. None of them can harm a player's data in any build that exists today.

## Checks I ran (exact counts)

| Check | Result |
|---|---|
| `dotnet build MultiRackSitkaP1Lab.sln -c Release` | 0 warnings, 0 errors |
| `dotnet build src/Ui/SitkaP1.Ui.csproj` (Debug, for the smoke) | 0 warnings, 0 errors (head and base) |
| `dotnet run -c Release --project tests/Phase1.Save.Tests/Phase1Save.Tests.csproj` | 123/123 passed |
| `dotnet run --no-build -c Release --project tests/Core.Tests/SitkaP1.Core.Tests.csproj` | 529/529 passed |
| Gate G3 frozen-anchor check (the gate's own Python, run on my Core log) | 9/9 frozen SHA-256 anchors verified |
| Gate G2 v2 golden and Save v3 structure check (the gate's own Python) | v2 golden verified (24703 bytes, SchemaVersion 2); Save v3 structure OK; `src/Core/Phase1/` unchanged against base. See note N6 about one older check. |
| `tests/ui-smoke-multiarea.sh` (G2 gate smoke; real server, OS-assigned port) | head 385 passed, 0 failed; base 385 passed, 0 failed |
| `node build/2d-gate/module-graph.mjs` | PASS, 48 modules |
| `node tests/tutorial-planting/chapter2.test.mjs` | 51 assertions PASS |
| `node tests/stage1-playtest-polish/stage1-polish.test.mjs` | 11 passed, 0 failed |
| `node tests/tutorial-s1-50yr/stages.test.mjs` | PASS, 24 assertion groups |
| `git diff --check 3b3e0da4 2e0747db` | clean |
| Fence: changed paths against the forbidden list (`Assets/`, `Packages/`, `ProjectSettings/`, `Docs/Project/`, `wwwroot`, `multi/map/`, `.p0ref`, `src/Core/Phase1/`) | no hits |
| Privacy: the diff searched for Windows user folders, home and media mount paths, and user names | 0 hits |

`ui-smoke-multiarea.sh` matters here. Its default stand is MA-1, so on this commit it now saves, lists, replaces, recovers from a damaged file and loads a built-in **v3** save through the real server routes. The builder did not run it.

## New checks (independent reproduction)

1. **Base pins reproduced on the real base code.** I copied `BuiltInSaveScenario.cs` into a worktree at `3b3e0da4` and ran the same steps there. All three pins came out exactly: old v2 `f1fe9074…` (Crop MA-A-001, Fell MA-A-002), starter `e7d95d94…`, preset `6d426130…`. BIV3-2 and BIV3-3 therefore compare against real older output. They are not self-referential.
2. **Real older files written by the base build.** On the base commit I saved three files with the normal save path: an MA-1-MIXED v2 save with a Habitat mark, an MA-1 v2 save, and a Forest Maker v3 save. I then drove the real `PlayerApi` routes on the reviewed commit through the in-process `UnityBridge.Tests` harness. 73 checks passed:
   - In MA-1-MIXED with Money Off: the old MIXED v2 slot is `valid` (v2) and the old MA-1 v2 slot is `incompatible` (`SaveGenesisMismatch`). The old Forest Maker v3 slot is `valid`. The old v2 save loads (Crop mark back, no Habitat mark, as v2 always behaved), and loading leaves the file byte-identical.
   - **Replacing an old v2 slot with a new save:** the new save is v3, `backupUpdated` is true, and the `.bak` file holds the exact old v2 bytes.
   - **Crash/damage:** I cut the v3 primary in half. The slot lists as `corrupt` and `recoverable`. Loading it is refused (`JsonInvalid`) with the live woodland unchanged. Recover puts back the exact v2 bytes, which list as valid v2 and load.
   - A v3 save over a v3 save, with one byte flipped in the primary: the slot lists as `corrupt`. Recover gives back the v3 backup, which loads with its Habitat mark.
   - In MA-1: the old MA-1 v2 slot is valid and loads. The MIXED v3 slot is `incompatible` (`SaveBuiltInStandMismatch`).
   - In MA-1-MIXED with Money On: v2 and v3 built-in slots are `incompatible` (`SaveEconomyRequiresV3`, or `SaveBuiltInStandMismatch` for the MA-1 save). Loading a built-in v3 save is refused (`SaveEconomyRequiresV3`). The Forest Maker slot stays valid.
   - Once the base build's Forest Maker v3 save is loaded, built-in v2 and v3 slots are `incompatible`.
3. **Determinism.** Two independent MA-1-MIXED sessions given the same actions produce byte-identical built-in v3 saves (`5a66bd9d…`; blocks `builtInStand,habitatTrees`).
4. **Declared side effect: stem-form damage.** No built-in test covered this. On MA-1 and MA-1-MIXED I planted 6 sessile oaks, executed and advanced one year. The save then carries `builtInStand,stemFormDamage`. A built-in v3 load into a fresh stand is accepted, the fixed-clock re-save is byte-identical, and the saved and loaded stands stay byte-identical for 3 more years.
5. **Wording drivers.** `tests/phase2b2a-economy-ui/drive-economy.mjs` expects the server notice to contain `Save v3`, and `saves.js` to contain `Built-in stands cannot save while Money is On` and `Forest Maker woodland for Save v3`. The new server notice still contains `Save v3`, and `saves.js` was not changed. No test, driver or smoke script under `tests/` or `build/` matches the removed phrases (`frozen Save v2`, `Save v2 slots`, `Saves use`, `for Save v2`). The browser driver itself was not run.

## Findings

No BLOCKING findings.

### N1 (NOTE): an unknown-stand slot is listed as "incompatible" but this build still offers "Restore backup", which overwrites it

- Where: `Tools/MultiRackSitkaP1Lab/src/Ui/MultiApi.Saves.cs:49` (status `incompatible`) together with `:107`–`:110` (`recoverable = !primaryVerifies && backupLoadable`), and `src/Core/Saves/SaveV3Slots.cs:151` (recover is refused only when the primary inspects with no refusal).
- Reproduction: I put a resealed built-in v3 file naming stand `ma-9` in a slot, with a loadable v2 `.bak`, and drove the real routes. The slot lists `status=incompatible refusal=SaveBuiltInStandUnknown backupLoadable=true recoverable=true`. The page then shows "Restore backup" (`saves.js:95`). `multi/saves/recover` succeeds and overwrites the primary.
- Observed vs expected: the builder made this status "incompatible, not damaged" so a save from a future build is protected. Offering recovery over it works against that.
- Why it is only a note: no build today can write a stand key this build does not know. Suggested follow-up: treat `SaveBuiltInStandUnknown` as verifying for `recoverable` and for the recover guard.

### N2 (NOTE): an older build lists a new built-in save as "corrupt" and its "Restore backup" overwrites the newer save

- Where: behaviour of the base build (`3b3e0da4`), which treats `SaveBlockUnknown` as damage. This expands declared deviation 6.
- Reproduction: on the real base routes, primary = a new built-in v3 save and `.bak` = an old v2 save. The slot lists `status=corrupt refusal=SaveBlockUnknown recoverable=true`, recover succeeds, and the new v3 primary is overwritten.
- Why it is only a note: nothing in this commit can change an older build. Any new block does the same (and so would a header field: the older strict header check refuses unknown keys too). The owner ruled out migration and v4. It matters only if the player goes back to an older package that shares the same save folder. I did not check whether the packages share one.

### N3 (NOTE): the slot-list status for built-in v3 slots has no committed test

- Where: `src/Ui/MultiApi.Saves.cs:63` and `:331`.
- `ui-smoke-multiarea.sh` now covers the built-in v3 save, list, recover and load route in the matching stand. Nothing committed checks the `incompatible` labels for wrong-stand or Money-On built-in v3 slots. Those were only shown by the builder's throwaway evidence and by my probe. If `SaveBuiltInStandMismatch` were removed from `IsIdentityRefusal`, wrong-stand slots would show as "corrupt" and no committed test would fail. They would still never be offered recovery, because the primary verifies. Suggested: commit the route check.

### N4 (NOTE): old wording that is now misleading (record-keeping)

- `tests/Core.Tests/BrowseFormDamageTests.cs:425` (BFD-06d) and `tests/Core.Tests/PlantingSpotLightTests.cs:446` say a "built-in" stand saves v2. Both use test-only fixtures that are not MA-1 or MA-1-MIXED, so they still pass, but real built-in stands now save v3 (with stem-form damage).
- `src/Ui/MultiApi.Woodland.cs:201` comment ("built-in MA-1 stands (Save v2)"). The builder declared this one.
- `tests/tutorial-planting/chapter2.test.mjs:1237` lists `Session.Restore(` as the in-place restore that must run under `multiHost.SyncLock`. The new in-place restore `Session.RestoreBuiltInV3(` (`MultiApi.Saves.cs:243`) is inside that lock, but that check does not list it.

### N5 (NOTE): incompatible built-in v3 rows show no label or year

An incompatible built-in v3 slot lists with no label, year or saved time. This matches how incompatible v2 and Forest Maker slots already list (for example, the old MA-1 v2 slot opened in MA-1-MIXED), so it is not a regression. Optional polish.

### N6 (NOTE): one older gate check fails on base too

The G2 Python check also compares `src/Core/Phase1/` against the manifest's `t0Commit`. It fails identically on base and head (`Phase1SaveValidator.cs` modified since t0), so this commit did not cause it. With only that t0 comparison removed, the rest of G2 passes, including "unchanged against base". Record-keeping for whoever owns the gate manifest.

## Declared deviations: verdicts

1. **Identity as a v3 block `builtInStand`, not a header field: ACCEPTED.** The v3 `header` is decoded by the frozen `Phase1SaveCodec`, and changing `src/Core/Phase1/**` is a stop condition. The block meets the owner's intent: it is optional, used instead of a recipe, carries the model settings, is checked against the header's experiment and model vector, and loads into the matching built-in stand. An older build refuses it either way (see N2).
2. **`src/Ui/MultiApi.View.cs` notice text: ACCEPTED.** `EconomyBuiltInSaveBlockedNote` is the built-in save-blocked notice the slot list returns. It is a one-constant, wording-only change and in scope as built-in save routing.
3. **Page text in `api.js`, `commands.js`, `dialogs/woodland.js`: ACCEPTED.** All four lines hard-coded Version 2 for built-in stands, which the fence allows. The diffs are wording only and the new text is accurate. No driver depends on the old phrases.
4. **Five tests updated, none retired: ACCEPTED.** Each one asserted that `CaptureSaveBytes` on a built-in stand gives v2. Each now builds the old v2 file explicitly, so v2 load and slot coverage is kept, and asserts the new v3 behaviour. No anchor, golden or v2 fixture was re-pinned.
5. **Built-in stands keep stem-form damage: ACCEPTED.** This follows from Version 3 writing every block that applies, and it makes the saved stand match the live one. I checked it independently (round trip and 3 years of identical continuation, new check 4).
6. **Older build lists a new built-in save as "corrupt": ACCEPTED as declared, with the extra consequence in N2.** It was simulated by the builder. I reproduced it on the real base routes, including that recovery overwrites the newer save.

## Owner requirements: checklist

- Habitat, Crop, Work Plan and stand state persist through Save → restart → Load in built-in stands: yes (BIV3-1, real-route probe, ui-smoke).
- Optional built-in stand ID with model settings, used instead of a recipe: yes (as a block, deviation 1).
- Loads into the matching built-in stand, as v2 does: yes. It restores in place and mints a new session ID.
- Stand generation and the 9 frozen anchors untouched: yes (9/9 by the gate's G3 logic; no change under `build/`, `fixtures/` or generators).
- Saving stays refused for built-in stands with Money On: yes (409 `SaveEconomyRequiresV3`).
- Older v2 built-in saves keep loading; no migration; no v4: yes (real base-written files).
- Forest Maker v3 saves byte-identical: yes (pins reproduced on the base code).
- Canonical, deterministic output: yes.
- Fails closed with live state unchanged for: unknown ID, recipe and ID together, wrong stand, model mismatch: yes (BIV3-4 to BIV3-8, and probes).
- Scenario 1 Replica label marker: code untouched. The replica is a Forest Maker woodland, and its saves are byte-identical.
- Stop conditions (anchors, v2 golden, `src/Core/Phase1/**`, growth/spacing/thinning/economy maths): none hit.

## Not verified

No browser run (Saved games dialog, reworded notices on the page, `drive-economy.mjs`). No Unity. No Windows package. Whether older packages share a save folder with newer ones (relevant to N2).

INTEGRATION DECISION: APPROVE
