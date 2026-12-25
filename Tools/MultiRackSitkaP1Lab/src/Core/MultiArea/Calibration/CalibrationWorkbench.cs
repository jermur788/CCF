using System.Globalization;

namespace SitkaP1.Core.Calibration;

/// <summary>
/// One isolated calibration stand: its own in-memory <see cref="MultiAreaContinuation"/> built from a
/// <see cref="CalibrationStandDescriptor"/>, never the player's session and never a save. Marks go through the production
/// commands (MarkCrop, MarkHabitat, AddPending and their removals), so the engine's own guards apply. After every change the
/// stand is read again through <see cref="CalibrationEvaluation"/> and the differences are reported as a
/// <see cref="DeltaSummary"/>. Not thread-safe: the caller serialises access.
/// <para>
/// Phase 2: the workbench holds one immutable <see cref="CandidateRuleTuning"/> (the What-If sliders), set only through
/// <see cref="SetTuning"/> by the calibration API. Every read of this stand uses it; while it differs from the live rules,
/// <see cref="LiveRules"/> is a second read of the same marks under the live rules, for the "vs. Live Rules" comparison.
/// </para>
/// </summary>
internal sealed class CalibrationWorkbench
{
    internal const string FellReason = "Calibration Workbench: pending Fell (in-memory test mark)";

    private CalibrationStandBuild build;
    // The session's progress marker at the last read. The game page on this stand changes the session through its own routes,
    // so a different marker means the player marked, planned, felled or moved on in time since then.
    private (int, int, int) readAt;

    private CalibrationWorkbench(CalibrationStandDescriptor descriptor, CandidateRuleTuning? tuning)
    {
        Descriptor = descriptor;
        build = descriptor.Build();
        Tuning = tuning ?? CandidateRuleTuning.Live;
        Current = Evaluate();
        LiveRules = Tuning.IsLive ? null : ReadLiveRules();
    }

    internal CalibrationStandDescriptor Descriptor { get; }
    internal CalibrationEvaluation Current { get; private set; }

    /// <summary>The What-If values every read uses (<see cref="CandidateRuleTuning.Live"/> unless a slider moved).</summary>
    internal CandidateRuleTuning Tuning { get; private set; }

    /// <summary>The same marks read under the live rules while What-If values are active; null otherwise.</summary>
    internal CalibrationEvaluation? LiveRules { get; private set; }

    /// <summary>The isolated session (tests only use it to prove isolation).</summary>
    internal MultiAreaContinuation Session => build.Session;

    /// <summary>The experiment behind this session, for the game page that shows this stand.</summary>
    internal MultiAreaExperiment Experiment => build.Experiment;

    internal static CalibrationWorkbench Load(CalibrationStandDescriptor descriptor, CandidateRuleTuning? tuning = null)
    {
        ArgumentNullException.ThrowIfNull(descriptor);
        return new CalibrationWorkbench(descriptor, tuning);
    }

    // The live rules are read with no tuning at all (exactly the live game's call); What-If values only when a slider moved.
    private CalibrationEvaluation Evaluate()
    {
        readAt = build.Session.ProgressMarker();
        return CalibrationEvaluation.Read(build.Session, build.Recipe, build.ExtractionCorridors, tuning: Tuning.IsLive ? null : Tuning);
    }

    private CalibrationEvaluation ReadLiveRules() =>
        CalibrationEvaluation.Read(build.Session, build.Recipe, build.ExtractionCorridors);

    private void Refresh()
    {
        Current = Evaluate();
        LiveRules = Tuning.IsLive ? null : ReadLiveRules();
    }

    /// <summary>
    /// Replaces the What-If values (validated by <see cref="CalibrationTuningCatalog.FromValues"/>) and re-reads the stand. The
    /// marks are kept. Returns the new comparison with the live rules.
    /// </summary>
    internal RulesComparison SetTuning(CandidateRuleTuning tuning)
    {
        ArgumentNullException.ThrowIfNull(tuning);
        Tuning = tuning.IsLive ? CandidateRuleTuning.Live : tuning;
        Refresh();
        return CompareWithLiveRules();
    }

