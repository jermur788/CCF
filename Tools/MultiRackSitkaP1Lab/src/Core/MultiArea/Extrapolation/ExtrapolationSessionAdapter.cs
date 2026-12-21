using SitkaP1.Core.Corridors;
using SitkaP1.Core.Corridors.Year0;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Extrapolation;

/// <summary>
/// Read-only bridge from a live multi-area session to the neutral <see cref="ExtrapolationInput"/>, so Part 2 can wire the
/// screen later without changing the algorithm. It only calls the session's existing read methods (never a command and never
/// a UI read-out builder) and copies plain facts: living stems, stems felled by the Work Plan this year, pending and approved
/// Fell and Prune orders, Crop and Habitat marks, species, site moisture, the Year-0 extraction rack strip where the woodland
/// has one, and any extraction corridors the caller supplies from its rack planner.
/// </summary>
internal static class ExtrapolationSessionAdapter
{
    /// <summary>
    /// Reads one committed state of <paramref name="session"/>. The session view, the Stage 4 (Prune order) read and the
    /// Phase 2 species read are separate lock acquisitions, so their session IDs, source tokens and plan-state revisions are compared and
    /// a moved session is refused rather than mixed. <paramref name="plannedCorridors"/> is the authoritative corridor set
    /// from the caller's rack planner (Part 2); Part 1 never invents one. Every corridor except a Cancelled one protects the
    /// stems inside it. <paramref name="extractionCorridors"/> (Part 2) is the woodland's full authoritative list of cleared
    /// extraction racks, exactly as the live read-out publishes it (stage4.extractionCorridors: N racks give N - 1 corridors);
    /// every stem inside any of them is protected as well. Null keeps the Part 1 behaviour unchanged.
    /// </summary>
    internal static ExtrapolationInput FromSession(MultiAreaContinuation session, string sourceAreaId,
        IEnumerable<string> targetAreaIds, IReadOnlyList<CorridorRecord>? plannedCorridors = null,
        IReadOnlyList<MultiAreaExtractionCorridor>? extractionCorridors = null)
    {
        ArgumentNullException.ThrowIfNull(session);
        var moisture = session.ReadSiteMoisture();
        var view = session.ReadView();
        var stage4 = session.ReadStage4View();
        RequireSameRevision(view, stage4.SessionId, stage4.Source, stage4.PlanStateRevision);
        IReadOnlyDictionary<string, string> species = new Dictionary<string, string>(StringComparer.Ordinal);
        if (session.SelectedModels.IsPhase2)
        {
            var phase2 = session.ReadPhase2View();
            RequireSameRevision(view, phase2.SessionId, phase2.Source, phase2.PlanStateRevision);
            species = phase2.TreeSpecies;
        }
        // The Scenario 1 starter strip or the Demo 1 extraction corridors, when the genesis recipe opted in to them.
        Func<double, double, bool>? inYear0Rack = null;
        if (session.GenesisRecipe?.Recipe is { } recipe && Year0RackClearance.LayoutFor(recipe) is { } layout)
            inYear0Rack = (x, z) => layout.IsInsideUnplantedRack(x, z, 0.0);
        return FromView(view, stage4, species, moisture, inYear0Rack, plannedCorridors, sourceAreaId, targetAreaIds,
            extractionCorridors);
    }

