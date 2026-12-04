# Independent review — Year-0 central rack clearance (Core)

- Reviewed candidate: `751a4f47dfbc51c6e66b2f20ed57f836ca2474b8`.
- Pinned base: `d3e8ec8602fc0428ffbe481739a09cec23a20377` (`origin/integration/2d-sim`).
- Protected `origin/main`: `bdeb6a324acaf4129c10fb0846faac8b64974360`; no fetch/update, checkout, merge or write to that ref.
- Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Year0RackClearance-20261204`.
- Review branch: `review/multi-2d-year0-rack-clearance-core-v1`, created from the exact candidate.
- Reviewer: OpenAI Codex / GPT-6.1 Sol, independent reviewing session; code and tests read-only.
- Review date: 2026-12-04.
- Candidate context-source commit identified locally: `62e39ec621e38a84030c08b35a171e297056c9ed`. The review packet supplies the task-specific authority and write fence.
- Live GitHub coordination fetched read-only using `gh api -H Accept:application/vnd.github.raw+json repos/jermur788/CCF/contents/Docs/Project/coordination/active-tasks.md`; observed blob SHA `39d4ffd38da382cf540fcd77ecf3b61605061fd8`. No coordination changes made.
- Initial worktree clean on the feature branch at the candidate. No unrelated tracked changes observed.

## Verdict and findings

**NEEDS CHANGES.** The corridor/filter implementation and required existing gates pass, but two compatibility/scope defects prevent approval. Passing the suite does not establish legacy starter-save compatibility.

### F-01 — HIGH: existing saves of an affected woodland no longer restore

Changed entry point: `src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs:127-130` (all source paths below are under `Tools/MultiRackSitkaP1Lab/`).

The same canonical recipe and generator version now regenerate a different genesis manifest. The unchanged `src/Core/Saves/SaveV3Codec.cs:476-483` calls the new default generator and requires the regenerated genesis to equal the saved header. A prior 288-tree starter save therefore fails with **SaveRecipeGenesisMismatch**, including saves taken after later management: the header still identifies the original genesis.

Verified dynamically using the candidate's uncleared control to construct legacy-equivalent saves in memory, then the real CaptureSaveBytes -> Decode -> RestoreFromV3 path. Both seed 20261130 and seed 1234 refused; corresponding newly cleared saves restored with null refusal. No real user save was opened or modified. This is a controlled legacy-equivalent reproduction, not a run against an archived file produced by a separately built base executable.

Required: preserve restoration of the existing uncleared genesis and its original identities while supporting the new cleared genesis. Retain strict integrity checks; do not silently discard stems, remap a player's saved IDs or weaken GenesisMatches. Add a compatibility regression covering the old starter save and a new cleared save. If the necessary loader change exceeds this packet's file fence, obtain a separately bounded owner-authorised follow-up rather than silently expanding this lane.

### F-02 — HIGH: seed-independent predicate changes other recipes

`src/Core/MultiArea/ForestMaker/Year0RackClearance.cs:33-44` omits Seed. `tests/Core.Tests/Year0RackClearanceTests.cs:38` explicitly asserts that seed 1234 also matches.

A user-created 40 x 40 m / 2-lane / age-25 / 1800-stems-per-ha pure-Sitka recipe with seed 1234 is a different canonical recipe from the tutorial starter (seed 20261130). It loses 36 trees without an explicit request. Its content hash changes from `36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5` to `83d4e114799af9c126f6d7bd546993f01c69eb36017f1d43d20ae50abe87495c`.

Verified facts: the predicate matches that recipe, the real default generator changes its count 288 -> 252, and its old-equivalent save fails to restore. Judgement: criterion 3's **every other recipe** includes user-created recipes, not just checked-in fixtures. Repository uniqueness of this stand shape does not authorise changing all seeds.

Required: identify the exact intended tutorial starter, including seed 20261130, within the current no-recipe-byte-change constraint. Replace the positive alternate-seed assertion with a negative predicate check and an unchanged-output regression. A broader seed-independent corridor policy needs explicit owner acceptance.

**Seed-predicate answer: NEEDS CHANGES, not APPROVE-with-note.**

No additional correctness or learner-maintainability defect identified in the inspected change. The two HIGH findings are independent: pinning the seed alone does not fix old tutorial saves.

## Acceptance assessment

| Criterion | Result | Evidence |
|---|---|---|
| 1. Central corridor, existing geometry, no stems | PASS | Existing CorridorBoundaryPolygon + Year0RackLayoutGenerator; one centreline at X=20, width 4, full length 40; IsInsideUnplantedRack with zero extra margin; required test and direct boundary probe pass. |
| 2. Deterministic stocking outside corridor | PASS | Same quota, candidate selection and size computation precede RemoveAll; filtering immediately precedes AssignIds; exact retained-stem tuple test passes. 288 -> 252, 126 per rack, 36 removed. |
| 3. Every other recipe byte-identical; frozen anchors unchanged | FAIL | F-02 reproduces alternate-seed drift. Preset anchors and two different-age/stocking 40 x 40 / 2-lane cases pass. Frozen anchor owners/literals/data untouched in the diff; existing frozen regression tests pass. No claim of exhaustive generation of every legal recipe. |
| 4. File fence / protected state | PASS | Exactly the five declared candidate paths. No Ui, Assets, Packages, ProjectSettings or Docs/Project change; no canonical recipe/preset/anchor edits; no merge or main update. |
| Save/load compatibility requested in review | FAIL | F-01; old-equivalent starter saves refuse, new saves restore. |
| Browser/UI/player presentation | NOT TESTED | Out of this Core fence; follow-up required before integration into a player-facing candidate. |

## Explicit review-question answers

1. **Starter predicate:** too broad; see F-02. It matches a family of different recipes and disagrees with the tutorial's exact seed check.
2. **Width and inclusive edges:** 4.0 m is within the owner's 3.5–4.0 m range. Orientation 0 gives along=(0,1), across=(1,0); edge offset 20 and spacing 20 on a 40 m width produce one line at X=20 (the next line at X=40 is excluded). Half-width 2 yields inclusive X=18 and 22 across Z=0..40. The geometry API has its documented 1e-9 m tolerance; on integer-mm stem positions this adds no extra millimetre. Direct probes at both ends and mid-length include X=18/22 and exclude X=17.999/22.001.
3. **No-shift test:** probative for the requested retained population. It compares all six tuple fields (X, Y, age, DBH, height, species) using T.Eq / EqualityComparer<ValueTuple>.Default, after independent Y-then-X sorting. Length equality preserves multiplicity, rather than collapsing to a set. Existing generation guarantees unique positions, so sorting by position gives an unambiguous pairing. A changed position or biological field fails. It deliberately does not preserve old tree IDs or input enumeration order, consistent with assigning new IDs after filtering; swapping identities within an identical tuple population is outside what this test proves.
4. **TotalStems:** the result now reports the actual generated roster count, matching lane summaries and preview DTOs. For recipes for which AppliesTo is false, exact quotas are still fully selected and no filtering occurs, so the sum equals the prior nominal total. The custom-woodland early return is unchanged. No separate count-consumer regression found. Recipes accidentally matched by the broad predicate are covered by F-02. The save defect comes from the changed genesis roster/content hash, not from serialising this summary property.
5. **IDs and 288 -> 252:** acceptable for newly created, intentionally changed starter genesis in this Core lane. AssignIds sorts retained stems and numbers them afresh, so an ID can refer to a different position than in the old genesis; future ID-keyed random outcomes can also change. This does not authorise rebinding existing saves. Builder handoff explicitly records renumbering and the count change.
6. **Downstream UI:** `src/Ui/multi/tutorial/checks.js:24-31` checks recipe fields (including seed) plus economy mode; it does not check tree count or content hash. Thus an old matching-recipe woodland still qualifies as a starter if already in memory, while a different seed cleared by Core does not qualify. `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:23` still says “about 288 trees”; `tests/tutorial-flow-fix/drive-tutorial-flow.mjs:232` still asserts livingCount === 288. The builder handoff records the test and other 288/144 assumptions for the UI lane. These are disclosed integration dependencies; not silently fixed or waived here.
7. **Other defects:** no additional determinism, boundary, filtering-order or maintainability defect found. The helper is focused, reuses geometry and labels tutorial calibration honestly. Save compatibility and predicate scope remain blocking.

## Independently executed required gates

Commands below are the exact inner WSL commands, run in the candidate worktree through PowerShell -> `wsl bash -lc`. The shell script was base64-transported to preserve quoting. All four commands exited 0. Output blocks retain the exact relevant output lines, not the entire verbose passing test inventory.

### 1. Fence

```sh
git diff --name-only d3e8ec86..751a4f47
```

```text
Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/BUILDER-HANDOFF.md
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/Year0RackClearance.cs
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Year0RackClearanceTests.cs
```

### 2. Build

```sh
~/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/MultiRackSitkaP1Lab.sln -c Release --no-incremental
```

```text
Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:14.13
```

### 3. Core tests

```sh
~/.dotnet/dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core.Tests -c Release --no-build
```

```text
PASS year0 rack: only the exact starter shape is recognised
PASS year0 rack: starter has no stem in X 18-22 m and keeps trees on both sides
PASS year0 rack: cleared stems are exactly the control stems inside the strip; the rest are unmoved
PASS year0 rack: zero drift for presets and non-starter recipes
399/399 passed, 0 failed
```

Observed unchanged primary/pure preset content hashes: `d79fabccf3a9447666c436a08c04895c58934fde19c5b5aaf072103612ae4fde` / `de0eb3f63d13423336348d3cd4f398b9c4f6ce23d77578e902c25960265a5945`. Existing preset/custom save round-trips passed; those tests do not cover the old starter genesis.

### 4. Corridors

```sh
~/.dotnet/dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core/Corridors -c Release
```

```text
SUITE s01-clipping-footprint: 8/8 passed, 0 failed
SUITE s02-length-spacing: 7/7 passed, 0 failed
SUITE s03-year0-generator: 9/9 passed, 0 failed
SUITE s04-width-range: 4/4 passed, 0 failed
SUITE s05-intersection-preview: 3/3 passed, 0 failed
SUITE s06-work-order-delta: 7/7 passed, 0 failed
SUITE s07-reopen-consent: 6/6 passed, 0 failed
SUITE s08-geometry-lock: 4/4 passed, 0 failed
SUITE s09-overlap-zero-length: 6/6 passed, 0 failed
SUITE s10-id-sequence: 4/4 passed, 0 failed
SUITE s11-determinism: 2/2 passed, 0 failed
SUITE s12-review-repairs: 15/15 passed, 0 failed
TOTAL: 75/75 passed, 0 failed
CORRIDORS-SUMMARY checks=75 passed=75 failed=0 suites=12 fingerprint=0fa9079a1b5ec936
```

### 5. Additional integrity and static checks

```sh
git diff --check d3e8ec86..751a4f47
sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
git rev-parse origin/main origin/integration/2d-sim
```

First command: exit 0, no output. Remaining output:

```text
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
bdeb6a324acaf4129c10fb0846faac8b64974360
d3e8ec8602fc0428ffbe481739a09cec23a20377
```

Inspected the full candidate diff, new helper/tests line by line, surrounding generation/selection/ID/count paths, corridor containment/layout, recipe canonicalisation, save genesis verification/restoration and relevant UI consumers. No P0 rebuild performed. Test harnesses were inspected before execution: Core uses disposable scratch outside the repository; Corridors is an isolated pure-BCL module. No Unity or browser was launched.

## In-memory independent reproduction

The following successful command uses the installed F# interactive host and reflection solely to reach internal candidate APIs. Source is supplied on stdin; it creates no source/test file and no save file. The decoder adapter bridges the ReadOnlySpan<byte> API in memory. The uncleared overload is the candidate's baseline-equivalent generation path, established by inspecting the base-relative diff. The probe constructs ordinary no-economy Phase2 sessions and uses their genuine save encoding, decoding and restoration.

```sh
~/.dotnet/dotnet ~/.dotnet/sdk/8.0.134/FSharp/fsi.dll --readline- --quiet <<'FS'
open System
open System.Reflection
let a = Assembly.LoadFrom("/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Year0RackClearance-20261204/Tools/MultiRackSitkaP1Lab/src/Core/bin/Release/net8.0/SitkaP1.Core.dll")
let flags = BindingFlags.Public ||| BindingFlags.NonPublic ||| BindingFlags.Static ||| BindingFlags.Instance
let t n = a.GetType("SitkaP1.Core." + n, true)

