# Scenario 3 landscape feature rules: independent review

- Commit reviewed: `27ee9842d55938859da418f1044b755e774101e1` (tested code `3463eb9ac`), base `55a61357de7bd63add51874b00c3d2accccf1790`
- Reviewer: claude-opus-5-6 (effort medium). Wrote none of the code; changed nothing except adding this file.

## Outcome

Two blocking findings. Both are cases where the layer says "yes" to something false: a footbridge with both ends on
the same bank, and a woodland reported as deer-protected while a gap is open into it. Everything else probed held up.

## Blocking findings

### F-01 (Blocking): a footbridge at a sharp stream bend is accepted with both abutments on the same bank

- Where: `Authoring/LandscapeLayoutRules.cs:277` (`CheckBridge`), abutment test at line 333. Same check is used on load.
- Requirement broken: "abutments on both banks". The code checks the skew against one stream segment and that each pad
  is clear of the channel. It never checks that the pads are on opposite sides of the stream.
- Reproduce, woodland 100 x 80 m, stream `(-10,40) (50,40) (50,110)` (90 degree bend, which the rules allow):
  - **Corridor 2.0 m**, bridge centre `(50,40)`, bearing 35, default 4.0 m span: accepted. The pads are around
    `(48.6,38.0)` and `(51.4,42.0)`, both on the outside of the bend. The deck only touches the bend corner.
  - **Default 4.0 m corridor**, centre `(50.4,39.7)`, bearing 35, span 4.5 m: accepted, same fault.
- `DetectStreamPathCrossings` also recommends it: with the 2.0 m stream and a straight path through `(50,40)` at bearing
  35, 40 or 45, the suggested bridge is bearing 35 with `SuggestedBridgeAccepted = true`.
- Extent, from a sweep of centre (within 0.5 m of the bend), bearing and span at 0 to 90 degree bends in 10 degree
  steps. No case was found at 70 degrees or less, or at corridors of 5 or 6 m.

  | Corridor | Bend | Same-bank / accepted |
  |---|---|---|
  | 2.0 m | 80 | 16 / 1233 |
  | 2.0 m | 90 | 142 / 746 |
  | 3.0 m | 90 | 36 / 248 |
  | 4.0 m | 90 | 5 / 37 |

- Suggested fix: also require the two pads to lie on opposite sides of the stream, for example that the deck axis
  between the pad centres crosses the centreline an odd number of times. Touching a vertex must not count as a crossing.
  Add tests for the cases above.

### F-02 (Blocking): `EnclosedProtected` is reported with an open gap up to about 4 m wide into the woodland

- Where: `Authoring/LandscapeDeerEnclosure.cs:55` and `:61`.
- Requirement broken: deer enclosure must be honest. The check asks whether the loop is close to the boundary and the
  boundary is close to the loop. It never asks whether the loop goes around the woodland. A thin C-shaped ring (out
  along the edge, back 1 m inside it) passes both tests.
- Reproduce, same woodland, one closed intact deer fence with no openings and gap width `g`:
  `(50+g/2,0) (100,0) (100,80) (0,80) (0,0) (50-g/2,0) (50-g/2,1) (1,1) (1,79) (99,79) (99,1) (50+g/2,1)`.
  - `g` = 1, 2, 3 and 3.9 m: `EnclosedProtected`, "An intact deer fence encloses the whole woodland...".
  - With `g` = 3.9 m, a straight walk from `(50,-1)` to `(50,40)` never comes nearer than 1.95 m to a fence.
  - `g` = 4.5 m: correctly `PartiallyFenced`.
  - Two open runs joined end to end into the same shape give the same wrong answer.
- This is an unusual shape, but the planner accepts it, so a player could draw it.
- Suggested fix: also require the loop, as a ring, to contain the woodland interior away from the 2.0 m edge band (for
  example, compare enclosed ground, or test that interior points are inside the ring). Add both shapes as tests.

## Notes (not blocking)

- **N-01, loader can throw on malformed Unicode.** `Authoring/LandscapeLayoutSerializer.cs:156, 365, 448, 467, 483`.
  Replacing an id or a field name with the JSON escape `"\ud800"` throws `InvalidOperationException`; the same character
  raw throws `ArgumentException`. The class comment says loading never throws. The serializer cannot write such text, so
  this needs a hand-made file. Worth fixing in the same repair by turning both into `MalformedJson`.
