# Independent review of the Stand Map colour themes

Reviewer — OpenAI Codex, GPT-6.2-sol, medium reasoning effort. Separate from implementation and coordinator browser testing.

- Base `610d9296f3b1d4fa39750d4bd8776a3fe650557d` (`origin/integration/2d-sim`).
- Reviewed candidate `bcec75774eaf91d7703ccab72a231a094420c8ba` on `review/multi-2d-ui-color-scheme-v1`. The source and test commit is `0fe9eafa1a4647c8fc2cc3df411093281dcc22f4`. The actual order after it is `f9205171`, `b6132a4a`, `bcec7577`, all handoff-only.
- A fresh fetch found `origin/feat/multi-2d-ui-color-scheme-v1` at `72891d9374441dec14e1c6829ed40f88ff01f00b`. Its sole delta from the reviewed candidate is one coordinator ledger entry recording this review dispatch. The review stays on the requested commit. The live `origin/main` coordination board at `bdeb6a324acaf4129c10fb0846faac8b64974360` contained no colour-scheme lane. The task packet and dispatch supply this review's scope.

## Acceptance criteria

Paths under `src/`, `build/` and `tests/` are relative to `Tools/MultiRackSitkaP1Lab/`. Commands in the gate output section ran from that directory under WSL Ubuntu with Node v26.14.0.

