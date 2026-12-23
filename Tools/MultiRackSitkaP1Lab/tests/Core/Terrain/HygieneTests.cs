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
            var names = TerrainModuleTypeNames();
            string lab = FindDir();
            string src = FindDir("src");
            string terrain = FindDir("src", "Core", "Terrain").Replace('\\', '/') + "/";
            var users = new List<string>();
            int scanned = 0;
            foreach (string file in Directory.GetFiles(src, "*.cs", SearchOption.AllDirectories))
            {
                string norm = file.Replace('\\', '/');
                if (norm.StartsWith(terrain, StringComparison.Ordinal) || norm.Contains("/bin/") || norm.Contains("/obj/")) continue;
                scanned++;
                if (TerrainModuleReferences(File.ReadAllText(file), names).Count > 0)
                    users.Add(Path.GetRelativePath(lab, file).Replace('\\', '/'));
            }
            True(scanned > 100, "source files outside the terrain module were scanned (" + scanned + ")");
            users.Sort(StringComparer.Ordinal);
            Eq(string.Join(", ", allowed), string.Join(", ", users), "exactly the allow-listed files use the terrain module");
        });

        Add(Suite, "H-03b the H-03 scanner catches relative, aliased, using and bare type references and ignores comments, strings and look-alike names", () =>
        {
            var names = TerrainModuleTypeNames();
            foreach (string known in new[] { "TerrainElevationGrid", "TerrainContourIntervals", "TerrainDisplay", "TerrainPreset", "TerrainReadOnlyList", "TerrainGenerator" })
                True(names.Contains(known), "module type list (from the module itself) includes " + known);
            True(names.Count >= 15, "every top-level terrain type is listed (" + names.Count + ")");
            string[] caught =
            {
                // The independent review's compiling example: a relative namespace reference from inside SitkaP1.Core.
                "namespace SitkaP1.Core;\ninternal class Extra\n{\n    internal static double Step => Terrain.TerrainContourIntervals.ForRelief(12).MinorIntervalM;\n}\n",
                "using SitkaP1.Core.Terrain;\nnamespace SitkaP1.Core;\ninternal class A { }\n",
                "using static SitkaP1.Core.Terrain.TerrainContourIntervals;\nclass A { }",
                "using Grid = SitkaP1.Core.Terrain.TerrainElevationGrid;\nclass A { }",
                "using T = SitkaP1 . Core . Terrain;\nclass A { }",
                "global using SitkaP1.Core.Terrain;",
                "namespace SitkaP1.Core { using Terrain; class A { } }",
                "namespace SitkaP1.Core { using G = Terrain.TerrainElevationGrid; class A { } }",
                "namespace SitkaP1 { class A { object o = Core.Terrain.TerrainPreset.Flat; } }",
                "class A { object o = global::SitkaP1.Core.Terrain.TerrainNoise.Fbm(0, 0, 1); }",
                "namespace SitkaP1.Core; class A { TerrainSummary? s; }",
                "namespace SitkaP1.Core; class A { TerrainReadOnlyList<double>? l; }",
                "namespace SitkaP1.Core; class A { string s = $\"{TerrainDisplay.Build(null!, null!)}\"; }",
                "namespace SitkaP1.Core; class A { string s = $@\"x {nameof(TerrainGenerator)} y\"; }",
                "namespace SitkaP1.Core; class A { object o = @TerrainPreset.Flat; }",
                "namespace SitkaP1.Core.Terrain.Extras; class A { }",
            };
            foreach (string sample in caught)
                True(TerrainModuleReferences(sample, names).Count > 0, "caught: " + sample.Replace("\n", " "));
            string[] ignored =
            {
                "// TerrainElevationGrid and SitkaP1.Core.Terrain in a line comment\nclass A { }",
                "/* using SitkaP1.Core.Terrain; TerrainPreset */ class A { }",
                "/// <summary>See <see cref=\"TerrainContourIntervals\"/>.</summary>\nclass A { }",
                "class A { string s = \"TerrainPreset SitkaP1.Core.Terrain\"; }",
                "class A { string s = @\"TerrainDisplay \"\" Core.Terrain\"; }",
                "class A { string s = \"\"\"\n TerrainNoise \"quoted\" \n\"\"\"; }",
                "class A { string s = $\"{{TerrainPreset}} {1 + 1}\"; char c = '\"'; }",
                "class A { WoodlandTerrainChoice? c; MultiTerrainDto? d; object k = TerrainFeatureBlockCodec.Key; string b = SaveV3Format.TerrainBlockKey; }",
                "class A { object g(View v) => v.Terrain.Choice; object h(Recipe r) => r.Terrain?.Seed; int TerrainCount; }",
                "class A { object x = foo.Core.Terrain; }",
            };
            foreach (string sample in ignored)
            {
                var hits = TerrainModuleReferences(sample, names);
                True(hits.Count == 0, "not a module use: " + sample.Replace("\n", " ") + " (" + string.Join(", ", hits) + ")");
            }
        });
    }

    /// <summary>Names of every top-level type the terrain module declares (taken from the compiled module, so new types count).</summary>
    internal static HashSet<string> TerrainModuleTypeNames()
    {
        var set = new HashSet<string>(StringComparer.Ordinal);
        foreach (var t in typeof(TerrainElevationGrid).Assembly.GetTypes())
        {
            if (t.Namespace != "SitkaP1.Core.Terrain" || t.DeclaringType is not null || t.Name.Contains('<')) continue;
            int tick = t.Name.IndexOf('`');
            set.Add(tick < 0 ? t.Name : t.Name[..tick]);
        }
        return set;
    }

    /// <summary>
    /// Ways a C# source uses the terrain module, after comments and the text of string and character literals are blanked
    /// (code inside interpolation holes is kept): any whole identifier that names a module type (relative, qualified,
    /// aliased, generic or verbatim), the namespace written as <c>[global::][SitkaP1.]Core.Terrain</c>, and a relative
    /// <c>using Terrain...</c> directive inside the SitkaP1.Core namespace. A member called Terrain (<c>view.Terrain</c>)
    /// and names that only contain "Terrain" are not uses.
    /// </summary>
    internal static List<string> TerrainModuleReferences(string source, ISet<string> typeNames)
    {
        string code = System.Text.RegularExpressions.Regex.Replace(CodeOnly(source), @"\s*(\.|::)\s*", "$1");
        var hits = new List<string>();
        foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(code, @"@?[A-Za-z_][A-Za-z0-9_]*"))
        {
            string name = m.Value.TrimStart('@');
            if (typeNames.Contains(name) && !hits.Contains("type " + name)) hits.Add("type " + name);
        }
        if (System.Text.RegularExpressions.Regex.IsMatch(code, @"(?<![\w.])(?:global::)?(?:SitkaP1\.)?Core\.Terrain(?![\w])"))
            hits.Add("namespace SitkaP1.Core.Terrain");
        if (System.Text.RegularExpressions.Regex.IsMatch(code, @"\busing\s+(?:static\s+)?(?:[A-Za-z_]\w*\s*=\s*)?Terrain(?![\w])"))
            hits.Add("relative using Terrain");
        return hits;
    }

    /// <summary>
    /// The source with comments and the contents of string and character literals replaced by spaces (regular, verbatim,
    /// raw and interpolated strings; the code inside interpolation holes is kept, recursively).
    /// </summary>
    internal static string CodeOnly(string s)
    {
        var sb = new System.Text.StringBuilder(s.Length);
        int i = 0;
        ScanCode(s, ref i, sb, 0);
        return sb.ToString();
    }

    // Copies code until the end, or (closeBraces > 0) until the unmatched closing braces of an interpolation hole.
    private static void ScanCode(string s, ref int i, System.Text.StringBuilder sb, int closeBraces)
    {
        int depth = 0;
        while (i < s.Length)
        {
            char c = s[i];
            if (c == '/' && i + 1 < s.Length && s[i + 1] == '/')
            {
                while (i < s.Length && s[i] != '\n') { sb.Append(' '); i++; }
                continue;
            }
            if (c == '/' && i + 1 < s.Length && s[i + 1] == '*')
            {
                int end = s.IndexOf("*/", i + 2, StringComparison.Ordinal);
                int stop = end < 0 ? s.Length : end + 2;
                while (i < stop) { sb.Append(s[i] == '\n' ? '\n' : ' '); i++; }
                continue;
            }
            if (c == '\'')
            {
                sb.Append(' '); i++;
                while (i < s.Length && s[i] != '\'' && s[i] != '\n') { if (s[i] == '\\') { sb.Append(' '); i++; } if (i < s.Length) { sb.Append(' '); i++; } }
                if (i < s.Length) { sb.Append(' '); i++; }
                continue;
            }
            // String start: optional $ signs and @ (either order), then one quote or a raw run of three or more.
            int j = i, dollars = 0;
            bool verbatim = false;
            while (j < s.Length && (s[j] == '$' || s[j] == '@'))
            {
                if (s[j] == '$') dollars++; else verbatim = true;
                j++;
            }
            if (j < s.Length && s[j] == '"' && (dollars > 0 || verbatim || j == i))
            {
                ScanString(s, ref i, j, dollars, verbatim, sb);
                continue;
            }
            if (closeBraces > 0)
            {
                if (c == '{') depth++;
                else if (c == '}')
                {
                    if (depth == 0)
                    {
                        for (int k = 0; k < closeBraces && i < s.Length && s[i] == '}'; k++) { sb.Append(' '); i++; }
                        return;
                    }
                    depth--;
                }
            }
            sb.Append(c);
            i++;
        }
    }

    private static void ScanString(string s, ref int i, int quoteAt, int dollars, bool verbatim, System.Text.StringBuilder sb)
    {
        while (i < quoteAt) { sb.Append(' '); i++; }
        int quotes = 0;
        while (i + quotes < s.Length && s[i + quotes] == '"') quotes++;
        if (quotes == 2) { sb.Append("  "); i += 2; return; } // the empty string ""
        bool raw = quotes >= 3;
        int open = raw ? quotes : 1;
        for (int k = 0; k < open; k++) { sb.Append(' '); i++; }
        int holeBraces = raw ? Math.Max(1, dollars) : 1;
        while (i < s.Length)
        {
            char c = s[i];
            if (raw)
            {
                int run = 0;
                while (i + run < s.Length && s[i + run] == '"') run++;
                if (run >= quotes) { for (int k = 0; k < run; k++) { sb.Append(' '); i++; } return; }
            }
            else if (verbatim)
            {
                if (c == '"' && i + 1 < s.Length && s[i + 1] == '"') { sb.Append("  "); i += 2; continue; }
                if (c == '"') { sb.Append(' '); i++; return; }
            }
            else
            {
                if (c == '\\') { sb.Append(' '); i++; if (i < s.Length) { sb.Append(' '); i++; } continue; }
                if (c == '"' || c == '\n') { sb.Append(' '); i++; return; }
            }
            if (dollars > 0 && c == '{')
            {
                int run = 0;
                while (i + run < s.Length && s[i + run] == '{') run++;
                if (run >= holeBraces && (raw || run % 2 == 1))
                {
                    // A hole: the last holeBraces braces open it; any before them are literal text.
                    for (int k = 0; k < run; k++) { sb.Append(' '); i++; }
                    ScanCode(s, ref i, sb, holeBraces);
                    continue;
                }
                for (int k = 0; k < run; k++) { sb.Append(' '); i++; }
                continue;
            }
            sb.Append(c == '\n' ? '\n' : ' ');
            i++;
        }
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
