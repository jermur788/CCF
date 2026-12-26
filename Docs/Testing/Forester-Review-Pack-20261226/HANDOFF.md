# Project handoff · Forester review pack · 26 December 2026

Share [the guide](README.md) and [the sheet](FEEDBACK-SHEET.md). Keep this note with the project. Before sending, fill in the guide’s access line (including whether the copy contains 3D) and the sheet’s return line. The distribution method, exact package and return route are open.

- Map and launcher base · `origin/integration/2d-sim` at `837a67863c6f4f61640952eb6cd8648adc689874`.
- Walk read with `git show` · `origin/integration/unity-3d` at `acaa375c80e84600b4a33a3aea8836ac1c1bd5a1`. The two builds are separate. A matching desktop package containing both was not tested.
- Background under `Docs/Handoffs/MultiRack-Simulation-20261224` and `-20261225` included the 3D Round 3, playtest repairs, mixed assets and uneven ground notes, plus `s1-tutorial-reshuffle-2d` and `stage4-scenario2-ui`. The source at the pins above takes precedence.

## Differences worth keeping

- The menu calls the inherited plantation **Transforming a Sitka Plantation**. The four-part sequence opens Stage 1. Its first walk counts one mark of each kind. The named trees are briefing examples. A further Rack 2 walk follows execution, before the Year 4 review.
- The briefing’s R1-99 appears as **Rack 1 · Tree 99** in the walk and on the tablet. The same rule gives Tree 93 and Tree 122 in Rack 1, and **Rack 2 · Tree 13** for R2-13. Point at a tree on the tablet or aim at its trunk to check the number.
- No **L** lens binding was found. Use a button or Shift plus its position. The map uses **E** for next rack, **T** for overhead and **X** for crown visibility. The walk uses them for inspection, tablet and orange paint.
- The six species include two planting choices. The new hillside starts with four. Scenario 2 offers three map lessons and a free walk with no guided 3D target. The launcher readme omits this scenario from its walk examples and calls the return action “Return to Management”. The walk menu says **Return to Woodland Map**.

## Source checks

Paths below use `Tools/MultiRackSitkaP1Lab/src/Ui/multi/` by default. **S1** and **S2** mean `tutorial/lessons/01-reading-releasing.js` and `tutorial/lessons/03-timber-habitat.js`. **Core** means `Tools/MultiRackSitkaP1Lab/src/Core/MultiArea/`, **App** means `Tools/CcfUnifiedLauncher/`, and **3D** means `Assets/ForestPrototype/Bridge/` at the walk pin.