| Criterion | Result | Evidence |
|---|---|---|
| Allowed paths and protected scope | PASS | `git diff --name-status 610d9296..bcec7577` lists 16 files, all within the packet allowlist. `git diff --stat 0fe9eafa..bcec7577` lists nine paths under this handoff only. The full diff leaves Core, 2.5D, tutorial, Assets, Packages, ProjectSettings, Docs/Project, fixtures, wwwroot, main.js, MultiRoutes.cs, project files and gates untouched. `git diff --check 610d9296..bcec7577` exits 0. |
| Shipped Charcoal chrome and identical status accents | PASS | Base-to-candidate diff of `src/Ui/multi/multi.css`. Every existing colour declaration is byte-identical. The unchanged root at lines 3–17 supplies the default palette and all gold, approved, blue, pending, danger, exec, alert, notice, crop, reference, draft, dead and stump tokens in both themes. The shipped gold, approved and danger-edge hexes are `#d9b866`, `#88c5e8` and `#e0a097`. The addition changes header geometry only through the new control. |
| Spruce scope and cascade | PASS | `src/Ui/multi/multi.css:20` overrides eleven chrome properties. Its specificity (0,1,1) beats the later `:root` (0,1,0) at line 1112 on the same element. `.ov-pill` uses that winning `--ov-bg` at line 1125. Blue tint remains in `--ov-edge`, status dividers, the Ground overlay control, legend panel and map surfaces (lines 13, 185, 257, 1112, 1146, 1150). The packet permits these existing literals and map surfaces to stay. |
| Storage key, valid values, fallback and change | PASS | `src/Ui/multi/store.js:827` through EOF. The allowlist makes `getItem('ccf-theme')` equivalent to the requested fallback for empty or absent values and also rejects unknown nonempty strings. A blocked read resolves to Charcoal. A blocked write preserves the explicit choice for the current page. One native change listener updates root, control and key. Targeted Node assertions reproduce this. Coordinator reload confirms browser persistence in its static fixture. |
| Dark startup background in the source | PASS | Early dark colour-scheme metadata and stylesheet at `src/Ui/multi/multi.html:6` plus dark root/body at `src/Ui/multi/multi.css:3` and line 28 make both the UA scheme and CSS defaults dark. The deferred module can still allow a Charcoal frame on a Spruce reload. |
| First-paint ordering and no white frame observed on reload | NOT TESTED | `src/Ui/multi/multi.html:10` is a deferred module. The coordinator's settled background samples do not observe first paint. |
| WCAG 2.1 AA body-text palette | PASS | Independent calculation below from `src/Ui/multi/multi.css:3` and line 20. The lowest of 30 solid-surface pairs is Spruce faint/on panel-3 at 4.6533:1. Body text alone is at least 10.4024:1. |
| Accessible name, DOM order, focus and status ARIA | PASS | `src/Ui/multi/multi.html:619` through the status group close. One labelled native select sits after the stand metrics and before the alert button (when shown) and Advance Year. `role="group"` and its name stay intact, as do the alert controls and expanded state. `src/Ui/multi/multi.css:36` provides the existing 3px focus outline. `src/Ui/multi/main.js:1734` excludes selects from application hotkeys. The new listener handles change only and adds no Tab trap. The app's pre-existing Escape and open Work Plan logic stays in place at line 1862. This is source inspection. |
| Header fit at 1280×720 and 1920×1080 with the fixture | PASS | [Coordinator render](coordinator-evidence/RENDERED-CHECK.md) and [raw measurements](coordinator-evidence/rendered-check.json). At 1280×720 the 88.2×32px select sits in a pill spanning x=565.9–982.0 with map right x=990.0. At 1920×1080 the pill spans x=1112.2–1592.0 with map right x=1600.0. Both themes have these measurements. The fixture removes blank-start with a stub main.js and leaves the cash, hours and alert items hidden. |
| Loaded app layout and native keyboard interaction | NOT TESTED | Both overlays are absolutely positioned at `src/Ui/multi/multi.css:1122`. Status items do not wrap and the pill grows leftward. At 1280×720, live cash/hours, longer stand figures and an alert could use the clearance to the left toolbar. The fixture does not test their simultaneous presence or native keyboard input, and I did not repeat the renderer run. |
| Module, byte and script constraints | PASS | `node build/2d-gate/module-graph.mjs`, exit 0. `store.js` remains import-free L0. There are 31 reachable modules, LF-only with zero BOM/CR, one exact external module script tag and zero inline scripts. No application dynamic imports were added. The existing allowlisted 2.5D import in main.js remains. The test-only dynamic import cache-busts test scenarios. |
| Pinned .NET 8 Release build | PASS | `/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release`, exit 0, zero warnings and errors. The qualified P0 DLL hash is recorded below. |
| Targeted theme tests | PASS | `node tests/theme/theme.test.mjs`, exit 0, 13 checks. Lines 37–92 exercise bootstrap, changes, fallback, blocked storage and partial or missing DOM. Lines 94–128 assert real token values and recompute contrast. Lines 130–146 check source structure, with limitations in finding 2. |
| Mandatory compact-frame gate | FAIL | `node tests/custom-woodland-ui/compact-frame.test.mjs`, exit 1 on candidate and exact base. Both report 11 passed and 241 failed, with identical assertion output after path normalization. Finding 3 identifies the pre-existing expectation mismatch. |
| Existing Node consumer imports and runs without a theme-induced behavioural regression | PASS | Same unmodified gate reaches the final zero-uncaught-exceptions assertion on both revisions. The disposable prefix diagnostic passes 252/252 on both. The candidate adds the Node warning in finding 1. |
| Handoff results, ledger ownership and commit attribution | PASS | Builder evidence matches the independently rerun gate outcomes. Its NOT TESTED section identifies first paint, browser modes and full-app limitations. `git log -4 --format=%B bcec7577` shows `Executed-By` on all four commits. The builder commits `0fe9eafa` and `b6132a4a` carry the requested Claude trailer. The other two carry the coordinator trailer. Ledger line 6 discloses the attempt-2 write-ahead entry was recorded after dispatch. The docs-only builder repair left that file alone. |

## Independently recomputed contrast

Read the sRGB hex values from the default and Spruce CSS blocks. Convert each channel to linear light at the 0.04045 breakpoint, then weight by 0.2126, 0.7152 and 0.0722 and divide lighter luminance plus 0.05 by darker luminance plus 0.05. These pairs cover the five solid backgrounds in the palette. The overlay's effective background depends on the map beneath it.

| Theme | Foreground | Page | Top | Panel | Panel-2 | Panel-3 |
|---|---|---:|---:|---:|---:|---:|
| Charcoal | text | 15.3391 | 14.2051 | 13.1026 | 11.8331 | 10.4392 |
| Charcoal | muted | 10.5242 | 9.7462 | 8.9897 | 8.1187 | 7.1623 |
| Charcoal | faint | 7.1456 | 6.6173 | 6.1037 | 5.5123 | 4.8630 |
| Spruce | text | 15.2222 | 14.1735 | 13.1543 | 11.9475 | 10.4024 |
| Spruce | muted | 10.3221 | 9.6110 | 8.9199 | 8.1016 | 7.0538 |
| Spruce | faint | 6.8093 | 6.3402 | 5.8843 | 5.3445 | 4.6533 |

