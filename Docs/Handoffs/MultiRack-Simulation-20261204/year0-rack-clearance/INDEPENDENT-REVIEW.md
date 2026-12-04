# Independent re-review — repaired Year-0 rack clearance (Core)

- Verdict: **APPROVE**, for the bounded Core repair and its G2/G3 evidence. No merge or integrated/player acceptance is claimed.
- Repaired candidate: `7b44dceeca1616293cd294a8cca9f7c7f6e3c38c`, feature branch `feat/multi-2d-year0-rack-clearance-core-v1`.
- Pinned review base: `d3e8ec8602fc0428ffbe481739a09cec23a20377`. All comparisons use this immutable SHA.
- Original candidate: `751a4f47dfbc51c6e66b2f20ed57f836ca2474b8`; original independent review: `915a9d277900f0a3368a54d86dc5adec51f73f2e`, same handoff path on `review/multi-2d-year0-rack-clearance-core-v1`.
- Review branch: `review/multi-2d-year0-rack-clearance-core-v1-r2`, created with `git switch -c review/multi-2d-year0-rack-clearance-core-v1-r2 7b44dcee`.
- Worktree: `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Year0RackClearance-20261204`.
- Reviewer: OpenAI Codex / GPT-6.1 Sol, fresh independent reviewing session, 2026-12-04. Code and tests were read-only. No implementation delegation or fixes.
- Candidate context-source commit: `62e39ec621e38a84030c08b35a171e297056c9ed`. The current re-review packet defines the exact scope and sole-file write permission.
- Initial worktree clean on the feature branch at the repaired candidate; no unrelated tracked changes observed.
- Live GitHub coordination read using `gh api -H Accept:application/vnd.github.raw+json repos/jermur788/CCF/contents/Docs/Project/coordination/active-tasks.md`; observed blob SHA `39d4ffd38da382cf540fcd77ecf3b61605061fd8`. No coordination edit.
- Protected `origin/main` remained `bdeb6a324acaf4129c10fb0846faac8b64974360`; protected P0 DLL digest remained `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.
- The local remote-tracking `origin/integration/2d-sim` was observed at `e80f34200d64297f72a7042c6bf8258c37cc4d68` later in this session. This review did not fetch/update refs or follow that moving tip; the pinned base above remains the review base.

## Original findings and disposition

### F-01 — HIGH, CLOSED

The original candidate regenerated 252 stems from the same unflagged recipe that had originally generated 288. The unchanged strict save loader therefore refused old starter saves with `SaveRecipeGenesisMismatch`.

The repair separates the identities with a persisted, conditional recipe flag. An absent flag still means the original 288-stem genesis. New creation of the exact starter stores `clearYear0RackCorridor:true`, producing a distinct recipe hash and genesis identity for 252 stems.

Independently reproduced through real in-memory `CaptureSaveBytes -> SaveV3Codec.Decode -> MultiAreaContinuation.RestoreFromV3` calls:

| Case | Saved recipe | Saved/restored stems | Refusal |
|---|---|---:|---|
| Legacy-equivalent starter | Flag absent; original recipe hash | 288 / 288 | none |
| New starter from CreateSession | Flag true; new recipe hash | 252 / 252 | none |
| Same shape, seed 1234 | Flag absent | 288 / 288 | none |

This is a controlled legacy-equivalent reproduction using the unchanged generation path, checked against the pinned legacy recipe/content hashes. It is not an archived save emitted by a separately built base executable.

Strict genesis integrity is retained: pairing the old genesis with the new flagged recipe, and the new genesis with the old unflagged recipe, both refused with `SaveRecipeGenesisMismatch`. No save-loader, hash check, GenesisMatches predicate, saved stem ID or saved world state was relaxed or remapped.

### F-02 — HIGH, CLOSED

The original shape-only predicate also cleared seed 1234. The repaired `AppliesTo` requires seed 20261130, null preset/custom payload, exact width/length/lane count/age/stocking/mix/percent fields. `RequireValid` rejects a true flag on any non-starter recipe. Default `Generate(recipe)` follows the stored flag; it no longer infers clearance from shape.

Independent probe: both Generate and CreateSession keep seed 1234 at 288 stems with content hash `36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5`; its save also restores 288. Eight valid single-field variants, all four presets and a non-convex custom woodland stayed unflagged and had identical Generate/CreateSession content hashes. The claim about every existing unflagged non-starter is additionally supported by the control-flow/diff proof below, not an exhaustive enumeration of all legal recipes.

## New findings by severity

No new blocking correctness, determinism or compatibility finding.

**R2-O1 — LOW, non-blocking maintainability observation:** `ForestMakerRecipe.Decode(JNode)` alone accepts an explicitly false flag and returns a false-valued recipe, although its summary calls it a strict canonical decoder. The byte-array overload rejects the same input with `ForestMakerRecipeNotCanonical`. The only production JNode caller, `GenesisRecipeBlockCodec.DecodeState`, re-encodes and compares the entire block, so it rejects the false key with `SaveNotCanonical`, including when the supplied recipe hash is the correct legacy hash. Wrong key order is rejected by both recipe overloads. This was directly probed; no supported byte/save ingress silently normalises the false key. A future direct JNode caller must preserve the outer canonical comparison or tighten this helper's contract. No fix is required for this bounded approval.

## Per-criterion assessment

All source paths in the following discussion are under `Tools/MultiRackSitkaP1Lab/` unless stated otherwise.

| Required criterion | Result | Independent evidence |
|---|---|---|
| 1. Diff fence: ForestMaker/**, Core.Tests/**, Docs/Handoffs/** only | PASS | Exact six-file listing below; no Saves/, Ui/, StrictJson.cs, Assets, package or ProjectSettings change. |
| 2. Release no-incremental solution build | PASS | Exit 0; 0 warnings, 0 errors. |
| 3. Core suite and all nine Year-0 tests | PASS | 404/404, 0 failed; all nine named tests printed PASS. |
| 4. Isolated corridor suite | PASS | 75/75, 0 failed, 12 suites; fingerprint 0fa9079a1b5ec936. |
| 5. Line-by-line inspection of repaired files | PASS | Read ForestMakerRecipe.cs, ForestMakerGenerator.cs, Year0RackClearance.cs and Year0RackClearanceTests.cs, full base-relative diff, and surrounding save/caller paths. |
| 6. Independent old/new save restore and stored flag | PASS | Standalone FSI reflection probe below, with real encoding/decoding/restoration, raw saved-key inspection and negative mismatch cases. |
| 7. Legacy/seed/preset bytes and hash anchors | PASS | Required hashes observed exactly; conditional writer preserves old field order and bytes when false. No rebaseline. |
| 8. New field regressions | PASS with R2-O1 note | Preset equality, flag rejection, custom round-trip/restore, byte/save canonical refusal, key order/type/duplicates, exact-starter creation, header identity and totals checked. |
| 9. UI preview/288 and tutorial-flow dependencies disclosed and fenced out | PASS for disclosure | Builder handoff explicitly lists both. Static UI inspection confirms the mismatch; no UI repair or browser verification claimed. |
| New starter central corridor and retained traits | PASS | Existing geometry API at width 4 m, offset/spacing 20 m; feature tests check no X=18..22 m stems, 36 removed, 126 retained per lane, all retained position/age/DBH/height/species tuples unchanged. |
| Frozen/protected state | PASS | P0 digest exact; protected main ref unchanged; frozen regression suites pass; no protected source/fixture edit. |
| Browser/player/Unity presentation, integration gates | NOT TESTED | Outside this Core re-review. Required UI reconciliation and combined-candidate verification remain separate. |

## Focused review answers

1. **F-01 closed for both save populations, with strict integrity? Yes.** The stored recipe selects the correct genesis on both paths; both valid cases restore and both deliberately crossed recipe/genesis identities fail. Unchanged GenesisMatches still checks experiment ID, manifest content hash, generator ID/version/seed and each area's ID, simulation seed and area bits.
2. **F-02 closed, including non-starters? Yes.** Seed is now explicit, the flag is rejected outside the exact starter, and all old recipes default false. Existing unflagged generation runs the original selection/size/assignment path with no filter. Custom generation returns through its unchanged path. The bool override exists only as an internal control used by feature tests; source search found no production caller of that overload.
3. **Old canonical bytes/hash and rejection of false/order? Preserved at the supported byte/save boundaries.** The old WriteTo sequence is unchanged and the new key is emitted only when true. Custom payload bytes are still written in the same position; no flag means the former exact key list/order. SHA-256 matches the legacy starter and preset anchors. An explicit false, reordered key, non-boolean or duplicate key was rejected at the applicable ingress. See R2-O1 for the narrower JNode helper nuance.
4. **CreateSession flagging safe when RestoreFromV3 bypasses it? Yes.** CreateSession promotes only the exact newly created starter, generates using that promoted recipe, and passes `generated.Recipe` into the continuation/save state. RestoreFromV3 instead calls VerifyRecipeGenesis with the decoded recipe and directly constructs the continuation. It never promotes an old save. Repeated creation from an already flagged recipe produces the same content hash. Stage5For still uses the input recipe, but that function only reads CustomWoodland; this flag cannot alter its result.
5. **Remaining defects?** No blocking defect found. The small helper reuses existing geometry and clearly labels tutorial calibration. R2-O1 is a minor internal API contract asymmetry. UI preview/copy/test drift remains a disclosed integration dependency, not a Core repair made here.
6. **Verdict:** APPROVE for the exact repaired Core candidate. This is review approval, not integration, complete UI verification or owner acceptance.

## Generation, count and identity reasoning

The filter runs after the exact original quotas, candidate selection, species selection and starting-size calculations, and before AssignIds. It only removes stems. The retained-stem test compares the full multiset of position, age, DBH, height and species, sorted by position with count equality; it does not merely compare a set or approximate bounds. AssignIds legitimately renumbers the new genesis; existing saved identities are not rebound.

The new starter has 252 stems, 126 per lane. `ForestMakerResult.TotalStems` now equals the actual roster count, and each lane summary uses that lane's roster count. The independent probe checked total = experiment trees = sum(lane totals), and lane total = sum of all six species counts, for legacy/flagged starters, all eight variants, all four presets and the 704-tree custom fixture. `ForestMakerRecipe.TotalStems()` deliberately remains the nominal 288 for the starter: it drives the original quotas, not the actual filtered roster.

For flag-false recipes, no removal occurs, so the new actual count equals the old nominal result. Preset equality remains sound: existing records have the new bool's false default, and the validity guard rejects flagged presets before the equality comparison. Custom recipes are rejected if flagged before the custom branch can return. Existing preset/custom validation tests and the independent probes passed.

The flagged recipe hash is `b4ea73cf62b3056b27894a4b841cae1714b91673ee0619abc810bc919b64ff68`; its content hash is `a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2`. This intentionally differs from the original candidate's `a5fd5dc1...`: a non-preset experiment ID includes the first 16 hex characters of the recipe hash. The same cleared stems under the unflagged test-control identity still produce `a5fd5dc11da6a6d5bcd8bcd4033d6f09d52a4002e40ec437de64ac3aea24ab85`. The handoff discloses this distinction; it is consistent with the persisted flag design and preserves old anchors.

## Commands and observed gates

Commands below are inner WSL commands run in the stated worktree. PowerShell transported the scripts with UTF-8 base64 into `wsl bash -lc "echo <encoded-script> | base64 -d | bash"` so shell variables/quotes were not reinterpreted by PowerShell. No probe source or save file was written. Build products are normal ignored bin/obj output. Harnesses were inspected before execution: Core.Tests creates disposable external scratch and cleans it; Corridors compiles only the isolated BCL module. No Unity, P0 rebuild, server or browser was launched.

### Fence

```sh
git diff --name-only d3e8ec86..7b44dcee
```

```text
Docs/Handoffs/MultiRack-Simulation-20261204/year0-rack-clearance/BUILDER-HANDOFF.md
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerGenerator.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/ForestMakerRecipe.cs
Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/ForestMaker/Year0RackClearance.cs
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Program.cs
Tools/MultiRackSitkaP1Lab/tests/Core.Tests/Year0RackClearanceTests.cs
```

Program.cs adds only the new test registration.

### Release build

```sh
~/.dotnet/dotnet build Tools/MultiRackSitkaP1Lab/MultiRackSitkaP1Lab.sln -c Release --no-incremental
```

```text
Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:15.58
```

### Core tests

```sh
~/.dotnet/dotnet run --project Tools/MultiRackSitkaP1Lab/tests/Core.Tests -c Release --no-build
```

Relevant exact terminal lines:

```text
PASS year0 rack: only the exact starter (shape and seed) is recognised
PASS year0 rack: legacy starter recipe keeps its hash and regenerates the original 288 trees
PASS year0 rack: a new starter session opts in, is cleared and carries the flag
PASS year0 rack: cleared stems are exactly the control stems inside the strip; the rest are unmoved
PASS year0 rack: an old-equivalent starter save (opt-in absent, 288 trees) still restores
PASS year0 rack: a new cleared starter save restores with the opt-in and 252 trees
PASS year0 rack: other seeds of the same shape are untouched
PASS year0 rack: the opt-in round-trips through canonical bytes and old bytes still decode
PASS year0 rack: zero drift for presets and non-starter recipes
404/404 passed, 0 failed
```

Existing fail-closed C-V3, preset equality/canonicalisation, custom woodland, save/restore/continuation and protected anchor tests also passed.

### Corridors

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

All three executable gates exited 0.

### Protected state and formatting

```sh
git diff --check d3e8ec86..7b44dcee
sha256sum Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
git rev-parse origin/main origin/integration/2d-sim
```

First command exited 0 with no output. Remaining observed output:

```text
9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3  Tools/MultiRackSitkaP1Lab/.p0ref/SitkaLab.Core.dll
bdeb6a324acaf4129c10fb0846faac8b64974360
e80f34200d64297f72a7042c6bf8258c37cc4d68
```

## Standalone independent probe

The command below is the final successful combined probe, run after the required gates. It loads the compiled candidate and uses reflection only to reach internal APIs and bridge ReadOnlySpan<byte>. The old session is constructed directly from Generate with the unflagged recipe; the new session uses the actual CreateSession API. No candidate Year0 test helper is invoked. For the additional custom-woodland check only, the existing CustomWoodlandPart2Tests fixture factory supplies an L-shape recipe; all generation, canonicalisation, validation and restore assertions are in this probe.

Assertions stop the probe on an unexpected result. Because interactive FSI can exit 0 after a compilation error, the terminal sentinel `COMBINED-INDEPENDENT-PROBE PASS`, as well as the output/assertions, was required before treating the probe as passed.

```sh
set -e
cd /home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-Year0RackClearance-20261204
~/.dotnet/dotnet ~/.dotnet/sdk/8.0.134/FSharp/fsi.dll --readline- --quiet <<'FS'
open System
open System.Reflection
open System.Reflection.Emit
open System.Collections
open System.Text
let a = Assembly.LoadFrom("Tools/MultiRackSitkaP1Lab/src/Core/bin/Release/net8.0/SitkaP1.Core.dll")
let flags = BindingFlags.Public ||| BindingFlags.NonPublic ||| BindingFlags.Static ||| BindingFlags.Instance
let t n = a.GetType("SitkaP1.Core." + n, true)
let get name (o:obj) =
    let typ = o.GetType()
    let p = typ.GetProperty(name, flags)
    if isNull p then typ.GetField(name, flags).GetValue(o) else p.GetValue(o)
