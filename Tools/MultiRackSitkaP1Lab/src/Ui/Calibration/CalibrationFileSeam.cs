using SitkaP1.Core;

namespace SitkaP1.Ui.Calibration;

/// <summary>
/// The Calibration Workbench's ONLY file-system writes, kept in this one file so they can be reviewed together:
/// <list type="number">
/// <item>the casebook folder (created owner-only; a symbolic-link folder is refused) and its new entry files (created with
/// CreateNew, owner-only, so an existing file is never overwritten). The server alone chooses the folder and the names;</item>
/// <item>a temporary work folder for each local-CLI call: for a chat it holds a read-out of the test stand and the picture of the workbench for that call only, for the Build button nothing. It is
/// deleted when the call ends.</item>
/// </list>
/// It also reads T3 Code's own start command, to find that program. Nothing here reads or writes the player's /multi session or save slots.
/// </summary>
internal static class CalibrationFileSeam
{
    private const UnixFileMode OwnerFolder = UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute;
    private const UnixFileMode OwnerFile = UnixFileMode.UserRead | UnixFileMode.UserWrite;

    /// <summary>
    /// Creates the casebook folder if it is missing. A symbolic link (even a dangling one, and however the setting ends), an
    /// existing file, or a folder that cannot be created is a plain refusal: the message never contains the path.
    /// </summary>
    internal static void EnsureCasebookFolder(string folder)
    {
        folder = Path.TrimEndingDirectorySeparator(folder);
        var info = new DirectoryInfo(folder);
        if (info.LinkTarget is not null)
            throw new P1Refusal("CasebookFolderRefused", "the casebook folder is a symbolic link; nothing was written");
        if (File.Exists(folder))
            throw new P1Refusal("CasebookFolderRefused", "the casebook folder setting is an existing file, not a folder; nothing was written");
        if (info.Exists) return;
        try
        {
            if (OperatingSystem.IsWindows()) Directory.CreateDirectory(folder);
            else Directory.CreateDirectory(folder, OwnerFolder);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            throw new P1Refusal("CasebookFolderRefused", "the casebook folder could not be created; nothing was written");
        }
    }

    /// <summary>Writes a brand-new file. If a file of that name exists, nothing is overwritten and the write is refused.</summary>
    internal static void WriteNewFile(string path, string text) => WriteNewFile(path, new System.Text.UTF8Encoding(false).GetBytes(text));

    internal static void WriteNewFile(string path, byte[] bytes)
    {
        var options = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.Write, Share = FileShare.None };
        if (!OperatingSystem.IsWindows()) options.UnixCreateMode = OwnerFile;
        try
        {
            using var stream = new FileStream(path, options);
            stream.Write(bytes);
        }
        catch (IOException)
        {
            throw new P1Refusal("CasebookWriteFailed", "the casebook entry could not be written as a new file; nothing was overwritten");
        }
        catch (UnauthorizedAccessException)
        {
            throw new P1Refusal("CasebookWriteFailed", "the casebook folder is not writable; nothing was written");
        }
    }

    /// <summary>Reads a small text file (only T3 Code's own start command).</summary>
    internal static string ReadSmallText(string path) => File.ReadAllText(path);

    /// <summary>A new, empty temporary folder for one local-CLI chat call (its working directory and TMPDIR).</summary>
    internal static DirectoryInfo CreateCliWorkFolder() => Directory.CreateTempSubdirectory("ccf-calib-cli-");

    /// <summary>Writes the stand read-out into a folder made by <see cref="CreateCliWorkFolder"/> (server-made relative names).</summary>
    internal static void WriteWorkFiles(DirectoryInfo folder, IReadOnlyDictionary<string, string> files)
    {
        foreach (var (name, text) in files)
        {
            string path = Path.Combine(folder.FullName, name);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            WriteNewFile(path, text);
        }
    }

    /// <summary>Deletes a folder made by <see cref="CreateCliWorkFolder"/>; a failure to delete is ignored.</summary>
    internal static void DeleteCliWorkFolder(DirectoryInfo folder)
    {
        try { folder.Delete(recursive: true); }
        catch (IOException) { }
        catch (UnauthorizedAccessException) { }
    }
}
