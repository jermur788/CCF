# Final result — CCF-2D-UI-REDESIGN-20261202 (Lane E)

**Status: IMPLEMENTED · REVIEWED · VERIFIED FOR FEATURE SCOPE · NOT INTEGRATED · OWNER ACCEPTANCE PENDING**

> **This file supersedes the earlier FINAL-RESULT.md** on `docs/multi-2d-ui-redesign-review-r2-20261202-v1` (commit `fa770b3f`). That
> file described candidate `fa37f50f`. This one describes the final candidate `9647bb47`, which adds the authentic intro-art amendment,
> reviewed in Round 3.

Lane E delivers a spacious Work Plan overlay, graphical History with Then vs. Now, natural Option E deadwood icons at physically
representative sizes, and (amendment) the authentic onboarding pictures in the three-page tutorial introduction. No merge was performed
and no PR was opened.

Sources: the builder handoff (`IMPLEMENTATION-HANDOFF.md` at `9647bb47`), the Round-1/2/3 review reports, and git/remote state read by
the builder while writing this file. "Coordinator-reported" marks facts the builder did not observe directly.

## 1. Identity

| Item | Value |
|---|---|
| Task | CCF-2D-UI-REDESIGN-20261202 (Lane E) |
| Pinned base | `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901` (`origin/integration/2d-sim`) |
| Feature branch | `feat/multi-2d-ui-redesign-20261202-v1` |
| **Final candidate** | **`9647bb47965d553fe00c378ce162fe244016775a`** = amendment code commit `95d97b2b` + amendment handoff commit `9647bb47` |
| Feature commit chain | `27e07940` lane admission → `f4a692cc` spec → `ac028d76` implementation → `00a34c33` handoff → `526a7196` Repair 1 → `fa37f50f` Repair 1 handoff → `95d97b2b` amendment → `9647bb47` amendment handoff |
| Remote state when this file was written (`git ls-remote`) | `integration/2d-sim` = `19a35db0` and `main` = `bdeb6a324acaf4129c10fb0846faac8b64974360`, both unmoved; feature branch = `9647bb47` |
| Integration | No merge, no PR, no force-push |

## 2. Approved specification

`specs/multi-2d-ui-redesign-v1/` (`spec.md`, `plan.md`, `tasks.md`, `checklists/requirements.md`): R1–R15 and P1–P14. Each file carries
the status "Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not a signature." This is
**dispatch approval, not an owner signature**. The spec was not changed by Repair 1 or by the amendment. The amendment was a separately
dispatched scope change (see §5).

## 3. Provider / model routing and observable effort

| Role | Provider / model | Notes |
|---|---|---|
| Builder | Claude Opus 5.5 (`claude-opus-5-5`), effort medium | One writable session for the implementation, Repair 1 and the amendment; no child agents |
| Coordinator | DeepSeek V4.1 Flash | Read-only coordination, worktree setup and routing |
| Round-1 reviewer | Gemini 4 Neon (Antigravity) | Fresh session `cff19243-38cd-478d-aaf9-1343bade778b` |
| Round-2 reviewer | Gemini 4 Neon (Antigravity) | Fresh session `6203caad-7dc3-47b9-8e61-03eae2045d9b` |
| Round-3 reviewer | Gemini 4 Neon (Antigravity) | Fresh session `38ad3809-b52c-4aec-b335-071c65955d53` |

**Routing exception:** Codex GPT-6.2 Sol and its fallback GPT-6.1 Sol were unavailable because of provider 429 limits (coordinator-reported;
noted in the review reports). Gemini 4 Neon, the packet's named primary reviewer, reviewed all three rounds.

## 4. Review history

| Round | Reviewed commit | Verdict | Report |
|---|---|---|---|
| 1 | `00a34c33` | **NEEDS CHANGES**: 3 MAJOR, 2 MINOR, 1 NIT (F-001..F-006) | `277ee1e3` on `docs/multi-2d-ui-redesign-review-20261202-v1` |
| 2 | `fa37f50f` | **APPROVED**: F-001..F-006 fixed; 1 documentation nit | `cf026066` on `docs/multi-2d-ui-redesign-review-r2-20261202-v1` (earlier FINAL-RESULT `fa770b3f`, now superseded) |
| 3 | `9647bb47` | **APPROVED**: amendment delta; no BLOCKER/MAJOR/MINOR; 2 NITs | `2ca1ac70` on `docs/multi-2d-ui-redesign-review-r3-20261202-v1` (this branch) |