let set name (o:obj) value = o.GetType().GetProperty(name, flags).SetValue(o, value)
let methodN (typ:Type) name n =
    typ.GetMethods(flags) |> Array.find (fun m -> m.Name = name && m.GetParameters().Length = n)
let invoke name (o:obj) (args:obj[]) = (methodN (o.GetType()) name args.Length).Invoke(o, args)
let stat typ name (args:obj[]) = (methodN (t typ) name args.Length).Invoke(null,args)
let assertThat yes msg = if not yes then failwith msg
let recipe seed =
    let ctor = (t "ForestMakerRecipe").GetConstructors(flags) |> Array.find (fun c -> c.GetParameters().Length = 12)
    ctor.Invoke([|box "ccf-2d-forest-maker"; box 1; null; box 40; box 40; box 2; box 25; box 1800; box seed; Enum.ToObject(t "ForestMakerSpeciesMix", 0); box 0; box 0|])
let canonical r = invoke "CanonicalBytes" r [||] :?> byte[]
let rhash r = invoke "RecipeHash" r [||] :?> string
let generate r = stat "ForestMakerGenerator" "Generate" [|r|]
let create r =
    let m = methodN (t "ForestMakerGenerator") "CreateSession" 8
    let args = m.GetParameters() |> Array.map (fun p -> if p.Position = 0 then r else p.DefaultValue)
    m.Invoke(null,args)
