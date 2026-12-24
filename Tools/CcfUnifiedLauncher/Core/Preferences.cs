using System.Text.Json;

namespace Launcher;

public sealed class Preferences(string directory)
{
    private readonly string file = Path.Combine(directory, "preferences.json");
    private const int Limit = 1024 * 1024;
    private static readonly string[] Keys =
    [
        "ccf.multi.tutorial.v1", "ccf.multi.demo1.builder-unlock.v1",
        "ccf-theme", "ccf-view-brightness", "ccf-inspect-contrast", "ccf-auto-fell-after-crop",
        "ccf-encyclopedia-depth", "ccf-encyclopedia-seen"
    ];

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

    public Dictionary<string, string> Load()
    {
        try
        {
            if (new FileInfo(file).Length <= Limit) return Decode(File.ReadAllText(file)) ?? [];
        }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
        return [];
    }

    public bool Store(SessionAddress address, string source, string json)
    {
        if (!address.IsPage(source) || Decode(json) == null) return false;
        try
        {
            File.WriteAllText(file + ".tmp", json);
            File.Move(file + ".tmp", file, true);
            return true;
        }
        catch (IOException) { return false; }
        catch (UnauthorizedAccessException) { return false; }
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
