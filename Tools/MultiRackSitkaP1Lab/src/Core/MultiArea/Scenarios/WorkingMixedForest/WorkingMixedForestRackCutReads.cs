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

/// <summary>An extraction rack left clear when the woodland was created, with the ground's access advice for it.</summary>
internal sealed record CreationExtractionRack(double CentreXM, double WidthM, double LengthM, ExtractionRackAccess? Access);

/// <summary>
/// The extraction rack orders now in the Work Plan (pending, or frozen in the approved plan). <see cref="IsComplete"/> is
/// false once the player has removed some of them: executing that plan is then ordinary thinning and records no rack.
/// </summary>
/// <summary>A tree of a draft extraction rack's strip that is now kept as a Crop Tree or a Habitat Tree.</summary>
internal sealed record HeldRackTree(string AreaId, string TreeId, bool Habitat);

internal sealed record StagedExtractionRack(double CentreXM, double LengthM, int ExpectedCount, int StagedCount, bool Approved,
    IReadOnlyList<MultiAreaWorkOrder> Orders)
{
    /// <summary>
    /// Trees taken out of a draft rack that <see cref="MultiAreaContinuation.ReturnRackOrders"/> would put straight back: living,
    /// inside the strip, with no order of their own and no Crop or Habitat mark. Empty while approved or complete.
    /// </summary>
    internal IReadOnlyList<MultiAreaWorkOrder> ReturnableTrees { get; init; } = Array.Empty<MultiAreaWorkOrder>();

    /// <summary>For each returnable or held tree whose destination at removal is remembered this session (area/tree key),
    /// that destination. A tree missing here has no known destination (after a load or a restart).</summary>
    internal IReadOnlyDictionary<(string AreaId, string TreeId), FellingDisposition> KnownReturnChoices { get; init; } =
        new Dictionary<(string AreaId, string TreeId), FellingDisposition>();

    /// <summary>Strip trees taken out of a draft rack that are now kept as a Crop or Habitat Tree. Empty while approved or
    /// complete. The screen names only these as kept.</summary>
    internal IReadOnlyList<HeldRackTree> HeldTrees { get; init; } = Array.Empty<HeldRackTree>();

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

    /// <summary>True for a session started from either version of the Scenario 2 Working Mixed Forest preset.</summary>
    internal bool IsWorkingMixedForest
    {
        get
        {
            lock (sync)
                return root.GenesisRecipe?.Recipe is { CustomWoodland: null } recipe && ScenarioTwo.IsPreset(recipe.PresetId);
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

    /// <summary>
    /// The extraction racks this woodland was created with, west to east, for a woodland that may still cut more: Scenario 2
    /// version 2. Empty for every other woodland, including those whose cleared racks close the rack-cut screen altogether.
    /// </summary>
    internal IReadOnlyList<CreationExtractionRack> ReadCreationExtractionRacks()
    {
        lock (sync)
        {
            if (root.GenesisRecipe?.Recipe is not { } recipe) return Array.Empty<CreationExtractionRack>();
            var ecology = TerrainFor(root)?.Ecology;
            return Array.AsReadOnly(CreationRackCentresM(recipe).Select(x => new CreationExtractionRack(x,
                CorridorKindRules.ExtractionRackDefaultWidthM, recipe.LengthM, ecology?.RackAccess(x, 0, recipe.LengthM))).ToArray());
        }
    }

    // The same boundaries the generator clears (Year0RackClearance), so the racks a player sees and the stems left out agree.
    private static double[] CreationRackCentresM(ForestMakerRecipe recipe) => ScenarioTwo.IsHillside(recipe)
        ? Array.ConvertAll(Year0RackClearance.Demo1CorridorCentresMm(recipe.WidthMm, recipe.LaneCount), mm => mm / 1000.0)
        : Array.Empty<double>();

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
            var known = new Dictionary<(string AreaId, string TreeId), FellingDisposition>();
            var held = new List<HeldRackTree>();
            if (!approved && staged.Length < expected)
            {
                foreach (var area in root.Areas)
                foreach (var tree in area.State.Trees)
                {
                    if (!tree.IsLiving || !InsideRackStrip(x, tree) ||
                        orders.Any(o => string.Equals(o.TreeId, tree.TreeId, StringComparison.Ordinal)) ||
                        (root.Stage4?.PendingPrunes.Any(o => string.Equals(o.TreeId, tree.TreeId, StringComparison.Ordinal)) ?? false))
                        continue;
                    bool crop = area.CropTreeIds.Contains(tree.TreeId, StringComparer.Ordinal);
                    bool habitat = root.Records.IsHabitat(area.AreaId, tree.TreeId);
                    if (crop || habitat)
                    {
                        held.Add(new HeldRackTree(area.AreaId, tree.TreeId, habitat));
                        if (RememberedRackChoice(area.AreaId, tree.TreeId, group.Key) is { } heldChoice) known[(area.AreaId, tree.TreeId)] = heldChoice;
                        continue;
                    }
                    returnable.Add(new MultiAreaWorkOrder(area.AreaId, tree.TreeId, WorkAction.Fell, group.Key));
                    if (RememberedRackChoice(area.AreaId, tree.TreeId, group.Key) is { } choice) known[(area.AreaId, tree.TreeId)] = choice;
                }
            }
            return new StagedExtractionRack(x, recipe.LengthM, expected, staged.Length, approved, Array.AsReadOnly(staged))
            {
                ReturnableTrees = Array.AsReadOnly(returnable.ToArray()),
                KnownReturnChoices = known,
                HeldTrees = Array.AsReadOnly(held.ToArray()),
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