let sessionFrom generated r =
    let ctor = (t "MultiAreaContinuation").GetConstructors(flags) |> Array.find (fun c -> c.GetParameters().Length = 13)
    let pars = ctor.GetParameters()
    let models = (t "MultiAreaModelSelection").GetField("Phase2", flags).GetValue(null)
    ctor.Invoke([|get "Experiment" generated; models; null; null; get "Options" generated; null; r; null; null; null; null; Enum.ToObject(pars.[11].ParameterType, 0); Enum.ToObject(pars.[12].ParameterType, 0)|])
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
let capture session =
    let view = invoke "ReadView" session [||]
    let fence = ((t "MultiAreaFence").GetConstructors(flags) |> Array.find (fun c -> c.GetParameters().Length = 3)).Invoke([|get "SessionId" view; get "Source" view; get "PlanStateRevision" view|])
    let captured = invoke "CaptureSaveBytes" session [|fence; box "independent r2 probe"; box 1L; null|]
    get "Item2" captured :?> byte[]
let restore decoded = stat "MultiAreaContinuation" "RestoreFromV3" [|decoded;null|]
let items (o:obj) = (o :?> IEnumerable) |> Seq.cast<obj>
let treeCount view = items (get "Areas" view) |> Seq.sumBy (fun ar -> items (get "Trees" ar) |> Seq.length)
let rec root (e:exn) = if isNull e.InnerException then e else root e.InnerException
let refuses label expected action =
    let code =
        try action() |> ignore; "ACCEPTED"
        with e -> string(get "Code" (root e))
    printfn "%s -> %s" label code
    assertThat (code=expected) (label + " expected " + expected)
