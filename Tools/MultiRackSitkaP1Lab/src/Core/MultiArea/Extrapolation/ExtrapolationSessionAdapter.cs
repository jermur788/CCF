using SitkaP1.Core.Corridors.Year0;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Extrapolation;

/// <summary>
/// Read-only bridge from a live multi-area session to the neutral <see cref="ExtrapolationInput"/>, so Part 2 can wire the
/// screen later without changing the algorithm. It only calls the session's existing read methods (never a command and never
/// a UI read-out builder) and copies plain facts: living stems, stems felled by the Work Plan this year, pending and approved
/// Fell orders, Crop and Habitat marks, species, site moisture, and the Year-0 extraction rack strip where the woodland has one.
/// </summary>
internal static class ExtrapolationSessionAdapter
{
    /// <summary>
    /// Reads one committed state of <paramref name="session"/>. The session view and the Phase 2 species read are two lock
    /// acquisitions, so their source tokens and plan-state revisions are compared and a moved session is refused rather than
    /// mixed.
    /// </summary>
    internal static ExtrapolationInput FromSession(MultiAreaContinuation session, string sourceAreaId,
        IEnumerable<string> targetAreaIds)
    {
        ArgumentNullException.ThrowIfNull(session);
        var moisture = session.ReadSiteMoisture();
        var view = session.ReadView();
        IReadOnlyDictionary<string, string> species = new Dictionary<string, string>(StringComparer.Ordinal);
        if (session.SelectedModels.IsPhase2)
        {
            var phase2 = session.ReadPhase2View();
            if (phase2.Source != view.Source || phase2.PlanStateRevision != view.PlanStateRevision)
                throw new P1Refusal("ExtrapolationSourceMoved",
                    "the woodland changed while it was being read; nothing was proposed, read it again");
            species = phase2.TreeSpecies;
        }
        Func<double, double, bool>? inCorridor = null;
        if (session.GenesisRecipe?.Recipe is { ClearYear0RackCorridor: true } recipe)
        {
            Year0RackLayoutResult layout = Year0RackClearance.BuildLayout(recipe);
            inCorridor = (x, z) => layout.IsInsideUnplantedRack(x, z, 0.0);
        }
        return FromView(view, species, moisture, inCorridor, sourceAreaId, targetAreaIds);
    }

    /// <summary>
    /// The neutral input from one session view. <paramref name="species"/> maps non-Sitka tree IDs to their live species ID
    /// (a missing ID is Sitka, the session's own default); <paramref name="moisture"/> null means no site class.
    /// </summary>
    internal static ExtrapolationInput FromView(MultiAreaSessionView view, IReadOnlyDictionary<string, string> species,
        SiteMoistureField? moisture, Func<double, double, bool>? inCorridor, string sourceAreaId, IEnumerable<string> targetAreaIds)
    {
        ArgumentNullException.ThrowIfNull(view);
        ArgumentNullException.ThrowIfNull(species);
        ArgumentNullException.ThrowIfNull(targetAreaIds);
        int year = view.Source.EcologicalYear;
        var areas = view.Areas.Select(area =>
        {
            var pending = FellIds(view.Pending, area.AreaId);
            var approved = FellIds(view.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>(), area.AreaId);
            var crops = area.CropTreeIds.ToHashSet(StringComparer.Ordinal);
            var habitat = area.HabitatTreeIds.ToHashSet(StringComparer.Ordinal);
            var stems = area.Trees
                .Where(tree => tree.IsLiving || IsFelledThisYear(tree, year))
                .OrderBy(tree => tree.TreeId, StringComparer.Ordinal)
                .Select(tree => new ExtrapolationStem(tree.TreeId, tree.XM, tree.ZM, tree.DbhCm, tree.HeightM,
                    species.TryGetValue(tree.TreeId, out var id) ? id : Phase2Species.SitkaId,
                    moisture?.At(tree.XM, tree.ZM) ?? SiteMoistureClass.NeutralLegacy,
                    !tree.IsLiving ? ExtrapolationStemState.FelledThisYear
                        : approved.Contains(tree.TreeId) ? ExtrapolationStemState.ApprovedFell
                        : pending.Contains(tree.TreeId) ? ExtrapolationStemState.PendingFell
                        : ExtrapolationStemState.Living,
                    tree.IsLiving && crops.Contains(tree.TreeId),
                    tree.IsLiving && habitat.Contains(tree.TreeId),
                    inCorridor?.Invoke(tree.XM, tree.ZM) ?? false))
                .ToArray();
            return new ExtrapolationAreaSnapshot(area.AreaId, area.AreaHa, Array.AsReadOnly(stems));
        }).ToArray();
        return new ExtrapolationInput(year, sourceAreaId, Array.AsReadOnly(targetAreaIds.ToArray()), Array.AsReadOnly(areas));
    }

    // A stem felled by an executed Work Plan in the current simulation year. Natural deaths and earlier years' fellings are not.
    private static bool IsFelledThisYear(AnnualTree tree, int year) =>
        tree.Death is { } death && death.EcologicalYear == year &&
        string.Equals(death.Cause, FellCause.Harvest, StringComparison.Ordinal) &&
        string.Equals(death.Mechanism, FellCause.Mechanism, StringComparison.Ordinal);

    private static HashSet<string> FellIds(IEnumerable<MultiAreaWorkOrder> orders, string areaId) =>
        orders.Where(order => order.Action == WorkAction.Fell && string.Equals(order.AreaId, areaId, StringComparison.Ordinal))
            .Select(order => order.TreeId).ToHashSet(StringComparer.Ordinal);
}
