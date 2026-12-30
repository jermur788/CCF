using Microsoft.Win32.SafeHandles;
using System.Text;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;

namespace SitkaP1.Core.Saves;

/// <summary>Inspection summary of a named save slot supporting both frozen v2 and strict C-V3 saves.</summary>
internal sealed record MultiSlotInspection(
    string SlotName,
    bool PrimaryExists,
    int? PrimarySchemaVersion,
    string? PrimaryChecksum,
    string? PrimaryRefusal,
    bool BackupExists,
    int? BackupSchemaVersion,
    string? BackupChecksum,
    string? BackupRefusal);

/// <summary>
/// Server-managed named 2D save slots supporting both frozen Save v2 (on Linux delegated byte-for-byte to
/// <see cref="Phase1SaveSlots"/>) and Save v3 (C-V3) in the same dedicated <c>ccf-multi-2d-saves</c> folder.
/// Preserves every durability and confinement invariant of <see cref="Phase1SaveSlots"/>: strict slot-name allowlist,
/// no-follow descriptor reads, atomic <c>O_CREAT|O_EXCL</c> temp + <c>fsync</c> + read-back verification + prior-good
/// backup refresh + atomic <c>rename(2)</c> / <c>renameat2(RENAME_NOREPLACE)</c> + directory <c>fsync</c>.
/// Windows x64 uses the same checked handle-based publisher for both schemas and confirms write-through only on NTFS.
/// Never rewrites a v2 file in place.
/// </summary>
internal sealed class SaveV3Slots
{
    private const string TempInfix = ".tmp-v3-";
    private static long tempSequence;

    private readonly Phase1SaveSlots inner;
    private readonly Action<Phase1SlotStage>? windowsFaultHook;

    internal SaveV3Slots(Phase1SaveSlots inner, Action<Phase1SlotStage>? windowsFaultHook = null)
    {
        ArgumentNullException.ThrowIfNull(inner);
        this.inner = inner;
        this.windowsFaultHook = windowsFaultHook;
    }

    internal string Directory => inner.Directory;

    internal IReadOnlyList<string> ListSlots()
    {
        using var walk = OperatingSystem.IsWindows() ? WindowsRead.Anchor(Directory) : null;
        return inner.ListSlots();
    }

    internal IDisposable LockSlot(string slotName) => inner.LockSlot(slotName);

    internal (bool Exists, long NextGeneration) NextGeneration(string slotName)
    {
        Phase1SaveSlots.ValidateSlotName(slotName);
        using (inner.LockSlot(slotName))
        {
            var info = Inspect(slotName);
            if (!info.PrimaryExists) return (false, 1);
            try { return (true, Load(slotName, v2Expectation: null).Header.SaveGeneration + 1); }
            catch (P1Refusal) { return (true, 1); }
        }
    }

    internal Phase1SlotSaveResult Save(string slotName, byte[] saveBytes, bool replaceExisting)
    {
        ArgumentNullException.ThrowIfNull(saveBytes);
        var decoded = SaveV3Codec.DecodeAny(saveBytes);
        if (!OperatingSystem.IsWindows() && decoded.SchemaVersion == Phase1SaveFormat.SchemaVersion)
            return inner.Save(slotName, saveBytes, replaceExisting);

        NoFollowRead.RequireSupportedPlatform();
        Phase1SaveSlots.ValidateSlotName(slotName);

        if (OperatingSystem.IsWindows())
            return SaveWindows(slotName, saveBytes, decoded.Checksum, replaceExisting);

        using (inner.LockSlot(slotName))
        {
            string primaryName = slotName + Phase1SaveSlots.Extension;
            string primary = Confined(primaryName);
            RequireNotLinkOrDirectory(primary);
            RequireNotLinkOrDirectory(Confined(primaryName + Phase1SaveSlots.BackupSuffix));

            bool exists = File.Exists(primary);
            if (exists && !replaceExisting)
                throw new P1Refusal("SlotExists",
                    "slot '" + slotName + "' already holds a save; replacing it needs explicit confirmation");

            string temp = NewTempPath(primaryName);
            bool renamed = false;
            bool backupUpdated = false;
            try
            {
                WriteDurable(temp, saveBytes);
                byte[] back = NoFollowRead.ReadExact(Directory, Path.GetFileName(temp), saveBytes.Length);
                if (!back.AsSpan().SequenceEqual(saveBytes))
                    throw new P1Refusal("SlotWriteVerifyFailed", "the written temp file does not match the save bytes");

                if (exists)
                    backupUpdated = TryRefreshBackup(primaryName);

                if (exists) AtomicRename(temp, primary);
                else AtomicRenameNoReplace(temp, primary, slotName);
                renamed = true;
            }
            finally
            {
                if (!renamed) TryDelete(temp);
            }

            var status = TryFsyncDirectory()
                ? Phase1SlotCommitStatus.DurablyCommitted
                : Phase1SlotCommitStatus.ReplacedDurabilityUnconfirmed;
            return new Phase1SlotSaveResult(slotName, status, backupUpdated, decoded.Checksum, saveBytes.Length);
        }
    }

