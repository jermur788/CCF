# Terrain ecology V1 independent re-review of repair 1

**B1 closed. No blocking findings.** The repaired checks caught all six requested mutations. This decision covers the repair delta and its regression risks. D-050 remains an owner decision.

Reviewed `059c4f47daeec63f2c4183addf8e8fd7bc2b0eb4..8fb4a8baa888e242facfe5be939a80afce75e961`. Last code commit `b7f5421753a383116323d62c785a1fa6bbc6903b`. The final commit changes documents only. The first review at `88e2e1d9c97d85bea9278b9c20e586023af085a4` incorrectly said “same model family”. Both independent reviews used GPT-6.3 Astra. Claude Opus 5.6 built the change.

## B1 verification

I checked out the exact head and used a disposable Git archive on Windows with .NET SDK 8.0.134. The P0 DLL matched SHA-256 `9a99f78131a348032a0342b2ec3dc2b671c0455ab60fee504761e0e82e1934b3`. Paths below start at `Tools/MultiRackSitkaP1Lab`.

I narrowed the Core.Tests `--terrain` filter in the archive to TE-08 and TE-09. I built serially with `dotnet build <project> -c Release -m:1 -p:UseSharedCompilation=false` and ran the Release DLLs directly from the lab root. Each mutation started from the original source. For Core mutations I rebuilt Core and copied its DLL into both runner output directories. For UI mutations I rebuilt the route project and its dependencies. Each affected runner exited 1 on a test assertion. The original and restored controls passed TE-08, TE-09, EG-01 and EG-02.

| Single change | Observed rejection |
| --- | --- |
| Hilly isFlat true | TE-09 expected false and received true. EG-02 rejected flat hills. |
| Hilly contract renamed to wrong | TE-09 and EG-02 rejected the contract. |
| Hilly version 2 | TE-09 expected 1 and received 2. EG-02 rejected the version. |
| Reverse rows while retaining column order | TE-09 expected 7.412 m at node (0,0) and got 8.739 m. EG-02 found a mismatch with the map. |
| Flat isFlat false | TE-09 and EG-01 rejected the shortcut. |
| Remove elevationGrid from BridgeStand | EG-01 and EG-02 found coordinateFrame last on rack-snapshot. |
| Additional control replacing only the map summary stand with boundsOnly | Both EG groups passed the snapshot check then failed specifically on rack-map-summary. |

TE-09 checks literal header values independently. Its client reader rejects unknown contracts and versions, returns zero for flat ground before accessing grid fields and reconstructs hilly heights from the payload. The route tests send requests through PlayerApi.HandleAsync and compare hilly heights with all 825 map nodes.

## Runner isolation and cleanup

The solution, existing UnityBridge.Tests project and standalone ElevationGridRoutes project built with zero warnings and errors. The two test executables share an assembly name for internal access. They have separate project-local output and intermediate directories. Building the new runner left the existing runner DLL hash unchanged. Neither runner is in the solution. Keep their outputs separate and invoke the new project explicitly.

**NOTE N4 — Setup failure can leave empty directories.** The linked `tests/UnityBridge.Tests/Harness.cs` creates scratch space at line 44 before opening fixtures in its constructor. It briefly binds a loopback TCP listener on an OS-selected port for admission. Requests run in process without an HTTP server. After construction, the runner's using declaration calls Dispose on success and assertion failure, stopping the listener and deleting scratch at lines 228–229. No bridge scratch directories remained after those runs in an isolated temp root.

Running the unmodified route DLL from a directory without fixtures produced Windows error 2 twice and left two empty bridge-tests directories. Construction failed before listener startup and before the using declaration acquired an instance. No files or server persisted. Run from the lab root. A future harness change could clean up partially constructed instances. This behavior comes from the existing shared harness.

## Scope and prior notes

- All 11 repair paths and all 42 stage paths since `374232c54519220694cef5a5a32677eb6c6ea45c` fit the supplied allowlist. The repair passed `git diff --check`. The four production source diffs contain only comments and two rack advice strings.
- **N1** remains documented. Partial moisture cells on arbitrary edges are unchanged.
- **N2** wording resolved. StormAdapter samples occurrence, severity and direction independently of site and retains the same ordered rolls for the same trees. StormVulnerability applies site to conditional failure. Without the flag only factor 1 is valid. The flagged range is 0.5 through 2. The spec leaves D-050 unchanged and its approval question open.
- **N3** wording resolved. The specialist class now warns that equipment may be needed and offers no cost estimate. TE-08 passed throughout. A search of tracked tests found no dependency on the removed phrases.
- I relied on the coordinator's baseline comparison for the longer suites and frozen anchors. I did not repeat them or run Unity, a browser or Linux. This review grants no policy waiver and performs no integration.

INTEGRATION DECISION: APPROVED
