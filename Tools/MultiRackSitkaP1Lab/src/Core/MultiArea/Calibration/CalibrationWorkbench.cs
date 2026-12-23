using System.Globalization;

namespace SitkaP1.Core.Calibration;

/// <summary>
/// One isolated calibration stand: its own in-memory <see cref="MultiAreaContinuation"/> built from a
/// <see cref="CalibrationStandDescriptor"/>, never the player's session and never a save. Marks go through the production
/// commands (MarkCrop, MarkHabitat, AddPending and their removals), so the engine's own guards apply. After every change the
/// stand is read again through <see cref="CalibrationEvaluation"/> and the differences are reported as a
/// <see cref="DeltaSummary"/>. Not thread-safe: the caller serialises access.
/// </summary>
internal sealed class CalibrationWorkbench
{
    internal const string FellReason = "Calibration Workbench: pending Fell (in-memory test mark)";

    private CalibrationStandBuild build;

    private CalibrationWorkbench(CalibrationStandDescriptor descriptor)
    {
        Descriptor = descriptor;
        build = descriptor.Build();
        Current = Evaluate();
    }

    internal CalibrationStandDescriptor Descriptor { get; }
    internal CalibrationEvaluation Current { get; private set; }

    /// <summary>The isolated session (tests only use it to prove isolation).</summary>
    internal MultiAreaContinuation Session => build.Session;

    internal static CalibrationWorkbench Load(CalibrationStandDescriptor descriptor)
    {
        ArgumentNullException.ThrowIfNull(descriptor);
        return new CalibrationWorkbench(descriptor);
    }

    private CalibrationEvaluation Evaluate() => CalibrationEvaluation.Read(build.Session, build.Recipe, build.ExtractionCorridors);

    // ------------------------------------------------------------------------------------------------ reads

    internal TreeExplanation ExplainTree(string treeId) => CalibrationExplainer.Explain(Current, treeId);

    internal TreeComparison CompareTrees(string a, string b) => CalibrationExplainer.Compare(Current, a, b);

    internal ExtendExplanation ExplainExtendTreatment() => CalibrationExtendExplainer.Explain(Current);

    /// <summary>The Extend recipe for any source/target pair of this stand (read-only; the live preview is unchanged).</summary>
    internal ExtendExplanation ExplainExtendTreatment(string sourceAreaId, string targetAreaId)
    {
        if (!Current.View.Areas.Any(a => a.AreaId == sourceAreaId) || !Current.View.Areas.Any(a => a.AreaId == targetAreaId) ||
            sourceAreaId == targetAreaId)
            throw new P1Refusal("CalibrationUnknownRack", "choose two different racks of this stand");
        var eval = CalibrationEvaluation.Read(build.Session, build.Recipe, build.ExtractionCorridors, sourceAreaId, targetAreaId);
        return CalibrationExtendExplainer.Explain(eval);
    }

    internal CalibrationSnapshot Snapshot()
    {
        var eval = Current;
        var crop = eval.CropCandidateIds.ToHashSet(StringComparer.Ordinal);
        var habitat = eval.HabitatCandidateIds.ToHashSet(StringComparer.Ordinal);
        var extend = eval.ExtendProposalKinds();
        var trees = eval.Raw.Trees.Select(row =>
        {
            var tree = eval.Living[row.TreeId];
            return new CalibrationMapTree(row.TreeId, eval.Label(row.TreeId), row.AreaId, tree.XM, tree.ZM, tree.CrownRadiusM,
                tree.DbhCm, eval.CropMarks.Contains(row.TreeId), eval.HabitatMarks.Contains(row.TreeId),
                eval.PendingFells.Contains(row.TreeId), crop.Contains(row.TreeId), habitat.Contains(row.TreeId),
                extend.GetValueOrDefault(row.TreeId));
        }).ToArray();
        var racks = eval.View.Areas.Select(a => new CalibrationMapRack(a.AreaId, eval.RackLabel(a.AreaId),
            Array.AsReadOnly(a.Polygon.Select(v => new CalibrationPoint(v.XM, v.ZM)).ToArray()))).ToArray();
        var strips = new List<CalibrationMapStrip>();
        if (build.Recipe is { } recipe && Year0RackClearance.LayoutFor(recipe) is { } layout)
            for (int i = 0; i < layout.Records.Count; i++)
            {
                var g = layout.Records[i].Geometry;
                double xs = g.Centreline.Min(p => p.X), xe = g.Centreline.Max(p => p.X);
                double zs = g.Centreline.Min(p => p.Z), ze = g.Centreline.Max(p => p.Z);
                bool northSouth = xe - xs < ze - zs;
                strips.Add(northSouth
                    ? new CalibrationMapStrip("Extraction rack " + (i + 1).ToString(CultureInfo.InvariantCulture), xs - g.HalfWidthM, xe + g.HalfWidthM, zs, ze)
                    : new CalibrationMapStrip("Extraction rack " + (i + 1).ToString(CultureInfo.InvariantCulture), xs, xe, zs - g.HalfWidthM, ze + g.HalfWidthM));
            }
        var xsAll = racks.SelectMany(r => r.Polygon).Select(p => p.XM).ToArray();
        var zsAll = racks.SelectMany(r => r.Polygon).Select(p => p.ZM).ToArray();
        return new CalibrationSnapshot(Descriptor.Id, Descriptor.Title, eval.Raw.LivingCount, crop.Count, habitat.Count,
            eval.CropMarks.Count, eval.HabitatMarks.Count, eval.PendingFells.Count,
            xsAll.Length > 0 ? xsAll.Min() : 0, zsAll.Length > 0 ? zsAll.Min() : 0,
            xsAll.Length > 0 ? xsAll.Max() : 0, zsAll.Length > 0 ? zsAll.Max() : 0,
            Array.AsReadOnly(racks), Array.AsReadOnly(strips.ToArray()), Array.AsReadOnly(trees), eval.ExtendStatusText,
            eval.ExtendSourceAreaId, eval.ExtendTargetAreaId);
    }

