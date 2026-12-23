using static SitkaP1.Core.Terrain.Tests.TestRunner;

namespace SitkaP1.Core.Terrain.Tests;

internal static class HygieneTests
{
    private const string Suite = "hygiene";

    internal static void Register()
    {
        Add(Suite, "H-01 terrain source uses no file, network, clock, machine-state, culture-dependent or random API", () =>
        {
            string dir = FindDir("src", "Core", "Terrain");
            string[] banned =
            {
                "File.", "Directory.", "FileStream", "StreamWriter", "StreamReader", "Path.",
                "System.Net", "HttpClient", "WebClient", "Socket", "Dns.",
                "DateTime.Now", "DateTime.UtcNow", "DateTime.Today", "DateTimeOffset", "Stopwatch", "Environment.", "Guid.NewGuid",
                "Random.Shared", "new Random(", "System.Random", "CurrentCulture", "CurrentUICulture", "Process.", "Thread.Sleep",
                "UnityEngine", "Console.", "Assembly.Load", "unsafe",
            };
            string[] files = Directory.GetFiles(dir, "*.cs", SearchOption.AllDirectories).OrderBy(f => f, StringComparer.Ordinal).ToArray();
            True(files.Length >= 7, "terrain source files found");
            foreach (string file in files)
            {
                string content = File.ReadAllText(file);
                foreach (string b in banned)
                    True(!content.Contains(b, StringComparison.Ordinal), Path.GetFileName(file) + " must not reference '" + b + "'");
                True(content.Contains("namespace SitkaP1.Core.Terrain;", StringComparison.Ordinal), Path.GetFileName(file) + " uses the terrain namespace");
            }
        });

        Add(Suite, "H-02 test project is standalone: one Compile glob over src/Core/Terrain, no project, package or binary reference", () =>
        {
            string csproj = File.ReadAllText(Path.Combine(FindDir("tests", "Core", "Terrain"), "SitkaP1.Terrain.Tests.csproj"));
            True(!csproj.Contains("ProjectReference", StringComparison.Ordinal), "no ProjectReference");
            True(!csproj.Contains("PackageReference", StringComparison.Ordinal), "no PackageReference");
            True(!csproj.Contains("<Reference", StringComparison.Ordinal), "no binary reference");
            Eq(1, csproj.Split("<Compile ").Length - 1, "one Compile item");
            True(csproj.Contains("<Compile Include=\"../../../src/Core/Terrain/**/*.cs\" />", StringComparison.Ordinal), "terrain glob");
        });

        Add(Suite, "H-03 outside src/Core/Terrain only the allow-listed adapters use the terrain module (custom woodland terrain)", () =>
        {
            // The two seams that wire the terrain module into the product: the custom woodland's ground shape and surface
            // (Core) and the view / options payload (UI). Every other file reaches terrain only through them.
            string[] allowed =
            {
                "src/Core/MultiArea/WoodlandTerrain.cs",
                "src/Ui/MultiApi.Terrain.cs",
            };
            string lab = FindDir();
            string src = FindDir("src");
            string terrain = FindDir("src", "Core", "Terrain");
            var users = new List<string>();
            foreach (string file in Directory.GetFiles(src, "*.cs", SearchOption.AllDirectories))
            {
                string norm = file.Replace('\\', '/');
                if (norm.StartsWith(terrain.Replace('\\', '/') + "/", StringComparison.Ordinal) || norm.Contains("/bin/") || norm.Contains("/obj/")) continue;
                string content = File.ReadAllText(file);
                if (content.Contains("SitkaP1.Core.Terrain", StringComparison.Ordinal) || content.Contains("TerrainElevationGrid", StringComparison.Ordinal))
                    users.Add(Path.GetRelativePath(lab, file).Replace('\\', '/'));
            }
            users.Sort(StringComparer.Ordinal);
            Eq(string.Join(", ", allowed), string.Join(", ", users), "exactly the allow-listed files use the terrain module");
        });
    }

    private static readonly string[] CopyReturningMethods = { "CopyElevations", "ToArray" };

    /// <summary>Every collection the terrain module hands out is a TerrainReadOnlyList; the only arrays are fresh copies.</summary>
    internal static void RegisterPublishedCollections()
    {
        Add(Suite, "H-04 every public property or method that returns a collection returns TerrainReadOnlyList (only named copy methods return arrays)", () =>
        {
            var types = typeof(TerrainElevationGrid).Assembly.GetTypes()
                .Where(t => t.IsPublic && t.Namespace == "SitkaP1.Core.Terrain").OrderBy(t => t.FullName, StringComparer.Ordinal).ToArray();
            True(types.Length >= 10, "public terrain types found");
            const System.Reflection.BindingFlags flags = System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.Instance
                | System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.DeclaredOnly;
            int checkedMembers = 0;
            foreach (var type in types)
            {
                var returns = type.GetProperties(flags).Select(p => (Name: p.Name, Type: p.PropertyType))
                    .Concat(type.GetMethods(flags).Where(m => !m.IsSpecialName).Select(m => (Name: m.Name, Type: m.ReturnType)))
                    .Concat(type.GetFields(flags).Select(f => (Name: f.Name, Type: f.FieldType)));
                foreach (var (name, returnType) in returns)
                {
                    if (returnType == typeof(string) || !typeof(System.Collections.IEnumerable).IsAssignableFrom(returnType)) continue;
                    checkedMembers++;
                    bool safeList = returnType.IsGenericType && returnType.GetGenericTypeDefinition() == typeof(TerrainReadOnlyList<>);
                    bool namedCopy = returnType.IsArray && CopyReturningMethods.Contains(name);
                    True(safeList || namedCopy, $"{type.Name}.{name} returns {returnType.Name}, which could expose storage");
                }
            }
            True(checkedMembers >= 8, "collection-returning members were found and checked (" + checkedMembers + ")");
            var list = typeof(TerrainReadOnlyList<>);
            True(list.IsSealed, "TerrainReadOnlyList is sealed");
            True(!typeof(System.Collections.ICollection).IsAssignableFrom(typeof(TerrainReadOnlyList<double>))
                && !typeof(ICollection<double>).IsAssignableFrom(typeof(TerrainReadOnlyList<double>)), "TerrainReadOnlyList has no writable or SyncRoot interface");
        });
    }

    /// <summary>Walks up from the test binary to the P1 tool root, then down the given path.</summary>
    internal static string FindDir(params string[] parts)
    {
        for (var d = new DirectoryInfo(AppContext.BaseDirectory); d is not null; d = d.Parent)
        {
            string candidate = Path.Combine(new[] { d.FullName }.Concat(parts).ToArray());
            if (Directory.Exists(candidate) && File.Exists(Path.Combine(d.FullName, "Directory.Build.props"))) return candidate;
        }
        throw new InvalidOperationException("could not locate " + string.Join("/", parts));
    }
}
