using System.Globalization;
using SitkaP1.Core.Extrapolation;

namespace SitkaP1.Core.Calibration;

/// <summary>
/// One read of a calibration stand through the production rules, exactly as the live game reads it:
/// <c>CropCandidateDisplay.Filter(view, MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view)))</c> for the
/// candidates and <c>ExtrapolationSessionAdapter.FromSession</c> + <c>ExtrapolationEngine.Build</c> for the Extend preview.
/// It also keeps the production diagnostics (the Crop spacing selection, the release rivals and the Habitat shortlist inputs)
/// that the explanations read. Nothing here re-implements a rule: the inputs the production rules were given are rebuilt
/// from the assessment and re-run through the same functions, and the results are checked against the production flags.
/// </summary>
internal sealed class CalibrationEvaluation
{
    private readonly Dictionary<string, int> indexOf = new(StringComparer.Ordinal);
    private readonly Dictionary<string, PlayerCompetitionReport> reports = new(StringComparer.Ordinal);
    private readonly Dictionary<string, PlayerSessionView> frames = new(StringComparer.Ordinal);

    private readonly CandidateRuleTuning? tuningOrNull;

    private CalibrationEvaluation(MultiAreaSessionView view, ForestMakerRecipe? recipe, CandidateRuleTuning? tuning)
    {
        View = view;
        Recipe = recipe;
        // The live rules are read with no tuning at all, exactly as the live game calls them.
        tuningOrNull = tuning is null || tuning.IsLive ? null : tuning;
    }

    internal MultiAreaSessionView View { get; }
    internal ForestMakerRecipe? Recipe { get; }

    /// <summary>
    /// The candidate-rule values this read used: <see cref="CandidateRuleTuning.Live"/> unless the What-If sliders moved. The
    /// explanations read every tunable threshold from here, never from the constants, so their text states the active value.
    /// </summary>
    internal CandidateRuleTuning Tuning => tuningOrNull ?? CandidateRuleTuning.Live;

    /// <summary>True when What-If values (not the live rules) produced this read.</summary>
    internal bool IsWhatIf => tuningOrNull is not null;

    /// <summary>The assessment before the display filter (the rows the Habitat shortlist and release-rival rules saw).</summary>
    internal MarteloscopeStandAssessment Raw { get; private set; } = null!;

    /// <summary>The assessment the game shows (the Working Mixed Forest display guide applied; unchanged on other stands).</summary>
    internal MarteloscopeStandAssessment Display { get; private set; } = null!;

    internal CropCandidateSelection CropSelection { get; private set; } = null!;

    /// <summary>Every stem a Stage A pocket kept (production's pockets, as a set for fast lookups).</summary>
    internal HashSet<string> PocketKept { get; private set; } = new(StringComparer.Ordinal);

    /// <summary>Crop spacing input stems, aligned with <see cref="MarteloscopeStandAssessment.Trees"/> of <see cref="Raw"/>.</summary>
    internal CropCandidateStem[] CropStems { get; private set; } = Array.Empty<CropCandidateStem>();

    /// <summary>Habitat shortlist input stems, aligned with <see cref="Raw"/>'s rows.</summary>
    internal HabitatCandidateStem[] HabitatStems { get; private set; } = Array.Empty<HabitatCandidateStem>();

    /// <summary>Row indices the production release-rival rule cleared from the Habitat shortlist.</summary>
    internal HashSet<int> Rivals { get; private set; } = new();

    /// <summary>The production shortlist's decision for each eligible stem, in the order it took them.</summary>
    internal IReadOnlyList<HabitatCandidateDecision> HabitatDecisions { get; private set; } = Array.Empty<HabitatCandidateDecision>();

    /// <summary>The Habitat shortlist re-run from <see cref="HabitatStems"/> (equals the production shortlist).</summary>
    internal HashSet<string> Shortlist { get; private set; } = new(StringComparer.Ordinal);

    internal IReadOnlyDictionary<string, AnnualTree> Living { get; private set; } = null!;
    internal IReadOnlyDictionary<string, string> AreaOfTree { get; private set; } = null!;
    internal HashSet<string> CropMarks { get; } = new(StringComparer.Ordinal);
    internal HashSet<string> HabitatMarks { get; } = new(StringComparer.Ordinal);
    internal HashSet<string> PendingFells { get; } = new(StringComparer.Ordinal);