    // ------------------------------------------------------------------------------------------------ changes

    /// <summary>
    /// Applies one in-memory change through the production commands and reports what entered or left the Crop set, the
    /// Habitat set and the Extend proposal. A refused change throws the engine's own <see cref="P1Refusal"/>; nothing changes.
    /// </summary>
    internal DeltaSummary EvaluateWithDelta(CalibrationMutation mutation)
    {
        ArgumentNullException.ThrowIfNull(mutation);
        var before = Current;
        string action;
        if (mutation.Kind == CalibrationMutationKind.Reset)
        {
            build = Descriptor.Build();
            action = "Reset Stand: every mark cleared and the stand rebuilt from its recipe";
        }
        else
        {
            if (mutation.TreeId is null) throw new P1Refusal("CalibrationTreeRequired", "choose a tree first");
            string id = before.Resolve(mutation.TreeId);
            string area = before.AreaOfTree[id];
            string label = before.Label(id);
            var session = build.Session;
            MultiAreaFence Fence()
            {
                var v = session.ReadView();
                return new MultiAreaFence(v.SessionId, v.Source, v.PlanStateRevision);
            }
            void Run(Func<MultiAreaCommandResult> command)
            {
                var result = command();
                if (result.RefusalCode is not null)
                    throw new P1Refusal(result.RefusalCode, result.RefusalMessage ?? result.RefusalCode);
            }
            switch (mutation.Kind)
            {
                case CalibrationMutationKind.Crop:
                    Run(() => session.MarkCrop(Fence(), area, id));
                    action = "Marked " + label + " as a Crop Tree";
                    break;
                case CalibrationMutationKind.Habitat:
                    Run(() => session.MarkHabitat(Fence(), area, id));
                    action = "Marked " + label + " as a Habitat Tree";
                    break;
                case CalibrationMutationKind.PendingFell:
                    Run(() => session.AddPending(Fence(), area, id, FellReason));
                    action = "Added " + label + " to the Fell plan (pending, not felled)";
                    break;
                case CalibrationMutationKind.Clear:
                    var cleared = new List<string>();
                    if (before.CropMarks.Contains(id)) { Run(() => session.UnmarkCrop(Fence(), area, id)); cleared.Add("Crop mark"); }
                    if (before.HabitatMarks.Contains(id)) { Run(() => session.UnmarkHabitat(Fence(), area, id)); cleared.Add("Habitat mark"); }
                    if (before.View.Pending.Any(o => o.TreeId == id)) { Run(() => session.RemovePending(Fence(), area, id)); cleared.Add("pending Fell"); }
                    if (cleared.Count == 0) throw new P1Refusal("CalibrationNothingToClear", label + " has no mark to clear");
                    action = "Cleared " + string.Join(" and ", cleared) + " on " + label;
                    break;
                default:
                    throw new P1Refusal("CalibrationMutationUnknown", "unknown change");
            }
        }
        Current = Evaluate();
        return Delta(before, Current, action);
    }