## Findings

1. **LOW — Module evaluation adds a warning to plain Node consumers.** `src/Ui/multi/store.js:832` reads Node v26's experimental global storage even without a usable DOM. The unmodified compact-frame candidate output includes `ExperimentalWarning: localStorage is not available because --localstorage-file was not provided.` The same baseline command emits no such warning. The fallback runs safely. A guard for a usable browser document before module-level bootstrap would avoid this import side effect.
2. **LOW — Several structural test claims are stronger than their assertions.** `tests/theme/theme.test.mjs:138` only checks relative offsets for group membership. Moving the selector anywhere after the status opening tag could still pass. Line 143's `width:\s*auto` is unanchored, and the test checks individual declarations rather than a bound on rendered size. The token allowlist already rejects accent keys in the extracted block, so the separate accent filter is redundant. The checks do not compare all shipped accent values with the base and omit the alpha-composited overlay from contrast. The fake-storage tests do exercise state transitions and exceptions, although the blocked-write case models a throwing storage getter, which prevents calling `setItem` itself.
3. **NIT — The handoff attributes the legacy gate failure to the environment.** `BUILDER-HANDOFF.md:50` and the evidence notes say the cause was uninvestigated. The tracked harness at `tests/custom-woodland-ui/compact-frame.test.mjs:382` expects `Unreadable lane data: `, and the unchanged API at `src/Ui/multi/api.js:115` produces `Unreadable rack data: `. Changing only that string expectation in a disposable copy of the test turns both revisions green. The checked-in gate still fails. This review treats the documented baseline failure as outside the bounded theme change.

## Independent gate output

`node build/2d-gate/module-graph.mjs` (exit 0)

```text
MODULE-GRAPH PASS: 31 modules, acyclic, all reachable from main.js, 1 module script tag; topo=[map/view25d/vendor/three.core.min.js, map/view25d/vendor/three.module.min.js, map/view25d/vendor/OrbitControls.js, map/contract.js, map/view25d/geometry.js, map/view25d/adapter.js, store.js, dom.js, api.js, dialogs/execute-confirm.js, panels/fell-draft.js, panels/inspector.js, panels/work-plan.js, commands.js, dialogs/saves.js, dialogs/woodland-inspection.js, dialogs/woodland.js, map/minimap.js, map/renderer-svg.js, modes/interactive.js, panels/time-history.js, tutorial/lessons/controls.js, tutorial/lessons/01-reading-releasing.js, tutorial/lessons/02-next-generation.js, tutorial/lessons/03-timber-habitat.js, tutorial/lessons/04-whole-woodland.js, tutorial/curriculum.js, tutorial/checks.js, tutorial/persistence.js, tutorial/runner.js, main.js]
```

`/home/jer/.dotnet/dotnet build src/Ui/SitkaP1.Ui.csproj -c Release` (exit 0). Copied the three ignored `.p0ref` inputs from the instructed sibling worktree. `sha256sum .p0ref/SitkaLab.Core.dll` returned `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`.

```text
MSBuild version 17.8.64+8859a167a for .NET
  Determining projects to restore...
  Restored /mnt/c/Users/hp/.t3/worktrees/CCF-HP/t3-0c3dae0c-1970d337bfad9250/Tools/MultiRackSitkaP1Lab/src/Ui/SitkaP1.Ui.csproj (in 256 ms).
  Restored /mnt/c/Users/hp/.t3/worktrees/CCF-HP/t3-0c3dae0c-1970d337bfad9250/Tools/MultiRackSitkaP1Lab/src/Core/SitkaP1.Core.csproj (in 249 ms).
  SitkaP1.Core -> /mnt/c/Users/hp/.t3/worktrees/CCF-HP/t3-0c3dae0c-1970d337bfad9250/Tools/MultiRackSitkaP1Lab/src/Core/bin/Release/net8.0/SitkaP1.Core.dll
  SitkaP1.Ui -> /mnt/c/Users/hp/.t3/worktrees/CCF-HP/t3-0c3dae0c-1970d337bfad9250/Tools/MultiRackSitkaP1Lab/src/Ui/bin/Release/net8.0/sitkap1-ui.dll

Build succeeded.
    0 Warning(s)
    0 Error(s)

Time Elapsed 00:00:33.27
```