let oldR = recipe 20261130
let oldG = generate oldR
let newPair = create (recipe 20261130)
let newG = get "Item1" newPair
let newS = get "Item2" newPair
let newR = get "Recipe" newG
let oldS = sessionFrom oldG oldR
let report label g s expectedCount expectedFlag =
    let bytes = capture s
    let d = decode.Invoke(bytes)
    let savedRecipe = get "Recipe" (get "GenesisRecipe" d)
    let headerGenesis = get "Genesis" (get "Header" (get "Envelope" d))
    let result = restore d
    let load = get "Item3" result
    let count = treeCount (get "View" load)
    let refusal = get "RefusalCode" load
    let rawFlag = Encoding.UTF8.GetString(bytes).Contains("\"clearYear0RackCorridor\":true")
    printfn "%s count=%O restored=%d flag=%O rawTrueKey=%b refusal=%A" label (get "TotalStems" g) count (get "ClearYear0RackCorridor" savedRecipe) rawFlag refusal
    printfn "%s recipeHash=%s contentHash=%O headerContent=%O" label (rhash savedRecipe) (get "ContentHash" g) (get "ManifestContentHash" headerGenesis)
    assertThat (count=expectedCount && isNull refusal && rawFlag=expectedFlag && (get "ClearYear0RackCorridor" savedRecipe :?> bool)=expectedFlag) (label+" roundtrip")
    assertThat (rhash savedRecipe = rhash (get "Recipe" g)) (label+" saved recipe identity")
    assertThat ((get "ManifestContentHash" headerGenesis) = get "ContentHash" g) (label+" genesis identity")
    d