- **N-02, clipped corridors are not part of the public result.** `Authoring/AuthoringGeometry.cs:143`. Clipping is only
  used to measure length inside. An accepted layout keeps the full line (a stream entered from x = -500 to 600 is stored
  that way), and there is no public clipped shape in this layer. It is not blocking because the raw line is documented,
  the clip helper is deterministic, and `sitkap1-ui` can already see Core internals. The test at
  `AuthoringPlannerTests.cs:64` checks the P1 helper, not an output of this layer. The UI task should be told to clip, or
  a small public query added.
- **N-03, bridge past the end of a stream.** For a stream ending inside the woodland at `(50,40)`, a bridge centred at
  `(50.4,40)` is accepted. It follows the 0.5 m centre tolerance. The F-01 fix will probably settle it.
- **N-04, loops with a spur read as partial.** A complete deer-fence loop of open runs with a short spur at one join
  reports `PartiallyFenced`. This is on the safe side and is stated in the handoff.

## What I ran

- Read all nine new source files, the P1 strip geometry they rely on, and the fixtures and clipping test.
- Scratch console project outside the repository compiling `src/Core/LandscapeFeatures/**` with SDK 8.0.133: 0 warnings,
  0 errors. Run under the `de-DE` culture. The first combined run took 3 min 43 s, longer than the one minute asked for;
  the confirmation run was short.

| Probe | Result |
|---|---|
| Bridges around bends, sampled centres, bearings, spans and corridors | F-01 |
| Deer loops: C-rings, joined runs in mixed directions, 0.49 / 0.51 m gaps, concave edge, gates, stile, breached, planned | F-02; all others as documented |
| Oblique and bent racks against a 5 mm sampled check (56,732 fences; cases within 12 mm of the limit skipped) | 0 wrong accepts, 0 wrong refusals |
| Rack shortfall 0.349 / 0.35 / 0.3500001 / 0.351 m | accept, accept, refuse, refuse |
| Moving or removing the gate that keeps a rack open; removing or reshaping its fence | all refused |
| Tree exclusion on a concave woodland (882,000 tree checks) | no tree left in a stream, path or bridge; order and identity kept; reason agrees; living conflict ids match |
| Bridge suggestions marked accepted, then placed | all accepted |
| 24,000 random operations on two woodlands, run twice | no throw, input never changed, every accepted layout valid, JSON byte-identical after reload, both runs identical |
| About 21,500 JSON edits (value swaps and character changes) | no throw; every file that loaded passed the rules |
| Hand-made Unicode, byte order mark, truncated, empty, repeated field | N-01; the rest refused properly |
| 21,609 calls with extreme coordinates | no throw |

- Scope: no file changed outside the allowed folders; no P1 source file changed; all three commits carry `Executed-By`;
  no personal name or absolute home or media path found in the diff.

## What I relied on and did not run

- Coordinator: Release solution build (0 warnings, 0 errors) and landscape suite 90/90 with the P1 digest unchanged.
- Builder: Core.Tests 560/560. The coordinator's rerun was in progress and I have not seen its result.
- Not run: Unity, browser or desktop checks. This layer is not wired into any of them.

First-round decision: NEEDS CHANGES

# Repair 1 re-review

- Commit reviewed: `1d1c659d7e97dee20c4f572ef2ca49cdfc694ccd` (tested code `876bb3169`), delta from
  `27ee9842d55938859da418f1044b755e774101e1`
- Reviewer: claude-opus-5-6 (effort medium), a fresh reviewer who wrote none of the code. Only this file was changed.

## Outcome

Both blocking findings are fixed. No new blocking findings. Four new notes, none of which needs another repair.

## Earlier findings

| ID | Status | Evidence |
|---|---|---|
| F-01 | Fixed | Both first-review cases are refused with `BridgeNotAcrossStream`. In 342,720 attempts around bends, 96,192 bridges were accepted and none had both abutments on one bank. The old code wrongly accepted 43 of the same attempts; the new code refuses exactly those 43 and nothing else. |
| F-02 | Fixed | The first-review ring reads `PartiallyFenced` at gaps of 1, 2, 3, 3.9 and 4.5 m. Of 2,500 doubled-back fences on random woodlands, none read as protected. All 521 genuine rings, and the same rings split into two runs, still read as `EnclosedProtected`. |
| N-01 | Fixed | 16,716 edits putting lone surrogates, valid pairs and null characters at every position of a full layout file: no exception, every refusal structured. |
| N-02 | Fixed | A stream drawn from x = -500 to 600 across a U-shaped woodland returns two pieces, 0 to 30 and 70 to 100. A null feature returns none. |
| N-03 | Fixed | On a stream ending at x = 50, bridges at 50.4, 50, 49.5 and 49.31 are refused; 49.3 and 49 are accepted. |
| N-04 | Left as agreed | Safe side; stated in the handoff. |