| Control or claim | File and line numbers |
| --- | --- |
| Windows folder, executable, separate player, hide and restore map | App `README.txt` 1–5, 14–17, `package.sh` 36, `Core/Children.cs` 16, `Desktop/Home.xaml.cs` 87–114, `Core/RackWalk.cs` 63–78 |
| Title, Continue, Next, Starting Menu, both Start buttons, Begin Scenario 1, CCF and tree labels | `multi.html` 1330–1336, 1890–1939, `intro/intro.js` 325–342, `main.js` 1928–1936, 4302–4308 |
| No clearfelling option, heavy thinning warning and refusal to cut the last living tree in a rack | S1 9–15, S2 159–162, `tutorial/curriculum.js` 127–129, Core `MultiAreaContinuation.Commands.Plan.cs` 186–192 |
| Opening walk, attached app, draft return and fallback | `tutorial/runner.js` 2120–2133, 2199–2220, `walk.js` 10–29, 35–45, 381–401, S1 56–61 |
| Briefing examples, other trees accepted by mark count | `multi.html` 1930, S1 56–60, `../MultiApi.UnityBridge.Live.cs` 129–141, 3D `RackHudState.cs` 106–114 |
| Short map labels, full 3D names, aiming and tablet hover | `store.js` 851–858, 3D `RackStand.cs` 403, 560–565, `RackWalkHud.cs` 270–281, `RackTablet.cs` 378–385, 503–524 |
| WASD, mouse, E, Tree Inspector and 4 m | 3D `RackCoach.cs` 112–114, `RackStand.cs` 732–733, 842–852, `RackWalkHud.cs` 483 |
| T, Field Tablet, arrow, zoom, drag and second-half click | 3D `StandaloneSessionMenu.Bridge.cs` 104–120, 208–211, `RackCoach.cs` 87–89, 155–171, `RackTabletView.cs` 27–54, `RackStand.cs` 801–808 |
| C/H/X, can colours, stow, spray, clear, U and automatic switch | 3D `RackCanister.cs` 41–46, `RackStand.cs` 602–607, 642–676, `StandaloneSessionMenu.Bridge.cs` 217–219, `store.js` 1433–1442 |
| Crop Tree click, red ranks, first walk counts and second-half guide | 3D `RackStand.cs` 706–715, `RackCoach.cs` 95–97, 119–132, `RackHudState.cs` 106–136 |
| Esc, Return to Woodland Map, F10 | 3D `RackCoach.cs` 46–47, `StandaloneSessionMenu.Bridge.cs` 90–94, 155, 222, `Assets/ForestPrototype/UI/StandaloneSessionMenu.Walk.cs` 211–217 |
| Map drag, wheel, right-click, select tree and Tree tab | `map/view25d/adapter.js` 39–51, 1539–1559, 3085–3099, `multi.html` 785, S1 141, 186 |
| T, R, X, Q/E, C/H, 1–5 and Space | `store.js` 362–375, 405–437, `main.js` 3991–4018, 4035–4083, `panels/fell-draft.js` 194–203 |
| Four lens buttons, Shift plus number, early limits | `multi.html` 720–724, `store.js` 115–121, 213–215, 421–430, `main.js` 3997–4001, 4531–4533, S1 126, 475 |
| Five stages, Start Step 1, Overhead (T), Check my marks | `tutorial/curriculum.js` 17–19, 187–194, `tutorial/runner.js` 1179–1185, 1341–1342, `multi.html` 644, S1 120–121, 150–177 |
| Overlays icon beside lenses, Show Crop Candidates, spacing, both finish buttons, Walk This Rack in 3D and map alternative | `multi.html` 589, 678, 718–727, S1 232–240, 254–280, `tutorial/runner.js` 1433–1439, 1458–1475 |
| Work Plan, Go to Rack 2, Show me R2-13, fork in Tree tab, Extend, Source sample, Apply Marks & Stage Removals | S1 294–310, 319–339, 405–410, `multi.html` 785–788, 1090–1099, `panels/work-plan.js` 617–620 |
| Basal area, Approve and Execute button prefixes and immediate execution | S1 164, 379–381, Core `MultiAreaContracts.cs` 181–183, `dom.js` 65–70, `panels/work-plan.js` 1448–1449, 1503–1505, `dialogs/execute-confirm.js` 4–6 |
| Rack 2 after cutting, Advance Year, Skip to Review · Year 4, Review Snapshot | S1 403–418, 428–443, `multi.html` 598–607, `panels/time-history.js` 50–51 |
| Three-line Menu icon, Starting Menu, Load / Continue Save and unsaved switch warning | `multi.html` 549–551, 1335–1341, `multi.css` 1612–1614, `main.js` 1796–1812, 2077–2085, 4302, 4684, `panels/extraction-rack.js` 26–33 |
| Slot name, Save current forest, confirmation and Close | `multi.html` 1592–1599, 1628, `dialogs/saves.js` 56–67, 121–123, 171–185, 202–214, `main.js` 4684–4695, Core `MultiAreaContracts.cs` 243–246, 255–257 |
| Desktop Quit | `multi.html` 1325, `main.js` 1966–1975, 2006–2022, 4320, App `Core/RackWalk.cs` 12, 48–49, `Desktop/ManagementView.cs` 115–117 |
| Hillside, three numbered strips, two cleared 4 m extraction racks and starting mix | S2 212–215, `panels/extraction-rack.js` 26–55, `store.js` 130, `dialogs/woodland.js` 51–58, Core `Scenarios/WorkingMixedForest/WorkingMixedForestHillsidePreset.cs` 8–14, 43, `Scenarios/WorkingMixedForest/ScenarioTwoReadout.cs` 69–79 |
| Regeneration, Plant, birch and alder | `store.js` 51–58, 784–786, `multi.html` 569, 846–853, `modes/interactive.js` 295–304, Core `MultiAreaContinuation.cs` 710–719 |
| Rack, Open Scenario 2 lessons, Start, three lessons and independent walk | `multi.html` 786, `panels/work-plan.js` 562–569, 583, `tutorial/curriculum.js` 17–19, 212–220, 274–285, `walk.js` 86–92, 216–219, 387–395, `tutorial/runner.js` 2199–2205, 3D `RackSession.cs` 48–49, 390 |
| Contours, Inspect Cell, Esc, ground, timber grades and costs | `multi.html` 568, 646, `map/view25d/adapter.js` 3047–3050, `modes/interactive.js` 164, 216–220, `main.js` 3908, 4601, S2 192–205, 334–346, 356 |

## Repair after independent review

The review of `c9b85f1a36dd0a6136d2dd974ed6bc3b02b5bdff` requested changes. The guide now pairs all four tree names across views (B1) and puts the save and menu route before Scenario 2 (B2). It clarifies the fork, Overlays icon, rack meanings, heavy cuts and desktop exit (N1, N2, N4–N6). The sheet adds the test date on the device line (N9). Map orientation, print layout and writing space remain unchanged (N3, N7, N8).

## Verification boundary

Git and PowerShell text checks cover the base-to-tip file list, whitespace, commit trailers, local links, table shape, identifying text and terminology. The guide and sheet were checked against source only. No running simulator, combined package, browser, print preview or physical print was checked.

A4 estimate for the sheet is one page. Its 46 source lines include 20 blank lines. At 11 pt with 14 pt line spacing and 20 mm top and bottom margins, about 52 lines fit. Counting each source line once leaves roughly six lines for larger headings and wrapping. Actual pagination depends on the Markdown renderer and print settings.
