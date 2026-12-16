using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

[assembly: InternalsVisibleTo("WindowsFile.Tests")]

namespace SitkaP1.Core;

/// <summary>Read-only Windows x64 path walk. Hold every ancestor without delete sharing until the operation ends.</summary>
internal sealed class WindowsRead : IDisposable
{
    private readonly Stack<SafeFileHandle> ancestors = new();
    private const uint GenericRead = 0x80000000, OpenExisting = 3;
    private const uint BackupSemantics = 0x02000000, OpenReparsePoint = 0x00200000;
    private const uint NameSurrogate = 0x20000000, Disk = 1;

    internal static string FullPath(string directory)
    {
        NoFollowRead.RequireSupportedPlatform();
        // Accept normal drive paths (including long ones), never UNC, device namespaces or drive-relative names.
        string path = directory.Replace('/', '\\');
        if (path.StartsWith(@"\\") || (path.Length >= 2 && path[1] == ':' && !Path.IsPathFullyQualified(path)))
            throw new P1Refusal("DirectoryOpenFailed", "use a local drive path");
        foreach (string part in (path.Length >= 2 && path[1] == ':' ? path[2..] : path).Split('\\'))
            if (part is not ("" or "." or "..")) ValidateName(part);

        string full = Path.GetFullPath(path);
        string root = Path.GetPathRoot(full)!;
        if (root.Length != 3 || root[1] != ':' || GetDriveTypeW(root) is not (2 or 3 or 6))
            throw new P1Refusal("DirectoryOpenFailed", "use a local drive path");
        return full;
    }