Each round has its own branch because an earlier review branch could not be moved to a newer candidate without a force-push.

## 5. Amendment delivered — authentic intro art (`95d97b2b`)

- **Synthetic art removed.** The programmatic inline-SVG intro illustration generator is deleted. `curriculum.js` has zero `svg` or
  `canvas` references, and each intro figure contains only an `<img data-intro-art>` and its unchanged `<figcaption>`.
- **Authentic assets.** `Tools/MultiRackSitkaP1Lab/src/Ui/multi/tutorial/assets/intro/page-{1,2,3}.png` are byte-identical to
  `origin/main:Assets/ForestPrototype/UI/Resources/Onboarding/page-{1,2,3}.png` (identical Git blob IDs). All three are 1672×941.

  | File | Bytes | SHA-256 |
  |---|---|---|
  | page-1.png | 1,100,061 | `b775eb9515dbb4a8e0916359e3f15f3ecb36701e70ddc33e832a2fece21b01ec` |
  | page-2.png | 1,052,980 | `95ccacdf87039b48a4e2cf8705e7da9d26c72a82ad0a1ee193b0cf286022c8ee` |
  | page-3.png | 869,128 | `83596a3d02b4a15f88e73d18587dea95cd5e39c86e4906c73502b8db7c488168` |

- **Serving.** The images are EmbeddedResources, each on its own explicit route `multi/tutorial/assets/intro/page-N.png` in the existing
  art table. Each returns `200 image/png`; an unknown page (`page-4.png`) and the folder path return 404. There is no directory route,
  wwwroot change or new JS module.
- **Rendering.** The page Content-Security-Policy is `img-src data:` only. `PlayerApi.cs` and its three pinned copies in
  `build/2d-gate/s0a-multi-asset-identity.json` are **unchanged**. So each picture is fetched at runtime from its route, converted to a
  `data:image/png;base64,` URL, fetched at most once and cached for the session. The `<img>` never has an http(s) `src`, and no image
  bytes are in source. A failed fetch shows the caption and an "Illustration unavailable" note (no substitute art). The Round-3 reviewer
  exercised this path with an injected HTTP 500.
- **Layout.** Text and picture stay in two columns side by side. The picture uses `object-fit: contain`, `max-width: 100%` and
  `max-height: min(38vh, 26rem)`. There is zero dialog, document and body scroll on all three pages at 1920×1080 and 1280×720.
- **Writable-set extension.** By explicit owner/coordinator amendment, for this change only: `curriculum.js`, `SitkaP1.Ui.csproj`,
  `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs` and the three assets. `MultiRoutes.cs` and the handoff, already in the
  fence, also carry amendment edits. `PlayerApi.cs`, `src/Ui/wwwroot/**` and all gate files stayed untouched.

## 6. Changed files (26 vs `19a35db0`)

The **20 original files** (fence of packet §5): `LANE-ADMISSION.md`, `IMPLEMENTATION-HANDOFF.md`, the 4 spec files, `MultiApi.History.cs`,
`MultiRoutes.cs`, `multi/api.js`, `main.js`, `map/contract.js`, `map/renderer-svg.js`, `multi.css`, `multi.html`,
`panels/time-history.js`, `panels/work-plan.js`, `store.js`, `tutorial/runner.js`, `tests/ui-redesign/drive-ui-redesign.mjs` and
`tests/ui-redesign/run-ui-redesign.sh`.

Plus the **6 amendment files**: `SitkaP1.Ui.csproj`, `tutorial/curriculum.js`, `tutorial/assets/intro/page-1.png`, `page-2.png`,
`page-3.png` and `tests/tutorial-playtest-polish/drive-tutorial-polish.mjs`.