    /// <summary>
    /// The neutral input from one session view and the Stage 4 view of the SAME session and committed revision (refused otherwise).
    /// <paramref name="species"/> maps non-Sitka tree IDs to their live species ID (a missing ID is Sitka, the session's own
    /// default); <paramref name="moisture"/> null means no site class. A stem is in an extraction corridor when
    /// <paramref name="inCorridor"/> says so, it lies inside any non-Cancelled corridor of <paramref name="plannedCorridors"/>,
    /// or it lies inside (edges included) any cleared extraction rack of <paramref name="extractionCorridors"/>.
    /// </summary>
    internal static ExtrapolationInput FromView(MultiAreaSessionView view, MultiAreaStage4View stage4,
        IReadOnlyDictionary<string, string> species, SiteMoistureField? moisture, Func<double, double, bool>? inCorridor,
        IReadOnlyList<CorridorRecord>? plannedCorridors, string sourceAreaId, IEnumerable<string> targetAreaIds,
        IReadOnlyList<MultiAreaExtractionCorridor>? extractionCorridors = null)
    {
        ArgumentNullException.ThrowIfNull(view);
        ArgumentNullException.ThrowIfNull(stage4);
        ArgumentNullException.ThrowIfNull(species);
        ArgumentNullException.ThrowIfNull(targetAreaIds);
        RequireSameRevision(view, stage4.SessionId, stage4.Source, stage4.PlanStateRevision);
        var corridors = (plannedCorridors ?? Array.Empty<CorridorRecord>())
            .Where(corridor => corridor.Status != CorridorStatus.Cancelled).ToArray();
        var cleared = (extractionCorridors ?? Array.Empty<MultiAreaExtractionCorridor>()).ToArray();
        bool InCorridor(double x, double z) =>
            (inCorridor?.Invoke(x, z) ?? false) || corridors.Any(corridor => corridor.Geometry.ContainsPoint(new CorridorPoint2D(x, z)))
            || cleared.Any(strip => InStrip(strip, x, z));

        // Quick-Mark requests order and harvest facts only, with no transfer targets.
        var targets = targetAreaIds.ToArray();
        var assessment = targets.Length == 0 ? null : CropCandidateDisplay.Filter(view,
            MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view)));
        int year = view.Source.EcologicalYear;
        // The saved Work Plan ledger excludes natural losses and genesis clearance. An execution can
        // include a rack with no Fells, so only actual Fell records establish a previous thinning.
        var previouslyThinned = view.Events.SelectMany(e => e.Areas).SelectMany(a => a.Fells)
            .Where(fell => fell.EcologicalYear < year).Select(fell => fell.AreaId).ToHashSet(StringComparer.Ordinal);
        var areas = view.Areas.Select(area =>
        {
            var pending = FellIds(view.Pending, area.AreaId);
            var approved = FellIds(view.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>(), area.AreaId);
            var pendingPrunes = PruneIds(stage4.PendingPrunes, area.AreaId);
            var approvedPrunes = PruneIds(stage4.ApprovedPrunes, area.AreaId);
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
                    InCorridor(tree.XM, tree.ZM))
                {
                    Assessment = assessment?.Find(tree.TreeId),
                    PruneOrder = !tree.IsLiving ? ExtrapolationPruneOrder.None
                        : approvedPrunes.Contains(tree.TreeId) ? ExtrapolationPruneOrder.Approved
                        : pendingPrunes.Contains(tree.TreeId) ? ExtrapolationPruneOrder.Pending
                        : ExtrapolationPruneOrder.None,
                })
                .ToArray();
            return new ExtrapolationAreaSnapshot(area.AreaId, area.AreaHa, Array.AsReadOnly(stems))
            {
                HasEarlierFell = previouslyThinned.Contains(area.AreaId),
            };
        }).ToArray();
        return new ExtrapolationInput(year, sourceAreaId, Array.AsReadOnly(targets), Array.AsReadOnly(areas));
    }

    // Every extra read must come from the SAME in-memory session (a Load mints a new SessionId), the same source token and the
    // same plan-state revision as the main view; matching Source and revision alone could pair two different sessions.
    private static void RequireSameRevision(MultiAreaSessionView view, string sessionId, MultiAreaSourceToken source,
        int planStateRevision)
    {
        if (!string.Equals(sessionId, view.SessionId, StringComparison.Ordinal) || source != view.Source ||
            planStateRevision != view.PlanStateRevision)
            throw new P1Refusal("ExtrapolationSourceMoved",
                "the woodland changed while it was being read; nothing was proposed, read it again");
    }

    // A point inside one cleared extraction rack of the read-out (its west/east edges and its south/north ends included).
    private static bool InStrip(MultiAreaExtractionCorridor strip, double x, double z) =>
        x >= strip.WestXM && x <= strip.EastXM && z >= strip.SouthZM && z <= strip.NorthZM;

    // A stem felled by an executed Work Plan in the current simulation year. Natural deaths and earlier years' fellings are not.
    private static bool IsFelledThisYear(AnnualTree tree, int year) =>
        tree.Death is { } death && death.EcologicalYear == year &&
        string.Equals(death.Cause, FellCause.Harvest, StringComparison.Ordinal) &&
        string.Equals(death.Mechanism, FellCause.Mechanism, StringComparison.Ordinal);

    private static HashSet<string> FellIds(IEnumerable<MultiAreaWorkOrder> orders, string areaId) =>
        orders.Where(order => order.Action == WorkAction.Fell && string.Equals(order.AreaId, areaId, StringComparison.Ordinal))
            .Select(order => order.TreeId).ToHashSet(StringComparer.Ordinal);

    private static HashSet<string> PruneIds(IEnumerable<MultiAreaPruneOrder> orders, string areaId) =>
        orders.Where(order => string.Equals(order.AreaId, areaId, StringComparison.Ordinal))
            .Select(order => order.TreeId).ToHashSet(StringComparer.Ordinal);
}