    private static void ValidateName(string name)
    {
        if (name.Length == 0 || name.EndsWith('.') || name.EndsWith(' ') ||
            name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
            throw new P1Refusal("NameInvalid", "expected one ordinary Windows path component");
    }

    internal static WindowsRead Anchor(string directory)
    {
        var walk = new WindowsRead();
        try
        {
            foreach (string path in Components(directory))
                walk.Hold(path);
            return walk;
        }
        catch { walk.Dispose(); throw; }
    }

    private static IEnumerable<string> Components(string directory)
    {
        string full = FullPath(directory);
        string path = full[..3];
        yield return path;
        foreach (string part in full[3..].Split('\\', StringSplitOptions.RemoveEmptyEntries))
        {
            path = Path.Combine(path, part);
            yield return path;
        }
    }

    private void Hold(string path)
    {
        var handle = Open(path, directory: true);
        ancestors.Push(handle);
        CheckType(handle, directory: true);
    }

    public void Dispose()
    {
        while (ancestors.TryPop(out var handle)) handle.Dispose();
    }

    internal static bool Retry(int error, int attempt, bool retryAccessDenied = false)
    {
        bool busy = error is 32 or 33 || (retryAccessDenied && error == 5);
        if (!busy || attempt >= 4) return false;
        Thread.Sleep(20 << attempt);
        return true;
    }

    private static SafeFileHandle Open(string path, bool directory)
    {
        // Rename opens the destination directory for write. Never share delete on any component.
        var share = directory ? FileShare.ReadWrite : FileShare.Read;
        for (int attempt = 0; ; attempt++)
        {
            var handle = CreateFileW(@"\\?\" + path, GenericRead, share, 0, OpenExisting,
                BackupSemantics | OpenReparsePoint, 0);
            if (!handle.IsInvalid) return handle;
            int error = Marshal.GetLastPInvokeError();
            handle.Dispose();
            if (Retry(error, attempt)) continue;
            string code = directory ? "DirectoryOpenFailed" : error is 2 or 3 ? "FileMissing" : "OpenFailed";
            throw new P1Refusal(code, $"cannot open path component (Windows error {error})");
        }
    }

    private static void CheckType(SafeFileHandle handle, bool directory)
    {
        const int fileAttributeTagInfo = 9;
        if (!GetFileInformationByHandleEx(handle, fileAttributeTagInfo, out var info, 8))
        {
            int error = Marshal.GetLastPInvokeError();
            // FAT/exFAT may reject FileAttributeTagInfo. Without a tag, refuse every reparse point.
            if (error != 87)
                throw new P1Refusal("StatFailed", $"cannot inspect path component (Windows error {error})");
            if (!GetFileInformationByHandle(handle, out var basic))
                throw new P1Refusal("StatFailed", $"cannot inspect attributes (Windows error {Marshal.GetLastPInvokeError()})");
            info = new AttributeTag { Attributes = (FileAttributes)basic.Attributes, Tag = NameSurrogate };
        }
        if ((info.Attributes & FileAttributes.ReparsePoint) != 0 && (info.Tag & NameSurrogate) != 0)
            throw new P1Refusal(directory ? "DirectorySymlinkRefused" : "SymlinkRefused", "a path component redirects to another name");
        if (GetFileType(handle) != Disk || info.Attributes.HasFlag(FileAttributes.Directory) != directory)
            throw new P1Refusal(directory ? "DirectorySymlinkRefused" : "NotRegularFile", "unexpected file type");
    }

    internal static byte[] ReadSlot(string directory, string name, int maximum)
    {
        try { return Read(directory, name, null, maximum); }
        catch (P1Refusal e) when (e.Code is "FileMissing" or "SymlinkRefused" or "NotRegularFile")
        {
            throw new P1Refusal(e.Code switch
            {
                "FileMissing" => "SlotMissing",
                "SymlinkRefused" => "SlotSymlinkRefused",
                _ => "SlotNotAFile",
            }, e.Message);
        }
    }

    internal static byte[] Read(string directory, string name, long? expected, int maximum = int.MaxValue - 1)
    {
        ValidateName(name);
        string full = FullPath(directory);
        using var walk = Anchor(full);
        using var file = Open(Path.Combine(full, name), directory: false);
        return ReadHandle(file, expected, maximum);
    }

    internal static byte[] ReadHandle(SafeFileHandle file, long? expected, int maximum)
    {
        CheckType(file, directory: false);
        if (!GetFileInformationByHandle(file, out var info))
            throw new P1Refusal("StatFailed", $"cannot inspect file (Windows error {Marshal.GetLastPInvokeError()})");
        if (info.Links != 1) throw new P1Refusal("HardLinked", "exactly one link is required");
        long length = ((long)info.SizeHigh << 32) | info.SizeLow;
        if (expected.HasValue && length != expected)
            throw new P1Refusal("FileSizeMismatch", $"size {length} differs from the trusted length {expected}");
        if (length < 0 || length > maximum) throw new P1Refusal("SaveTooLarge", "the slot file exceeds the save size limit");

        var bytes = new byte[length + 1];
        int total = 0;
        for (int attempt = 0; total < bytes.Length;)
        {
            try
            {
                int count = RandomAccess.Read(file, bytes.AsSpan(total), total);
                if (count == 0) break;
                total += count;
            }
            catch (IOException e)
            {
                if (!Retry(e.HResult & 0xffff, attempt++)) throw new P1Refusal("ReadFailed", $"file read failed (Windows error {e.HResult & 0xffff})");
            }
        }
        if (total != length) throw new P1Refusal("FileChangedDuringRead", $"read {total} bytes, expected {length}");
        return bytes.AsSpan(0, total).ToArray();
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct AttributeTag { public FileAttributes Attributes; public uint Tag; }

    [StructLayout(LayoutKind.Sequential)]
    private struct FileInformation
    {
        public uint Attributes, CreatedLow, CreatedHigh, AccessLow, AccessHigh, WriteLow, WriteHigh;
        public uint Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
    }

    [DllImport("kernel32", ExactSpelling = true, CharSet = CharSet.Unicode)]
    private static extern uint GetDriveTypeW(string root);
    [DllImport("kernel32", ExactSpelling = true, CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFileW(string path, uint access, FileShare share, nint security,
        uint disposition, uint flags, nint template);
    [DllImport("kernel32", SetLastError = true)]
    private static extern bool GetFileInformationByHandleEx(SafeFileHandle file, int kind, out AttributeTag info, int size);
    [DllImport("kernel32", SetLastError = true)]
    private static extern bool GetFileInformationByHandle(SafeFileHandle file, out FileInformation info);
    [DllImport("kernel32")]
    private static extern uint GetFileType(SafeFileHandle file);
}