No protected path changed (`src/Core/**`, `src/Ui/wwwroot/**` (tree `dabdbd7f…` as pinned), `Assets/**`, `Packages/**`,
`ProjectSettings/**`, `Docs/Project/**`, fixtures, `build/**`, `PlayerApi.cs`, the still-read-only tutorial/panel files). Frozen anchors:
source pins of 1–6 and 8 unchanged; **anchors 7 and 9 NOT RUN** (runtime fingerprints; no Core change).

## 7. Requirement results

R1–R15 are VERIFIED FOR FEATURE SCOPE as recorded in the handoff and the Round-2 dispositions. Partial notes:
- R6 is keyboard-verified in Chromium only (assistive technology NOT VERIFIED).
- R13/R14 await owner visual acceptance and use disclosed proxies (§10).
- R14's fully-decayed path is code-checked only.

P1–P14 pass. P7, P12 and P13 pass by inspection, and the interactive Saves dialog (P9) was not browser-tested. Round 3 found no
regression from the amendment (P4 three-page intro intact; tutorial gates G1–G4 pass).

## 8. Verification

| Check | Result |
|---|---|
| Clean Debug build | PASS, 0 warnings / 0 errors (.NET SDK 8.0.134; `global.json` pins 8.0.133 with latestPatch). Builder on `95d97b2b`; Round-3 reviewer on `9647bb47` |
| Clean Release build | PASS, 0 warnings / 0 errors. On `9647bb47` this was run by the Round-3 reviewer, not the builder (NIT-R3-2). The builder's last own Release run was on `526a7196` |
| Module graph | PASS, 26 modules, acyclic, gate file unmodified |
| Tutorial-polish suite | **8/8 gate runs PASS** (G1–G4 at 1920×1080 and 1280×720). Intro: 0 console errors, 0 CSP violations, 0 404/5xx; each page-N.png fetched once with HTTP 200 |
| ui-redesign suite | **122 PASS / 0 FAIL** at both viewports; 0 unexpected console or network entries (deliberate 409s and test aborts classified separately) |
| Independent re-runs | The Round-3 reviewer re-ran both suites with the same results and added probes: no http(s) `src` ever set, session caching across Back/Next/reopen, and the failure note on injected HTTP 500 |

## 9. Evidence (outside the repository)

- Tutorial intro screenshots: `/home/jer/Development/CCF-Onboarding-Art-Preview/repaired-screens/page1-1920x1080.png`,
  `page2-1920x1080.png`, `page3-1920x1080.png` and `page3-1280x720.png`. The folder also holds the suite's own captures, `run.log`,
  JSON summaries and `review/`.
- ui-redesign on the amendment: `/home/jer/.ccf-orch/tasks/CCF-2D-UI-REDESIGN-20261202/evidence/amend-intro-art-95d97b2b/`.
- Earlier runs: `.../evidence/final-ac028d76/`, `.../evidence/repair1-526a7196/` (with zoomed snag detail) and `.../evidence/amend-csp-probe/`
  (the blocked first attempt that showed the CSP constraint).

## 10. Data limitations and deadwood disclosures (unchanged)

- History shows **quadratic mean DBH**, never "average DBH". An arithmetic mean by year would need data expansion and is out of packet.
- Regeneration is shown as an abundance index, not a seedling count.
- With Money Off, money and timber show "Not recorded", never €0.
- Deadwood returned to the floor and per-year deadwood additions are not recorded; current deadwood is a single reading.
- Stem diameter comes from recorded `dbhCm` (÷100).
- Fallen length uses the recorded pre-fall height as a **disclosed proxy**.
- The snag branch footprint is **symbology**.
- Click targets are the unchanged Core values.
- The fully-decayed no-icon path is code-checked only. The missing-measurement fallback was runtime-checked by the Round-2 reviewer.

## 11. NITs accepted (not fixed)

- **NIT-R3-1:** at start-up the intro is rendered unconditionally, so all three pictures (~3 MB over loopback) are prefetched even for
  returning players who will not open the introduction.
- **NIT-R3-2:** the handoff's amendment table lists only the Debug build. The reviewer ran the clean Release build on `9647bb47`:
  0 warnings / 0 errors.

