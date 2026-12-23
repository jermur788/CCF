using SitkaP1.Core.Calibration.Tests;

// Silviculture Calibration Workbench, Phases 1 and 2: the Core diagnostic layer against the live production rules. Offline, no
// network; reads one source file (the tutorial lesson recipe) and writes no files. An optional argument runs only the checks
// whose name contains it (for example "P2 wording guard: scenario2").
CalibrationTests.Register();
CalibrationReasonTests.Register();
CalibrationPhase2Tests.Register();
return T.RunAll(args.Length > 0 ? args[0] : null);
