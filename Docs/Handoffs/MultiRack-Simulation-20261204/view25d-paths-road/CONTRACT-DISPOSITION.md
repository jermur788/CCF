# Contract disposition — deviations raised by independent review

Coordinator record for `multi-2d-view25d-paths-road-v1`. Independent review `7935652e` raised finding 5 (asset
identity and height bounds need contract disposition). This record resolves the two points so the repair can proceed
against a stated contract. It changes no asset, no simulation rule and no gameplay behaviour. **Owner ratification is
requested in the final task report; nothing here is a merge approval.**

## D-5a — ORM textures are pixel-identical, not byte-identical

**Packet text:** "Verify the standalone texture files are byte-identical to the GLB-embedded images (as
`pack-pine.py` does) before embedding once each."

**Observed:** for both `ccf_path_orm.png` and `ccf_road_orm.png`, the workshop exporter re-encoded the PNG when writing
it into the GLB. The standalone export and the GLB image decode to identical pixels but have different bytes. The
albedo and normal JPEGs are byte-identical in both places. The builder's packer therefore requires decoded-pixel
identity for the ORM only and embeds the pinned standalone export.

**Disposition — ACCEPTED.** The standalone `exports/textures/*` files are the owner-approved locked deliverables, and
their hashes are pinned; the GLB copies are an exporter artefact of the same approved pixels. Requiring byte identity
here would reject the approved pack for a container re-encode with no visual difference. The packer must keep the
pixel-equality proof, pin both copies' hashes, and say so in the provenance. The test must hash the embedded texture
bytes it actually ships so a silent swap cannot pass.

## D-5b — Heights follow the drawn ground plus the asset's own local height

**Packet text:** the U09 idea of a universal "`[terrain - 0.026, terrain + 0.026]`" vertex band.

**Observed:** the approved road's crown reaches about +73 mm above its floor and the bare gravel patch reaches
+28.4 mm. Only the walking path fits inside a ±26 mm band. Clamping the road to ±26 mm would deform the approved
asset, so the builder tested the exact rule instead: `y = drawn ground surface + GLB local y`.

**Disposition — ACCEPTED, packet text superseded.** The ±26 mm band was an orchestrator error in the verification
section, not a visual requirement. The contract is the exact rule: each vertex sits on the ground the viewer actually
sees, plus the asset's own local height, and the local heights stay inside the manifest's authored bounds. The test
must assert the exact rule against the drawn surface (not a fitted plane), and quote the per-asset local bounds.

## D-6 — Merge per material, not per role

Finding 6 is upheld without amendment: the packet says "merged per material". Road and gravel patch share
`M_CCF_RoadGravel` and must be one draw; the path stays its own draw. Two corridor meshes are the contract when both
materials are used.

Coordinator: `opencode/deepseek-v4.1-flash`. Date: 2026-12-05T00:40Z.
