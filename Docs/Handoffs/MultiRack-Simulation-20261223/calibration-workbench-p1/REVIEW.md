# Independent review: Silviculture Calibration Workbench, Phase 1

- Commit reviewed: `5a622e0dabf5180ff6d315a213105e17c2ebc97d` (base `53f2fb5e238ef94b7656f586c4f6b4f72a8ee091`)
- Reviewer: Claude Opus 5.6 (medium). Did not write the work. Headless Chromium only; Unity not opened.

INTEGRATION DECISION: NEEDS CHANGES

The verdicts are right: every explained verdict I checked matches production. Some of the **reasons** are wrong, on the
fresh stand and after a single mark. Reasons are the purpose of this tool, and the chat receives the same text as
authoritative context. The server, security and player-isolation work is sound.

## Blocking findings

Paths are under `Tools/MultiRackSitkaP1Lab/`. "Explainer" is `src/Core/MultiArea/Calibration/CalibrationExplainer.cs`.

**F1. Trees that leave the Crop set are blamed on the 7 m coverage rule when that rule did not remove them.**
Explainer:200 (reason built at :238; delta reasons reuse it in `CalibrationWorkbench.cs`, `Delta`).
- Reproduce: fresh stand, select R1-2, Mark Crop, open What changed. R1-15 "left — … Not needed by the fallback: Crop
  candidate R1-24 is 2.2 m away, inside the 7 m coverage radius". R1-24 was already a candidate at that distance *before*
  the mark, while R1-15 was being offered.
- Real cause: R1-15 was a rack-gap choice (`FillRackGaps`), which ignores 7 m coverage but requires 8 m from any marked
  Crop Tree (`RackGapClearanceM`). R1-15 is 6.63 m from R1-2. No gate or reason ever uses that rule.
- Extent: marking each of the 246 trees in turn, 85 marks give at least one such reason (100 exits) where the named tree
  was a pocket-kept candidate both before and after. Of 215 exits blamed on coverage at 5.5-8 m from the mark, 152 are
  decided by the 8 m clearance: moving only the tree's X in the production `Select` input, it is refused at 7.95 m and
  offered at 8.05 m.
- Needed: explain rack-gap entry and exit separately from radial coverage, including the 8 m clearance and the
  8-stem run. The promotion text (Explainer, gate `fallback`) should also say which of the two applied.

**F2. Compare can name a "Deciding factor" that the winner failed and the loser passed.** Explainer:488 (first differing gate).
- Reproduce: fresh stand, click R2-56, Shift+Click R1-111. "R2-56 is a Crop candidate and R1-111 is not. Deciding factor:
  DBH threshold — R2-56: DBH 19.8 cm … below it. R1-111: DBH 22.9 cm …". DBH favours the loser. R2-56 is offered by the gap
  fallback.
- Extent: 473 of the 10,640 fresh-stand pairs that have a winner. The key can be form, vigour or DBH.
- Needed: when there is a winner, the deciding factor must be what admitted it and what stopped the other tree.

**F3. The stronger-neighbour reason says "so the engine offers it instead" when the engine does not offer that neighbour.** Explainer:133.
- Reproduce: fresh stand, inspect R1-3. It says R1-8 is offered instead; R1-8 is "Not a Crop candidate". Likewise R1-51
  (R1-45), R1-68 (R1-65) and R1-77 (R1-78).
- Extent: 16 of the 83 fresh-stand stems with a stronger neighbour.

**F4. Habitat reasons hide a full rack and say "several" for one tree.** Explainer:330 and :333.
- Reproduce: fresh stand, Habitat mode, inspect R1-101: "Within 8 m of several accepted trees (R1-96 2.0 m); removing any one
  alone would not let it in." Only one tree is near. Removing it does not help because the rack already held its 3 when
  R1-101's turn came, but the cap gate shows Info, not Fail, because `capped` requires that no accepted tree is near.
- Extent: 4 of the 7 eligible but unselected stems on the fresh stand (R1-83, R1-101, R2-62, R2-125). R1-83 does have two
  near trees; its cap failure is hidden in the same way.

The committed tests check verdicts and set membership against production, but not whether general reasons are true, so all
four pass today. The repair should add checks for these examples.

## Owner decision still open (not a reviewer finding)

Core test `644 B-01` fails because it allows file writes only in two reviewed save stores. Whether to extend that list is
the owner's decision, and the commit cannot be approved while it is open. Facts for that decision:
- `src/Ui/Calibration/CalibrationFileSeam.cs` is the only place in the new code that writes files (source search). The
  `claude` program it starts manages its own files.
