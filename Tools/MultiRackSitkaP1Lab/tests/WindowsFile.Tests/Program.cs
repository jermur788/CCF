using static Report;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Reflection;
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
Console.WriteLine("Build " + Assembly.GetExecutingAssembly().GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion);
int passed = 0, failed = 0, skipped = 0;
void Check(string name, Action test)
{
    Step = "";
    try { test(); Console.WriteLine("PASS " + name); passed++; }
    catch (Skip e) { Console.WriteLine("SKIP " + name + " - " + e.Message); skipped++; }
    catch (Exception e)
    {
        Console.WriteLine($"FAIL {name} - {Failure(e)}");
        failed++;
    }
}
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
SaveV3Slots Store(Action<Phase1SlotStage>? hook = null) => new(new Phase1SaveSlots(data, hook), hook);
bool durable = !windows || new DriveInfo(Path.GetPathRoot(root)!).DriveFormat.Equals("NTFS", StringComparison.OrdinalIgnoreCase);
var expectedStatus = durable ? Phase1SlotCommitStatus.DurablyCommitted : Phase1SlotCommitStatus.ReplacedDurabilityUnconfirmed;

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
        {
            Step = $"expected length {length}, actual length 2";
            T.Refuses("FileSizeMismatch", () => NoFollowRead.ReadExact(data, filename, length));
        }
        Step = "directory as file";
        T.Refuses("NotRegularFile", () => NoFollowRead.ReadExact(root, Path.GetFileName(Directory.GetDirectories(root).Single()), 0));
        foreach (string bad in new[] { "", ".", "..", "a/b" })
        {
            Step = $"invalid leaf [{bad}]";
            T.Refuses("NameInvalid", () => NoFollowRead.ReadExact(data, bad, 0));
        }
    });
    Check("Windows namespace, ADS, separators, trailing characters and CLI guard", () =>
    {
        WindowsOnly();
        foreach (string bad in new[] { @"a\b", "name:stream", "a.", "a " })
        {
            Step = $"invalid leaf [{bad}]";
            T.Refuses("NameInvalid", () => NoFollowRead.ReadExact(data, bad, 0));
        }
        Step = "UNC refusal";
        T.Refuses("DirectoryOpenFailed", () => NoFollowRead.ReadExact(@"\\server\share", "x", 0));
        Step = "stream descriptor refusal";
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
                T.Refuses("SlotDirectoryInvalid", () => Phase1SaveSlots.OpenOrCreate(Path.Combine(link, "child")));
            }
        }
        finally { Directory.Delete(link); }
    });
    Check("Windows directory handle prevents rename until released", () =>
    {
        WindowsOnly();
        string parent = Directory.CreateDirectory(Path.Combine(root, "held")).FullName;
        string moved = parent + "-moved";
        using (WindowsRead.Anchor(parent))
        {
            bool blocked = false;
            try { Directory.Move(parent, moved); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { blocked = true; }
            Require(blocked);
        }
        Directory.Move(parent, moved);
    });
    Check("Windows frozen Phase1 folder, listing, inspection and direct write refusals", () =>
    {
        WindowsOnly();
        Step = "create folder";
        var legacy = Phase1SaveSlots.OpenOrCreate(Path.Combine(root, "legacy"));
        Step = "direct save";
        T.Refuses("PlatformUnverifiable", () => legacy.Save("direct", original, false));
        Require(!Directory.EnumerateFiles(legacy.Directory).Any());
        Step = "wrapper save, legacy listing and read";
        var wrapper = new SaveV3Slots(legacy);
        wrapper.Save("direct", original, false);
        Require(legacy.ListSlots().Single() == "direct");
        Require(legacy.Load("direct", null).Checksum == wrapper.Inspect("direct").PrimaryChecksum);
        wrapper.Save("direct", changed, true);
        Require(legacy.Inspect("direct").BackupExists);
        string file = Path.Combine(legacy.Directory, "direct.ccf2d.json");
        File.Delete(file);
        Step = "direct recovery";
        T.Refuses("PlatformUnverifiable", () => legacy.RecoverFromBackup("direct"));
        Require(Directory.EnumerateFiles(legacy.Directory).Single() == file + ".bak");
        Step = "wrapper recovery";
        wrapper.RecoverFromBackup("direct");
        Require(File.ReadAllBytes(file).SequenceEqual(original));
    });
    Check("new v2, explicit overwrite, prior-good backup and recovery", () =>
    {
        var store = Store();
        var result = store.Save("oak", original, false);
        if (result.Status != expectedStatus) throw new CheckFailure($"expected {expectedStatus}, actual {result.Status}");
        Step = "unconfirmed overwrite";
        T.Refuses("SlotExists", () => store.Save("oak", changed, false));
        Require(File.ReadAllBytes(primary).SequenceEqual(original));
        Step = "confirmed replacement and backup";
        Require(store.Save("oak", changed, true).BackupUpdated && File.ReadAllBytes(primary).SequenceEqual(changed));
        Step = "protect valid primary";
        T.Refuses("SlotPrimaryValid", () => store.RecoverFromBackup("oak"));
        File.WriteAllText(primary, "broken");
        Step = "keep verified backup over damaged primary";
        Require(!store.Save("oak", changed, true).BackupUpdated);
        File.WriteAllText(primary, "broken");
        Step = "recover damaged primary";
        Require(store.RecoverFromBackup("oak").Status == expectedStatus);
        Require(File.ReadAllBytes(primary).SequenceEqual(original));
        Require(File.ReadAllBytes(primary + ".bak").SequenceEqual(original));
    });
    foreach (var point in Enum.GetValues<Phase1SlotStage>())
        Check("fault " + point, () =>
        {
            var slots = Store(stage => { if (point == stage) throw new Injected(); });
            try { slots.Save("oak", changed, true); throw new InvalidOperationException(); }
            catch (Injected) { }
            Require(File.ReadAllBytes(primary).SequenceEqual(original));
            Require(!Directory.EnumerateFiles(data, "*.tmp-*").Any());
        });
    Check("backup sees replacement made during temp write", () =>
    {
        var slots = Store(stage =>
        {
            if (stage == Phase1SlotStage.BeforeBackup) File.WriteAllBytes(primary, changed);
        });
        Require(slots.Save("oak", original, true).BackupUpdated);
        Require(File.ReadAllBytes(primary + ".bak").SequenceEqual(changed));
        Require(File.ReadAllBytes(primary).SequenceEqual(original));
    });
    Check("no-clobber when another writer wins after absence check", () =>
    {
        var slots = Store(stage =>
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
        File.WriteAllText(primary + ".tmp-v3-interrupted", "partial");
        Require(Store().ListSlots().SequenceEqual(new[] { "oak", "race" }));
        Require(new Phase1SaveSlots(data).RemoveLeftoverTemps("oak") == 2);
        Require(File.ReadAllBytes(primary).SequenceEqual(before));
    });
    Check("folder without permission to add a file", () =>
    {
        string folder = Directory.CreateDirectory(Path.Combine(root, "readonly")).FullName;
        var slots = new SaveV3Slots(new Phase1SaveSlots(folder));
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
        Check(name + " repeat fixed-clock year-one capture locally", () =>
        {
            byte[] generated = Fixtures.Capture(forest);
            static string Hash(byte[] bytes) => Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
            Compare(name, Hash(File.ReadAllBytes(reference)), Hash(generated));
            Require(Fixtures.Capture(forest).SequenceEqual(generated));
        });
    }
    Check("v3 new, replace, missing primary recovery", () =>
    {
        var store = Store();
        Step = "v3 create";
        byte[] bytes = File.ReadAllBytes(Path.Combine(references, "linux-v3.ccf2d.json"));
        store.Save("forest", bytes, false);
        Step = "v3 refuse unconfirmed overwrite";
        T.Refuses("SlotExists", () => store.Save("forest", bytes, false));
        Step = "v3 backup and replace";
        Require(store.Save("forest", bytes, true).BackupUpdated);
        Step = "v3 recover missing primary";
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
    Check("real server /multi 200, save, kill, restart, list and load", () => Child.ServerRoundTrip(root, derived, durable));
    Check("frozen v2 golden bytes", () =>
    {
        var golden = Fixtures.Pins().GetProperty("v2Golden");
        Require(original.Length == golden.GetProperty("byteLength").GetInt32());
        Require(Convert.ToHexString(SHA256.HashData(original)).ToLowerInvariant() == golden.GetProperty("fileSha256").GetString());
        Require(Phase1SaveCodec.Decode(original).Checksum == golden.GetProperty("embeddedChecksum").GetString());
    });
    Phase2Tests.Register(Directory.GetFiles(derived).Single());
    Stage5GridStudy.Register();
    foreach (var prefix in new[] { "P2-01 F-01", "S5-07A G-01", "P2-03 M-08", "P2-10 D-01" })
        Check("local scenario " + prefix, () => T.Run(prefix));
    Check("all numeric comparisons captured", () => Require(Comparisons.Count == 10));
}
finally
{
    for (int attempt = 0; ; attempt++)
    {
        try { Directory.Delete(root, true); break; }
        catch (DirectoryNotFoundException) { break; }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            if (attempt == 5) { Console.WriteLine("NOTE A temporary CCF folder remains after cleanup retries."); break; }
            Thread.Sleep(150 << attempt);
        }
    }
}
Console.WriteLine("Linux comparisons - same / different (information only)");
foreach (var comparison in Comparisons) Console.WriteLine(comparison);
Console.WriteLine($"SUMMARY {passed} passed, {failed} failed, {skipped} skipped");
return failed == 0 ? 0 : 1;

sealed class Skip(string reason) : Exception(reason);
sealed class Injected : Exception;
