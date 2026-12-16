using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.Json;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Core.Tests;
using SitkaP1.Phase1Save.Tests;

if (args is ["--write-linux", var output]) { Fixtures.Write(output); return 0; }
if (args is ["--hold", var target])
{
    using var file = File.Open(target, FileMode.Open, FileAccess.Read, FileShare.Read);
    Console.WriteLine("ready");
    Console.ReadLine();
    return 0;
}

bool windows = OperatingSystem.IsWindows();
Console.WriteLine($"CCF file checks | {(windows ? "Windows" : "Linux")} {RuntimeInformation.ProcessArchitecture} | .NET {Environment.Version}");
int passed = 0, failed = 0, skipped = 0;
void Check(string name, Action test)
{
    try { test(); Console.WriteLine("PASS " + name); passed++; }
    catch (Skip e) { Console.WriteLine("SKIP " + name + " - " + e.Message); skipped++; }
    catch (Exception e)
    {
        // Never put exception messages, personal paths or capability URLs in the report.
        string detail = e is P1Refusal refusal ? refusal.Code : e.GetType().Name;
        Console.WriteLine($"FAIL {name} - {detail} ({e.HResult:x8}) at line {new StackTrace(e, true).GetFrame(0)?.GetFileLineNumber()}");
        failed++;
    }
}
void Require(bool ok) { if (!ok) throw new InvalidOperationException(); }
void WindowsOnly() { if (!windows) throw new Skip("requires Windows"); }
string root = Directory.CreateTempSubdirectory("CCF-").FullName;
string data = Path.Combine(root, "données 🌲 " + new string('a', 100), new string('b', 100), new string('c', 72));
string derived = Path.Combine(AppContext.BaseDirectory, "derived");
string references = Path.Combine(AppContext.BaseDirectory, "linux");
string filename = "tést 林";
string path = Path.Combine(data, filename);
string primary = Path.Combine(data, "oak" + Phase1SaveSlots.Extension);
byte[] original = Phase1SaveCodec.Encode(Samples.Phase2Approved());
byte[] changed = Phase1SaveCodec.Encode(Samples.Phase2Approved() with
    { Header = Samples.Phase2Approved().Header with { SaveGeneration = 5 } });
SaveV3Slots Store() => new(new Phase1SaveSlots(data));

