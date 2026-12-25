using SitkaP1.Core.Terrain.Tests;

// Terrain elevation grid suite. Optional first argument: a suite name to run on its own (for example "contours").
GridTests.Register();
GridTests.RegisterLargeOrigin();
GeneratorTests.Register();
AsciiReaderTests.Register();
DtoTests.Register();
ContourTests.Register();
DisplayTests.Register();
SnapshotTests.Register();
SiteTests.Register();
HygieneTests.Register();
HygieneTests.RegisterPublishedCollections();
RegressionTests.Register();
return TestRunner.RunAll(args.Length > 0 ? args[0] : null);
