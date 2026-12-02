# Requirements → gates checklist (multi-2d-fullscreen-map-layout-v1)

Each box is ticked only when the driver printed PASS at **both** 1920x1080 and 1280x720. Ticked from the final run recorded in
[IMPLEMENTATION-HANDOFF.md](../../../Docs/Handoffs/MultiRack-Simulation-20261116/FullscreenLayout-20261201/IMPLEMENTATION-HANDOFF.md) (16/16 PASS).

| Req | What is checked | Gate(s) | 1920x1080 | 1280x720 |
|-----|-----------------|---------|-----------|----------|
| R1 edge-to-edge map, stacked bars removed | `#map-pane` top ≤ 4 px, height ≥ 95 %, no page scroll | G1 | ☑ | ☑ |
| R2 floating pills, overlay pointer-events | status pill + action/lens pills present; map clicks pass through the overlay gaps | G1, G2, G7 | ☑ | ☑ |
| R3 horizontal racks + unobstructed ruler | racks `w > h`, stacked top-down; 0–40 m labels visible, zero overlap with rack pills; exact click → tree | G3, G7 | ☑ | ☑ |
| R4 compact floating nav, old dock deleted | `#map-nav` ≤ 160 × 110 inside the map; `#map-dock` absent | G4 | ☑ | ☑ |
| R5 slim collapsible inspector | inspector ≤ 320 / 290 px, map ≥ 75 % open, ≥ 95 % collapsed; tree click re-expands | G2, G7 | ☑ | ☑ |
| R6 short labels + species-first hover | no `MA-…-NNN` visible in map / competitors / inspector header / Work Plan; hover = `Species · Rn-num` only; no "north up" tooltip | G5, G6 | ☑ | ☑ |
| R7 no completed-work map clutter | after Execute (multi-tree fell) + Advance ≥ 1 yr, no `COMPLETED` / `HISTORY LOG` text in the map | G8 | ☑ | ☑ |
| Boundary | `git diff --name-only origin/integration/2d-sim..HEAD` lists only allowed paths | manual | ☑ | — |
| Build | `dotnet build src/Ui/SitkaP1.Ui.csproj -c Debug` → 0 warnings, 0 errors | manual | ☑ | — |
