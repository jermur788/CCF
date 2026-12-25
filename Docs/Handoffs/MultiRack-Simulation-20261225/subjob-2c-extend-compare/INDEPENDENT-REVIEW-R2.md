# Sub-Job 2C independent review of Repair 1

Reviewed `457e47cc236bfa8536deb18d482adcd2a4656daa` against `63c9981ad0ae0d1900fc5a606edd8a04a53db166`. Only the handoff and a screenshot followed tested code `c9eb3e1e9b31c5d4c6c8f262d6cd65218dfda7e3`. Checked scope from `7dfd1cb8a09c736432d94473a9557249ea02a5af`.

## Finding 1 fixed

No blocking findings. In Scenario 1 I marked R1-99 as Crop and R1-122 as Habitat, staged R1-93 for release and resumed at `rack2-thinning` without a Rack 2 Habitat Tree. With Rack 1 as source I unticked Rack 2 immediately and chose Inspect R2-13. The details appeared with the labelled ring on the tree. The card explained that Apply would leave it out. Ticking Rack 2 enabled Apply after this visit. Toggling alone left Apply locked with an accessible Inspect button.

Both changed expectations are justified. The checkbox decides which racks receive marks. Inspect lets the player assess a suggestion before including it. Keeping the card and ring visible preserves that choice. Explicit Close stayed closed through a toggle. A genuine visit still counted with the same source. Changing source and back or leaving Extend required a fresh visit.

## Independent results

Both Release UI builds passed with SDK 8.0.133, zero warnings and zero errors. The reference DLL matched the supplied SHA-256. Module graph passed with 55 reachable modules, no cycle and one module script. Node 22 passed 20/20 Extend and Compare tests and 27/27 pacing tests.

| Chromium route | 1280×720 | 1920×1080 |
| --- | --- | --- |
| Unticked | 26/26 | 26/26 |
| Guided | 20/20 | 20/20 |
| No WebGL | 4/4 | 4/4 |
| Pacing panel | 38/38 | 38/38 |
| Unticked on 63c9981a | 9 passed, 7 failed | Not run |

The earlier build failed the card, ring and exclusion checks by mouse and keyboard, then stopped at the missing Close button. Apply was already available on reticking. My count differs from the builder's 8/8 split. The old build passed the check labelled “stayed open throughout” because that check samples after reticking. The separate checks while unticked caught the fault directly. One 1920 pacing launch stopped at the protected-port guard before browser interaction. The fresh run passed.

Additional 1280×720 probes used the driver helpers with independent actions in memory.

- **24/24** covering the exact reproduction, a simulated stale click before redraw, a held preview, keyboard focus, Close, Dismiss, tab change, Compare, source reset, failed full reading, retry, approval and Apply. A stale click earned no visit. A visit during the held reading showed details and a pin before unlocking on success. Close returned focus to Inspect. The guided keyboard visit moved focus to Apply. No inspection pin remained after leaving, applying or closing. Compare started hidden and opening it did not revive the inspection.
- **17/17** including the five-rack route and additional keyboard inspection and reticking of R5-52. Inspect loaded the missing rack. The ring and details also worked with that rack excluded. Compare named Rack 3 as the source to select when it had the felling.
- **7/7** covering a failed reading of selected racks, retry and removal and restoration of the suggestion by marking and unmarking R2-13. The restored suggestion stayed closed.

No unexpected page, console or HTTP errors on completed repair runs. The no-WebGL card described the missing map. I found no guided dead end or unearned unlock. The repair changes only the Work Plan panel, tests and handoff material. The full feature stays within scope, retains the badges and other controls, and adds no simulation calculations, inline style attributes or personal identifiers. All six feature commits have the required trailer.

## Non-blocking note

The handoff generalises what happens after a failed reading. Inspect, untick, then retick with a broken selected-racks response. The original catalogue still offers the tree, so the existing card and ring stay visible beside Try again. Apply stays locked. Retry restores the preview. A failed full catalogue reading clears the inspection and retry does not resurrect it. Both behaviours agree with the available suggestions and are safe.

## Limits

Older progress was simulated. I did not load an authentic older-release save. I did not repeat the full Compare review, remaining browser or unit suites, Core.Tests, Phase1Save.Tests, selftest.sh, the full 2D gate, desktop launcher or Unity. This decision covers the repair only.

INTEGRATION DECISION: APPROVED
