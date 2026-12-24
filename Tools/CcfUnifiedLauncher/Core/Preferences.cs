using System.Text.Encodings.Web;
using System.Text.Json;

namespace Launcher;

public sealed class Preferences(string directory)
{
    private readonly string file = Path.Combine(directory, "preferences.json");
    private readonly string autoFellFile = Path.Combine(directory, "auto-fell.json");
    private const int Limit = 1024 * 1024;
    private const string AutoFell = "ccf-auto-fell-after-crop";
    // Never add a name here. Launchers that players already have refuse all of preferences.json when it
    // holds a name they don't know, then save over it. A new setting needs its own file, like AutoFell.
    private static readonly string[] SharedKeys =
    [
        "ccf.multi.tutorial.v1", "ccf.multi.demo1.builder-unlock.v1",
        "ccf-theme", "ccf-view-brightness", "ccf-inspect-contrast", "ccf-encyclopedia-depth", "ccf-encyclopedia-seen"
    ];
    private static readonly string[] Keys = [.. SharedKeys, AutoFell];
    // The default writes each quote as six characters, which could push a snapshot from the page over Limit.
    private static readonly JsonSerializerOptions Compact = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private static Dictionary<string, string>? Decode(string json)
    {
        if (json.Length > Limit) return null;
        try
        {
            var values = JsonSerializer.Deserialize<Dictionary<string, string>>(json);
            if (values == null || values.Any(pair => !Keys.Contains(pair.Key) || pair.Value == null)) return null;
            return values;
        }
        catch (JsonException) { return null; }
    }

    private static Dictionary<string, string> Read(string path)
    {
        try
        {
            if (new FileInfo(path).Length <= Limit) return Decode(File.ReadAllText(path)) ?? [];
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return [];
    }

    private static bool Write(string path, Dictionary<string, string> values)
    {
        byte[] json = JsonSerializer.SerializeToUtf8Bytes(values, Compact);
        if (json.Length > Limit) return false; // Read would refuse it.
        try
        {
            File.WriteAllBytes(path + ".tmp", json);
            File.Move(path + ".tmp", path, true);
            return true;
        }
        catch (IOException) { return false; }
        catch (UnauthorizedAccessException) { return false; }
    }

    private static bool Delete(string path)
    {
        try
        {
            File.Delete(path);
            return true;
        }
        catch (IOException) { return false; }
        catch (UnauthorizedAccessException) { return false; }
    }

    public Dictionary<string, string> Load()
    {
        var values = Read(file);
        // One test build kept AutoFell in preferences.json. Store always takes it out, so if it is there, it is the latest.
        if (!values.ContainsKey(AutoFell) && Read(autoFellFile).TryGetValue(AutoFell, out var autoFell))
            values[AutoFell] = autoFell;
        return values;
    }

    public bool Store(SessionAddress address, string source, string json)
    {
        if (!address.IsPage(source) || Decode(json) is not { } values) return false;
        // Write AutoFell first: stopping before the second write must not lose a value still held in preferences.json.
        // Always try both, so trouble with one file can't block the other.
        bool autoFellSaved = values.Remove(AutoFell, out var autoFell)
            ? Write(autoFellFile, new() { [AutoFell] = autoFell })
            : Delete(autoFellFile);
        return Write(file, values) && autoFellSaved;
    }

    // Runs before the page reads its theme or tutorial. A Storage event only reaches OTHER
    // documents, so observe successful mutations here, including explicit tutorial resets.
    public string Bootstrap(SessionAddress address) => $$"""
        (() => {
          if (window !== top || location.href.split('#')[0] !== {{JsonSerializer.Serialize(address.Page)}}) return;
          try {
            const keys = {{JsonSerializer.Serialize(Keys)}};
            const saved = {{JsonSerializer.Serialize(Load())}};
            const area = window.localStorage;
            for (const key of keys) {
              if (Object.hasOwn(saved, key)) area.setItem(key, saved[key]);
              else area.removeItem(key);
            }
            function capture() {
              const snapshot = {};
              for (const key of keys) {
                const value = area.getItem(key);
                if (value !== null) snapshot[key] = value;
              }
              window.chrome.webview.postMessage(snapshot);
            }
            for (const method of ['setItem', 'removeItem', 'clear']) {
              const original = Storage.prototype[method];
              Storage.prototype[method] = function(...args) {
                const result = original.apply(this, args);
                if (this === area) {
                  try { capture(); } catch {}
                }
                return result;
              };
            }
          } catch {}
        })();
        """;
}
