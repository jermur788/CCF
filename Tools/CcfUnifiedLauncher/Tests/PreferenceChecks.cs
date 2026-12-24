using System.Text.Encodings.Web;
using System.Text.Json;
using Launcher;

static class PreferenceChecks
{
    private const string AutoFell = "ccf-auto-fell-after-crop";
    // The names accepted by launchers that players already have. One other name and they lose every setting.
    private static readonly string[] Shipped =
    [
        "ccf.multi.tutorial.v1", "ccf.multi.demo1.builder-unlock.v1",
        "ccf-theme", "ccf-view-brightness", "ccf-inspect-contrast", "ccf-encyclopedia-depth", "ccf-encyclopedia-seen"
    ];

    // Writes quotes as the page does.
    private static readonly JsonSerializerOptions Page = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    public static void Run(SessionAddress address, Action<bool, string> check)
    {
        string folder = Directory.CreateTempSubdirectory("launcher settings ").FullName;
        string shared = Path.Combine(folder, "preferences.json"), autoFell = Path.Combine(folder, "auto-fell.json");
        string saves = Directory.CreateDirectory(Path.Combine(folder, "ccf-multi-2d-saves")).FullName;
        string oak = Path.Combine(saves, "oak.json");
        File.WriteAllText(oak, "named save");
        var saved = File.GetLastWriteTimeUtc(oak);

        // Each call uses a new object, as reopening the simulator does.
        Dictionary<string, string> Load() => new Preferences(folder).Load();
        bool Store(Dictionary<string, string> values) =>
            new Preferences(folder).Store(address, address.Page, JsonSerializer.Serialize(values, Page));
        bool Loads(Dictionary<string, string> values) =>
            Load() is var found && found.Count == values.Count && values.All(pair => found.GetValueOrDefault(pair.Key) == pair.Value);
        bool SharedIs(Dictionary<string, string> values) =>
            JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(shared)) is { } found &&
            found.Count == values.Count && values.All(pair => found.GetValueOrDefault(pair.Key) == pair.Value);

        var seven = Shipped.ToDictionary(key => key, key => "value of " + key);
        seven["ccf.multi.tutorial.v1"] = """{"schemaVersion":1,"completed":["stand-metrics"],"note":"é <&>"}""";
        Dictionary<string, string> With(string value) => new(seven) { [AutoFell] = value };
        try
        {
            foreach (string value in new[] { "off", "on" })
            {
                check(Store(With(value)) && Loads(With(value)), $"auto-switch to Fell {value} survives closing the simulator");
                check(SharedIs(seven), $"preferences.json keeps only the names older launchers accept ({value})");
                // What an older launcher does when it saves: it rewrites its own file and leaves ours.
                var older = new Dictionary<string, string>(seven) { ["ccf-theme"] = "changed in older" };
                File.WriteAllText(shared, JsonSerializer.Serialize(older));
                older[AutoFell] = value;
                check(Loads(older), $"every setting survives a save by an older launcher ({value})");
            }
            check(Store(seven) && Loads(seven) && !File.Exists(autoFell), "removing auto-switch to Fell leaves no old value");

            // The format of one test build, which kept all eight in preferences.json, beside an older separate value.
            check(Store(With("on")), "separate value saved");
            File.WriteAllText(shared, JsonSerializer.Serialize(With("off")));
            check(Loads(With("off")), "eight settings in one file still load");
            check(Store(Load()) && SharedIs(seven) && Loads(With("off")), "next save makes that file safe for older launchers");

            foreach (var (name, text) in new[] { ("cut short", "{\""), ("wrong type", $$"""{"{{AutoFell}}":1}"""),
                ("null", "null"), ("too large", JsonSerializer.Serialize(new Dictionary<string, string> { [AutoFell] = new('x', 1024 * 1024) })) })
            {
                File.WriteAllText(autoFell, text);
                check(Loads(seven) && Store(With("off")) && Loads(With("off")), $"damaged auto-fell file loses nothing else: {name}");
                File.WriteAllText(shared, text);
                check(Load() is { Count: 1 } left && left[AutoFell] == "off" && Store(With("off")) && Loads(With("off")),
                    $"damaged preferences.json keeps auto-switch to Fell: {name}");
            }

            // A folder in the file's place can't be read or replaced on any system.
            var newer = new Dictionary<string, string>(seven) { ["ccf-theme"] = "newer" };
            File.Delete(autoFell);
            Directory.CreateDirectory(autoFell);
            check(!Store(new(newer) { [AutoFell] = "on" }) && Loads(newer), "blocked auto-fell file is reported and the rest is saved");
            Directory.Delete(autoFell);
            File.Delete(shared);
            Directory.CreateDirectory(shared);
            check(!Store(With("on")) && Load() is { Count: 1 } kept && kept[AutoFell] == "on",
                "blocked preferences.json is reported and auto-switch to Fell is saved");
            Directory.Delete(shared);
            if (OperatingSystem.IsWindows()) // Only Windows refuses other programs a file that is open.
            {
                check(Store(With("on")), "settings saved before a lock");
                using (File.Open(autoFell, FileMode.Open, FileAccess.Read, FileShare.None))
                    check(Loads(seven) && !Store(new(newer) { [AutoFell] = "off" }) && Loads(newer), "locked auto-fell file is reported and the rest is saved");
                check(Loads(new(newer) { [AutoFell] = "on" }), "locked auto-fell file is left whole");
            }

            // Quotes and accents must not grow a file past the size the next launch will read.
            var large = With("off");
            large["ccf.multi.tutorial.v1"] = new('"', 400_000);
            check(Store(large) && Loads(large), "large tutorial progress can be read back");
            large["ccf.multi.tutorial.v1"] = new('é', 600_000);
            check(!new Preferences(folder).Store(address, address.Page, $$"""{"{{AutoFell}}":"off","ccf.multi.tutorial.v1":"{{large["ccf.multi.tutorial.v1"]}}"}""") &&
                  Load()["ccf.multi.tutorial.v1"].Length == 400_000, "settings too large to read back are refused");
            check(!new Preferences(folder).Store(address, address.Root, "{}") && !Store(new() { ["unknown"] = "x" }) &&
                  Load().Count == 8, "another page or name changes neither file");
            check(File.ReadAllText(oak) == "named save" && File.GetLastWriteTimeUtc(oak) == saved &&
                  Directory.GetFileSystemEntries(saves).Length == 1, "named saves are never touched");
        }
        finally { Directory.Delete(folder, true); }
    }
}