    private static DeltaSummary Delta(CalibrationEvaluation before, CalibrationEvaluation after, string action)
    {
        var entries = new List<DeltaEntry>();
        // An entry gives the true reason now; a tree that left also names the route that admitted it before the change.
        void Sets(string set, string kind, IReadOnlyList<string> was, IReadOnlyList<string> now, Func<CalibrationEvaluation, string, string> reason)
        {
            var oldSet = was.ToHashSet(StringComparer.Ordinal);
            var newSet = now.ToHashSet(StringComparer.Ordinal);
            foreach (string id in now.Where(id => !oldSet.Contains(id)))
                entries.Add(new DeltaEntry(set, "entered", id, after.Label(id), reason(after, id)));
            foreach (string id in was.Where(id => !newSet.Contains(id)))
                entries.Add(new DeltaEntry(set, "left", id, before.Label(id),
                    (after.IsLiving(id) ? reason(after, id) : "It is no longer a living tree of this stand.") +
                    " Before the change it was a " + kind + ": " + reason(before, id)));
        }
        Sets("Crop candidates", "Crop candidate", before.CropCandidateIds, after.CropCandidateIds,
            (e, id) => CalibrationExplainer.ExplainCrop(e, id).Reason);
        Sets("Habitat candidates", "Habitat candidate", before.HabitatCandidateIds, after.HabitatCandidateIds,
            (e, id) => CalibrationExplainer.ExplainHabitat(e, id).Reason);

        var oldExtend = ExtendLines(before);
        var newExtend = ExtendLines(after);
        foreach (var (key, line) in newExtend.Where(p => !oldExtend.ContainsKey(p.Key)))
            entries.Add(new DeltaEntry("Extend proposal", "entered", line.TreeId, line.Label, line.Kind + ": " + line.Reason));
        foreach (var (key, line) in oldExtend.Where(p => !newExtend.ContainsKey(p.Key)))
            entries.Add(new DeltaEntry("Extend proposal", "left", line.TreeId, line.Label, line.Kind + ": " +
                (newExtend.Values.FirstOrDefault(l => l.TreeId == line.TreeId) is { } moved
                    ? "now " + moved.Kind + " (" + moved.Reason + ")"
                    : ProtectionNow(after, line.TreeId) is { } protection
                        ? "now " + CalibrationExtendExplainer.ProtectionText(protection) + ", so the proposal may not touch it."
                    : line.Kind == "Crop" && CropMarkTooClose(after, line.TreeId) is { } close
                        ? close
                    : after.Extend is null || after.Extend.Profile is null
                        ? "the Extend preview has no current-year sample treatment now."
                        : "no longer chosen by the Extrapolation engine for this sample.")));

        int cropDelta = entries.Count(e => e.Set == "Crop candidates");
        int habitatDelta = entries.Count(e => e.Set == "Habitat candidates");
        int extendDelta = entries.Count(e => e.Set == "Extend proposal");
        string headline = action + F($". Crop candidates {before.CropCandidateIds.Count} → {after.CropCandidateIds.Count} ({cropDelta} changed), ") +
            F($"Habitat candidates {before.HabitatCandidateIds.Count} → {after.HabitatCandidateIds.Count} ({habitatDelta} changed), ") +
            F($"Extend preview {before.ExtendStatusText} → {after.ExtendStatusText} ({extendDelta} proposal changes).");
        return new DeltaSummary(action, headline, Array.AsReadOnly(entries.ToArray()), before.CropCandidateIds.Count,
            after.CropCandidateIds.Count, before.HabitatCandidateIds.Count, after.HabitatCandidateIds.Count,
            before.ExtendStatusText, after.ExtendStatusText);
    }

    // The Extrapolation engine's own protection reason for a target-rack stem in this read, if any.
    private static Extrapolation.ProtectedReason? ProtectionNow(CalibrationEvaluation eval, string treeId)
    {
        if (eval.ExtendInput is null || eval.ExtendTargetAreaId.Length == 0) return null;
        var stem = eval.ExtendInput.AreaOf(eval.ExtendTargetAreaId).Stems.FirstOrDefault(s => s.TreeId == treeId);
        return stem is null ? null : Extrapolation.ProposalGenerator.ProtectionOf(stem);
    }

    // A retained Crop Tree in the target rack now closer than the proposal's Crop spacing (the engine never proposes a Crop
    // Tree closer than that to an existing one), or null.
    private static string? CropMarkTooClose(CalibrationEvaluation eval, string treeId)
    {
        if (eval.ExtendInput is null || eval.Extend?.Profile is not { } profile) return null;
        var stems = eval.ExtendInput.AreaOf(eval.ExtendTargetAreaId).Stems;
        var stem = stems.FirstOrDefault(s => s.TreeId == treeId);
        if (stem is null) return null;
        double minSpacing = profile.MeanCropSpacingM * Extrapolation.ExtrapolationCalibration.CropSpacingMinimumFactor;
        var mark = stems.Where(s => s.IsCropMark && s.IsStanding && s.TreeId != treeId)
            .Select(s => (s.TreeId, Distance: Extrapolation.RackMeasures.Distance(s, stem))).Where(p => p.Distance < minSpacing)
            .OrderBy(p => p.Distance).ThenBy(p => p.TreeId, StringComparer.Ordinal).FirstOrDefault();
        return mark.TreeId is null ? null
            : F($"now closer than the proposal's {minSpacing:0.0} m Crop spacing to retained Crop Tree {eval.Label(mark.TreeId)} ({mark.Distance:0.0} m away).");
    }

    private static Dictionary<string, ExtendProposalLine> ExtendLines(CalibrationEvaluation eval) =>
        CalibrationExtendExplainer.Explain(eval).Proposals.Where(l => l.Kind != "Skipped")
            .ToDictionary(l => l.Kind + ":" + l.TreeId, StringComparer.Ordinal);

    private static string F(FormattableString text) => text.ToString(CultureInfo.InvariantCulture);
}
