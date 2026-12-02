# Requirements checklist — multi-2d-ui-redesign-v1

Status: APPROVED (Owner-approved via orchestration dispatch 2026-12-02; approval covers R1–R15 as dispatched. Not a signature.)

Verification methods: **B** = Playwright browser check on a real server (`tests/ui-redesign/drive.mjs`), **A** = direct API
probe in the same driver, **I** = source inspection, **G** = build / gate command.

| Req | Check | Method |
|---|---|---|
| R1 | Overlay ≈80–85 % wide (narrower only beside an active tutorial card), centred, map dimmed; 14 Fell rows across 2 racks visible without scrolling the tree list at 1920×1080 and 1280×720; summary and commitment bar inside the viewport; opening/closing leaves `planStateRevision`, pending/approved orders, selection, cash and year unchanged; backdrop blocks map clicks; existing IDs present once | B, I |
| R2 | Six metrics shown; values equal the economy snapshot display strings; minimum-fee note uses engine fields; Money Off shows "not quoted", no €0 | B, I |
| R3 | Projection before/after equals an independent API call; changes when one order is removed; stale fence returns 409 and the page shows "Projection unavailable"; no revision/year change after the call | A, B |
| R4 | Rows grouped by rack with label, species, DBH, disposition, executor, Remove; disposition click refreshes quote from server; Remove changes orders and quote; mixed plan keeps Prune rows | B |
| R5 | Execute hidden before approval; after Approve editing locked and Execute opens the confirmation dialog; Execute does not change ecological year; Cancel uses existing command | B |
| R6 | Tutorial highlight lands on `#approve`/`#execute` inside the overlay; Escape closes overlay without changing plan; focus returns to opener | B, I |
| R7 | History opens on Overview with SVG charts; executed-thinning years marked; range follows recorded extent (≥ Year 15 run) | B |
| R8 | Timeline values equal recorded per-year API data for sampled years; stale fence 409; response discarded after New/Load/Advance | A, B, I |
| R9 | Diameter labelled "Quadratic mean DBH"; regeneration labelled abundance index; Money Off money series "Not recorded"; no curve built from current deadwood | B, I |
| R10 | Thinning-year and quiet-year selection show paired bars; Work Year Y vs Observed Year Y+1 labelled; missing Y+1 stated; Overview reachable in one click; detailed cards behind details | B |
| R11 | Then vs. Now shows bars for the captured focal tree and actual years; secondary table present | B |
| R12 | Snapshot without competition shows "Earlier competition not recorded"; only `currentTotal` captured under matching identity; no persistence key/version change | B, I |
| R13 | Snag/log/stump use new inline symbols/paths; no `<image>` in snag symbol after art load; no cross on stumps | B, I |
| R14 | Snag visible footprint < former crown radius; stump radius = dbh/200 m; fallen length = height proxy in world units and scales with zoom; no snag shadow; no duplicate/ghost deadwood | B, I |
| R15 | Nine-method interface unchanged; `renderer-svg.js` has no `store.js` import; module-graph pass; single- and multi-rack maps render | G, I, B |
| P1–P14 | Preservation spot checks: intro pages, floating card minimise, gold highlight, crop gate + Fell this tree, 46 % ring opacity, Woodland/Trees tabs, Rack wording | B, I |
| Gates | Debug + Release 0W/0E; module graph pass; fence; frozen anchors | G |