let oldD = report "legacy" oldG oldS 288 false
let newD = report "new" newG newS 252 true
let otherR = recipe 1234
let otherG = generate otherR
let otherPair = create otherR
let otherSessionG = get "Item1" otherPair
assertThat ((get "TotalStems" otherG :?> int)=288 && (get "TotalStems" otherSessionG :?> int)=288) "seed1234 counts"
assertThat (string(get "ContentHash" otherG)="36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5") "seed1234 hash"
report "seed1234" otherSessionG (get "Item2" otherPair) 288 false |> ignore
assertThat (rhash oldR = "04a4936e32b69e519449b2964606009433caae19b5cb0b4e73784a3e5619ce04") "legacy recipe hash"
assertThat (string(get "ContentHash" oldG)="5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5") "legacy content hash"
let bytesDecode = (t "ForestMakerRecipe").GetMethods(flags) |> Array.find (fun m -> m.Name="Decode" && m.GetParameters().[0].ParameterType=typeof<byte[]>)
let decodeRecipe text = bytesDecode.Invoke(null,[|Encoding.UTF8.GetBytes(text:string)|])
let json = Encoding.UTF8.GetString(canonical newR)
let falseJson = json.Replace("\"clearYear0RackCorridor\":true", "\"clearYear0RackCorridor\":false")
let earlyJson = "{\"clearYear0RackCorridor\":true," + json.Substring(1).Replace(",\"clearYear0RackCorridor\":true}", "}")
refuses "recipe explicit false" "ForestMakerRecipeNotCanonical" (fun () -> decodeRecipe falseJson)
refuses "recipe wrong key order" "ForestMakerRecipeNotCanonical" (fun () -> decodeRecipe earlyJson)
refuses "recipe non-bool" "SchemaInvalid" (fun () -> decodeRecipe (json.Replace("\"clearYear0RackCorridor\":true", "\"clearYear0RackCorridor\":1")))
refuses "recipe duplicate flag" "DuplicateKey" (fun () -> decodeRecipe (json.Replace(",\"clearYear0RackCorridor\":true}", ",\"clearYear0RackCorridor\":true,\"clearYear0RackCorridor\":true}")))
set "ClearYear0RackCorridor" otherR (box true)
refuses "seed1234 illegal flag" "ForestMakerRackClearanceInvalid" (fun () -> invoke "RequireValid" otherR [||])
let codec = Activator.CreateInstance(t "Saves.GenesisRecipeBlockCodec", true)
let oldBlock = stat "Saves.GenesisRecipeBlockCodec" "EncodeCanonical" [|get "GenesisRecipe" oldD|] :?> string
let falseBlock = oldBlock.Replace("\"beechPercent\":0}", "\"beechPercent\":0,\"clearYear0RackCorridor\":false}")
refuses "save block explicit false with correct legacy hash" "SaveNotCanonical" (fun () -> invoke "DecodeState" codec [|box falseBlock;box 1|])
refuses "old genesis + new flagged recipe" "SaveRecipeGenesisMismatch" (fun () -> restore (decode.Invoke(capture(sessionFrom oldG newR))))
refuses "new genesis + old unflagged recipe" "SaveRecipeGenesisMismatch" (fun () -> restore (decode.Invoke(capture(sessionFrom newG oldR))))
let parseMethod = (t "StrictJson").GetMethod("Parse",flags)
let pm = DynamicMethod("ParseNodeBytes",typeof<obj>,[|typeof<byte[]>|],a.ManifestModule,true)
let pi = pm.GetILGenerator()
pi.Emit(OpCodes.Ldarg_0)
pi.Emit(OpCodes.Newobj,parseMethod.GetParameters().[0].ParameterType.GetConstructor([|typeof<byte[]>|]))
pi.Emit(OpCodes.Call,parseMethod)
pi.Emit(OpCodes.Ret)
let parseNode = pm.CreateDelegate(typeof<Func<byte[],obj>>) :?> Func<byte[],obj>
let nodeDecodeMethod = (t "ForestMakerRecipe").GetMethods(flags) |> Array.find (fun m -> m.Name="Decode" && m.GetParameters().[0].ParameterType<>typeof<byte[]>)
let falseNode = parseNode.Invoke(Encoding.UTF8.GetBytes(falseJson))
let nodeResult = nodeDecodeMethod.Invoke(null,[|falseNode|])
assertThat (not(get "ClearYear0RackCorridor" nodeResult :?> bool)) "node false"
printfn "JNode helper alone accepts explicit false; byte/save-block ingresses above reject it"
refuses "JNode wrong key order" "ForestMakerRecipeNotCanonical" (fun () -> nodeDecodeMethod.Invoke(null,[|parseNode.Invoke(Encoding.UTF8.GetBytes(earlyJson))|]))
let decodeRecipeBytes =
    let m = (t "ForestMakerRecipe").GetMethods(flags) |> Array.find (fun m -> m.Name="Decode" && m.GetParameters().[0].ParameterType=typeof<byte[]>)
    fun (bytes:byte[]) -> m.Invoke(null,[|bytes|])
