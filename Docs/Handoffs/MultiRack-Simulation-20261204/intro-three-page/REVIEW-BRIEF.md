# INDEPENDENT REVIEW BRIEF — 2D simulator three-page opening introduction

| Field | Value |
|---|---|
| Reviewer | Fresh, separate read-only thread; **Codex GPT-6.2 Sol**, reasoning effort `medium` (`codex_3/gpt-6.2-sol/medium`) |
| Reviewer independence | Different model family from the Claude builder; no author context is carried in |
| Review worktree (your only write lane) | `/home/jer/Development/CCF-worktrees/intro-3page-review` |
| Review branch | `review/multi-2d-intro-three-page-v1` (HEAD `2ae6063c97b13cf340d3e1aac2d0cd5d5c15fc41`) |
| Candidate branch | `feat/multi-2d-intro-three-page-v1` (HEAD `2ae6063c…`) |
| Base | `c0fc3484b9adcf0b05f19916143ecce24a6b4b9e` (`origin/integration/2d-sim`) |
| Task packet | `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/TASK-PACKET.md` (sha256 `bc1904fdbadfe3addcb07485ace404a7215327cca40a139b4250c022dfcd82a9`) |
| Builder result | `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/BUILDER-RESULT.md` |
| Coordinator evidence | `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/evidence/coordinator-verification.md` |
| Decision required | Explicit `INTEGRATION DECISION: APPROVE` or `INTEGRATION DECISION: NEEDS CHANGES` |

## Your job

Perform one substantive, independent, evidence-based review of the candidate against the packet and its acceptance
criteria. You may run any read-only inspection and the gates below. You must not modify the implementation, the
packet, the builder result or the coordinator evidence. Your only tracked write is
`Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/INDEPENDENT-REVIEW.md` on the review branch.

Do not merge, do not push to `integration/2d-sim` or `origin/main`, do not create a pull request, do not rewrite
history, and do not amend the builder's commits.

## What the task was

Integrate Fable's approved three-page opening introduction into the standalone 2D simulator (`Tools/MultiRackSitkaP1Lab`)
using:

- the three runtime WebP paintings (`runtime-webp/*.webp`, 1,800,626 bytes total) — **not** the PNG masters or reference
  screenshots;
- live HTML/CSS/SVG text, buttons, pips, the page 2 dotted loop arrow and the page 3 `.ln` arrow;
- bundled local Newsreader (variable roman + italic) and Figtree (variable normal) WOFF2, with OFL texts;
- exact wording, typography, font weights/styles and `cqw` positions from `layout-reference.html` / `README-constraints.md`.

No `painting-source.html` drawing code, no Unity/3D, no `Assets/**`, no Core forestry/financial maths, and the intro
must not change simulation state.

## The hard constraint the candidate had to satisfy

The document CSP is in `src/Ui/PlayerApi.cs` and is **out of fence**:

```
default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'self';
base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

The candidate is supposed to work inside it without touching `PlayerApi.cs`:

- paintings: `fetch()` the route, convert to a `data:image/webp` URL, set `img.src` (`img-src data:`);
- fonts: `fetch()` as `ArrayBuffer`, `new FontFace(...)` + `document.fonts.add` (no `@font-face` URL and no `font-src`);
- styles: one external `multi/intro/intro.css`; no `<style>`, no `style=""`;
- scripts: still exactly one `<script type="module" src="multi/main.js">` in `multi.html`.

Verify this independently. In particular:

- `git diff c0fc3484..HEAD -- Tools/MultiRackSitkaP1Lab/src/Ui/PlayerApi.cs` must be empty;
- no inline `<style>`, `style=` or inline `<script>` anywhere in the intro markup;
- the browser gate reports zero CSP violations, zero console errors, zero 404s and zero external requests.

## Gates to re-run (from the review worktree)

```bash
export DOTNET_ROOT=/home/jer/.dotnet
export PATH=/home/jer/.dotnet:/home/jer/.local/share/vite-plus/bin:$PATH
cd /home/jer/Development/CCF-worktrees/intro-3page-review/Tools/MultiRackSitkaP1Lab

dotnet build src/Ui/SitkaP1.Ui.csproj -c Release --disable-build-servers
node build/2d-gate/module-graph.mjs
node tests/intro-three-page/check-intro-contract.mjs
node tests/intro-three-page/run-intro-three-page.mjs /tmp/intro-three-page-evidence-review
```

`.p0ref` is seeded in this worktree with the pinned hash
`9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Do not run `build/build-p0-core-ref.sh`.

Excluded by the packet and **not to be treated as required**: Core/Corridors/Save suites, 2.5D suites,
`compact-frame`, `selftest.sh`, the full `build/2d-gate.sh`, Unity, and other `/multi` browser drivers. You may run
extra read-only checks if a finding needs them; report any extra check you run.

## Specific questions the review must answer