    internal string ExtendSourceAreaId { get; private set; } = "";
    internal string ExtendTargetAreaId { get; private set; } = "";
    internal ExtrapolationInput? ExtendInput { get; private set; }
    internal ExtrapolationResult? Extend { get; private set; }

    /// <summary>The Extend preview's status in words ("Ready", "No current-year treatment" or "Unavailable: …").</summary>
    internal string ExtendStatusText { get; private set; } = "";

    internal static CalibrationEvaluation Read(MultiAreaContinuation session, ForestMakerRecipe? recipe,
        IReadOnlyList<MultiAreaExtractionCorridor> corridors, string? extendSource = null, string? extendTarget = null,
        CandidateRuleTuning? tuning = null)
    {
        ArgumentNullException.ThrowIfNull(session);
        var view = session.ReadView();
        var eval = new CalibrationEvaluation(view, recipe, tuning);
        eval.ReadCandidates();
        eval.ReadExtend(session, corridors, extendSource, extendTarget);
        return eval;
    }

    private void ReadCandidates()
    {
        var inputs = MultiAreaContinuation.MarteloscopeInputsOf(View);
        var (raw, selection) = MarteloscopeRules.AssessWithCropSelection(inputs, overrides: null, tuning: tuningOrNull);
        Raw = raw;
        Display = CropCandidateDisplay.Filter(View, raw);
        CropSelection = selection;
        PocketKept = selection.Pockets.SelectMany(p => p.KeptIds).ToHashSet(StringComparer.Ordinal);

        var living = new Dictionary<string, AnnualTree>(StringComparer.Ordinal);
        var areaOf = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var area in View.Areas)
        {
            foreach (var tree in area.Trees.Where(t => t.IsLiving))
            {
                living[tree.TreeId] = tree;
                areaOf[tree.TreeId] = area.AreaId;
            }
            CropMarks.UnionWith(area.CropTreeIds);
            HabitatMarks.UnionWith(area.HabitatTreeIds);
        }
        foreach (var input in inputs)
            if (input.FellQueuedTreeIds is not null) PendingFells.UnionWith(input.FellQueuedTreeIds);
        Living = living;
        AreaOfTree = areaOf;

        // The Crop spacing input, field for field as AssessWithCropSelection built it, from the assessment it returned.
        var rows = raw.Trees;
        var baseEligible = selection.BaseEligibleIds.ToHashSet(StringComparer.Ordinal);
        CropStems = new CropCandidateStem[rows.Count];
        for (int i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            var tree = living[row.TreeId];
            indexOf[row.TreeId] = i;
            bool structure = row.Quality == TimberQualityClass.ClassC || DefectNotes.IsHabitatStructure(row.DefectNote);
            CropStems[i] = new CropCandidateStem(row.TreeId, tree.XM, tree.ZM, tree.DbhCm, row.Vigor,
                baseEligible.Contains(row.TreeId), row.IsCropTree, row.Quality, PendingFells.Contains(row.TreeId),
                row.IsHabitatTree || structure, row.AreaId);
        }
        var rerun = CropCandidateSpacing.Select(CropStems, tuningOrNull);
        if (!rerun.CandidateIds.SequenceEqual(selection.CandidateIds, StringComparer.Ordinal))
            throw new InvalidOperationException("calibration drift: the rebuilt Crop spacing input does not reproduce production");