open System.Reflection.Emit
let get name (o:obj) =
    let typ = o.GetType()
    let p = typ.GetProperty(name, flags)
    if isNull p then typ.GetField(name, flags).GetValue(o) else p.GetValue(o)
let invoke name (o:obj) args = o.GetType().GetMethod(name, flags).Invoke(o, args)
let recipe seed =
    let ctor = (t "ForestMakerRecipe").GetConstructors(flags) |> Array.find (fun c -> c.GetParameters().Length = 12)
    ctor.Invoke([|box "ccf-2d-forest-maker"; box 1; null; box 40; box 40; box 2; box 25; box 1800; box seed; Enum.ToObject(t "ForestMakerSpeciesMix", 0); box 0; box 0|])
let gen = (t "ForestMakerGenerator").GetMethods(flags) |> Array.find (fun m -> m.Name = "Generate" && m.GetParameters().Length = 2)
let generate r clear = gen.Invoke(null, [|r; box clear|])
let normal r = ((t "ForestMakerGenerator").GetMethods(flags) |> Array.find (fun m -> m.Name = "Generate" && m.GetParameters().Length = 1)).Invoke(null, [|r|])
let decodeMethod = (t "Saves.SaveV3Codec").GetMethod("Decode", flags)
let dm = DynamicMethod("DecodeBytes", typeof<obj>, [|typeof<byte[]>|], a.ManifestModule, true)
let il = dm.GetILGenerator()
il.Emit(OpCodes.Ldarg_0)
il.Emit(OpCodes.Newobj, decodeMethod.GetParameters().[0].ParameterType.GetConstructor([|typeof<byte[]>|]))
il.Emit(OpCodes.Ldnull)
il.Emit(OpCodes.Ldnull)
il.Emit(OpCodes.Ldc_I4, decodeMethod.GetParameters().[3].DefaultValue :?> int)
il.Emit(OpCodes.Call, decodeMethod)
il.Emit(OpCodes.Ret)
let decode = dm.CreateDelegate(typeof<Func<byte[],obj>>) :?> Func<byte[],obj>
let saveLoad label r generated =
    let ctor = (t "MultiAreaContinuation").GetConstructors(flags) |> Array.find (fun c -> c.GetParameters().Length = 13)
    let pars = ctor.GetParameters()
    let models = (t "MultiAreaModelSelection").GetField("Phase2", flags).GetValue(null)
    let session = ctor.Invoke([|get "Experiment" generated; models; null; null; get "Options" generated; null; r; null; null; null; null; Enum.ToObject(pars.[11].ParameterType, 0); Enum.ToObject(pars.[12].ParameterType, 0)|])
    let view = invoke "ReadView" session [||]
    let fence = ((t "MultiAreaFence").GetConstructors(flags) |> Array.find (fun c -> c.GetParameters().Length = 3)).Invoke([|get "SessionId" view; get "Source" view; get "PlanStateRevision" view|])
    let captured = invoke "CaptureSaveBytes" session [|fence; box "read-only review probe"; box 1L; null|]
    let bytes = get "Item2" captured :?> byte[]
    try
        let decoded = decode.Invoke(bytes)
        let restored = (t "MultiAreaContinuation").GetMethod("RestoreFromV3", flags).Invoke(null, [|decoded; null|])
        let result = get "Item3" restored
        printfn "%s restore refusal=%A" label (get "RefusalCode" result)
    with e ->
        let rec inner (x:exn) = if isNull x.InnerException then x else inner x.InnerException
        let root = inner e
        printfn "%s restore %s: %s" label (string(get "Code" root)) root.Message