let checkCounts label g =
    let total = get "TotalStems" g :?> int
    let population = treeCount (get "Experiment" g)
    let lanes = items (get "Lanes" g) |> Seq.toArray
    let laneTotal = lanes |> Array.sumBy (fun l -> get "TotalStems" l :?> int)
    for l in lanes do
        let species = ["SitkaCount";"OakCount";"BeechCount";"ScotsPineCount";"BirchCount";"AlderCount"] |> List.sumBy (fun n -> get n l :?> int)
        assertThat (species=(get "TotalStems" l :?> int)) (label+" species count")
    assertThat (total=population && total=laneTotal) (label+" totals")
let legacy = recipe 20261130
let flagged = recipe 20261130
set "ClearYear0RackCorridor" flagged (box true)
for label,r in ["legacy",legacy;"flagged",flagged] do checkCounts label (generate r)
let variantChanges = [
    "seed", "Seed", box 1234
    "width", "WidthM", box 60
    "length", "LengthM", box 60
    "lanes", "LaneCount", box 4
    "age", "StartAgeYears", box 30
    "stocking", "StemsPerHa", box 2500
    "edge-mix", "SpeciesMix", Enum.ToObject(t "ForestMakerSpeciesMix",1)
    "split-mix", "SpeciesMix", Enum.ToObject(t "ForestMakerSpeciesMix",2)]
