# Independent review: host-path scrub in asset provenance, pack scripts and tests

- **Commit reviewed:** `d8bf1cf6d9ca9bf7c276ed7a8106e6991a0a3ed7` on `chore/multi-2d-username-path-scrub-20261219`. That is one commit, `887a8de1..d8bf1cf6`. Its merge-base with `origin/integration/2d-sim` is `887a8de19af0042ca31b4327290ed704ed9b1232` (confirmed).
- **Reviewer:** Independent Reviewer, Claude Opus 5.5, in a fresh worktree. I changed nothing in the work under review.
- **Rules followed:** I ran no asset packer and regenerated no binary or generated block.

All paths below are under `Tools/MultiRackSitkaP1Lab/` unless shown otherwise.

## Summary

The change does what the owner packet asks. It touches exactly the 13 files in the fence. Only path strings, usage docstrings and the stated `CCF_WORKSHOP_DIR` fallback changed. I compared the JSON structure of the base and head versions of all six provenance files. The only fields that differ are the path fields: `source.exportsPath` or `source.workshopPath`, plus `source.thirdPartyCc0Sources.reference` in paths-road. No hash, byte count or other field moved. All seven tests pass with the same counts as the base. When no workshop folder is present, the two edited tests give byte-identical output to the base. They still reach the workshop checks when `CCF_WORKSHOP_DIR` is set. The privacy scan of `src/**` and `tests/**` is clean. I found no blocking issues.

## Findings

### N-1 (NOTE): two tracked files outside the fence still name a host path

The following files in `Tools/MultiRackSitkaP1Lab/` still contain a `/media/<user>/...` path. Neither is under `src/**` or `tests/**`, and both are outside this task's fence:

- `evidence/README.md:2`: "Durable evidence belongs under `/media/<user>/Files/CCF/Verification/`, not in the repository." (tracked)
- `.gitignore:13`: a comment that "durable evidence lives off-repo under /media/<user>/Files/CCF/Verification".

If the public package ships either file, it carries the host username.

**Reproduce:**
```
grep -rniI -e '/media/' -e '/home/' -e 'C:\\Users' Tools/MultiRackSitkaP1Lab
```

**Suggested fix:** a separate small scrub, or exclude these files from the package.

### N-2 (NOTE): the deadwood and regen packers fail without naming the folder or the variable

This happens when neither `CCF_WORKSHOP_DIR` nor `--workshop`/`--exports` is given. Then `defaultExports` (`<asset-workshop>/<pack>/exports`) is resolved against the current working directory. `read_inputs` stops with `DEADWOOD FAIL: missing input glb/...` (or the REGEN equivalent) and exit code 1. This happens before anything is written.

The failure is safe and loud, but it doesn't mention the folder it looked in or the `CCF_WORKSHOP_DIR` variable. Packing from a literal `<asset-workshop>` folder could only happen if someone created that folder in the working directory and filled it with files that match every pinned SHA-256. In that case the output would be byte-identical anyway, so it isn't a realistic silent-failure path.

The docstring line `pack-deadwood.py --check` (and the same line in pack-regen) doesn't say that `--check` now also needs the variable or a flag.

### N-3 (NOTE): intended behaviour change for the deadwood and regen packers

Before this change, running either packer with no flag on the owner's machine read the hard-coded drive path. Now it needs `CCF_WORKSHOP_DIR` or an explicit flag. The owner packet asked for this. Pack outputs and provenance content are unaffected.

### Judgement on the builder's design notes

**The `__main__` fallback is correct.**

- It inserts `--workshop $CCF_WORKSHOP_DIR/<workshopName>/exports` only when the variable is non-empty and the argument list has no `--workshop`/`--exports` (bare or `=` form).
- It is inserted at position 1, and argparse keeps the last value it sees. So even an abbreviated flag such as `--works /X` still overrides the injected value.
- I checked this with an isolated argparse simulation of the same condition and parser definition, not with a packer run. Results:
  - No variable: placeholder default.
  - Variable set: env folder.
  - Variable set plus `--workshop /X`, `--exports=/X` or `--works /X`: `/X`.
  - Empty variable: placeholder default.

**It can't leak a real path into provenance.**

- `pack-workshop-common.py` uses `args.workshop` only at line 311, to read inputs.
- Provenance `source.exportsPath` is always `pack['defaultExports']`, which is now the placeholder.
- The `command` string uses only `workshopName`.
- `render_block` never sees the folder path, so `geometry.js` content can't change.

**`--check` consistency still holds for all five scripts.** Each script's recorded path constant is now the same placeholder string as in the committed JSON:

- deadwood and regen, through `defaultExports`;
- ground, paths and pine, through their literal `exportsPath`/`workshopPath`/`reference` strings.

