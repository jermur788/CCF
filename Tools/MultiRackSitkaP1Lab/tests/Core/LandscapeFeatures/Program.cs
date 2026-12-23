using SitkaP1.Core.LandscapeFeatures.Tests;

CorridorPlannerTests.Register();
CrossingPlannerTests.Register();
FencePlannerTests.Register();
LayoutPlanTests.Register();
AuthoringPlannerTests.Register();
AuthoringFenceTests.Register();
AuthoringQueryTests.Register();
AuthoringSerializerTests.Register();
AuthoringRepair1Tests.Register();
int exitCode = TestRunner.RunAll(Fixtures.DeterminismDigest);

// The P1 digest above stays as it was; the authoring layer reports its own digest on a separate line.
string authoringDigest;
try
{
    authoringDigest = AuthoringFixtures.Digest();
}
catch (Exception ex)
{
    Console.WriteLine($"FAIL [authoring-digest] {ex.GetType().Name}: {ex.Message}");
    authoringDigest = "error";
    exitCode = 1;
}
Console.WriteLine("AUTHORING-SUMMARY digest=" + authoringDigest);
return exitCode;
