using SitkaP1.Core.LandscapeFeatures.Tests;

CorridorPlannerTests.Register();
CrossingPlannerTests.Register();
FencePlannerTests.Register();
LayoutPlanTests.Register();
return TestRunner.RunAll(Fixtures.DeterminismDigest);
