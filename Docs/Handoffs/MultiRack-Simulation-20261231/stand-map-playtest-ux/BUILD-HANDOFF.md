# Stand Map playtest UX · 31 December 2026

Built locally from `d453fab8b`. Ready for independent review and visual owner review. No push or merge. Proof is in `~/ccf-scratch/smux-proof-20261231/`, including the full frames, both composites, bounds, raw timings, state files and rack measurements.

## Player changes

Advance Year counts pending and approved felling, pruning, salvage, clearing and planting across racks. It offers carry out, discard or return to Work Plan. Return focuses the tab. Escape leaves everything alone. Drafts are explained separately. Approval already confirms the work. The combined action keeps the extra confirmation for reset felling choices after load, the frozen execution key and the normal refusal messages. Only confirmed execution with a readable updated view can lead to the year step. Skip still refuses open work. The old unused consent label remains in the protected Core contract.

F shares G's menu state and announcement. The map names the active candidates. The switches exclude one another. If both flags arrive set, F treats Crop as first, like Tab, and goes to Habitat.

## 60 fell orders in Scenario 1, Rack 1

I could not reproduce 4–5 seconds. The first cut loaded the deadwood pack after Execute and rebuilt the whole stand twice. Planning now starts that load earlier, even if the player later discards the plan. A slow pack can still arrive late. The receipt is prepared before drawing, and quotes and projections update just their figures. No per-order request, serialization or deliberate wait was found.

Five fresh, isolated headless Chromium runs per version, overhead at 1920×1080 with the tutorial paused. The same driver queued the first 60 living trees through the API and clicked Approve and Execute. Timing starts at Execute and ends after the event, idle state, plan readings, deadwood load and two animation frames. Values are median (range) in ms.

| Stage | Base | Changed |
|---|---:|---:|
| Click to settled | 749.3 (614.4–845.3) | 428.2 (412.6–445.9) |
| Execute request including server | 77.7 (77.3–89.2) | 78.0 (77.6–83.4) |
| Server command | 25.7 (25.0–27.0) | 27.1 (26.4–28.1) |
| Bounded view preparation and serialization | 13.2 (12.6–16.9) | 12.9 (12.8–14.4) |
| Client apply excluding full render | 0.7 (0.5–0.8) | 0.6 (0.6–0.9) |
| Map render calls | 349.8 (320.5–395.0) | 210.2 (199.5–211.2) |
| Full panel render calls | 9.8 (8.9–11.5) | 6.6 (6.5–6.9) |

Stages overlap and exclude some browser scheduling and painting. Disposable Release builds added server timers around the command and bounded serializer. The browser timed served functions. Each batch had one Execute request, one response envelope and 381,831 bytes. Stand builds and draws fell from two to one, receipt draws from four to one. The ordinary Release regression also passed at 412 ms. All ten final views, events in order, Stage 4, ecology and economy matched after replacing only the session ID. SHA-256 was `298f9e54085bd991cad24c3ebc868aae0cbd5e34ae90b6e509c7d94148ffd0aa`.

## R1-65

The fresh stem at x 8.543 m, z 20.709 m is already in the first half. The crown radius and selection bracket half-width are 1.81115 m, extending 1.102 m past the dotted 20 m line. In the overhead check the centre was 11 px from the line and the radius was 28 px. A direct click selected it. The engine includes it in neither candidate list, so no candidate ring or Tab stop appears. A tolerance would not help. No trees changed half. Tab matched all eight first-half and ten second-half suggestions on the tested route, and both finish buttons worked.

## Verification and limits

- Release UI build passed with zero warnings and errors. Module graph passed for 63 modules. Core.Tests passed 656/656. All four UnityBridge.Tests parts passed. No C# source, save format, bridge contract, tutorial or stand data changed.
- G3 passed 9/9. Source pins matched for Single-area Model 0, Multi-area 0/0/0/0, Multi-area 0/0/1/0 (Crown C2), Stage 4 1/1/1/0, Stage 5 1/1/1/1 and Stage 5 5.0 m purity. Both Phase 2 Q6 stdout hashes matched. The P0 Core DLL hash and three source pins matched. MA-1-MIXED 30-year stdout matched.
- Node checks across 44 files passed in split runs after a combined timeout. The main group passed 191, the second passed 58 with one optional SVG comparison skipped, and the opening suite passed 47 assertions. The compact-frame suite lacked optional historic captures. Intro contract passed 145/145.
- Focused headless runs had zero console and page errors. All three choices, simulated approval and execution refusals, approved retry, draft-only and approved discard, Escape, repeated activation, map focus, F, menus, typing, modifiers and both halves passed. The 60-order modal fit both 1080p and 720p without scroll or clipping. All screenshots were inspected.
- The legacy map-first driver timed out opening the lesson list on both builds. A diagnostic startup wait and dock click on both exposed stale expectations for the long tree title and “remove” instead of the short label and “Unmark Crop”. Its full journey remains unverified. Separate real clicks and keys passed Woodland and Regeneration lens switching with a draft. One- and three-rack consent and mixed order counts were unit-tested. No live desktop play, Unity, full 2D gate or separate save suite ran.
