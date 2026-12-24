using System.Text.Encodings.Web;
using System.Text.Json;

namespace Launcher;

public sealed class Preferences(string directory)
{
    private readonly string file = Path.Combine(directory, "preferences.json");
    private readonly string autoFellFile = Path.Combine(directory, "auto-fell.json");
    private const int Limit = 1024 * 1024; // Bytes in one file.
    // One message from the page carries both files' settings, and may spell a one-byte character with six.
    private const int MessageLimit = 2 * 6 * Limit;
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
    // Set when a file is there but can't be read, for example while another program holds it. The page then
    // starts without those settings, so nothing it sends later may replace or delete that file. Never cleared:
    // the next opening makes a new object and tries again.
    private bool fileUnread, autoFellUnread;

    private static Dictionary<string, string>? Decode(string json)
    {
        try
        {
            var values = JsonSerializer.Deserialize<Dictionary<string, string>>(json);
            if (values == null || values.Any(pair => !Keys.Contains(pair.Key) || pair.Value == null)) return null;
            return values;
        }
        catch (JsonException) { return null; }
    }

    // Empty when the file is missing or damaged, so the next save may replace it. Null when it can't be read.
    private static Dictionary<string, string>? Read(string path)
    {
        try
        {
            return new FileInfo(path).Length <= Limit ? Decode(File.ReadAllText(path)) ?? [] : [];
        }
        catch (FileNotFoundException) { return []; }
        catch (DirectoryNotFoundException) { return []; }
        catch (IOException) { return null; }
        catch (UnauthorizedAccessException) { return null; }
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
        if (values == null) fileUnread = true;
        values ??= [];
        // One test build kept AutoFell in preferences.json. Store takes it out once it is safe in its own file,
        // so if it is still there, it is the latest.
        if (values.ContainsKey(AutoFell)) return values;
        var separate = Read(autoFellFile);
        if (separate == null) autoFellUnread = true;
        else if (separate.TryGetValue(AutoFell, out var autoFell)) values[AutoFell] = autoFell;
        return values;
    }

    public bool Store(SessionAddress address, string source, string json)
    {
        if (!address.IsPage(source) || json.Length > MessageLimit || Decode(json) is not { } values) return false;
        // Write AutoFell first: stopping before the second write must not lose a value still held in preferences.json.
        // Always try both, so trouble with one file can't block the other.
        bool hasAutoFell = values.Remove(AutoFell, out var autoFell);
        bool autoFellSaved = !autoFellUnread &&
            (hasAutoFell ? Write(autoFellFile, new() { [AutoFell] = autoFell! }) : Delete(autoFellFile));
        if (fileUnread) return false;
        if (!autoFellSaved)
        {
            // If preferences.json still holds AutoFell, leave it there. Without it, an older value could come back.
            if (Read(file) is not { } stored) return false;
            if (stored.TryGetValue(AutoFell, out var latest)) values[AutoFell] = autoFell ?? latest;
        }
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