        // The release-rival rule and the Habitat shortlist, called with the inputs AssessWithCropSelection gave them.
        Rivals = MarteloscopeRules.ReleaseRivals(rows.ToArray(), CropStems);
        HabitatStems = new HabitatCandidateStem[rows.Count];
        for (int i = 0; i < rows.Count; i++)
        {
            var row = rows[i];
            var tree = living[row.TreeId];
            HabitatStems[i] = new HabitatCandidateStem(row.TreeId, row.AreaId, tree.XM, tree.ZM, row.DefectNote, row.DbhRank,
                rows.Count, HabitatCandidateSelection.IsBroadleafSpecies(View.TreeSpecies?.GetValueOrDefault(row.TreeId)),
                row.IsHabitatTree, row.IsCropTree, PendingFells.Contains(row.TreeId), Rivals.Contains(i));
        }
        Shortlist = HabitatCandidateSelection.Select(HabitatStems, tuningOrNull).ToHashSet(StringComparer.Ordinal);
        HabitatDecisions = HabitatCandidateSelection.Decide(HabitatStems, tuningOrNull);
        var production = rows.Where(r => r.IsHabitatCandidate && !r.IsHabitatTree).Select(r => r.TreeId);
        if (!Shortlist.SetEquals(production))
            throw new InvalidOperationException("calibration drift: the rebuilt Habitat shortlist input does not reproduce production");
    }

    private void ReadExtend(MultiAreaContinuation session, IReadOnlyList<MultiAreaExtractionCorridor> corridors,
        string? source, string? target)
    {
        ExtendSourceAreaId = source ?? View.Areas[0].AreaId;
        ExtendTargetAreaId = target ?? View.Areas.Select(a => a.AreaId)
            .FirstOrDefault(id => !string.Equals(id, ExtendSourceAreaId, StringComparison.Ordinal)) ?? "";
        if (ExtendTargetAreaId.Length == 0)
        {
            ExtendStatusText = "Unavailable: this stand has only one rack";
            return;
        }
        try
        {
            // The same call the live Extend preview makes (MultiApi.ExtendTreatment.cs RunExtendEngine). It always runs the live
            // rules: the What-If tuning is never passed to the Extrapolation engine.
            ExtendInput = ExtrapolationSessionAdapter.FromSession(session, ExtendSourceAreaId, new[] { ExtendTargetAreaId },
                extractionCorridors: corridors);
            Extend = ExtrapolationEngine.Build(ExtendInput);
            ExtendStatusText = Extend.Status == ExtrapolationStatus.Ready ? "Ready" : "No current-year treatment";
        }
        catch (P1Refusal refusal)
        {
            ExtendStatusText = "Unavailable: " + refusal.Message;
        }
    }

    // ------------------------------------------------------------------------------------------------ lookups

    /// <summary>The species ID of a living tree (a tree missing from the species map is Sitka spruce, as in the engine).</summary>
    internal string SpeciesOf(string treeId) => View.TreeSpecies?.GetValueOrDefault(treeId) ?? Phase2Species.SitkaId;

    /// <summary>The species name shown on the page ("Sitka spruce", "Scots pine", …); an unknown ID is shown as itself.</summary>
    internal static string SpeciesName(string speciesId) => speciesId switch
    {
        Phase2Species.SitkaId => "Sitka spruce",
        Phase2Species.OakId => "Sessile oak",
        Phase2Species.BeechId or "european-beech" => "European beech",
        "scots-pine" => "Scots pine",
        "downy-birch" => "Downy birch",
        "common-alder" => "Common alder",
        _ => speciesId,
    };

    internal bool IsLiving(string treeId) => indexOf.ContainsKey(treeId);

    internal int IndexOf(string treeId) => indexOf.TryGetValue(treeId, out int i) ? i
        : throw new P1Refusal("CalibrationUnknownTree", "no living tree of this stand has the ID " + treeId);

    internal MarteloscopeTreeAssessment RawRow(string treeId) => Raw.Trees[IndexOf(treeId)];

    internal MarteloscopeTreeAssessment DisplayRow(string treeId) => Display.Find(treeId)!;

    internal CropCandidateStem CropStem(string treeId) => CropStems[IndexOf(treeId)];

    internal HabitatCandidateStem HabitatStem(string treeId) => HabitatStems[IndexOf(treeId)];

    /// <summary>The page's short label: "R" + rack number (area order) + "-" + the trailing number of the ID.</summary>
    internal string Label(string treeId)
    {
        int rack = -1, best = 0;
        for (int i = 0; i < View.Areas.Count; i++)
        {
            string prefix = View.Areas[i].AreaId + "-";
            if (treeId.StartsWith(prefix, StringComparison.Ordinal) && prefix.Length > best) { rack = i; best = prefix.Length; }
        }
        if (rack < 0 && AreaOfTree.TryGetValue(treeId, out var area))
            rack = View.Areas.Select(a => a.AreaId).ToList().IndexOf(area);
        int end = treeId.Length;
        while (end > 0 && !char.IsDigit(treeId[end - 1])) end--;
        int start = end;
        while (start > 0 && char.IsDigit(treeId[start - 1])) start--;
        string number = start < end ? int.Parse(treeId[start..end], CultureInfo.InvariantCulture).ToString(CultureInfo.InvariantCulture) : "?";
        string rackText = rack >= 0 ? (rack + 1).ToString(CultureInfo.InvariantCulture) : "?";
        return "R" + rackText + "-" + (treeId.StartsWith("PL-", StringComparison.Ordinal) ? "P" : "") + number;
    }

    /// <summary>"Rack 1", "Rack 2", … in area order.</summary>
    internal string RackLabel(string areaId)
    {
        for (int i = 0; i < View.Areas.Count; i++)
            if (string.Equals(View.Areas[i].AreaId, areaId, StringComparison.Ordinal))
                return "Rack " + (i + 1).ToString(CultureInfo.InvariantCulture);
        return areaId;
    }

    /// <summary>Resolves an exact engine ID or a short label ("R1-78", any case) to a living tree's engine ID.</summary>
    internal string Resolve(string idOrLabel)
    {
        string text = (idOrLabel ?? "").Trim();
        if (indexOf.ContainsKey(text)) return text;
        var match = Raw.Trees.Select(r => r.TreeId)
            .FirstOrDefault(id => string.Equals(Label(id), text, StringComparison.OrdinalIgnoreCase));
        return match ?? throw new P1Refusal("CalibrationUnknownTree", "no living tree of this stand is called " + text);
    }

    /// <summary>Horizontal distance between two living stems, metres (display only).</summary>
    internal double Distance(string a, string b)
    {
        var ta = Living[a];
        var tb = Living[b];
        double dx = ta.XM - tb.XM, dz = ta.ZM - tb.ZM;
        return Math.Sqrt(dx * dx + dz * dz);
    }

    /// <summary>The inspector's Hegyi report for one living tree in its own rack (the frame Quick-Mark also uses).</summary>
    internal PlayerCompetitionReport Competition(string treeId)
    {
        if (reports.TryGetValue(treeId, out var cached)) return cached;
        string areaId = AreaOfTree[treeId];
        if (!frames.TryGetValue(areaId, out var frame))
        {
            frame = MultiAreaProjection.Of(View, View.Areas.First(a => a.AreaId == areaId));
            frames[areaId] = frame;
        }
        var report = PlayerCompetitionDiagnostics.Measure(frame, treeId);
        reports[treeId] = report;
        return report;
    }

    /// <summary>The Crop candidate IDs the game shows (ordinal).</summary>
    internal IReadOnlyList<string> CropCandidateIds =>
        Display.Trees.Where(r => r.IsCropCandidate).Select(r => r.TreeId).ToArray();

    /// <summary>The Habitat candidate IDs the game shows (ordinal).</summary>
    internal IReadOnlyList<string> HabitatCandidateIds =>
        Display.Trees.Where(r => r.IsHabitatCandidate).Select(r => r.TreeId).ToArray();

    /// <summary>The proposal for the target rack, or null.</summary>
    internal ExtrapolationProposal? ExtendProposal =>
        Extend?.Targets.FirstOrDefault(t => t.Comparability.TargetAreaId == ExtendTargetAreaId)?.Proposal;

    /// <summary>Every tree in the Extend proposal, keyed "crop"/"habitat"/"removal".</summary>
    internal IReadOnlyDictionary<string, string> ExtendProposalKinds()
    {
        var kinds = new Dictionary<string, string>(StringComparer.Ordinal);
        if (ExtendProposal is not { } p) return kinds;
        foreach (var c in p.CropTrees) kinds[c.TreeId] = "crop";
        foreach (var h in p.HabitatTrees) kinds[h.TreeId] = "habitat";
        foreach (var r in p.Removals) kinds[r.TreeId] = "removal";
        return kinds;
    }
}