`node tests/theme/theme.test.mjs` (exit 0)

```text
ok - stored spruce-forest applies to documentElement and select
ok - change event applies theme and writes localStorage ccf-theme
ok - unknown id selected falls back to dark-graphite
ok - unset localStorage falls back to dark-graphite without throwing
ok - unknown localStorage falls back to dark-graphite without throwing
ok - throwing localStorage falls back to dark-graphite without throwing
ok - throwing localStorage on save still applies theme, no exception
ok - import without #theme-select does not throw
ok - import with no document at all does not throw
ok - CSS: default :root + spruce block, chrome-only overrides, accents untouched

WCAG contrast (need >= 4.5)
dark-graphite  --text  #e2ecf7  page=15.34  top=14.21  panel=13.10  panel-2=11.83  panel-3=10.44
dark-graphite  --muted #b6c6d8  page=10.52  top=9.75  panel=8.99  panel-2=8.12  panel-3=7.16
dark-graphite  --faint #8fa4ba  page=7.15  top=6.62  panel=6.10  panel-2=5.51  panel-3=4.86
spruce-forest  --text  #e0eee5  page=15.22  top=14.17  panel=13.15  panel-2=11.95  panel-3=10.40
spruce-forest  --muted #b3c8ba  page=10.32  top=9.61  panel=8.92  panel-2=8.10  panel-3=7.05
spruce-forest  --faint #8ba495  page=6.81  top=6.34  panel=5.88  panel-2=5.34  panel-3=4.65
minimum ratio: 4.65

ok - WCAG AA contrast >= 4.5:1 for text/muted/faint on every chrome background, both themes
ok - multi.html: single gate script, #theme-select with both options inside the status pill
ok - CSS declarations: bounded .theme-select, status pill flex + nowrap items unchanged (structural only, not rendered)

PASS 13 checks
```

`node tests/custom-woodland-ui/compact-frame.test.mjs` (exit 1). Exact same command at base, using `git archive 610d9296` to export the tested UI modules and harness into a temporary directory, also exits 1. After normalizing stack-trace root paths, the candidate log adds only the two Node warning lines.

```text
compact-frame: 11 passed, 241 failed; walker corruption cases 0, named cases 0, Cycle 5 residual cases 0
compact-frame: 241 check(s) failed
```

Full local logs are in WSL under `/tmp/ccf-theme-review.W4Vtyeh2/`. The base log `compact-base.log` has 1,685 lines with SHA-256 `f942255927ba2d0a9236199f812a1e46e3e9de913c1a1857a188ee42c4476f07`. The candidate log `compact-candidate.log` has 1,687 lines with SHA-256 `842b3c1bebc72ae0396ca4df29861ddadbf85ef467d473236f1cb3abc0ba5aa8`.

Diagnostic only. Set `CWB_MULTI_ROOT` to each revision's `src/Ui/multi` and ran `node compact-prefix-diagnostic.mjs` from the external scratch copy with the expected error prefix changed. Both diagnostic runs exited 0 with this output.

```text
compact-frame: 252 passed, 0 failed; walker corruption cases 1704, named cases 17, Cycle 5 residual cases 42
compact-frame: all checks passed
```

## Verification limits

- First rendered frame on reload, including a possible Charcoal frame before Spruce applies.
- Real server/session at 1280×720 with long metrics, cash, hours, alert badge and map overlays. The coordinator fixture covers two default-zoom viewport sizes, programmatic switching and settled reload persistence.
- Hands-on keyboard and screen-reader testing, native popup styling, browser zoom and forced colours.
- Contrast of alpha-composited, hard-coded and accent surfaces outside the five solid theme backgrounds. Dashboard publication and ingestion were also outside the review lane.

INTEGRATION DECISION: APPROVE