    internal MultiDecodedSave Load(string slotName, Phase1SaveExpectation? v2Expectation, FeatureBlockRegistry? registry = null)
    {
        Phase1SaveSlots.ValidateSlotName(slotName);
        byte[] bytes = ReadFile(slotName + Phase1SaveSlots.Extension);
        return SaveV3Codec.DecodeAny(bytes, v2Expectation, registry);
    }

    internal MultiSlotInspection Inspect(string slotName)
    {
        Phase1SaveSlots.ValidateSlotName(slotName);
        string primaryName = slotName + Phase1SaveSlots.Extension;
        var (pExists, pVer, pSum, pErr) = Check(primaryName);
        var (bExists, bVer, bSum, bErr) = Check(primaryName + Phase1SaveSlots.BackupSuffix);
        return new MultiSlotInspection(slotName, pExists, pVer, pSum, pErr, bExists, bVer, bSum, bErr);
    }

    internal Phase1SlotSaveResult RecoverFromBackup(string slotName)
    {
        NoFollowRead.RequireSupportedPlatform();
        Phase1SaveSlots.ValidateSlotName(slotName);
        if (OperatingSystem.IsWindows()) return RecoverWindows(slotName);
        using (inner.LockSlot(slotName))
        {
            string primaryName = slotName + Phase1SaveSlots.Extension;
            string primary = Confined(primaryName);
            RequireNotLinkOrDirectory(primary);

            byte[] backup = ReadFile(primaryName + Phase1SaveSlots.BackupSuffix);
            var decoded = SaveV3Codec.DecodeAny(backup);
            var inspection = Inspect(slotName);
            if (inspection.PrimaryExists && inspection.PrimaryRefusal is null)
                throw new P1Refusal("SlotPrimaryValid",
                    "slot '" + slotName + "' still holds a complete, verified save; restoring a backup is only offered when its primary file is unreadable or missing");

            if (decoded.SchemaVersion == Phase1SaveFormat.SchemaVersion)
                return inner.RecoverFromBackup(slotName);

            string temp = NewTempPath(primaryName);
            bool renamed = false;
            try
            {
                WriteDurable(temp, backup);
                if (inspection.PrimaryExists) AtomicRename(temp, primary);
                else AtomicRenameNoReplace(temp, primary, slotName);
                renamed = true;
            }
            finally
            {
                if (!renamed) TryDelete(temp);
            }

            var status = TryFsyncDirectory()
                ? Phase1SlotCommitStatus.DurablyCommitted
                : Phase1SlotCommitStatus.ReplacedDurabilityUnconfirmed;
            return new Phase1SlotSaveResult(slotName, status, BackupUpdated: false, decoded.Checksum, backup.Length);
        }
    }

    // ------------------------------------------------------------------------------------------------ internals
    // Windows x64. Keep I/O failures separate from codec failures. In particular a sharing violation
    // must never look like either a missing slot or a corrupt primary eligible for recovery.
    private (bool Exists, byte[]? Bytes) ExistingWindows(string name)
    {
        try { return (true, ReadFile(name)); }
        catch (P1Refusal e) when (e.Code == "SlotMissing") { return (false, null); }
        // The handle was a regular single-link file, but the codec cannot accept it. Allow recovery.
        catch (P1Refusal e) when (e.Code == "SaveTooLarge") { return (true, null); }
    }

    private static bool Verifies(byte[] bytes)
    {
        try { SaveV3Codec.DecodeAny(bytes); return true; }
        catch (P1Refusal) { return false; }
    }