for seed in [20261130; 1234] do
    let r = recipe seed
    let control = generate r false
    let changed = normal r
    printfn "seed=%d oldCount=%O newCount=%O" seed (get "TotalStems" control) (get "TotalStems" changed)
    printfn "recipeHash old=%O new=%O" (get "RecipeHash" control) (get "RecipeHash" changed)
    printfn "contentHash old=%O new=%O" (get "ContentHash" control) (get "ContentHash" changed)
    saveLoad (sprintf "seed=%d legacy" seed) r control
    saveLoad (sprintf "seed=%d current" seed) r changed
let layout = (t "Year0RackClearance").GetMethod("BuildLayout", flags).Invoke(null, [|recipe 20261130|])
for z in [0.0; 20.0; 40.0] do
    for x in [17.999; 18.0; 22.0; 22.001] do
        printfn "inside x=%.3f z=%.1f -> %O" x z (invoke "IsInsideUnplantedRack" layout [|box x; box z; box 0.0|])

;;
#quit;;
FS
```

Exact observed output:

```text
seed=20261130 oldCount=288 newCount=252
recipeHash old=04a4936e32b69e519449b2964606009433caae19b5cb0b4e73784a3e5619ce04 new=04a4936e32b69e519449b2964606009433caae19b5cb0b4e73784a3e5619ce04
contentHash old=5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5 new=a5fd5dc11da6a6d5bcd8bcd4033d6f09d52a4002e40ec437de64ac3aea24ab85
seed=20261130 legacy restore SaveRecipeGenesisMismatch: the regenerated forest-maker stand 'mad-fm-custom-04a4936e32b69e51' (content hash a5fd5dc11da6a6d5bcd8bcd4033d6f09d52a4002e40ec437de64ac3aea24ab85) does not match the save header genesis 'mad-fm-custom-04a4936e32b69e51' (content hash 5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5)
seed=20261130 current restore refusal=<null>
seed=1234 oldCount=288 newCount=252
recipeHash old=cfb5d1ebf2bc8df5dee55eed094e5cb7b87b6c214a25fa87b15090221e3f8a90 new=cfb5d1ebf2bc8df5dee55eed094e5cb7b87b6c214a25fa87b15090221e3f8a90
contentHash old=36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5 new=83d4e114799af9c126f6d7bd546993f01c69eb36017f1d43d20ae50abe87495c
seed=1234 legacy restore SaveRecipeGenesisMismatch: the regenerated forest-maker stand 'mad-fm-custom-cfb5d1ebf2bc8df5' (content hash 83d4e114799af9c126f6d7bd546993f01c69eb36017f1d43d20ae50abe87495c) does not match the save header genesis 'mad-fm-custom-cfb5d1ebf2bc8df5' (content hash 36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5)
seed=1234 current restore refusal=<null>
inside x=17.999 z=0.0 -> False
inside x=18.000 z=0.0 -> True
inside x=22.000 z=0.0 -> True
inside x=22.001 z=0.0 -> False
inside x=17.999 z=20.0 -> False
inside x=18.000 z=20.0 -> True
inside x=22.000 z=20.0 -> True
inside x=22.001 z=20.0 -> False
inside x=17.999 z=40.0 -> False
inside x=18.000 z=40.0 -> True
inside x=22.000 z=40.0 -> True
inside x=22.001 z=40.0 -> False
```

Exploratory FSI setup attempts failed before the successful probe (non-seekable /dev/stdin with --exec, then an F# restriction on directly naming ReadOnlySpan<byte>); the corrected stdin/reflection invocation above completed. These were probe setup errors, not candidate gate failures.

## Residual risks and handoff

- **Blocking:** F-01 and F-02 require author correction and a new exact-SHA review. No implementation fix made by the reviewer.
- **Integration dependency:** update the tutorial's 288-tree copy and its browser test in the separately authorised UI lane, then exercise the guided flow. Source inspection is not rendered/player verification.
- **Not tested:** real archived user saves, post-management legacy starter continuation, browser/Unity rendering, performance, or a separately built base-vs-candidate exhaustive recipe matrix. The controlled save reproduction already demonstrates a compatibility failure; the absence of an archived-save run does not waive it.
- Recipe serialisation source, canonical fields, generator identity/version and presets are unchanged. Identical recipe hashes were observed, while starter content hashes changed as intended. No reference/hash rebaseline authorised.
- Dashboard/Drive/coordination publication is outside this review's sole-file permission and was not verified. The parent/Manager retains that operational follow-up.
- Review publication is docs-only, not integration or acceptance. The sole review artifact is this file; code, tests, feature branch and protected main remain unchanged.

INTEGRATION DECISION: NEEDS CHANGES
