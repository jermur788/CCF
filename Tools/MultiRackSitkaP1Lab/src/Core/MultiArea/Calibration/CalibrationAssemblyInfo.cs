using System.Runtime.CompilerServices;

// The standalone Calibration Workbench test runner (tests/Core/Calibration) checks the internal diagnostic layer directly,
// like the other tests/Core runners. Declared here so SitkaP1.Core.csproj stays untouched.
[assembly: InternalsVisibleTo("SitkaP1.Calibration.Tests")]