## New notes (not blocking)

- **R-01, a side arm about 4 m wide or less is not checked on its own.** `Authoring/LandscapeDeerEnclosure.cs:191`
  (`CorePoints`). When the main woodland has points deeper than 2.05 m, only those are tested. Reproduce: a 100 x 100 m
  woodland with a 40 m long side arm 4.0 or 4.2 m wide, a proper fence round the main part, and in the arm a fence
  doubled back 1 m inside with a 2 m gap. Result: `EnclosedProtected`, although deer can enter the arm. At 4.5 m wide
  and above it is correctly `PartiallyFenced`, also on a 1,000 x 1,000 m woodland. The main woodland is still closed off.
  This needs both an arm no wider than an extraction rack and a doubled fence inside it, so it is not a realistic
  layout. The handoff's stated limit covers slivers between grid points but not a whole narrow arm; add a line there.
- **R-02, very narrow angled strips can be denied protection.** Same method, the fallback for woodlands with no deep
  grid points. In a strip 1.5 to 4.15 m wide, lying at an angle to the grid, a sound ring set 0.2 to 1.2 m inside the
  edge can read `PartiallyFenced` with the "doubles back on itself" sentence. Reproduce: strip 80 x 3 m turned 28
  degrees, ring 0.9 m inside. Rings on the edge itself were never denied. This errs on the safe side and only affects
  woodlands about as wide as one extraction rack. The fallback accepts points up to one grid step shallower than the
  deepest; on such strips that step is up to 1 m.
- **R-03, the skew limit uses the reach nearest the bridge centre, not the reach the deck crosses.**
  `Authoring/LandscapeLayoutRules.cs:314` and `:327`. Near close bends an accepted deck crossed its reach up to 55 degrees off
  square. Both abutments were on opposite banks and clear of the channel. This is the documented rule and was the same
  before the repair.
- **R-04, enclosure check time.** One check took 53 to 144 ms on woodlands 100 to 1,000 m across with up to 8 corners,
  0.7 s at 500 m with 200 corners, and 3.5 s at 1,000 m with 1,000 corners (before the repair: 20 to 50 ms, 0.15 s and
  1.0 s). First calls include start-up time. Acceptable for an on-demand check; the UI task should not run it every frame.

## Effect on layouts that were accepted before

1,500 random layouts were built and saved with the old code, then loaded with the new code. 1,442 loaded and saved back
byte for byte the same. The other 58 were all refused because a bridge stood within 0.70 m of a stream's end, which is
the intended N-03 change. Nothing uses this layer yet, so no player save is affected.

## What I ran

Scratch console project outside the repository compiling `src/Core/LandscapeFeatures/**`, SDK 8.0.133, 0 warnings, run
under the `de-DE` culture, built once against `27ee9842` and once against the commit under review. No single probe run
took longer than 40 s.

| Probe | Result |
|---|---|
| First-review reproductions on old and new code | Faults present on old, gone on new |
| Streams with up to five bends 0.6 to 6.6 m apart, half on whole-metre points so corners fall exactly on the deck line; corridors 2 to 6 m; checked by counting crossings along random detours, not by the rule's own method | See F-01 |
| Doubled-back and genuine deer rings on random concave woodlands about 6 to 60 m in radius; single rings and two runs in mixed directions | See F-02 |
| Strips 1.5 to 6 m wide, 8, 30 and 80 m long, at 13 angles: 3,568 doubled-back fences and 2,340 genuine rings | No false protection; 267 denials, all as R-02 |
| Side arms 4 to 8 m wide | R-01 |
| 663 stream and path crossings | Every suggestion marked accepted could be placed with abutments on both banks; all 258 "would fit instead" bridges could be placed; none of the 88 "no footbridge fits" notes was disproved; slowest 32 ms |
| 1,500 random sequences of up to 14 operations, each run twice | No exception, input never changed, every accepted layout valid, same result both times, JSON identical after reload |

Scope: the delta and the whole branch change only the allowed folders; no P1 source file changed; all five commits carry
`Executed-By`; no personal name or absolute home or media path in the diff.

## What I relied on and did not run

- Coordinator, on this commit: Release solution build (0 warnings, 0 errors), landscape suite 100/100, P1 digest unchanged.
- Builder, on `876bb3169`: Core.Tests 560/560. The coordinator's rerun was in progress and I have not seen its result.
- Not run: Unity, browser or desktop checks. This layer is not wired into any of them. The first review's rack, gate and
  tree-exclusion sweeps were not repeated because the repair does not touch that code.

INTEGRATION DECISION: APPROVED