`hedgerow-provenance.json` is the historical Pass 2 file. `pack-hedgerow.py` documents that file as never rewritten, and no script generates its `workshopPath`. So the edit there can't break any `--check`.

**No test pins a changed path field.** I confirmed this with a grep for `exportsPath|workshopPath|thirdPartyCc0Sources|asset-workshop` across `*.mjs`, `*.js`, `*.py`, `*.cs`, `*.ps1` and `*.sh`. The only hits are the 13 changed files and the forbidden-but-untouched `pack-workshop-common.py:342`, which reads `pack['defaultExports']`.

## Checks run (by this reviewer, on `d8bf1cf6`)

### Diff and fence

| Check | Result |
|---|---|
| `git diff --name-only 887a8de1..d8bf1cf6` | 13 files, all inside the fence |
| Forbidden files (`trees-provenance.json`, `pack-trees.py`, `pack-workshop-common.py`, `geometry.js`, `view25d/*.js`, packed binaries, other tests) | Untouched |
| Handoff note | None was written |
| `git diff --check` | Clean |

### Structure and syntax

| Check | Result |
|---|---|
| Base-vs-head JSON structural diff of the 6 provenance files | Only the path fields listed in the summary differ |
| `json.load` on every `*-provenance.json` in `assets/` (10 files) | OK |
| `py_compile` on the 5 changed pack scripts | OK (I deleted the generated `__pycache__` afterwards) |
| `node --check` on the 2 changed tests | OK |

### Tests

I ran each test with `NODE_OPTIONS=--no-warnings` and `CCF_WORKSHOP_DIR` unset:

| Test | Assertions | Exit |
|---|---|---|
| `view25d-slice/test-sitka-pass7.mjs` | 26 PASS | 0 |
| `view25d-slice/test-beech-pass5.mjs` | 33 PASS | 0 |
| `view25d-slice/test-oak-pass5.mjs` | 28 PASS | 0 |
| `view25d-slice/test-hedgerow-foundation.mjs` | 259 PASS | 0 |
| `view25d-management-graphics/test-mg-units.mjs` | 127 PASS | 0 |
| `view25d-slice/test-paths-road-assets.mjs` | 27 PASS (two NOTE lines: workshop absent, both checks skipped) | 0 |
| `view25d-slice/test-workshop-payload.mjs` | 35 PASS (two INFO lines: workshop absent) | 0 |

### Comparison with the base

I ran the two edited tests in a throwaway worktree at `887a8de1`. They gave 27 and 35 PASS, and their full stdout/stderr was byte-identical to the head run (`diff -q`).

### Edited tests with `CCF_WORKSHOP_DIR` set

I used a scratch fake folder outside the repo. No packer was run, and I deleted the folder afterwards.

**`test-workshop-payload.mjs`.** The fake deadwood and regen `SHA256SUMS.txt` files were built from the committed provenance pins.

| Run | Result |
|---|---|
| Fake files with correct pins | 37 PASS (35 + 2 workshop assertions run), exit 0 |
| One regen hash altered | `AssertionError: REGEN: all 16 pins equal the workshop SHA256SUMS.txt entries`, exit 1 |
| `CCF_WORKSHOP_DIR=` (empty) | 35 PASS (falls back to the placeholder, skips) |

**`test-paths-road-assets.mjs`.** I used a dummy `SHA256SUMS.txt` and `asset-manifest.json`. The workshop branch was entered and failed as expected: `AssertionError: workshop present: its manifest and SHA256SUMS.txt agree with every pin`, exit 1.

This shows the variable is honoured and the workshop checks still bite.

### Privacy scan

The scan was case-insensitive over `src/**` and `tests/**`. The patterns were:

- `C:\Users`, `C:/Users`, `/home/`, `/media/`;
- the drive label from the base diff;
- both host usernames visible in the base diff (as words and as path segments);
- the git login and the email local part.

Result: **no matches.**

- A whole-word match on the shorter username hit only an unrelated two-letter local variable (a hover point) in `tests/view25d-management-graphics/drive-ui-controls.mjs:501-523`. It is not a path.
- The commit message is clean.
- Across all of `Tools/MultiRackSitkaP1Lab/`, the only hits are the two files in N-1.

## Not verified

- **Real workshop cross-check:** the actual workshop exports folder isn't mounted on this machine, so the comparison against real `SHA256SUMS.txt` and manifest files wasn't run. The fake folder only shows that the code path is reached and that it fails on a mismatch.
- **Packer runs:** I ran no packer, not even `--check`, as the rules require. So `--check` reproducibility is established by reading the code, not by running it.
- **UI Release build and module-graph gate:** I didn't rerun these, because the change touches no C#, no runtime JS and no files copied into the build. I rely on the builder's report (0 warnings / 0 errors, PASS) and the coordinator's confirmation.
- **Unity:** not relevant. No Unity files are in scope.

INTEGRATION DECISION: APPROVE
