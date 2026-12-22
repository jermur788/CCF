using System.Globalization;
using SitkaP1.Core.Corridors;

namespace SitkaP1.Core;

/// <summary>
/// One 20 m management rack of Scenario 2 and the extraction rack centres the screen may offer through it. Distances are
/// stand metres from the west edge. The centres are proposals only: every one is still assessed by
/// <see cref="MultiAreaContinuation.AssessExtractionRack"/>, which alone decides whether a cut is allowed.
/// </summary>
internal sealed record ExtractionRackSection(int Index, string AreaId, double WestXM, double EastXM,
    IReadOnlyList<double> CandidateCentresXM);

/// <summary>
/// The extraction rack orders now in the Work Plan (pending, or frozen in the approved plan). <see cref="IsComplete"/> is
/// false once the player has removed some of them: executing that plan is then ordinary thinning and records no rack.
/// </summary>
internal sealed record StagedExtractionRack(double CentreXM, double LengthM, int ExpectedCount, int StagedCount, bool Approved,
    IReadOnlyList<MultiAreaWorkOrder> Orders)
{
    /// <summary>
    /// Trees taken out of a draft rack that <see cref="MultiAreaContinuation.ReturnRackOrders"/> would put straight back: living,
    /// inside the strip, with no order of their own and no Crop or Habitat mark. Empty while approved or complete.
    /// </summary>
    internal IReadOnlyList<MultiAreaWorkOrder> ReturnableTrees { get; init; } = Array.Empty<MultiAreaWorkOrder>();

    internal bool IsComplete => StagedCount == ExpectedCount;
}

/// <summary>
/// Scenario 2 read seam for the Cut New Extraction Rack screen. Read-only: nothing here changes the woodland, the Work Plan
/// or any rule of <c>MultiAreaContinuation.Commands.ExtractionRack.cs</c>; it reuses that file's reserved reason format.
/// </summary>
internal sealed partial class MultiAreaContinuation
{
    /// <summary>[Calibration] Offered positions: each management rack's centre line and 4 m either side (one strip width),
    /// so a player can step round a retained tree. Presentation choice only; the engine assesses every position.</summary>
    internal static readonly IReadOnlyList<double> ExtractionRackCandidateOffsetsM = Array.AsReadOnly(new[] { -4d, 0d, 4d });

    /// <summary>True for a session started from the Scenario 2 Working Mixed Forest preset.</summary>
    internal bool IsWorkingMixedForest
    {
        get
        {
            lock (sync)
                return root.GenesisRecipe?.Recipe is { CustomWoodland: null } recipe &&
                    string.Equals(recipe.PresetId, WorkingMixedForestPreset.PresetId, StringComparison.Ordinal);
        }
    }

    /// <summary>
    /// The management racks of a rectangular Forest Maker block, west to east, with the candidate centres that keep a whole
    /// 4.0 m strip inside the block. Empty for any other woodland.
    /// </summary>
    internal IReadOnlyList<ExtractionRackSection> ReadExtractionRackSections()
    {
        lock (sync)
        {
            if (root.GenesisRecipe?.Recipe is not { CustomWoodland: null } recipe || root.Areas.Count != recipe.LaneCount)
                return Array.Empty<ExtractionRackSection>();
            double width = (double)recipe.WidthM / recipe.LaneCount;
            const double half = CorridorKindRules.ExtractionRackDefaultWidthM / 2;
            var sections = new ExtractionRackSection[recipe.LaneCount];
            for (int i = 0; i < recipe.LaneCount; i++)
            {
                double west = i * width, east = (i + 1) * width, centre = west + width / 2;
                var centres = ExtractionRackCandidateOffsetsM.Select(o => centre + o)
                    .Where(x => x - half >= west - 1e-9 && x + half <= east + 1e-9 && x >= half && x <= recipe.WidthM - half)
                    .ToArray();
                sections[i] = new ExtractionRackSection(i + 1, root.Areas[i].AreaId, west, east, Array.AsReadOnly(centres));
            }
            return Array.AsReadOnly(sections);
        }
    }

    /// <summary>The extraction rack orders in the current Work Plan, or null when it holds none.</summary>
    internal StagedExtractionRack? ReadStagedExtractionRack()
    {
        lock (sync)
        {
            if (root.GenesisRecipe?.Recipe is not { CustomWoodland: null } recipe) return null;
            bool approved = root.Approved is not null;
            var orders = approved ? root.Approved!.Orders : root.Pending;
            var group = orders.Where(o => o.Action == WorkAction.Fell && o.Reason.StartsWith(RackPrefix, StringComparison.Ordinal))
                .GroupBy(o => o.Reason, StringComparer.Ordinal).FirstOrDefault();
            if (group is null) return null;
            if (!TryParseRackReason(group.Key, out double x, out int expected)) return null;
            var staged = group.ToArray();
            var returnable = new List<MultiAreaWorkOrder>();
            if (!approved && staged.Length < expected)
            {
                foreach (var area in root.Areas)
                foreach (var tree in area.State.Trees)
                {
                    if (!tree.IsLiving || !InsideRackStrip(x, tree) ||
                        orders.Any(o => string.Equals(o.TreeId, tree.TreeId, StringComparison.Ordinal)) ||
                        (root.Stage4?.PendingPrunes.Any(o => string.Equals(o.TreeId, tree.TreeId, StringComparison.Ordinal)) ?? false) ||
                        area.CropTreeIds.Contains(tree.TreeId, StringComparer.Ordinal) || root.Records.IsHabitat(area.AreaId, tree.TreeId))
                        continue;
                    returnable.Add(new MultiAreaWorkOrder(area.AreaId, tree.TreeId, WorkAction.Fell, group.Key));
                }
            }
            return new StagedExtractionRack(x, recipe.LengthM, expected, staged.Length, approved, Array.AsReadOnly(staged))
            {
                ReturnableTrees = Array.AsReadOnly(returnable.ToArray()),
            };
        }
    }

    /// <summary>Reads the centre and stem count back out of a reserved rack reason; false unless it is exactly
    /// <c>RackReason(x, count)</c>.</summary>
    private static bool TryParseRackReason(string reason, out double x, out int expected)
    {
        x = double.NaN;
        expected = 0;
        if (!reason.StartsWith(RackPrefix, StringComparison.Ordinal)) return false;
        int end = reason.IndexOf(' ', RackPrefix.Length);
        int open = reason.LastIndexOf('(');
        int stems = reason.IndexOf(" stems)", StringComparison.Ordinal);
        return end >= 0 && open >= 0 && stems > open &&
            double.TryParse(reason[RackPrefix.Length..end], NumberStyles.Float, CultureInfo.InvariantCulture, out x) &&
            int.TryParse(reason[(open + 1)..stems], NumberStyles.None, CultureInfo.InvariantCulture, out expected) &&
            expected > 0 && reason == RackReason(x, expected);
    }
}