    private Phase1SlotSaveResult SaveWindows(string slot, byte[] bytes, string checksum, bool replace)
    {
        using var gate = LockSlot(slot);
        using var walk = WindowsRead.Anchor(Directory);
        string name = slot + Phase1SaveSlots.Extension;
        string backup = name + Phase1SaveSlots.BackupSuffix;
        bool exists = ExistingWindows(name).Exists;
        if (exists && !replace) throw SlotExists(slot);
        _ = ExistingWindows(backup); // refuse links, directories and inaccessible targets
        bool refreshed = false;
        bool backupFlushed = true;
        bool flushed = PublishWindows(name, bytes, exists, slot, windowsFaultHook, () =>
        {
            if (!exists) return;
            windowsFaultHook?.Invoke(Phase1SlotStage.BeforeBackup);
            // Another process may have replaced the primary while we wrote the temp.
            var current = ExistingWindows(name).Bytes;
            if (current == null || !Verifies(current)) return;
            backupFlushed = PublishWindows(backup, current, true, slot);
            refreshed = true;
        });
        return new(slot, WindowsStatus(flushed && backupFlushed), refreshed, checksum, bytes.Length);
    }

    private Phase1SlotSaveResult RecoverWindows(string slot)
    {
        using var gate = LockSlot(slot);
        using var walk = WindowsRead.Anchor(Directory);
        string name = slot + Phase1SaveSlots.Extension;
        var backup = ReadFile(name + Phase1SaveSlots.BackupSuffix);
        string checksum = SaveV3Codec.DecodeAny(backup).Checksum;
        var (exists, current) = ExistingWindows(name);
        if (current != null && Verifies(current))
            throw new P1Refusal("SlotPrimaryValid", "the primary save still verifies");
        bool flushed = PublishWindows(name, backup, exists, slot);
        return new(slot, WindowsStatus(flushed), false, checksum, backup.Length);
    }

    private static Phase1SlotCommitStatus WindowsStatus(bool confirmed) => confirmed
        ? Phase1SlotCommitStatus.DurablyCommitted
        : Phase1SlotCommitStatus.ReplacedDurabilityUnconfirmed;

    private bool PublishWindows(string name, byte[] bytes, bool replace, string slot,
        Action<Phase1SlotStage>? hook = null, Action? beforeReplace = null)
    {
        // CREATE_NEW and exclusive access. Keep the very same object through flush, verification and rename.
        string temp = Confined(slot + Phase1SaveSlots.Extension + TempInfix + Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant());
        using var file = CreateTempWindows(temp);
        bool published = false;
        try
        {
            hook?.Invoke(Phase1SlotStage.TempCreated);
            RandomAccess.Write(file, bytes, 0);
            hook?.Invoke(Phase1SlotStage.TempWritten);
            RandomAccess.FlushToDisk(file);
            hook?.Invoke(Phase1SlotStage.TempFlushed);
            var back = WindowsRead.ReadHandle(file, bytes.Length, SaveV3Format.MaxSaveBytes);
            if (!back.AsSpan().SequenceEqual(bytes))
                throw new P1Refusal("SlotWriteVerifyFailed", "the written temp file does not match the save bytes");
            beforeReplace?.Invoke();
            hook?.Invoke(Phase1SlotStage.BeforeReplace);
            RenameWindows(file, Confined(name), replace, slot);
            published = true;
            // Publication succeeded. A failed flush or unknown filesystem can only downgrade durability.
            var fs = new StringBuilder(32);
            return FlushFileBuffers(file) &&
                GetVolumeInformationByHandleW(file, 0, 0, out _, out _, out _, fs, fs.Capacity) &&
                string.Equals(fs.ToString(), "NTFS", StringComparison.OrdinalIgnoreCase);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new P1Refusal("SlotWriteVerifyFailed", $"save write failed (Windows error {e.HResult & 0xffff})");
        }
        finally
        {
            // FileDispositionInfo deletes only our own unpublished temp on close, never a colliding name.
            if (!published) SetFileInformationByHandle(file, 4, new byte[] { 1 }, 1);
        }
    }