Neither blocks. **They are not fixed** because the verdict is APPROVED and any further code change would require another delta review.

## 12. Owner decision surfaced (not a defect)

The authentic runtime PNGs contain large empty panels that Unity fills with its UI text at runtime. They are rendered faithfully and
uncropped; in the web dialog the text sits beside the picture. The owner should judge whether to keep the byte-identical images or request
a future amendment with cropped derivatives.

## 13. Deviations

1. The owner's preview folder (`/home/jer/Development/CCF-Onboarding-Art-Preview/`) did not exist (coordinator-reported). The assets were
   sourced byte-identically from `origin/main`; sizes and SHA-256 match the owner's quoted values. The `repaired-screens` folder was
   created for the evidence run.
2. The approved-reference Unity screenshots (`specs/.../references/*-approved.png`, with editor chrome and baked text) were not used; the
   runtime images were.
3. The page-3 title is kept as **"What happens in this woodland"** (repository approved copy), not the brief's "What will happen in this
   woodland".
4. Data URLs are used because the CSP allows only `img-src data:`. The coordinator approved this (Option A); the policy was not widened.

## 14. Unresolved / NOT VERIFIED

- Assistive technology / screen readers.
- Older browser suites, `selftest.sh`, full `build/2d-gate.sh`, Unity, Core.Tests, Phase1.Save.Tests and runtime anchors 7/9: NOT RUN.
- Windows / Edge and other browsers.
- Owner visual acceptance: Option E deadwood (true-length fallen stems, very small stumps at fit zoom), the Work Plan overlay and the
  authentic intro pictures with their empty panels.
- Pre-existing, out of fence: an explanation-popover Escape re-open quirk in `dom.js` (Round-2 observation).

## 15. Physical lane status

Builder custody of the candidate ended with each pushed handoff. Repair 1, the amendment and each publication step were separately
authorised by the coordinator. Worktrees remain on disk and are to be treated as read-only:

- `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-20261202` (feature)
- `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-Review-20261202` (Round 1)
- `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-Review-R2-20261202` (Round 2)
- `/home/jer/Development/CCF-HP-Worktrees/CCF-Multi-2D-UIRedesign-Review-R3-20261202` (Round 3; this file)

The packet's `/media/jer/ZX20/ccf-2d-lanes` path does not exist on this host; the substituted lane is recorded in `LANE-ADMISSION.md`.

## 16. Orchestration evidence appendix

- **Admission (coordinator-reported):** base `19a35db0` unmoved, `origin/main` unmoved, integration worktree clean; worktrees and branches
  created by the coordinator. The builder confirmed the feature worktree clean at `19a35db0` at start and confirmed both protected refs
  unmoved via `git ls-remote` when writing this file.
- **P0 reference:** copied read-only from the integration worktree; four-way pin check (`9a99f781…4b3`) passed before any build.
- **Provider failures:** Codex GPT-6.2 Sol and GPT-6.1 Sol unavailable (provider 429, coordinator-reported); Gemini 4 Neon substituted for
  all three rounds.
- **Separation of roles:** the coordinator did not edit code, tests or docs and did not author any review (coordinator-reported; NOT
  VERIFIED by the builder). Git shows all eight feature commits authored as "Claude Opus 5.5". The three review-report commits (`277ee1e3`,
  `cf026066`, `2ca1ac70`) carry the worktrees' default local git identity "DeepSeek V4.1 Flash orchestrator", so commit metadata alone
  cannot show who wrote them. Each report names Gemini 4 Neon (Antigravity) and its session ID.
- **Builder writes:** the feature branch, plus one FINAL-RESULT.md file on the Round-2 branch and this file on the Round-3 branch, as
  authorised. No force-push.

## 17. Closing

- **NOT INTEGRATED.** No merge, no PR, no force-push. `integration/2d-sim` is still at `19a35db0d4acf830c0ec58fff3fb0bd59aa8a901`.
- **OWNER ACCEPTANCE PENDING.** Next owner action: playtest the final candidate `9647bb47` and make an independent integration decision.
- No Unity, Windows build, shared-trunk merge or additional feature work was performed.
