# Independent review: CSV provenance and walk-rack test

Commit reviewed: `a9ea04710d2c2ffd472777a17b18ee998835f568`
Base: `1cf947268932c295a79ccb07ac8000fd2890a037`, still the `integration/2d-sim` tip when checked.

## Blocking findings

None.

## 1. Blank provenance cells

Correct, loses no data and is honest within the existing contract. The enum has no `Unknown`, and `WithProvenance(Missing)` discards the value. A mutant using `Missing` failed both new tests. `Inferred` plus the note "Provenance is Unknown because the provenance cell was blank." keeps the value and states the real position. The note is served by inspection and shown in the tree detail.

My own probe program ran the unmodified reader:

| Input | Result |
|---|---|
| Empty with LF, CRLF or no final newline; quoted empty; tab; quoted tab and newline; non-breaking and em spaces | All six supplied fields `Inferred` with the note and correct values |
| `dbh_mm` 345, `y_m` axis, `snag` | 34.5 cm, raw 345 kept; conversion, axis and deadwood notes kept before the new note |
| Mix of blank, `OBSERVED` and ` inferred ` rows | Only blank rows get the note; explicit rows unchanged |
| Blank measurements, species or half a position; status `unknown` | Stay `Missing`; nothing invented |
| No provenance column | `Observed`, no note, as before |
| `guess`, `unknown`, zero-width space, `simulated`, short row, negative diameter | Refused |

Readiness did not change for blank rows. No forestry, growth, spacing or cost code changed.

The new tests catch breakage. In scratch copies: base reader 41/43; `Missing` 41/43; note removed 41/43; empty-only check 42/43; earlier note overwritten 42/43; note missing from height alone 42/43.

## 2. Walk-rack journey

The claimed cause is right. `6a21484dc` deliberately introduced Stand Map variants chosen by tree ID, documented in its own handoff, and is already in the base. Calling the shipped `pickSitkaForm` directly gave a roll of 26 for `MA-A-0099`, which draws `CropInterior` as `HighFork` with or without marks. The other three examples cannot vary.

The replacement is stricter: four exact engine forms and four exact display forms, where the old patterns also allowed the B forms. No other assertion, timeout or production UI file changed.

| 1280 run | Result |
|---|---|
| Base driver on this build | Fails at `crop`, `HighFork` against `/^CropInteriorB?$/` |
| New driver, variants removed from the served page | Fails at R1-99 display form |
| New driver, `Wolf` drawn as `HighFork` | Fails at R1-93 display form |

The engine-form assertion was checked by reading only, not by mutating the engine.

## Checks rerun

| Check | Result |
|---|---|
| Release build, SDK 8.0.133 | 0 warnings, 0 errors |
| Upload tests | 43/43 |
| Survey upload API | 160/160 |
| Module graph | PASS, 63 modules |
| Sitka selection | 16/16 |
| Flow A at 1920 | 2/2 journeys (browser and simulated bridge), zero console, page, HTTP, WebGL or overflow errors |
| Flow A at 1280 | 2/2, same |
| Frozen DLL SHA-256 | `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`, not committed |
| `git diff --check`, file fence, `Executed-By` trailers | Clean; four files, all permitted; three of three commits |
| Names, handles, host paths, wording | None found; wording correct |

Not run: Unity, the desktop player, or the separate 50-year driver.

## Notes, not blocking

- N1. The survey screens count blank-provenance values under "Estimated, not measured", which is stronger than "unknown". The tree detail gives the exact reason. Clearer wording needs a UI or enum change outside this fence.
- N2. `IntegrateMarteloscopeReader.ParseDeclaredProvenance` still treats blanks as `Observed`. It is pre-existing, outside the fence and disclosed by the builder.
- N3. A cell containing the word `unknown` is refused, as on base. Accepting it could be a useful follow-up.

INTEGRATION DECISION: APPROVED
