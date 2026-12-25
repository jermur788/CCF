# Independent re-review of Scenario 2 woodland assets, Repair 1

Reviewed `07e6ae223e8ba9ce9d5a7ccebde952762683aff9` on `feat/unity-3d-scenario2-asset-packs-20261225` against the first review at `bafd246b0092aca3e22035a0186ebb489f87d392`. Base `8956a3b043400cfa5ecb18e2806bbe7cea204004`. The L76 Linux player reports `16549f03d6eea044cf2fcb206984ca9fd9b15e99`, followed only by handoff changes. Scope covers acceptance and measurement of the repair (G2 and G3). Evidence paths below are relative to `review-r1/` unless stated otherwise.

## Three previous blockers

1. **Resolved. Habitat models.** Replayed the first review’s `limits.json`. The 14 stems include oak 11 at 10 m, beech 12 at 11.99 m, planted oak P13 at 19 m and planted beech P14 at 20 m. The player logged two OakHabitat and two BeechHabitat, no young poles. See `runs/limits/`. The 11.99 m tree rounds to 12.0 m on the HUD. The selector now skips young forms for Habitat oak, beech and Scots pine, and the planted ID exclusion allows Habitat broadleaves through. Dead models still take precedence.
2. **Resolved. Future cuts.** Replayed `future.json` with year 1 and a year 2 stump. The player reported zero fresh stumps, zero brash mats, no stack and zero logs. The age checks cover both ends of 0–2 years. A future cut alone cannot enable old logs on a young stand either. The existing stump itself and disturbed ground remain as disclosed in the handoff.
3. **Resolved. Picking.** The new negative control in my suite took ten trees (five species with and without Habitat) from 8/8 hits each to 0/8 each by moving their colliders to Ignore Raycast. The positive tests require eight hits through the same `Sighted` ray and ID lookup as the HUD. I checked the builder’s earlier `logs/r1-mut.xml` separately. The marking test failed before proposing, with 0 hits where it required 8, and the grove failure lists pine, birch and alder misses. I did not edit the source to inject a second fault.

## Verification

- Ran `bash tools/nunit independent-r1` with the isolated copy of the supplied wrapper from the build checkout. Unity 6000.6.0f1 exited 0 after 316 s. **625/625 passed**, zero failed, skipped or inconclusive. The incremental run emitted no C# diagnostics. The full compile logs `base-full.log` and `r2-final.log` have zero C# errors and identical sorted sets of 549 warning lines including duplicates. The EditMode harness explicitly tolerates Unity’s refusal of deferred Destroy outside Play mode and removes the redundant capsule before the ray tests.
- The grove exercised 160 combinations across five species, eight heights, two origins and both Habitat states, from eight sides each. The separate six-species test aimed for Crop, Fell and Habitat before proposals. Headless tests supply mesh data from imported bark to the collider cache. The player reads the meshes through the GPU.
- All 50 paint cases had 99–100% visibility by the test’s measure. The 3.5 m oak and beech carried marks at 0.32–0.60 m and 0.08–0.36 m respectively. The new limit uses the fitted height of the lowest joined limb. At small sizes the girth test samples the last measured section of single trunk if 1.3 m would include the limbs. This verifies the sizing input below the fork, not branch spread at breast height. The prior handoff note is corrected. My largest beech hollow offset was 3.1 mm at 62 cm DBH.
- All 11 changed paths are inside the fence, comprising seven runtime scripts, two test files and two handoff files. No imports, materials, scene, settings or packages changed. `git diff --check bafd246b0 HEAD` passed. I found no private identifiers in the diff, three commit messages or the new 639,246-byte JPEG’s metadata and strings.

## Player checks

Used the Linux release players with Vulkan, real mouse and keyboard events on a private 896 × 504 display, and an isolated loopback bridge serving snapshots and accepting draft changes. The interaction fixtures are synthetic. These checks do not exercise host persistence.

