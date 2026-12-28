# Routing ledger — 2D reliability & housekeeping (2026-12-28)

BASE_SHA `418ce94c895d55fa31b972461d2f5b3b8fda3c80` (origin/integration/2d-sim).

| Role | Provider | Model (host-reported) | Effort / speed | Commit | Result | Note |
|---|---|---|---|---|---|---|
| Coordinator | claudeAgent | claude-opus-5-5 | medium, standard | — | done | Packet named Opus 5.6; this session ran Opus 5.5. Read-only; committed this ledger and the review report only. |
| Builder | codex | gpt-6.3-astra | high, standard (serviceTier default) | 912cfac27 (code ad598da6d) | done | 9 commits; headless Chromium via a private portless virtual display |
| Reviewer 1 | claudeAgent | claude-opus-5-6 | medium, standard | reviewed 912cfac27 | approved | Fresh read-only thread; 5 non-blocking notes; no repair round needed |

Coordinator reruns on 912cfac27: UI Release build 0 warnings / 0 errors; module graph PASS 63 modules, 1 module script tag; uploads 41/41 (15 MiB all-commas refused in 135 ms, 63,979,664 bytes allocated); candidate-cycling 83/83; encyclopedia 33/33; extend-compare 21/21.