    private static SafeFileHandle CreateTempWindows(string path)
    {
        const uint readWriteDelete = 0xc0010000, createNew = 1, writeThrough = 0x80000000;
        for (int attempt = 0; ; attempt++)
        {
            var handle = CreateFileW(@"\\?\" + path, readWriteDelete, FileShare.None, 0, createNew, writeThrough, 0);
            if (!handle.IsInvalid) return handle;
            int error = Marshal.GetLastPInvokeError();
            handle.Dispose();
            if (!WindowsRead.Retry(error, attempt))
                throw new P1Refusal("OpenFailed", $"cannot create save temp (Windows error {error})");
        }
    }

    private static void RenameWindows(SafeFileHandle file, string destination, bool replace, string slot)
    {
        // FILE_RENAME_INFO on x64: BOOLEAN at 0, null root handle at 8, byte count at 16, UTF-16 at 20.
        const int fileRenameInfo = 3;
        byte[] path = Encoding.Unicode.GetBytes(@"\\?\" + destination);
        byte[] info = new byte[24 + path.Length];
        info[0] = replace ? (byte)1 : (byte)0;
        BitConverter.TryWriteBytes(info.AsSpan(16), path.Length);
        path.CopyTo(info, 20);
        for (int attempt = 0; ; attempt++)
        {
            if (SetFileInformationByHandle(file, fileRenameInfo, info, info.Length)) return;
            int error = Marshal.GetLastPInvokeError();
            if (!replace && error is 80 or 183) throw SlotExists(slot);
            // A destination held open can also surface as ERROR_ACCESS_DENIED.
            if (!WindowsRead.Retry(error, attempt, retryAccessDenied: true))
                throw new P1Refusal("SlotRenameFailed", $"save rename failed (Windows error {error})");
        }
    }

    [DllImport("kernel32", SetLastError = true)]
    private static extern bool FlushFileBuffers(SafeFileHandle file);
    [DllImport("kernel32", ExactSpelling = true, CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool GetVolumeInformationByHandleW(SafeFileHandle file, nint label, int labelSize,
        out uint serial, out uint componentLength, out uint flags, StringBuilder filesystem, int size);
    [DllImport("kernel32", ExactSpelling = true, CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFileW(string path, uint access, FileShare share, nint security,
        uint disposition, uint flags, nint template);
    [DllImport("kernel32", SetLastError = true)]
    private static extern bool SetFileInformationByHandle(SafeFileHandle file, int kind, byte[] info, int size);


    private (bool Exists, int? SchemaVersion, string? Checksum, string? Refusal) Check(string fileName)
    {
        if (OperatingSystem.IsWindows())
        {
            try
            {
                var save = SaveV3Codec.DecodeAny(ReadFile(fileName));
                return (true, save.SchemaVersion, save.Checksum, null);
            }
            catch (P1Refusal e) when (e.Code == "SlotMissing") { return (false, null, null, null); }
            catch (P1Refusal e) { return (true, null, null, e.Code); }
        }
        string path = Confined(fileName);
        if (System.IO.Directory.Exists(path) && new FileInfo(path).LinkTarget is null)
            return (true, null, null, "SlotNotAFile");
        if (!File.Exists(path) && new FileInfo(path).LinkTarget is null)
            return (false, null, null, null);
        try
        {
            var decoded = SaveV3Codec.DecodeAny(ReadFile(fileName));
            return (true, decoded.SchemaVersion, decoded.Checksum, null);
        }
        catch (P1Refusal e)
        {
            return (true, null, null, e.Code);
        }
    }

    private bool TryRefreshBackup(string primaryName)
    {
        byte[] current;
        try
        {
            current = ReadFile(primaryName);
            _ = SaveV3Codec.DecodeAny(current);
        }
        catch (P1Refusal)
        {
            return false;
        }
        string temp = NewTempPath(primaryName);
        bool renamed = false;
        try
        {
            WriteDurable(temp, current);
            AtomicRename(temp, Confined(primaryName + Phase1SaveSlots.BackupSuffix));
            renamed = true;
        }
        finally
        {
            if (!renamed) TryDelete(temp);
        }
        return true;
    }

    private byte[] ReadFile(string fileName)
    {
        string path = Confined(fileName);
        if (OperatingSystem.IsWindows()) return WindowsRead.ReadSlot(Directory, fileName, SaveV3Format.MaxSaveBytes);
        var info = new FileInfo(path);
        if (info.LinkTarget is not null)
            throw new P1Refusal("SlotSymlinkRefused", "a slot file must not be a symbolic link");
        if (System.IO.Directory.Exists(path))
            throw new P1Refusal("SlotNotAFile", "the slot path is not a regular file");
        if (!info.Exists)
            throw new P1Refusal("SlotMissing", "the slot file '" + fileName + "' does not exist");
        if (info.Length > SaveV3Format.MaxSaveBytes)
            throw new P1Refusal("SaveTooLarge", "the slot file exceeds the save size limit");
        return NoFollowRead.ReadExact(Directory, fileName, info.Length);
    }

    private static void WriteDurable(string path, byte[] bytes)
    {
        if (!OperatingSystem.IsLinux())
            throw new P1Refusal("PlatformUnverifiable", "slot writes are implemented for Linux x64 only");
        using var stream = new FileStream(path, new FileStreamOptions
        {
            Mode = FileMode.CreateNew,
            Access = FileAccess.Write,
            Share = FileShare.None,
            UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite,
        });
        stream.Write(bytes);
        stream.Flush(flushToDisk: true);
    }

    private string Confined(string fileName)
    {
        string path = Path.GetFullPath(Path.Combine(Directory, fileName));
        if (!string.Equals(Path.GetDirectoryName(path), Directory, StringComparison.Ordinal) ||
            !string.Equals(Path.GetFileName(path), fileName, StringComparison.Ordinal))
            throw new P1Refusal("SlotPathEscape", "a slot path must stay directly inside the slot directory");
        return path;
    }

    private static void RequireNotLinkOrDirectory(string path)
    {
        if (new FileInfo(path).LinkTarget is not null)
            throw new P1Refusal("SlotSymlinkRefused", "a slot file must not be a symbolic link");
        if (System.IO.Directory.Exists(path))
            throw new P1Refusal("SlotNotAFile", "the slot path is not a regular file");
    }

    private string NewTempPath(string primaryName)
    {
        long seq = Interlocked.Increment(ref tempSequence);
        return Confined(FormattableString.Invariant($"{primaryName}{TempInfix}{Environment.ProcessId}-{seq}"));
    }

    private static void TryDelete(string path)
    {
        try { File.Delete(path); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }

    private static void AtomicRename(string from, string to)
    {
        if (Native.Rename(from, to) != 0)
            throw new P1Refusal("SlotRenameFailed", FormattableString.Invariant(
                $"atomic rename failed (errno {Marshal.GetLastPInvokeError()}); the previous slot is unchanged"));
    }

    private static void AtomicRenameNoReplace(string from, string to, string slotName)
    {
        int result, errno;
        try
        {
            result = Native.RenameAt2(Native.AT_FDCWD, from, Native.AT_FDCWD, to, Native.RENAME_NOREPLACE);
            errno = result == 0 ? 0 : Marshal.GetLastPInvokeError();
        }
        catch (EntryPointNotFoundException)
        {
            (result, errno) = (-1, Native.ENOSYS);
        }
        if (result == 0) return;
        if (errno == Native.EEXIST) throw SlotExists(slotName);
        if (errno is not (Native.EINVAL or Native.ENOSYS))
            throw new P1Refusal("SlotRenameFailed", FormattableString.Invariant(
                $"atomic no-replace rename failed (errno {errno}); the slot is unchanged"));

        if (Native.Link(from, to) != 0)
        {
            int linkErrno = Marshal.GetLastPInvokeError();
            if (linkErrno == Native.EEXIST) throw SlotExists(slotName);
            throw new P1Refusal("SlotRenameFailed", FormattableString.Invariant(
                $"atomic no-replace link failed (errno {linkErrno}); the slot is unchanged"));
        }
        TryDelete(from);
    }

    private static P1Refusal SlotExists(string slotName) =>
        new("SlotExists", "slot '" + slotName + "' already holds a save; replacing it needs explicit confirmation");

    private bool TryFsyncDirectory()
    {
        int fd = Native.Open(Directory, Native.O_RDONLY | Native.O_DIRECTORY | Native.O_CLOEXEC);
        if (fd < 0) return false;
        try { return Native.Fsync(fd) == 0; }
        finally { Native.Close(fd); }
    }

    private static class Native
    {
        public const int O_RDONLY = 0, O_DIRECTORY = 0x10000, O_CLOEXEC = 0x80000;
        public const int AT_FDCWD = -100;
        public const uint RENAME_NOREPLACE = 1;
        public const int EEXIST = 17, EINVAL = 22, ENOSYS = 38;

        [DllImport("libc", EntryPoint = "rename", SetLastError = true)]
        public static extern int Rename([MarshalAs(UnmanagedType.LPUTF8Str)] string oldPath, [MarshalAs(UnmanagedType.LPUTF8Str)] string newPath);

        [DllImport("libc", EntryPoint = "renameat2", SetLastError = true)]
        public static extern int RenameAt2(int oldDirFd, [MarshalAs(UnmanagedType.LPUTF8Str)] string oldPath, int newDirFd,
            [MarshalAs(UnmanagedType.LPUTF8Str)] string newPath, uint flags);

        [DllImport("libc", EntryPoint = "link", SetLastError = true)]
        public static extern int Link([MarshalAs(UnmanagedType.LPUTF8Str)] string oldPath, [MarshalAs(UnmanagedType.LPUTF8Str)] string newPath);

        [DllImport("libc", EntryPoint = "open", SetLastError = true)]
        public static extern int Open([MarshalAs(UnmanagedType.LPUTF8Str)] string path, int flags);

        [DllImport("libc", EntryPoint = "fsync", SetLastError = true)]
        public static extern int Fsync(int fd);

        [DllImport("libc", EntryPoint = "close", SetLastError = true)]
        public static extern int Close(int fd);
    }
}
