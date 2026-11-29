using SitkaP1.Core.Deadwood.Tests;

VersionGateTests.Register();
HazardTests.Register();
DecayTests.Register();
LifecycleTests.Register();
DeterminismTests.Register();
ReadoutTests.Register();
ValidationTests.Register();
HygieneTests.Register();
int exitCode = TestRunner.RunAll();
Console.WriteLine("DIGEST canonical-sha256 " + DeterminismTests.CanonicalDigest());
return exitCode;
