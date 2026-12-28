using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using SitkaP1.Core;
using SitkaP1.Core.Calibration;

namespace SitkaP1.Ui.Calibration;

/// <summary>
/// What the assistant can look up about the whole test stand: one table row per living tree (a file, not part of the message), and the
/// files a file-reading route gets (every tree's full explanation, the changes and the raw engine state). Every value is read
/// from the engine; nothing is computed here. Explanations are kept until the stand or the rules change.
/// </summary>
internal sealed partial class CalibrationStandFiles
{
    internal const int MaxNamedTrees = 8;

    private static readonly JsonSerializerOptions StateJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
        NumberHandling = JsonNumberHandling.AllowNamedFloatingPointLiterals,
        Converters = { new JsonStringEnumConverter() },
    };

    private CalibrationEvaluation? readFrom;
    private TreeExplanation[] trees = Array.Empty<TreeExplanation>();

    /// <summary>The full explanation of every living tree, in rack and tree order.</summary>
    internal IReadOnlyList<TreeExplanation> Trees(CalibrationWorkbench wb)
    {
        if (!ReferenceEquals(readFrom, wb.Current))
        {
            trees = wb.Current.Raw.Trees.Select(row => wb.ExplainTree(row.TreeId)).ToArray();
            readFrom = wb.Current;
        }
        return trees;
    }

    /// <summary>One line per living tree, tab-separated, with the first check that decided each verdict.</summary>
    internal string Table(CalibrationWorkbench wb)
    {
        var text = new StringBuilder("tree\tid\tx_m\tz_m\tdbh_cm\tdbh_rank\theight_m\tcrown_class\tform\tclass\tspecies\tmarks\tcrop_candidate\tcrop_decided_by\thabitat_candidate\thabitat_decided_by\n");
        foreach (var e in Trees(wb))
        {
            var f = e.Facts;
            text.Append(F($"{f.Label}\t{f.TreeId}\t{f.XM:0.0}\t{f.ZM:0.0}\t{f.DbhCm:0.0}\t{f.DbhRank}\t{f.HeightM:0.0}\t{f.CrownClass}\t{f.StemForm}\t{f.QualityClass}\t{f.SpeciesName}\t"))
                .Append(f.IsCropMark || f.IsHabitatMark || f.IsPendingFell ? f.MarksText : "-")
                .Append('\t').Append(e.ProductionCropCandidate ? "yes" : "no").Append('\t').Append(CropDecidedBy(e))
                .Append('\t').Append(e.ProductionHabitatCandidate ? "yes" : "no").Append('\t').Append(HabitatDecidedBy(e)).Append('\n');
        }
        return text.ToString();
    }

    private static string CropDecidedBy(TreeExplanation e)
    {
        if (e.ProductionCropCandidate)
            return e.CropGates.FirstOrDefault(g => g.Outcome == GateOutcome.Pass && g.Key is "radial" or "rack-gap")?.Title ?? "Base rule";
        return FirstFail(e.CropGates, "display habitat-reserved fell floor form vigour dbh stronger pocket radial rack-gap");
    }

    private static string HabitatDecidedBy(TreeExplanation e) =>
        e.ProductionHabitatCandidate ? "Shortlisted" : FirstFail(e.HabitatGates, "marks rival features size spacing cap");

    private static string FirstFail(IReadOnlyList<CalibrationGate> gates, string order) =>
        order.Split(' ').Select(key => gates.FirstOrDefault(g => g.Key == key && g.Outcome == GateOutcome.Fail)).FirstOrDefault(g => g is not null)?.Title ?? "-";

    /// <summary>The trees an owner's text names ("R1-2", "Rack 1 Tree 2", "MA-A-0002"), as IDs or as names the stand does not have.</summary>
    internal static (IReadOnlyList<string> Ids, IReadOnlyList<string> Missing) Named(CalibrationEvaluation eval, string text)
    {
        var ids = new List<string>();
        var missing = new List<string>();
        foreach (Match m in TreeName().Matches(text))
        {
            string name = m.Groups["rack"].Success
                ? "R" + int.Parse(m.Groups["rack"].Value, CultureInfo.InvariantCulture) + "-" + int.Parse(m.Groups["tree"].Value, CultureInfo.InvariantCulture)
                : m.Value.ToUpperInvariant();
            string? id = eval.Raw.Trees.Select(r => r.TreeId).FirstOrDefault(t => t == name || eval.Label(t) == name);
            if (id is not null) { if (!ids.Contains(id)) ids.Add(id); }
            else if (!missing.Contains(name)) missing.Add(name);
        }
        return (ids, missing);
    }

    [GeneratedRegex(@"\bR(?:ack)?\s*(?<rack>\d{1,2})\s*(?:[-–—·,]\s*)?(?:(?<=[-–—]\s*)|T(?:ree)?\s*)(?<tree>\d{1,4})\b|\bMA-[A-Z]-\d{4}\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex TreeName();

    /// <summary>The files a file-reading route works from, by relative path.</summary>
    internal IReadOnlyDictionary<string, string> Build(CalibrationWorkbench wb, string context, DeltaSummary? latest, IReadOnlyList<CalibrationLogEntry> log)
    {
        var eval = wb.Current;
        var files = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["stand/live-context.md"] = context,
            ["stand/all-trees.tsv"] = Table(wb),
            ["stand/engine-state.json"] = JsonSerializer.Serialize(eval.View, StateJson),
        };
        foreach (var e in Trees(wb))
        {
            string id = e.Facts.TreeId;
            var text = new StringBuilder("# " + e.Facts.Label + " (" + id + ")\n");
            text.AppendLine(F($"Position: x {e.Facts.XM:0.00} m, z {e.Facts.ZM:0.00} m."));
            CalibrationContext.AppendTree(text, e);
            var report = eval.Competition(id);
            text.AppendLine(F($"## Neighbours within {report.CutoffM:0.#} m (competition index {report.CurrentTotal:0.000}), strongest first"));
            foreach (var n in report.Neighbours.OrderByDescending(n => n.Contribution))
                text.AppendLine(F($"- {eval.Label(n.TreeId)}: {n.DbhCm:0.0} cm, {n.DistanceM:0.00} m away, {n.Contribution:0.0000} ({n.SharePercent:0.0}%), {n.Strength}"));
            text.AppendLine("## Recorded sizes");
            foreach (var g in wb.Session.ReadTreeGrowthHistory(id))
                text.AppendLine(F($"- Year {g.EcologicalYear} ({g.Kind}): {g.DbhCm:0.0} cm, {g.HeightM:0.0} m"));
            files["stand/trees/" + e.Facts.Label + ".md"] = text.ToString();
        }
        var changes = new StringBuilder("# Changes, newest first\n");
        foreach (var l in log) changes.AppendLine(F($"{l.Number}. {l.Action}: {l.Headline}"));
        if (latest is not null)
        {
            changes.AppendLine("## Every tree in the latest change");
            foreach (var entry in latest.Entries) changes.AppendLine("- " + entry.Set + " " + entry.Change + ": " + entry.Label + " — " + entry.Reason);
        }
        files["stand/changes.md"] = changes.ToString();
        return files;
    }

    private static string F(FormattableString text) => text.ToString(CultureInfo.InvariantCulture);
}

/// <summary>
/// The simulator's source code for the assistant to read: a "source" folder installed beside the app, or the lab this build
/// came from. Null when neither is there.
/// </summary>
internal static class CalibrationSource
{
    internal static string? Find(string appFolder)
    {
        for (var dir = new DirectoryInfo(appFolder); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "source", "src", "Ui", "SitkaP1.Ui.csproj"))) return Path.Combine(dir.FullName, "source");
            if (File.Exists(Path.Combine(dir.FullName, "src", "Ui", "SitkaP1.Ui.csproj"))) return dir.FullName;
        }
        return null;
    }
}