for label,prop,value in variantChanges do
    let r = recipe 20261130
    set prop r value
    invoke "RequireValid" r [||] |> ignore
    let g = generate r
    let g2 = get "Item1" (create r)
    assertThat (not (get "ClearYear0RackCorridor" (get "Recipe" g2) :?> bool)) (label+" was opted in")
    assertThat (get "ContentHash" g=get "ContentHash" g2) (label+" session drift")
    checkCounts label g2
    printfn "non-starter %s unchanged count=%O" label (get "TotalStems" g2)
for field in ["SitkaEdgeBroadleaves064";"PureSitka064";"ScotsPineTwoZone064";"WetValleyBirchAlder064"] do
    let r = (t "ForestMakerPresets").GetField(field,flags).GetValue(null)
    let roundtrip = decodeRecipeBytes (canonical r)
    assertThat (r.Equals(roundtrip)) (field+" preset equality")
    invoke "RequireValid" roundtrip [||] |> ignore
    let g = generate r
    let g2 = get "Item1" (create roundtrip)
    assertThat (get "ContentHash" g=get "ContentHash" g2) (field+" preset drift")
    checkCounts field g2
    printfn "preset %s content=%O" field (get "ContentHash" g2)
    set "ClearYear0RackCorridor" roundtrip (box true)
    refuses (field+" illegal flag") "ForestMakerRackClearanceInvalid" (fun () -> invoke "RequireValid" roundtrip [||])