1. **Fence.** Does `git diff --name-status c0fc3484..HEAD` stay inside the packet's allowed paths? Confirm
   `PlayerApi.cs`, `src/Core/**`, `map/view25d/**`, `dialogs/woodland.js`, tutorial lessons 01/02,
   `build/2d-gate/module-graph.mjs`, `Assets/**`, `Packages/**`, `ProjectSettings/**`, `Docs/Project/**` and the
   handoff source folder are untouched. Confirm no PNG masters or reference screenshots were added.
2. **Exact design.** Compare `intro.css` and the `multi.html` intro markup with `layout-reference.html`: wording,
   font weights/styles, `opsz` 17/38, `.stages` 46.5 / `.steps` 40.3 / `.plan3` 32.6 `cqw`, the page 2 loop path and
   page 3 `.ln`. Is anything missing, reworded or retuned? The builder's screenshots are in
   `/tmp/intro-three-page-evidence-review` after the gate; the handoff reference images are at
   `/mnt/c/Users/hp/Documents/CCF-Intro-V1-Handoff/reference-screenshots/` (read-only).
3. **16:9 framing.** At 1920×1080 and 1280×720, is the stage exactly 16:9, centred, uncropped and free of horizontal
   overflow? Are the lower text/buttons over the water?
4. **Assets and routes.** Do the three WebP return `200 image/webp` with the pinned byte counts/hashes, the three WOFF2
   return `200 font/woff2`, and unknown `multi/intro/**` routes return `404`? Is the runtime footprint reported
   truthfully (three WebP 1,800,626 bytes; three WOFF2 299,028 bytes; combined 2,099,654 bytes)?
5. **Fonts.** Are all of Newsreader 400/500 normal and italic, and Figtree 400/500/600/700 normal, actually available
   from the bundled variable files? Does the test distinguish a registered face from `document.fonts.check`?
6. **No simulation coupling.** Does `intro.js` avoid `api/multi/*`, simulation state and any forestry/financial maths?
   Does closing the intro leave the simulator exactly as it would have loaded (the candidate asserts
   `data-blank-start` is unchanged)?
7. **Tutorial coexistence.** Is the only tutorial change the `maybeOpenOpening()` suppression while the intro is
   active? Are lessons, `INTRO_PAGES`, `openIntro()` and the Learn tab unchanged? Is it true that the older
   tutorial opening no longer auto-opens on a fresh profile? Is that acceptable under the packet?
8. **Deviations.** Adjudicate the builder's four documented deviations:
   - page 3 shows Back + Begin (the packet snippet said "Begin only", but `layout-reference.html`'s `foot()` and the
     reference screenshot show Back + Begin);
   - the `data-blank-start` assertion is "unchanged", not "removed";
   - `data-intro-error` is space-separated `art`/`fonts`;
   - other `/multi` browser drivers were not run.
   State whether each is acceptable, a minor issue, or a blocker, with evidence.
9. **Test quality.** Do the tests actually exercise the real served process and a real browser, or do they stand in a
   fake DOM? Are the assertions strong enough for the acceptance criteria? Is anything claimed but not observed?
10. **Commit hygiene.** Do both builder commits carry `Executed-By: claudeAgent/claude-sonnet-5-5/high`? Is the
    coordinator packet/evidence commit clearly separate from the implementation? Is the worktree clean?
11. **Residual risk.** Record the unverified paths (other viewports, Edge/Firefox, the `data-intro-error` negative path,
    other `/multi` drivers, pixel comparison) without rounding them up to PASS.

## Decision format

Write `Docs/Handoffs/MultiRack-Simulation-20261204/intro-three-page/INDEPENDENT-REVIEW.md` with:

- candidate SHA, base, review branch and review clock;
- a gate matrix with `PASS` / `FAIL` / `NOT TESTED` and the exact command/observed output for each;
- findings ordered by severity (`BLOCKER`, `MAJOR`, `MINOR`, `NOTE`), each with file:line and exact evidence;
- an explicit line exactly one of:
  - `INTEGRATION DECISION: APPROVE`
  - `INTEGRATION DECISION: NEEDS CHANGES`
- the residual risks and what remains unverified;
- your reviewer identity line `Executed-By: codex_3/gpt-6.2-sol/medium`.

If you find a real defect, do **not** fix it. Record it and return `NEEDS CHANGES`. The coordinator will decide on a
bounded repair through the builder.

## Commit and push

- One docs-only commit on `review/multi-2d-intro-three-page-v1` adding `INDEPENDENT-REVIEW.md`, with the trailer
  `Executed-By: codex_3/gpt-6.2-sol/medium`.
- Push **both** branches:
  ```bash
  git push origin feat/multi-2d-intro-three-page-v1
  git push origin review/multi-2d-intro-three-page-v1
  ```
- Then **STOP before merging**. Do not open or merge a PR. Report the pushed branch SHAs and the decision.

## Stop and report if

- the review worktree is not at `2ae6063c…` on `review/multi-2d-intro-three-page-v1`;
- a required gate cannot run (missing `.p0ref`, missing Chrome, missing built DLL after you build);
- you believe the only way to approve is to change implementation code — return `NEEDS CHANGES` instead;
- you would have to modify the packet, the builder result or the coordinator evidence to make the review coherent.