- Names come from the server only (UTC time plus random hex), files use CreateNew, and I observed folder mode 700 and file
  mode 600. A symbolic-link folder is refused. The temporary CLI folder was gone after success, failure, too much output
  and a dropped connection.
- Two small gaps are listed as N1 and N2.

## Notes (not blocking)

- N1. `CalibrationFileSeam.cs:27`: if the configured casebook folder is an existing file or cannot be created, the page
  gets a 500 "Outcome unconfirmed" and the server's own stderr shows the path. A plain refusal would be clearer. Nothing is overwritten.
- N2. The symbolic-link refusal is skipped if `CCF_CALIBRATION_CASEBOOK_DIR` ends in `/`. Only the server's owner can set it.
- N3. `CalibrationService.FromEnvironment` gives the scrubber the untrimmed key, while the providers trim it. With a trailing
  newline only the `sk-…` pattern protects it. Real keys have that shape, so nothing leaked; trim both.
- N4. `RankInRack`, the pocket `keptBefore` count and the DBH cut rank restate production ordering, and 8 m, "1 m shorter" and
  "three strongest" are typed in rather than read. They affect wording only, never a verdict, but can drift.
- N5. Mark Habitat on a Crop Tree replaces the Crop mark (production behaviour), but the banner does not say so.
- N6. After a browser reload the toolbar says "No tree selected" while the live context still names, and sends, the old selection.

## R1-78 vs R1-85: confirmed from the engine

| | R1-78 | R1-85 |
|---|---|---|
| Position (x, z) | 13.528, 25.227 | 13.409, 27.556 |
| DBH, rank of 246 | 20.1 cm, 128 | 23.2 cm, 42 |
| Crown, stem | Co-dominant, straight | Co-dominant, straight |
| Base rule (cut 22.8 cm) | Fails | Passes |
| Fresh Crop candidate | No | No |

They are 2.332 m apart. R1-85 is dropped from the pocket led by R1-92, which keeps R1-92 and R1-110. Marking R1-85 through the
production command takes candidates from 56 to 55: R1-82 and R1-85 enter; R1-79, R1-88 and R1-92 leave. R1-78 is never a
candidate. The hand-off's account is correct.

## What I ran

| Check | Result |
|---|---|
| Solution and UI builds, Release, SDK 8.0.133 | `0 Warning(s)`, `0 Error(s)` each |
| Calibration engine tests | `CALIBRATION-SUMMARY checks=11 passed=11 failed=0` |
| API test | `CALIBRATION-API passed=57 failed=0` |
| UI driver, both sizes | `CALIBRATION-UI passed=62 failed=0` (first run stopped: Chromium is not at the driver's default path here; passed with `CHROMIUM` set) |
| Module graph | `MODULE-GRAPH PASS: 52 modules` |
| `.p0ref` DLL sha256 | unchanged, `9a99f781…934b3` |

- **Truth probe:** 77 stand states (18,942 tree explanations) and 874 deltas, covering Crop, Habitat, Pending Fell, Clear and
  random mixes. No verdict mismatches, no wrong delta sets, no exceptions. F1-F4 came from this probe.
- **Accessors:** `StrongerNeighbourIds` adds one small dictionary copy per `Select`; `ReleaseRivals` changes visibility only.
  Neither changes behaviour or adds meaningful cost.
- **Scope:** only allowed files changed.
- **Guards:** wrong Host, Origin, token and method on every new route, plus content type, unknown member, malformed and
  oversized bodies on every POST: 0 misses. The path rewrite bypasses nothing (encoded slashes, dot segments, extra segments,
  double slash, POST, query override).
- **Keys and script injection:** no planted `sk-…` key reached a response, error, casebook or log. HTML in notes, messages and
  replies stayed text.
- **Chat routes:** the mock is refused in normal mode even with its other test variables set. Sonnet 5.5 is not offered.
- **CLI child:** one short real message with the workbench's flags reported `tools: []` and `mcp_servers: []`; settings files are
  not loaded. With a stand-in `claude`: no API key or other token in its environment, output capped, and its whole process tree
  gone after a dropped connection.
- **Player isolation:** the `/multi` view was byte-identical after workbench marks, tags, chat and casebook; no save files appeared.
- **Page by hand, 1920x1080 and 1280x720:** marking, comparing, tagging, three modes, clear, refusal, casebook save and cancel,
  reload, reset. All 246 trees are clickable at Fit, with no sideways scroll. I viewed the three committed screenshots and a
  selection of mine; the layout is usable at both sizes.

## Not tested

- The full Core suite and the 9 anchors (559/560 and 9/9 are the builder's figures).
- The real Anthropic and OpenAI services, the full 120 s timeout, and Windows.
- Extend reasons beyond reading them against the engine source and the committed test.