let ta = Assembly.LoadFrom("Tools/MultiRackSitkaP1Lab/tests/Core.Tests/bin/Release/net8.0/SitkaP1.Core.Tests.dll")
let ct = ta.GetType("SitkaP1.Core.Tests.CustomWoodlandPart2Tests",true)
let customFixture = (methodN ct "CustomRecipe" 2).Invoke(null,[|box 5;box 1200|])
let customR = (methodN ct "RecipeFor" 1).Invoke(null,[|customFixture|])
invoke "RequireValid" customR [||] |> ignore
let customDecoded = decodeRecipeBytes (canonical customR)
assertThat ((canonical customR)=(canonical customDecoded)) "custom canonical roundtrip"
let customG = generate customR
let customPair = create customR
assertThat (get "ContentHash" customG=get "ContentHash" (get "Item1" customPair)) "custom creation drift"
assertThat (not(get "ClearYear0RackCorridor" (get "Recipe" (get "Item1" customPair)) :?> bool)) "custom opted in"
checkCounts "custom" (get "Item1" customPair)
let d = decode.Invoke(capture(get "Item2" customPair))
let restored = restore d
assertThat (isNull(get "RefusalCode" (get "Item3" restored))) "custom restore refusal"
printfn "custom fixture count=%O canonical roundtrip + CreateSession + restore PASS" (get "TotalStems" customG)
set "ClearYear0RackCorridor" customDecoded (box true)
refuses "custom illegal flag" "ForestMakerRackClearanceInvalid" (fun () -> invoke "RequireValid" customDecoded [||])
let once = get "Item1" (create legacy)
let twice = get "Item1" (create(get "Recipe" once))
assertThat (get "ContentHash" once=get "ContentHash" twice) "opt-in idempotence"
printfn "CreateSession flagged recipe idempotence PASS"
printfn "COMBINED-INDEPENDENT-PROBE PASS"
;;
#quit;;
FS
```

Exact output from that successful combined run:

```text
legacy count=288 restored=288 flag=False rawTrueKey=false refusal=<null>
legacy recipeHash=04a4936e32b69e519449b2964606009433caae19b5cb0b4e73784a3e5619ce04 contentHash=5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5 headerContent=5aece0857ee5fe342ad76d2cc9a6c3d05f13fa0ac5c6345c19b2f042901e55f5
new count=252 restored=252 flag=True rawTrueKey=true refusal=<null>
new recipeHash=b4ea73cf62b3056b27894a4b841cae1714b91673ee0619abc810bc919b64ff68 contentHash=a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2 headerContent=a26e7517d3f28e4503bff2c5c0d9317dc7da85b64d45236d48d789f118f052d2
seed1234 count=288 restored=288 flag=False rawTrueKey=false refusal=<null>
seed1234 recipeHash=cfb5d1ebf2bc8df5dee55eed094e5cb7b87b6c214a25fa87b15090221e3f8a90 contentHash=36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5 headerContent=36cb19e0c4985f2c573fcb558c3233abf2569b195d1059bac8f433b28d3f3af5
recipe explicit false -> ForestMakerRecipeNotCanonical
recipe wrong key order -> ForestMakerRecipeNotCanonical
recipe non-bool -> SchemaInvalid
recipe duplicate flag -> DuplicateKey
seed1234 illegal flag -> ForestMakerRackClearanceInvalid
save block explicit false with correct legacy hash -> SaveNotCanonical
old genesis + new flagged recipe -> SaveRecipeGenesisMismatch
new genesis + old unflagged recipe -> SaveRecipeGenesisMismatch
JNode helper alone accepts explicit false; byte/save-block ingresses above reject it
JNode wrong key order -> ForestMakerRecipeNotCanonical
non-starter seed unchanged count=288
non-starter width unchanged count=432
non-starter length unchanged count=432
non-starter lanes unchanged count=288
non-starter age unchanged count=288
non-starter stocking unchanged count=400
non-starter edge-mix unchanged count=288
non-starter split-mix unchanged count=288
preset SitkaEdgeBroadleaves064 content=d79fabccf3a9447666c436a08c04895c58934fde19c5b5aaf072103612ae4fde
SitkaEdgeBroadleaves064 illegal flag -> ForestMakerRackClearanceInvalid
preset PureSitka064 content=de0eb3f63d13423336348d3cd4f398b9c4f6ce23d77578e902c25960265a5945
PureSitka064 illegal flag -> ForestMakerRackClearanceInvalid
preset ScotsPineTwoZone064 content=cbcceee6f1b69524e3143f8557541d9f956140ae0617b451f4841da3a42dc9b7
ScotsPineTwoZone064 illegal flag -> ForestMakerRackClearanceInvalid
preset WetValleyBirchAlder064 content=e059344ab1780960bd63cb752bcaf0fd539953c7f45c36e7e67b0bd08500a071
WetValleyBirchAlder064 illegal flag -> ForestMakerRackClearanceInvalid
custom fixture count=704 canonical roundtrip + CreateSession + restore PASS
custom illegal flag -> ForestMakerRackClearanceInvalid
CreateSession flagged recipe idempotence PASS
COMBINED-INDEPENDENT-PROBE PASS
```

Earlier exploratory probe setup attempts encountered F# type-inference, a mistyped preset field name and a duplicate F# binding. They were corrected in the probe, with no repository code/test edit; the complete successful command and results above supersede those setup attempts. Two early inline PowerShell/WSL inspection commands also failed from quoting, and one piped script ended on a CR-related head option error; the corrected base64 transport completed the affected inspections. These are tooling setup errors, not candidate gate failures.

## Residual risks and handoff

- **UI integration dependency, verified by source inspection:** `src/Ui/MultiApi.Woodland.cs:127` previews an unflagged recipe through Generate and will report 288/144 for the starter; `src/Ui/MultiSessionHost.cs:127` creates through CreateSession and will produce 252/126. Both counts are internally consistent with their own recipe, but preview and actual new creation disagree. The builder handoff explicitly discloses this. Reconcile in the separately authorised UI lane, then verify the combined candidate.
- `src/Ui/multi/tutorial/lessons/01-reading-releasing.js:23` still says “about 288 trees”; `tests/tutorial-flow-fix/drive-tutorial-flow.mjs:232` still asserts livingCount === 288. The latter is explicitly disclosed by the handoff; the handoff also flags preview/text nominal counts. The existing browser test cannot be reported green for the cleared starter without that separate update.
- `src/Ui/multi/tutorial/checks.js:24` checks the same starter seed/shape plus economy, not the new flag or count. An old uncleared restored starter can still satisfy that lesson's starter predicate. No tutorial lesson migration or rejection policy was implemented here.
- Browser/rendered flow, Unity, native Windows, performance, real archived saves, post-management legacy starter continuation and an independently built base-vs-candidate exhaustive recipe matrix were NOT TESTED. The save compatibility conclusion combines controlled round-trips, exact legacy hashes, unchanged save verification code and inspection of the restore path.
- This approval is limited to the exact Core repair. The UI dependencies above and the required combined-candidate integration gates remain; it is not approval to claim the complete player-facing candidate verified.
- Dashboard/Drive/coordination updates and published dashboard readback are outside the sole-file review permission and were NOT VERIFIED. Parent/Manager retains that operational follow-up.
- Only this review document is authored on the r2 branch. Code/tests, feature branch and protected main are unchanged; no merge performed. The review commit and push result are reported by the reviewer after publication.

INTEGRATION DECISION: APPROVE
