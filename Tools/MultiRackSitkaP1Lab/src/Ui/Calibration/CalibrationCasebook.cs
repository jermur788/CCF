using System.Globalization;
using System.Security.Cryptography;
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
            // Without the trailing separator, so the symbolic-link check sees the link itself, not its target.
            if (Path.IsPathFullyQualified(configuredFolder)) folder = Path.TrimEndingDirectorySeparator(Path.GetFullPath(configuredFolder));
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
        CalibrationFileSeam.EnsureCasebookFolder(folder);
        string stem = "casebook-" + utcNow.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture) + "-" +
            Convert.ToHexString(RandomNumberGenerator.GetBytes(4)).ToLowerInvariant();
        string jsonPath = Path.Combine(folder, stem + ".json");
        string mdPath = Path.Combine(folder, stem + ".md");
        CalibrationFileSeam.WriteNewFile(jsonPath, json);
        CalibrationFileSeam.WriteNewFile(mdPath, markdown);
        return new CalibrationCasebookResult(Path.GetFileName(jsonPath), Path.GetFileName(mdPath), DisplayFolder);
    }
}