    /// <summary>
    /// The What-If read against the live-rules read of the same marks. "entered" trees are candidates only under the What-If
    /// values; "left" trees are candidates only under the live rules. Each reason is the explainer's own text for that read.
    /// </summary>
    internal RulesComparison CompareWithLiveRules()
    {
        var moved = CalibrationTuningCatalog.MovedTexts(Tuning);
        if (LiveRules is not { } live)
            return new RulesComparison(false, moved, "Live rules: every What-If slider is at its live value.",
                Current.CropCandidateIds.Count, Current.CropCandidateIds.Count, Current.HabitatCandidateIds.Count,
                Current.HabitatCandidateIds.Count, Array.Empty<DeltaEntry>(), "live rules");
        var whatIf = Current;
        var entries = new List<DeltaEntry>();
        void Sets(string set, string kind, IReadOnlyList<string> tuned, IReadOnlyList<string> liveIds, Func<CalibrationEvaluation, string, string> reason)
        {
            var tunedSet = tuned.ToHashSet(StringComparer.Ordinal);
            var liveSet = liveIds.ToHashSet(StringComparer.Ordinal);
            foreach (string id in tuned.Where(id => !liveSet.Contains(id)))
                entries.Add(new DeltaEntry(set, "entered", id, whatIf.Label(id), reason(whatIf, id) +
                    " Under the live rules it is not a " + kind + ": " + reason(live, id)));
            foreach (string id in liveIds.Where(id => !tunedSet.Contains(id)))
                entries.Add(new DeltaEntry(set, "left", id, whatIf.Label(id), reason(whatIf, id) +
                    " Under the live rules it is a " + kind + ": " + reason(live, id)));
        }
        Sets("Crop candidates", "Crop candidate", whatIf.CropCandidateIds, live.CropCandidateIds,
            (e, id) => CalibrationExplainer.ExplainCrop(e, id).Reason);
        Sets("Habitat candidates", "Habitat candidate", whatIf.HabitatCandidateIds, live.HabitatCandidateIds,
            (e, id) => CalibrationExplainer.ExplainHabitat(e, id).Reason);
        int crop = entries.Count(e => e.Set == "Crop candidates"), habitat = entries.Count(e => e.Set == "Habitat candidates");
        string headline = F($"What-If rules vs live rules at the same marks: Crop candidates {whatIf.CropCandidateIds.Count} vs {live.CropCandidateIds.Count} ") +
            F($"({entries.Count(e => e.Set == "Crop candidates" && e.Change == "entered")} entered, {entries.Count(e => e.Set == "Crop candidates" && e.Change == "left")} left), ") +
            F($"Habitat candidates {whatIf.HabitatCandidateIds.Count} vs {live.HabitatCandidateIds.Count} ") +
            F($"({entries.Count(e => e.Set == "Habitat candidates" && e.Change == "entered")} entered, {entries.Count(e => e.Set == "Habitat candidates" && e.Change == "left")} left).") +
            (crop + habitat == 0 ? " The moved values change no candidate on this stand at these marks." : "");
        int In(string set) => entries.Count(e => e.Set == set && e.Change == "entered");
        int Out(string set) => entries.Count(e => e.Set == set && e.Change == "left");
        string shortText = F($"vs live: Crop {whatIf.CropCandidateIds.Count} vs {live.CropCandidateIds.Count} (+{In("Crop candidates")} −{Out("Crop candidates")}), ") +
            F($"Habitat {whatIf.HabitatCandidateIds.Count} vs {live.HabitatCandidateIds.Count} (+{In("Habitat candidates")} −{Out("Habitat candidates")})");
        return new RulesComparison(true, moved, headline, whatIf.CropCandidateIds.Count, live.CropCandidateIds.Count,
            whatIf.HabitatCandidateIds.Count, live.HabitatCandidateIds.Count, Array.AsReadOnly(entries.ToArray()), shortText);
    }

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
        var eval = CalibrationEvaluation.Read(build.Session, build.Recipe, build.ExtractionCorridors, sourceAreaId, targetAreaId,
            Tuning.IsLive ? null : Tuning);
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
                extend.GetValueOrDefault(row.TreeId), eval.SpeciesOf(row.TreeId), CalibrationEvaluation.SpeciesName(eval.SpeciesOf(row.TreeId)));
        }).ToArray();
        var species = SpeciesCounts();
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
            eval.ExtendSourceAreaId, eval.ExtendTargetAreaId, species, eval.View.Areas.Sum(a => (double)a.AreaHa));
    }

    /// <summary>Living stems per species, most common first (the map legend and the chat context).</summary>
    internal IReadOnlyList<CalibrationSpeciesCount> SpeciesCounts()
    {
        var eval = Current;
        return Array.AsReadOnly(eval.Raw.Trees.GroupBy(row => eval.SpeciesOf(row.TreeId), StringComparer.Ordinal)
            .Select(g => new CalibrationSpeciesCount(g.Key, CalibrationEvaluation.SpeciesName(g.Key), g.Count()))
            .OrderByDescending(g => g.LivingCount).ThenBy(g => g.SpeciesId, StringComparer.Ordinal).ToArray());
    }

    // ------------------------------------------------------------------------------------------------ changes

    /// <summary>
    /// Catches up with what was done on the game page (marks, Fell plan, felling, years) since the last read. Returns what
    /// that changed, or null when nothing did.
    /// </summary>
    internal DeltaSummary? CatchUp()
    {
        if (build.Session.ProgressMarker() == readAt) return null;
        var before = Current;
        Refresh();
        return Delta(before, Current, DescribeSince(before, Current));
    }

    // What was done between two reads, in a few words, from the marks, plan, years and living trees of both.
    private static string DescribeSince(CalibrationEvaluation before, CalibrationEvaluation after)
    {
        var parts = new List<string>();
        void Trees(string one, string many, IEnumerable<string> ids, CalibrationEvaluation named)
        {
            string[] list = ids.Order(StringComparer.Ordinal).ToArray();
            if (list.Length == 1) parts.Add(string.Format(CultureInfo.InvariantCulture, one, named.Label(list[0])));
            else if (list.Length > 1) parts.Add(string.Format(CultureInfo.InvariantCulture, many, list.Length));
        }
        int years = after.View.Source.EcologicalYear - before.View.Source.EcologicalYear;
        var felled = after.View.Areas.SelectMany(a => a.Trees).Where(t => t.Death is { Cause: FellCause.Harvest } && before.IsLiving(t.TreeId))
            .Select(t => t.TreeId).ToHashSet(StringComparer.Ordinal);
        Trees("Felled {0}", "Felled {0} trees", felled, before);
        if (years > 0)
        {
            parts.Add(F($"Moved on {years} {(years == 1 ? "year" : "years")} to Year {after.View.Source.EcologicalYear}"));
            Trees("{0} died naturally", "{0} trees died naturally", before.Living.Keys.Where(id => !after.IsLiving(id) && !felled.Contains(id)), before);
        }
        Trees("Marked {0} as a Crop Tree", "Marked {0} Crop Trees", after.CropMarks.Except(before.CropMarks), after);
        Trees("Marked {0} as a Habitat Tree", "Marked {0} Habitat Trees", after.HabitatMarks.Except(before.HabitatMarks), after);
        Trees("Removed the Crop Tree mark on {0}", "Removed {0} Crop Tree marks", before.CropMarks.Except(after.CropMarks).Where(after.IsLiving), before);
        Trees("Removed the Habitat Tree mark on {0}", "Removed {0} Habitat Tree marks", before.HabitatMarks.Except(after.HabitatMarks).Where(after.IsLiving), before);
        Trees("Added {0} to the Fell plan", "Added {0} trees to the Fell plan", after.PendingFells.Except(before.PendingFells), after);
        Trees("Took {0} out of the Fell plan", "Took {0} trees out of the Fell plan", before.PendingFells.Except(after.PendingFells).Where(after.IsLiving), before);
        return parts.Count > 0 ? string.Join("; ", parts) : "Changed the work plan";
    }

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
        else if (mutation.TreeId is null) throw new P1Refusal("CalibrationTreeRequired", "choose a tree first");
        else
        {
            string id = before.Resolve(mutation.TreeId!);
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
                    // Production keeps Crop and Habitat exclusive: a Crop mark replaces a Habitat mark in the same command.
                    action = "Marked " + label + " as a Crop Tree" + (before.HabitatMarks.Contains(id) && !MarkedHabitat(session, id)
                        ? " (replaced its Habitat Tree mark)" : "");
                    break;
                case CalibrationMutationKind.Habitat:
                    Run(() => session.MarkHabitat(Fence(), area, id));
                    action = "Marked " + label + " as a Habitat Tree" + (before.CropMarks.Contains(id) && !MarkedCrop(session, id)
                        ? " (replaced its Crop Tree mark)" : "");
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
        Refresh();
        return Delta(before, Current, action);
    }

    /// <summary>
    /// Applies several in-memory changes through the same production commands as <see cref="EvaluateWithDelta"/> and reads the
    /// stand once at the end (tests use it to reach heavily marked states quickly). A refused change is skipped and counted;
    /// it changes nothing. Returns the number applied.
    /// </summary>
    internal int ApplyAll(IEnumerable<CalibrationMutation> mutations)
    {
        ArgumentNullException.ThrowIfNull(mutations);
        int applied = 0;
        var session = build.Session;
        foreach (var m in mutations)
        {
            if (m.Kind is CalibrationMutationKind.Reset or CalibrationMutationKind.Clear || m.TreeId is null)
                throw new P1Refusal("CalibrationMutationUnknown", "only Crop, Habitat and Pending Fell marks can be batched");
            var view = session.ReadView();
            var area = view.Areas.FirstOrDefault(a => a.Trees.Any(t => t.IsLiving && t.TreeId == m.TreeId));
            if (area is null) continue;
            var fence = new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision);
            var result = m.Kind switch
            {
                CalibrationMutationKind.Crop => session.MarkCrop(fence, area.AreaId, m.TreeId),
                CalibrationMutationKind.Habitat => session.MarkHabitat(fence, area.AreaId, m.TreeId),
                _ => session.AddPending(fence, area.AreaId, m.TreeId, FellReason),
            };
            if (result.RefusalCode is null) applied++;
        }
        Refresh();
        return applied;
    }

    // The marks as the session holds them right after a command (read from the session, not assumed).
    private static bool MarkedCrop(MultiAreaContinuation session, string id) =>
        session.ReadView().Areas.Any(a => a.CropTreeIds.Contains(id, StringComparer.Ordinal));

    private static bool MarkedHabitat(MultiAreaContinuation session, string id) =>
        session.ReadView().Areas.Any(a => a.HabitatTreeIds.Contains(id, StringComparer.Ordinal));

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
        string rules = after.IsWhatIf ? "What-If rules: " + string.Join("; ", CalibrationTuningCatalog.MovedTexts(after.Tuning)) : "Live rules";
        string headline = (after.IsWhatIf ? "[What-If rules] " : "") + action + F($". Crop candidates {before.CropCandidateIds.Count} → {after.CropCandidateIds.Count} ({cropDelta} changed), ") +
            F($"Habitat candidates {before.HabitatCandidateIds.Count} → {after.HabitatCandidateIds.Count} ({habitatDelta} changed), ") +
            F($"Extend preview {before.ExtendStatusText} → {after.ExtendStatusText} ({extendDelta} proposal changes).");
        return new DeltaSummary(action, headline, Array.AsReadOnly(entries.ToArray()), before.CropCandidateIds.Count,
            after.CropCandidateIds.Count, before.HabitatCandidateIds.Count, after.HabitatCandidateIds.Count,
            before.ExtendStatusText, after.ExtendStatusText, rules);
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
