using System.Runtime.CompilerServices;

// The standalone Scenario 2 test runner (tests/Core/Scenario2) checks the internal preset, pocket map, clustering measure
// and Save v3 codec directly, like SitkaP1.Core.Tests does. Declared here so SitkaP1.Core.csproj stays untouched.
[assembly: InternalsVisibleTo("SitkaP1.Scenario2.Tests")]
