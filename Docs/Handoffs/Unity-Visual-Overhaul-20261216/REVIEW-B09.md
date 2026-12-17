# B09 independent review · G2/G3

Reviewed `feat/unity-b09-bridge-surround-20261217` at `2434c683c4e367c38861728c6679775544bc6f8c` from B08 `4b603d386cc06746d3143dcd1c9d444d269aac2c`. Build source `e3f30c3431f1305359f927363192ae3242a26cce`. Context `bdeb6a324acaf4129c10fb0846faac8b64974360`. Independent Codex review in a separate checkout with local build, Player and server access. No integration.

## Required fixes

1. **Blocking — a hidden key can discard a valid staged change.** On the unmodified Linux Player at 1080p, start with Rack 1 Tree 68 marked to fell. Press X. The bar shows Mark Removed · Staged and omits C. Press C anyway. The band turns blue and the badge changes to Crop Tree · Staged. On return Management rejects the only proposal and the Fell order remains. X alone removed it successfully. At 720p, a recorded Crop Tree followed by H then hidden X similarly lost the Habitat change. In the mixed stand after one year, inspect standing dead Rack 1 Tree 43 and press hidden H. A green band and staged Habitat badge appear until Management refuses it.

   `Bridge/RackStand.cs` lines 222–249 and 272–278 check eligibility only when drawing keys. Guard the change to Pending and the band with the same rule. Preserve same-key removal, Backspace and server refusal handling. Repeat the cases above and verify the removal and Habitat change reach Management and the snag sends nothing.

2. **Blocking — the X action exceeds the two-word limit.** Aim at an unmarked living tree at either size. Line two reads `[X] Mark to Fell` (line 276). Shorten the action to e.g. `[X] Mark Fell`. Keep the Marked to Fell badge and Remove Mark action.

## Independent checks

- Reviewed the full diff and handoff evidence. Protected tools, project docs, forestry, saves, packages and scenes unchanged. Earlier ZIPs matched their sidecars. Normal standalone is behaviourally equivalent. The extracted preload and bank helpers preserve inputs and random order. The new stem list stays empty, enclosure stays off, square grid limits agree and the explicit index format stays 16-bit. Only observe-only gets the welcome card.
- Windows ZIP SHA-256 `a6ed7caa8b211b05bc3671a008eb59f662dabed68604ff253efd4661de3c2fea`. Verified with sha256sum and `verify_windows_archive.py --commit` against the build SHA. Independent scan of all 157 entries including NUL-stripped text found no personal identifiers, host paths, libonigwrap, DontShip or probe. Rehashed all 187 Linux L21 manifest files and build tooling. Both platforms’ compiler symbols contained hashes for all 201 project C# inputs. Stripped game DLLs matched the deliveries. L21 logged the expected SHA and Unity 6000.6.0f1.
- Ran 16 L21 sessions against isolated real Management. Both racks loaded 252 stems including 126 buffer stems. Tested inspection, toggles, pause/resume, menu return and window close with a delivered Fell. Traced walk, lock, walk, 25 m snapshot, renewal, proposals and unlock. Closing during loading or on the card released the lock. Cancellation during a delayed snapshot or on the card showed a notice at renewal. All exited 0, no URL, token or lease ID in Player logs or console. Unity itself prints local runtime paths, so keep raw logs private.
- At 720p and 1080p the bar and exact intro/rack copy were legible with correct pause exits. Omitted kind defaulted to rack. Click, Space, Enter, keypad Enter and Esc each started once. Input stayed blocked behind the card. Mouse look worked afterwards. Observe-only retained a recorded badge and E inspection with no marking chips or changes.
- P21 probe copy for placement, tracking and timing. Offset 88 × 44 m mixed stand, 198 stems including 27 buffer trees. Correct beech and oak labels across racks. Minimum trunk clearance to bank centre line about 1.29 m using snapshot DBH. Sprint, strafe and double jumps at the east edge and both eastern corners stopped at least 0.82 m inside.
  Eye-level and raised views showed continuous banks, moss, litter and pasture fading into fog. Normal standalone started with 1,344 spruces and its own HUD. Lighting and fog matched the bridge readback. The bridge camera sees farther.

**Performance note.** On Intel UHD 630, Vulkan, 1920×1080, the same 14-second path with two turns averaged 94.0 ms in B08 and 117.2 ms in B09 (+25%, 165 ms 95th percentile). Another B09 run averaged 128.5 ms. The builder's 104–109 ms is also slow. Acceptable for this private visual test only. At about 8–9 fps, turning is too choppy for comfortable play even though standalone measured 152 ms in the supplied results.

**Limits.** No Windows execution, launcher, physical fullscreen, discrete GPU or rebuild. Relied on supplied full standalone save/ecology comparison and broader matrices. Local screenshot sets include `reverse`, `recorded`, `offset`, `intro` and `rack`. Rebuild and recheck both fixes before integration.

INTEGRATION DECISION: NEEDS CHANGES
