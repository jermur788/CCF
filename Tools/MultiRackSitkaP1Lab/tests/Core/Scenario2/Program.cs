using SitkaP1.Core.Scenario2.Tests;

// CCF Multi 2D — Scenario 2 Working Mixed Forest, Part 1. Offline, no network; reads one Core.Tests source file (S2-08) and
// writes no files.
Scenario2Tests.Register();
WorkingWoodlandTests.Register();
SnagSnapshotTests.Register();
RackCutTests.Register();
RackCutReadTests.Register();
RackPlanReturnTests.Register();
RackOrderChokeTests.Register();
return T.RunAll();
