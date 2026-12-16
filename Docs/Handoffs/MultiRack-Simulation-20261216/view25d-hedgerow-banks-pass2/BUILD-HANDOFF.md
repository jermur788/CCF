# Pass 2 earth-and-stone hedgerow banks

Independent review approved the repaired product at `3f45db2e15fcfe038fc630a7a52e4f5cc1bf78ec` for fast-forward integration.

Base `90f6c501b82645ec83ba2057acd5c9b37f11e815` on `integration/2d-sim`. Project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`.
Initial candidate on `feat/multi-2d-hedgerow-banks-pass2-20261216` at `93b50c8034766886728c317a0a0c01ad6a62716e`.

## Routing

| Role | Requested | Selected | Resolved | Executed | Thread ID |
|---|---|---|---|---|---|
| coordinator | gpt-6.3-astra / medium | gpt-6.3-astra / medium | gpt-6.3-astra / medium | gpt-6.3-astra / medium | 72cac04d-8a63-479c-93fc-18ccb8056ab2 |
| builder | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high | thread:delegated-task:command%3Amcp%3A4f418478-0de5-43b1-aa2c-1cc430315a96%3Adelegate-task%3Ad7880131-5442-43c8-a855-7fd3594b95b9 |
| reviewer | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / unreported | thread:delegated-task:command%3Amcp%3A4f418478-0de5-43b1-aa2c-1cc430315a96%3Adelegate-task%3Afe999b08-7177-4f24-8f7f-610fbba5cbea |
| repair | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high | gpt-6.3-astra / high | thread:delegated-task:command%3Amcp%3A115cf034-8ad5-4829-a5fe-69b3793e7553%3Adelegate-task%3A6236b601-0dbe-48fb-acd6-0994066f7a54 |
| re-review | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / high | claude-opus-5-5 / unreported | thread:delegated-task:command%3Amcp%3A115cf034-8ad5-4829-a5fe-69b3793e7553%3Adelegate-task%3Ab6265365-e2a5-4bb5-a2a4-af913feb2f5b |

Coordinator runtime and builder self-report supply effort evidence. The completed builder run also confirms the model.

## First candidate evidence

The workshop manifest passed all 13 checks. The packer check reproduced the 4,983,018-byte payload. The packer validates six workshop maps and embeds the three sampled maps once across five full-detail modules. The bank retains the 12 cm skirt, matte surface and vertex-coloured, alpha-tested shrub layer. The mist horizon is 165 m. Direct Git blob comparison confirmed byte identity outside the generated HEDGEBANK block.

The builder used Linux Node 22.20.0 and SDK 8.0.134 under the pinned latest-patch policy. The sparse build used external copies of two unchanged linked sources and the existing reference DLL. Release passed with zero warnings and errors. The default-heap graph passed with 46 reachable modules, no cycles and one module script. CSP retains style-src 'self'. The Linux slice passed 31/31 with SKIP_DRIVE=1. The builder reported 79 hedgerow regression assertions and 207 bank assertions. U25 includes a fixture repair reproduced against the base. The bank test ceiling increased to 4.84 million triangles for single-tier rendering.

The coordinator verified 42 external evidence checksums. Headless Chromium-based Edge on `/multi?unlock=builder` captured normal, wide, close and Overhead T at both sizes. Both runs reported zero errors and horizontal overflow, antialiasing and alpha-to-coverage enabled. All 58 Builder boundary trees align with bank centrelines. The mesh probe reported minimum rack and road-edge clearances of 1.355 m and 0.759 m respectively.

## First candidate performance

Median milliseconds including synchronous GPU readback, base to candidate.

| View | 1920 x 1080 | 1280 x 720 |
|---|---|---|
| Normal | 188.0 to 190.2 | 167.8 to 165.2 |
| Close entrance | 189.3 to 178.9 | 161.1 to 159.2 |
| Wide | 167.0 to 187.1 | 148.0 to 166.0 |
| Overhead T | 222.5 to 218.0 | 170.4 to 174.5 |

Normal draw calls fell from 95 to 71, geometries from 92 to 71 and bank batches from 31 to 10. Textures stayed at 41. Normal JS heap rose from 311.6 to 315.1 MiB at 1080p and from 311.4 to 443.3 MiB at 720p. Wide medians rose about 12%. The readback timings do not establish interactive smoothness. The heap snapshots do not establish retained memory growth.

## First independent review

Opus blocked 93b50c80. The tree packer still checked the Foundation sidecar instead of the Pass 2 payload. The reviewer also required repeated forced-GC measurements and remounts to interpret the 720p heap increase. The review run confirms the model. High effort resolved but the reviewer could not confirm executed effort.

The named packers live under view25d/assets. The repair targets only the tree packer's HEDGEBANK check, leaving the historical sidecar and README outside the write fence. The old geometry helper retains its 185 m default, with the mounted shader overriding it to 165 m. The adapter brightens shrubs by 1.7 and the bank by 1.5, with a dark green shrub emissive tint. The U25 fixture repair is unrelated to the bank assets.

## Repaired candidate 3f45db2e15fcfe038fc630a7a52e4f5cc1bf78ec

The tree packer now checks the Pass 2 byte count and SHA-256 independently. Both packers passed. A same-length mutation and deletion failed verification as expected. The renderer assigns every module to the full-quality tier and checks record counts. The revised test ceiling is 3.2 million triangles across eight fixtures. Builder uses 551 modules and 3,141,187 bank triangles.

The coordinator verified all 75 repair evidence checksums and five product hashes. Release again produced zero warnings and errors. The graph, 31 slice tests and both hedgerow suites passed. All 14 candidate captures matched the first candidate byte for byte. Browser errors and overflow remained zero.

Median milliseconds with GPU readback, base to repaired candidate.

| View | 1920 x 1080 | 1280 x 720 | Draw calls at both sizes |
|---|---|---|---|
| Normal | 188.3 to 189.7 | 161.8 to 170.4 | 95 to 71 |
| Close entrance | 180.5 to 182.7 | 163.9 to 167.5 | 92 to 60 |
| Wide | 168.1 to 184.1 | 153.4 to 173.3 | 98 to 77 |
| Overhead T | 219.6 to 226.0 | 177.5 to 176.5 | 95 to 70 |

After forced garbage collection, initial JS heap rose from 102.89 to 103.77 MiB at 1080p and from 102.62 to 103.55 MiB at 720p. Backing storage rose from 208.12 to 210.59 MiB. Six remounts per build and resolution plus 16-cycle stress runs showed no candidate-specific leak. Live WebGL contexts, textures and buffers returned to zero at sampled teardowns. The earlier 720p heap spike did not recur under controlled collection.

Wide readback was 9.5 to 13 percent slower. Interactive smoothness remains unverified. An exploratory irregular slope showed the same 0.701 m burial on base and candidate. The 12 cm asset skirt does not guarantee that depth on uneven terrain.

## Independent approval and combine

The fresh Opus 5.5 review approved the repaired candidate with no required fixes. High effort resolved for both reviews. Neither reviewer could observe executed effort, recorded as null in the ledger. The reviewer independently checked the payload, the packer and the evidence, including the negative controls. The coordinator reconfirmed all 13 workshop entries and the candidate Release DLL hash, then fetched the running Builder page. HTTP 200 returned CSP `style-src 'self'` and exactly one script tag. The final U26 suite passed 214 assertions. The 16-cycle teardown heap drift was 1.29 MiB on the candidate and 1.30 MiB on the base.

The reviewed product is unchanged by the handoff commit. The combine target is `integration/2d-sim`. The presentation planner retains the existing JavaScript placement calculations. No engine rules changed.

Remaining review notes include possible small shrub gaps at sharp bends and a cleanup risk if a future kit triggers the instance-count guard. Neither appeared during qualification. The live Builder stand is outside the eight budget fixtures. Foundation-era comments outside the payload and the historical sidecar remain unchanged.
