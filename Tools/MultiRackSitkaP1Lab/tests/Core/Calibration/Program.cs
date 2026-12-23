using SitkaP1.Core.Calibration.Tests;

// Silviculture Calibration Workbench, Phase 1: the Core diagnostic layer against the live production rules. Offline, no
// network; reads one source file (the tutorial lesson recipe) and writes no files.
CalibrationTests.Register();
CalibrationReasonTests.Register();
return T.RunAll();
