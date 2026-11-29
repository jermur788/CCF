using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>
/// FR-6: the module sources stay pure. The existing NaturalProcesses hygiene test continues to read this folder
/// recursively, so these files must also avoid its banned API list once the integrator resolves that project's compile
/// glob (see the spec's integration prerequisites).
/// </summary>
internal static class HygieneTests
{
    private const string Suite = "Hygiene";

    public static void Register()
    {
        TestRunner.Add(Suite, "HYG-01 the five module sources use no file, network, clock, machine-state or ambient RNG API", () =>
        {
            string? dir = FindDir("src", "Core", "NaturalProcesses", "Deadwood");
            True(dir is not null, "located the module source");

            string[] banned =
            {
                "System.IO", "File.", "Directory.", "FileStream", "StreamWriter", "StreamReader", "Path.",
                "System.Net", "HttpClient", "WebClient", "WebRequest", "Socket", "Dns.",
                "DateTime.Now", "DateTime.UtcNow", "DateTime.Today", "DateTimeOffset", "Stopwatch", "Environment.", "Guid.NewGuid",
                "Random.Shared", "new Random(", "System.Random", "CurrentCulture", "CurrentUICulture", "Process.", "Thread.Sleep",
                "UnityEngine", "Console.", "Assembly.Load",
                "Parallel.", "AsParallel", "RandomNumberGenerator",
            };
            string[] files = Directory.GetFiles(dir!, "*.cs", SearchOption.AllDirectories)
                .OrderBy(f => f, StringComparer.Ordinal).ToArray();
            Eq("DeadwoodContracts.cs,DeadwoodDecay.cs,DeadwoodEngine.cs,DeadwoodHazard.cs,DeadwoodReadout.cs",
                string.Join(",", files.Select(Path.GetFileName)), "the five Part 1 module files");

            string[] allowedUsings = { "using SitkaP1.Core.SpeciesWave2;" };
            foreach (string file in files)
            {
                string name = Path.GetFileName(file);
                string content = File.ReadAllText(file);
                foreach (string b in banned)
                    True(!content.Contains(b, StringComparison.Ordinal), name + " must not reference '" + b + "'");
                True(content.Contains("namespace SitkaP1.Core.NaturalProcesses.Deadwood;", StringComparison.Ordinal), name + " namespace");
                foreach (string line in content.Split('\n').Select(l => l.Trim()).Where(l => l.StartsWith("using ", StringComparison.Ordinal)))
                    True(allowedUsings.Contains(line), name + " depends only on Species Wave 2 and the BCL: " + line);
            }

            string? project = FindDir("tests", "Core", "Deadwood");
            True(project is not null, "located the test project");
            string csproj = File.ReadAllText(Path.Combine(project!, "SitkaP1.Deadwood.Tests.csproj"));
            True(!csproj.Contains("<ProjectReference", StringComparison.Ordinal), "no project reference");
            True(!csproj.Contains("<PackageReference", StringComparison.Ordinal), "no package reference");
        });

        TestRunner.Add(Suite, "HYG-02 the SNAG-FALL-v1- prefix is prefix-free against every base RNG family", () =>
        {
            string prefix = SnagFallStreams.StandingPrefix;
            Eq("SNAG-FALL-v1-", prefix, "locked prefix");

            // Every family registered in RngSalts.cs at base 71cfb473, plus the merged Senescence Part 1 prefix that
            // Part 2 will register. A new family must be strictly prefix-free against all of them.
            string[] baseFamilies =
            {
                "ADULT-MORT-", "ADULT-MORT-GENERIC-", "ADULT-MORT-GENERIC-QUOTA-",
                "PHASE2-MAST-", "PHASE2-PJ-", "/vegetation", "/browse",
                "STAGE5-MAST", "STAGE5-PROMO-", "FOREST-MAKER-",
                "SCOTS-PINE-RECRUIT-", "SCOTS-PINE-ESTABLISH-",
                "STORM-OCCURS-v1", "STORM-SEVERITY-v1", "STORM-DIRECTION-v1",
                "WINDTHROW-v1-", "JAY-DIVERT-v1-", "JAY-ACORN-v1-",
                "/distance", "/bearing", "/along", "NEARBY-OAK-WOODLAND-",
                "SENESCENCE-OLD-AGE-v1-",
            };
            foreach (string family in baseFamilies)
            {
                True(!prefix.StartsWith(family, StringComparison.Ordinal), "prefix must not start with " + family);
                True(!family.StartsWith(prefix, StringComparison.Ordinal), family + " must not start with the new prefix");
            }

            Eq(6, DeadwoodHazard.SupportedSpecies.Count, "six species");
            foreach (string species in DeadwoodHazard.SupportedSpecies)
            {
                string key = SnagFallStreams.KeyFor(species, "DW0001");
                True(key.StartsWith(prefix + species + "/", StringComparison.Ordinal), species + " key layout");
            }
            Throws<ArgumentException>(() => SnagFallStreams.KeyFor("norway-spruce", "DW0001"), "unknown species key");
            Throws<ArgumentException>(() => SnagFallStreams.KeyFor(Alder, " "), "blank deadwood id key");
        });
    }
}