try
{
    Check("long Unicode and spaced drive path", () =>
    {
        Directory.CreateDirectory(data);
        File.WriteAllBytes(path, [1, 2]);
        Require(path.Length > 260 && NoFollowRead.ReadExact(data, filename, 2).SequenceEqual(new byte[] { 1, 2 }));
    });
    Check("missing, short, long, directory and invalid name", () =>
    {
        T.Refuses("FileMissing", () => NoFollowRead.ReadExact(data, "absent", 1));
        foreach (int length in new[] { 1, 3 })
            T.Refuses("FileSizeMismatch", () => NoFollowRead.ReadExact(data, filename, length));
        T.Refuses("NotRegularFile", () => NoFollowRead.ReadExact(root, Path.GetFileName(Directory.GetDirectories(root).Single()), 0));
        foreach (string bad in new[] { "", ".", "..", "a/b" })
            T.Refuses("NameInvalid", () => NoFollowRead.ReadExact(data, bad, 0));
    });
    Check("Windows namespace, ADS, separators, trailing characters and CLI guard", () =>
    {
        WindowsOnly();
        foreach (string bad in new[] { @"a\b", "name:stream", "a.", "a " })
            T.Refuses("NameInvalid", () => NoFollowRead.ReadExact(data, bad, 0));
        T.Refuses("DirectoryOpenFailed", () => NoFollowRead.ReadExact(@"\\server\share", "x", 0));
        T.Refuses("PlatformUnverifiable", () => NoFollowRead.RequireStreamDescriptor(1));
    });
    Check("hard link", () =>
    {
        string leaf = Path.Combine(root, "leaf");
        File.WriteAllText(leaf, "x");
        if (windows) Child.Tool(root, "cmd.exe", "/d", "/c", "mklink /H second leaf");
        else Child.Tool(root, "ln", "leaf", "second");
        T.Refuses("HardLinked", () => NoFollowRead.ReadExact(root, "leaf", 1));
    });
    Check("leaf symbolic link", () =>
    {
        try { File.CreateSymbolicLink(Path.Combine(root, "link"), "leaf"); }
        catch (Exception e) when (windows && (e.HResult & 65535) == 1314)
        { throw new Skip("symlink privilege unavailable, junction test still required"); }
        T.Refuses("SymlinkRefused", () => NoFollowRead.ReadExact(root, "link", 1));
    });
    Check(windows ? "junction at leaf and ancestor" : "directory symlink at leaf and ancestor", () =>
    {
        string real = Directory.CreateDirectory(Path.Combine(root, "real", "child")).FullName;
        File.WriteAllText(Path.Combine(real, "file"), "x");
        string link = Path.Combine(root, "alias");
        if (windows) Child.Tool(root, "cmd.exe", "/d", "/c", "mklink /J alias real");
        else Directory.CreateSymbolicLink(link, "real");
        try
        {
            T.Refuses("SymlinkRefused", () => NoFollowRead.ReadExact(root, "alias", 1));
            T.Refuses("DirectorySymlinkRefused", () => NoFollowRead.ReadExact(Path.Combine(link, "child"), "file", 1));
            if (windows)
            {
                T.Refuses("DirectorySymlinkRefused", () => Phase1SaveSlots.OpenOrCreate(Path.Combine(link, "outside")));
                Require(!Directory.Exists(Path.Combine(root, "real", "outside")));
            }
        }
        finally { Directory.Delete(link); }
    });
    Check("Windows ancestor rename blocked during publish", () =>
    {
        WindowsOnly();
        string parent = Directory.CreateDirectory(Path.Combine(root, "held", "slots")).Parent!.FullName;
        bool blocked = false;
        new Phase1SaveSlots(Path.Combine(parent, "slots"), stage =>
        {
            if (stage != Phase1SlotStage.BeforeReplace) return;
            try { Directory.Move(parent, parent + "-moved"); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { blocked = true; }
        }).Save("held", original, false);
        Require(blocked);
    });
    Check("new v2, explicit overwrite, prior-good backup and recovery", () =>
    {
        var store = Store();
        var result = store.Save("oak", original, false);
        Require(result.Status == (windows ? Phase1SlotCommitStatus.ReplacedDurabilityUnconfirmed : Phase1SlotCommitStatus.DurablyCommitted));
        T.Refuses("SlotExists", () => store.Save("oak", changed, false));
        Require(File.ReadAllBytes(primary).SequenceEqual(original));
        Require(store.Save("oak", changed, true).BackupUpdated && File.ReadAllBytes(primary).SequenceEqual(changed));
        T.Refuses("SlotPrimaryValid", () => store.RecoverFromBackup("oak"));
        File.WriteAllText(primary, "broken");
        Require(!store.Save("oak", changed, true).BackupUpdated);
        File.WriteAllText(primary, "broken");
        store.RecoverFromBackup("oak");
        Require(File.ReadAllBytes(primary).SequenceEqual(original));
        Require(File.ReadAllBytes(primary + ".bak").SequenceEqual(original));
    });
    foreach (var point in Enum.GetValues<Phase1SlotStage>())
        Check("fault " + point, () =>
        {
            var slots = new Phase1SaveSlots(data, stage => { if (point == stage) throw new Injected(); });
            try { slots.Save("oak", changed, true); throw new InvalidOperationException(); }
            catch (Injected) { }
            Require(File.ReadAllBytes(primary).SequenceEqual(original));
            Require(!Directory.EnumerateFiles(data, "*.tmp-*").Any());
        });
    Check("no-clobber when another writer wins after absence check", () =>
    {
        var slots = new Phase1SaveSlots(data, stage =>
        {
            if (stage == Phase1SlotStage.BeforeReplace)
                Task.Run(() => File.WriteAllBytes(Path.Combine(data, "race.ccf2d.json"), original)).GetAwaiter().GetResult();
        });
        T.Refuses("SlotExists", () => slots.Save("race", changed, true));
        Require(File.ReadAllBytes(Path.Combine(data, "race.ccf2d.json")).SequenceEqual(original));
    });
    Check("held-open primary in another process", () =>
    {
        using var holder = Child.Hold(root, primary);
        if (windows)
        {
            T.Refuses("SlotRenameFailed", () => Store().Save("oak", changed, true));
            Require(File.ReadAllBytes(primary).SequenceEqual(original));
        }
        else
        {
            Store().Save("oak", changed, true);
            Require(File.ReadAllBytes(primary).SequenceEqual(changed));
        }
        Require(!Directory.EnumerateFiles(data, "*.tmp-*").Any());
    });
    Check("Windows exclusive reader blocks recovery and retries a brief lock", () =>
    {
        WindowsOnly();
        using (File.Open(primary, FileMode.Open, FileAccess.Read, FileShare.None))
            T.Refuses("OpenFailed", () => Store().RecoverFromBackup("oak"));
        using var locked = File.Open(primary, FileMode.Open, FileAccess.Read, FileShare.None);
        var release = Task.Run(() => { Thread.Sleep(65); locked.Dispose(); });
        try { Require(Store().Load("oak", null).Checksum == Phase1SaveCodec.Decode(original).Checksum); }
        finally { release.GetAwaiter().GetResult(); }
    });
    Check("leftover temp ignored, removable without touching primary", () =>
    {
        byte[] before = File.ReadAllBytes(primary);
        File.WriteAllText(primary + ".tmp-interrupted", "partial");
        Require(Store().ListSlots().SequenceEqual(new[] { "oak", "race" }));
        Require(new Phase1SaveSlots(data).RemoveLeftoverTemps("oak") == 1);
        Require(File.ReadAllBytes(primary).SequenceEqual(before));
    });
    Check("folder without permission to add a file", () =>
    {
        string folder = Directory.CreateDirectory(Path.Combine(root, "readonly")).FullName;
        var slots = new Phase1SaveSlots(folder);
        if (OperatingSystem.IsWindows())
        {
            using var user = System.Security.Principal.WindowsIdentity.GetCurrent();
            string sid = "*" + user.User!.Value;
            Child.Tool(root, "icacls.exe", "readonly", "/deny", sid + ":(WD)");
            try { T.Refuses("OpenFailed", () => slots.Save("test", original, false)); }
            finally { Child.Tool(root, "icacls.exe", "readonly", "/remove:d", sid); }
        }
        else
        {
            var old = File.GetUnixFileMode(folder);
            File.SetUnixFileMode(folder, UnixFileMode.UserRead | UnixFileMode.UserExecute);
            try
            {
                try { slots.Save("test", original, false); throw new InvalidOperationException(); }
                catch (UnauthorizedAccessException) { }
            }
            finally { File.SetUnixFileMode(folder, old); }
        }
        Require(!Directory.EnumerateFiles(folder).Any());
    });

    if (OperatingSystem.IsLinux() && !Directory.Exists(references))
    {
        references = Path.Combine(root, "linux");
        Check("generate Linux saves", () => Fixtures.Write(references));
    }
    foreach (bool forest in new[] { false, true })
    {
        string name = forest ? "linux-v3" : "linux-v2";
        string reference = Path.Combine(references, name + Phase1SaveSlots.Extension);
        Check(name + " restore into live session", () =>
        {
            File.Copy(reference, Path.Combine(data, Path.GetFileName(reference)));
            if (forest) MultiAreaContinuation.RestoreFromV3(Store().Load(name, null).V3!);
            else
            {
                var session = Fixtures.BuiltIn();
                session.Restore(Fixtures.Fence(session), new Phase1SaveSlots(data).Load(name, session.SaveExpectation()));
            }
        });
        Check(name + " fixed-clock year-one bytes", () =>
        {
            byte[] generated = Fixtures.Capture(forest);
            Console.WriteLine(name + " SHA256 " + Convert.ToHexString(SHA256.HashData(generated)));
            Require(File.ReadAllBytes(reference).SequenceEqual(generated));
        });
    }
    Check("v3 new, replace, missing primary recovery", () =>
    {
        var store = Store();
        byte[] bytes = File.ReadAllBytes(Path.Combine(references, "linux-v3.ccf2d.json"));
        store.Save("forest", bytes, false);
        T.Refuses("SlotExists", () => store.Save("forest", bytes, false));
        Require(store.Save("forest", bytes, true).BackupUpdated);
        File.Delete(Path.Combine(data, "forest.ccf2d.json"));
        store.RecoverFromBackup("forest");
        Require(File.ReadAllBytes(Path.Combine(data, "forest.ccf2d.json")).SequenceEqual(bytes));
    });
    Check("oversized primary cannot displace a verified backup", () =>
    {
        string file = Path.Combine(data, "forest.ccf2d.json");
        using (var stream = File.OpenWrite(file)) stream.SetLength(Phase1SaveFormat.MaxSaveBytes + 1L);
        T.Refuses("SaveTooLarge", () => Store().Load("forest", null));
        Store().RecoverFromBackup("forest");
        Require(File.ReadAllBytes(file).SequenceEqual(File.ReadAllBytes(file + ".bak")));
    });
    Check("real server /multi 200, save, kill, restart, list and load", () => Child.ServerRoundTrip(root, derived));
    Check("frozen v2 golden bytes", () =>
    {
        var golden = Pins().GetProperty("v2Golden");
        Require(original.Length == golden.GetProperty("byteLength").GetInt32());
        Require(Convert.ToHexString(SHA256.HashData(original)).ToLowerInvariant() == golden.GetProperty("fileSha256").GetString());
        Require(Phase1SaveCodec.Decode(original).Checksum == golden.GetProperty("embeddedChecksum").GetString());
    });
    Phase2Tests.Register(Directory.GetFiles(derived).Single());
    Stage5GridStudy.Register();
    foreach (var (prefix, id) in new[] { ("P2-01 F-01", 0), ("S5-07A G-01", 6), ("P2-03 M-08", 7), ("P2-10 D-01", 9) })
        Check("frozen anchors " + prefix, () =>
        {
            var console = Console.Out;
            using var trace = new StringWriter();
            int result;
            try { Console.SetOut(trace); result = T.RunAll(n => n.StartsWith(prefix, StringComparison.Ordinal)); }
            finally { Console.SetOut(console); }
            string report = trace.ToString();
            if (id != 0)
            {
                string hash = Pins().GetProperty("anchors")[id - 1].GetProperty("sha256").GetString()!;
                Require(report.Contains(hash, StringComparison.Ordinal));
            }
            Require(result == 0 && report.Contains("1/1 passed, 0 failed", StringComparison.Ordinal));
        });
}
finally
{
    Check("remove temporary workspace", () => Directory.Delete(root, true));
}
Console.WriteLine($"{passed} passed, {failed} failed, {skipped} skipped");
return failed == 0 ? 0 : 1;

static JsonElement Pins() => JsonSerializer.Deserialize<JsonElement>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "frozen-anchors.json")));
sealed class Skip(string reason) : Exception(reason);
sealed class Injected : Exception;
