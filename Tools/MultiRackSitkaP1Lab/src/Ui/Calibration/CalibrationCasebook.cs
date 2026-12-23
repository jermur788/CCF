using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;

namespace SitkaP1.Ui.Calibration;

/// <summary>Where one casebook entry was written, as the page may show it (home shown as "~", never a full path).</summary>
internal sealed record CalibrationCasebookResult(string JsonFile, string MarkdownFile, string DisplayFolder);

/// <summary>
/// The calibration casebook folder: one server-side folder, chosen only by the server (default <c>~/CCF-Calibration-Casebook</c>,
/// or the fully qualified <c>CCF_CALIBRATION_CASEBOOK_DIR</c>). The browser never names a path. Every entry is a new pair of
/// files whose names come from the UTC time and random hex only; an existing file is never overwritten.
/// </summary>
internal sealed class CalibrationCasebook
{
    internal const string FolderVariable = "CCF_CALIBRATION_CASEBOOK_DIR";
    internal const string DefaultFolderName = "CCF-Calibration-Casebook";

    private readonly string? folder;
    private readonly string? home;
    private readonly string problem;

    internal CalibrationCasebook(string? configuredFolder, string? homeFolder)
    {
        home = Path.IsPathFullyQualified(homeFolder ?? "") ? Path.TrimEndingDirectorySeparator(homeFolder!) : null;
        problem = "";
        if (!string.IsNullOrWhiteSpace(configuredFolder))
        {
            if (Path.IsPathFullyQualified(configuredFolder)) folder = Path.GetFullPath(configuredFolder);
            else problem = FolderVariable + " must be a full path; the casebook is unavailable.";
        }
        else if (home is not null) folder = Path.Combine(home, DefaultFolderName);
        else problem = "this process has no HOME folder; set " + FolderVariable + " to a full path.";
    }

    /// <summary>The folder as the page may show it.</summary>
    internal string DisplayFolder => folder is null ? "(unavailable)" : Display(folder);

    internal string Display(string path)
    {
        if (home is not null && (path == home || path.StartsWith(home + Path.DirectorySeparatorChar, StringComparison.Ordinal)))
            return "~" + path[home.Length..].Replace(Path.DirectorySeparatorChar, '/');
        // Outside the home folder (for example a test folder): show only the last folder name, never the full path.
        return "<" + FolderVariable + ">/" + Path.GetFileName(path);
    }

    /// <summary>Writes a new JSON and Markdown pair. Refuses a symbolic-link folder; never overwrites.</summary>
    internal CalibrationCasebookResult Write(string json, string markdown, DateTime utcNow)
    {
        if (folder is null) throw new P1Refusal("CasebookUnavailable", problem);
        var info = new DirectoryInfo(folder);
        if (info.Exists && info.LinkTarget is not null)
            throw new P1Refusal("CasebookFolderRefused", "the casebook folder is a symbolic link; nothing was written");
        if (!info.Exists)
        {
            if (OperatingSystem.IsWindows()) Directory.CreateDirectory(folder);
            else Directory.CreateDirectory(folder, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }
        string stem = "casebook-" + utcNow.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture) + "-" +
            Convert.ToHexString(RandomNumberGenerator.GetBytes(4)).ToLowerInvariant();
        string jsonPath = Path.Combine(folder, stem + ".json");
        string mdPath = Path.Combine(folder, stem + ".md");
        WriteNew(jsonPath, json);
        WriteNew(mdPath, markdown);
        return new CalibrationCasebookResult(Path.GetFileName(jsonPath), Path.GetFileName(mdPath), DisplayFolder);
    }

    private static void WriteNew(string path, string text)
    {
        // CreateNew: if a file of this name already exists, this throws and nothing is overwritten.
        var options = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.Write, Share = FileShare.None };
        if (!OperatingSystem.IsWindows()) options.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        try
        {
            using var stream = new FileStream(path, options);
            byte[] bytes = new UTF8Encoding(false).GetBytes(text);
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
}