- In `runs/actions2/` I inspected oak, beech, Scots pine, downy birch, common alder and Sitka at eye level from 1.65 m away. Each inspector identified the intended tree. Each Crop spray showed a blue band and ring, switched to the Fell can and opened the correct ranked list on the next click. I closed each list and cleared the tree looking down about 40°. The bridge accepted six Crop marks and six clears. The near oak intercepted the ray ahead of a marked beech. At 6 m, pine 8 opened its list with beech 7 while the HUD correctly showed no tree in marking reach. Clicking the floor made no extra proposal.
- In `runs/small/` I looked down at 3.5 m Habitat oak and beech from 1.41 m away. Clearing, reapplying Habitat and clearing again gave six accepted changes on the right IDs. The white rings, counts and protected label followed the changes. Only the walker root changes layer. The project collision matrix still permits physical collisions, and the same first-hit ray still requires a registered trunk or branch at 4 m for marking or 25 m for a list. No other collider is reassigned.
- In `runs/planted/` all five unmarked, promoted 16 m trees retained distinct species models with the correct names and no stand-in label. The scene supplies the older planted oak and beech visuals. The headless grove alone can only exclude the other model families for those two. In `runs/limits/shelter.png` the active tube, alder and pine were present. The log counted three planted juveniles with one active shelter and no skipped species. The all-six shelter test passed.

## Owner watch items

**Undersides pass.** I compared level and upward views of oak 108 and beech 135 in the 501-stem mixed snapshot with four added Habitat flags (`runs/watch/`) and the unmodified host snapshot (`runs/control/`). I also inspected both views of the smaller pair in `runs/limits/`. The dark branches remained distinct from the leaves. The supplied leaf mask gave these screen luma values out of 255 in the upward views. They describe the sampled boxes only.

| Tree | Pixel box | Fifth percentile | Median | At or below 4 |
|---|---|---:|---:|---:|
| Oak 108, 16.8 m | (396,264)–(491,324) | 56 | 82 | 0.0% |
| Beech 135, 17 m | (377,267)–(509,341) | 71 | 97 | 0.0% |
| Oak 11, 10 m | (404,270)–(500,396) | 54 | 79 | 0.0% |
| Beech 12, 11.99 m | (390,265)–(497,360) | 70 | 93 | 0.0% |

**Beech colour passes.** The yellow-green is visible beside ordinary beech and fits the mixed stand. Beech 135 gave a mean RGB hue of 80° against 88° for its unmarked counterpart and 81° for unmarked oak 108. A neighbouring broadleaf patch in the same picture gave 79°. The darker Sitka overhead remained distinct. See `lum` for the samples.

## Scenario 1 and run records

The supplied L64 base and L76 release showed the same 225 stems, including 123 buffer stems. All Sitka form counts and all 1,018 logged undergrowth site lines matched byte for byte. Both reported 253 plants, 389 pieces and layout `16CFDA00`. I saw the same trunks, ground cover, log, shadows and HUD from the same position and heading in `base/along.png` and `sitka/along.png`. The images were visually consistent. Of 451,584 pixels, 108,926 differed in at least one channel, with mean absolute channel difference 0.217 out of 255 across the frame. Only 202 pixels differed by more than 16 in any channel.

I inspected all 39 captures at native size. All 11 player logs had zero exceptions. Nine runs exited 0 and released their walk once. Two earlier interaction wrappers ended with signal 15, one before taking pictures and one after all 13 pictures and the proposal trace, during shutdown. I repeated the sequence without captures in `actions3` and confirmed 12/12 accepted changes and clean release. I did not repeat performance measurements or run Windows.

## Findings

No blocking findings remain.

**NOTE — Model changes wait for the next walk.** Open a rack with a Habitat tree, clear the mark and inspect it again. The paint, ring and HUD change immediately while the tree keeps its original shape for the rest of the walk. The same timing applies when adding Habitat to an ordinary tree. In `RackStand`, `PlantRack` chooses the model from the opening snapshot and subsequent confirmations repaint the existing stem. Players see the new shape when they next open the updated rack. This existing behaviour avoids a sudden change of silhouette or collider while aiming. It would help to mention the timing in the handoff.

INTEGRATION DECISION: APPROVED
