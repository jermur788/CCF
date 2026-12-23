using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.Extrapolation;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Ui;

// Extend Treatment (Sample-Rack Treatment Extrapolation, Part 2 wiring). The player treats one rack by hand (the sample), then
// asks the simulator to carry the same pattern to the other management racks. All forestry decisions are the Part 1 engine's
// (SitkaP1.Core.Extrapolation): comparability, Crop / Habitat Tree choice, competitor removals, the 40% basal-area safeguard.
// This file only reads one committed state, runs the engine, words the result for the player and, on Accept, stages the
// engine's proposal as ordinary Work Plan marks and Pending Fell orders. Nothing here is saved: a preview is an ephemeral read,
// and an accepted proposal is made of the same marks and Pending orders a player can make by hand.
internal sealed partial class PlayerApi
{
    private const int MaxExtendTargets = 16;
    private const int MaxPreviewKeyLength = 128;

    // Properties, not static fields: MultiFenceMembers lives in another part of this partial class, and static field
    // initialisers across partial files have no guaranteed order.
    private static string[] MultiExtendPreviewMembers => MultiFenceMembers.Append("sourceRackId").ToArray();
    private static string[] MultiExtendAcceptMembers => MultiExtendPreviewMembers.Append("previewKey").ToArray();

    private void AddExtendTreatmentRoutes()
    {
        // Read-only: changes nothing (POST only because it carries the caller's fence).
        routes.Add("api/multi/extend-treatment/preview", new("POST", PreviewExtendTreatmentAsync));
        // One atomic command: every proposed mark and Pending Fell order of the preview, or nothing.
        routes.Add("api/multi/extend-treatment/accept", new("POST", context =>
            MultiCommandAsync<MultiExtendRequest>(context, MultiExtendAcceptMembers, AcceptExtendTreatment)));
    }

    // POST api/multi/extend-treatment/preview { fence, sourceRackId, targetRackIds? } — the engine's read-only proposal for
    // the current committed state. 409 with a plain-English refusal when the fence is stale, a rack is unknown or the source
    // rack has no current-year felling (provisional rule I-1). Never changes the session.
    private async Task PreviewExtendTreatmentAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiExtendRequest>(context, MultiExtendPreviewMembers);
        if (request is null) return;
        int status;
        object payload;
        // Every command takes the host lock too, so the fence check and the engine read see the same committed root.
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var view = active.Adapter.Read();
            Notice? refusal = ValidateFenceNotice(request.Fence!, view) ?? ValidateExtendRequest(request);
            MultiExtendPreviewDto? preview = null;
            if (refusal is null)
            {
                try
                {
                    var outcome = RunExtendEngine(active, view, request);
                    if (outcome.Result.Status == ExtrapolationStatus.NoCurrentYearTreatment)
                        refusal = NoSourceTreatmentNotice(view, request.SourceRackId!);
                    else
                        preview = ExtendPreviewDtoOf(view, outcome);
                }
                catch (P1Refusal r)
                {
                    refusal = ExtendRefusalNotice(view, r);
                }
            }
            status = refusal is null ? StatusCodes.Status200OK : StatusCodes.Status409Conflict;
            payload = refusal is null ? preview! : new MultiReadOnlyRefusalPayload(FenceOf(view), refusal);
        }
        await WriteJsonAsync(context, status, payload);
    }

    // POST api/multi/extend-treatment/accept { fence, sourceRackId, targetRackIds?, previewKey } — runs under the host lock
    // (MultiCommandAsync). The engine is run again on the current state; the preview is stale unless the fence still matches
    // AND the fresh proposal has exactly the previewed key. Every step and every felling destination sent with it are then
    // checked before the first change (a refusal there changes nothing, the fence included), and the changes are made with the
    // session's own commands (Crop mark, Habitat mark, Pending Fell). If any command still refuses, the commands already made
    // are undone in reverse order, so the marks, orders and remembered destinations end as they were (the revision may move).
    private static MultiAreaCommandResult AcceptExtendTreatment(MultiSessionState active, MultiExtendRequest request)
    {
        var view = active.Adapter.Read();
        MultiAreaCommandResult Refuse(string code, string message) =>
            new(active.Adapter.Read(), null, null, code, message);

        if (ValidateFenceNotice(request.Fence!, view) is not null)
            return Refuse("ExtendTreatmentPreviewStale", StalePreviewMessage);
        if (ValidateExtendRequest(request) is { } bad) return Refuse(bad.Code, bad.Message);

        ExtendEngineOutcome outcome;
        try
        {
            outcome = RunExtendEngine(active, view, request);
        }
        catch (P1Refusal r)
        {
            var notice = ExtendRefusalNotice(view, r);
            return Refuse(notice.Code, notice.Message);
        }
        if (outcome.Result.Status == ExtrapolationStatus.NoCurrentYearTreatment)
        {
            var notice = NoSourceTreatmentNotice(view, request.SourceRackId!);
            return Refuse(notice.Code, notice.Message);
        }
        if (!string.Equals(PreviewKeyOf(view, outcome), request.PreviewKey, StringComparison.Ordinal))
            return Refuse("ExtendTreatmentPreviewStale", StalePreviewMessage);

        var steps = PlannedSteps(view, outcome);
        if (steps.Count == 0)
            return Refuse("ExtendTreatmentNothingToAdd", "This preview has nothing to add to the Work Plan, so nothing changed.");
        if (steps.Any(step => step.Kind == ExtendStepKind.Fell) && view.Approved is not null)
            return Refuse("ExtendTreatmentPlanApproved",
                "The Work Plan is already approved, so nothing was added. Cancel the approved plan first, then preview again.");
        foreach (var target in outcome.Result.Targets)
        {
            if (target.Proposal is not { } proposal) continue;
            if (proposal.Summary.ProjectedBasalAreaRemovalShare > ExtrapolationCalibration.BasalAreaRemovalCap + 1e-9)
                return Refuse("ExtendTreatmentOverCap", RackLabel(view, proposal.TargetAreaId) +
                    " would lose more than 40% of its basal area this year, so nothing was added.");
        }
        if (FirstConflict(view, steps) is { } conflict)
            return Refuse("ExtendTreatmentPreviewStale", conflict);

        // Review R4-1: every felling destination is checked before the first write, so a refused request changes nothing at
        // all (orders, marks, remembered destinations and the fence, so the preview stays valid). A destination may be sent
        // only in Scenario 2, once per tree (or the same one again), with an exact name, for a tree this proposal fells that
        // the staged extraction rack would take back.
        var session = active.Session;
        // What each tree the staged extraction rack would take back remembers before Accept (known or unknown). Its keys are
        // exactly the trees the Scenario 2 choke point treats as returnable; a rollback puts these entries back, never the
        // destination this request tried.
        var rememberedBefore = session.RememberedReturnableChoices();
        var requested = request.RackDispositions ?? [];
        var confirmed = new Dictionary<(string AreaId, string TreeId), FellingDisposition>();
        foreach (var item in requested)
        {
            if (item is null || string.IsNullOrWhiteSpace(item.AreaId) || string.IsNullOrWhiteSpace(item.TreeId) || item.Disposition is null)
                return Refuse("UnknownTreeId", "Each felling destination needs its rack, tree and destination, so nothing was added.");
            FellingDisposition chosen;
            try { chosen = ExactRackDisposition(item.Disposition)!.Value; }
            catch (P1Refusal refusal) { return Refuse(refusal.Code, refusal.Message + "; nothing was added."); }
            var key = (item.AreaId, item.TreeId);
            if (confirmed.TryGetValue(key, out var earlier) && earlier != chosen)
                return Refuse("RackDispositionConflict", "Two different felling destinations were sent for one tree, so nothing was added.");
            if (!steps.Any(st => st.Kind == ExtendStepKind.Fell && st.AreaId == key.AreaId && st.TreeId == key.TreeId))
                return Refuse("RackOrderNotFromRack", "A felling destination names a tree this proposal does not fell, so nothing was added. Preview again.");
            if (!session.IsWorkingMixedForest)
                return Refuse("ExtractionRackScenarioOnly",
                    "Felling destinations can be sent only for trees going back into a Scenario 2 extraction rack, so nothing was added.");
            if (!rememberedBefore.ContainsKey(key))
                return Refuse("RackOrderNotFromRack",
                    "A felling destination names a tree that is not going back into the staged extraction rack, so nothing was added.");
            confirmed[key] = chosen;
        }

        var done = new List<ExtendStep>();
        MultiAreaCommandResult? last = null;
        try
        {
            foreach (var step in steps)
            {
                var fence = FenceOf(last?.View ?? view);
                last = step.Kind switch
                {
                    ExtendStepKind.Crop => session.MarkCrop(fence, step.AreaId, step.TreeId),
                    ExtendStepKind.Habitat => session.MarkHabitat(fence, step.AreaId, step.TreeId),
                    // Through the Scenario 2 rack-order choke point (the engine's own AddPending on every other woodland).
                    _ => session.AddFellOrder(fence, step.AreaId, step.TreeId, step.Reason!,
                        confirmed.TryGetValue((step.AreaId, step.TreeId), out var chosen) ? chosen : null),
                };
                done.Add(step);
            }
        }
        catch (P1Refusal refusal)
        {
            UndoSteps(session, done, rememberedBefore);
            return Refuse("ExtendTreatmentNotApplied",
                "One proposed change was refused (" + refusal.Message + "), so none of the proposals were added. Preview again.");
        }
        return last!;
    }

    private const string StalePreviewMessage =
        "The woodland changed after this preview (a mark, an order or the year changed), so nothing was added. Choose Preview again.";

    // Undo in reverse order with the session's own inverse commands. Each inverse is the exact opposite of a command that
    // just succeeded under the same host lock, so it cannot be refused; the marks and orders end as they were before Accept.
    // Scenario 2 (review N9, R4-1): a Fell step that put a staged rack's tree back is undone with the engine's own
    // RemovePending, and that tree's remembered destination is then put back exactly as it was before Accept (known or
    // unknown), never the one this Accept tried.
    private static void UndoSteps(MultiAreaContinuation session, List<ExtendStep> done,
        IReadOnlyDictionary<(string AreaId, string TreeId), (string Reason, FellingDisposition Disposition)?> rememberedBefore)
    {
        for (int i = done.Count - 1; i >= 0; i--)
        {
            var step = done[i];
            var fence = FenceOf(session.ReadView());
            switch (step.Kind)
            {
                case ExtendStepKind.Crop: session.UnmarkCrop(fence, step.AreaId, step.TreeId); break;
                case ExtendStepKind.Habitat: session.UnmarkHabitat(fence, step.AreaId, step.TreeId); break;
                default:
                    if (rememberedBefore.TryGetValue((step.AreaId, step.TreeId), out var before))
                    {
                        session.RemovePending(fence, step.AreaId, step.TreeId);
                        session.RestoreRememberedChoice(step.AreaId, step.TreeId, before);
                    }
                    else session.RemoveFellOrder(fence, step.AreaId, step.TreeId);
                    break;
            }
        }
    }

    // The ordered changes Accept makes: per target rack (ordinal), Crop marks, Habitat marks, then Pending Fell orders in the
    // engine's priority order.
    private static List<ExtendStep> PlannedSteps(MultiAreaSessionView view, ExtendEngineOutcome outcome)
    {
        var steps = new List<ExtendStep>();
        string sample = RackLabel(view, outcome.Result.SourceAreaId);
        foreach (var target in outcome.Result.Targets)
        {
            if (target.Proposal is not { } p) continue;
            steps.AddRange(p.CropTrees.Select(c => new ExtendStep(ExtendStepKind.Crop, p.TargetAreaId, c.TreeId, null)));
            steps.AddRange(p.HabitatTrees.Select(h => new ExtendStep(ExtendStepKind.Habitat, p.TargetAreaId, h.TreeId, null)));
            steps.AddRange(p.Removals.Select(r => new ExtendStep(ExtendStepKind.Fell, p.TargetAreaId, r.TreeId,
                r.Kind == RemovalKind.CompetitorRelease
                    ? p.CropTrees.Any(c => c.TreeId == r.ReleasedCropTreeId)
                        ? "Extend Treatment from " + sample + ": competitor removed to release a proposed Crop Tree"
                        : "Extend Treatment from " + sample + ": remove a competitor to release an existing Crop Tree"
                    : "Extend Treatment from " + sample + ": thinning matching the " + sample + " sample")));
        }
        return steps;
    }

    // A last check against the current view before the first change: an accepted proposal never overwrites a player's Crop or
    // Habitat mark and never repeats an existing order. The engine already excludes such stems; this guards the contract.
    private static string? FirstConflict(MultiAreaSessionView view, List<ExtendStep> steps)
    {
        var ordered = view.Pending.Select(o => o.TreeId).Concat(view.Approved?.Orders.Select(o => o.TreeId) ?? Array.Empty<string>())
            .ToHashSet(StringComparer.Ordinal);
        foreach (var step in steps)
        {
            var area = view.Areas.FirstOrDefault(a => string.Equals(a.AreaId, step.AreaId, StringComparison.Ordinal));
            if (area is null) return StalePreviewMessage;
            bool marked = area.CropTreeIds.Contains(step.TreeId, StringComparer.Ordinal) ||
                area.HabitatTreeIds.Contains(step.TreeId, StringComparer.Ordinal);
            if (marked || ordered.Contains(step.TreeId)) return StalePreviewMessage;
        }
        return null;
    }

    private static Notice? ValidateExtendRequest(MultiExtendRequest request)
    {
        static bool BadId(string? id) => string.IsNullOrEmpty(id) || id.Length > MaxIdLength ||
            id.Any(ch => char.IsWhiteSpace(ch) || char.IsControl(ch));
        if (BadId(request.SourceRackId))
            return new Notice("ExtendTreatmentBadRequest", "Choose the sample rack to copy from.");
        if (request.TargetRackIds is { } targets && (targets.Count == 0 || targets.Count > MaxExtendTargets || targets.Any(BadId)))
            return new Notice("ExtendTreatmentBadRequest", "Choose between 1 and " + MaxExtendTargets + " racks to extend the treatment to.");
        if (request.PreviewKey is { } key && (key.Length == 0 || key.Length > MaxPreviewKeyLength))
            return new Notice("ExtendTreatmentBadRequest", "This preview is not readable; choose Preview again.");
        return null;
    }

    private sealed record ExtendEngineOutcome(ExtrapolationInput Input, ExtrapolationResult Result,
        IReadOnlyList<MultiAreaExtractionCorridor> Corridors);

    // One read of the committed state into the engine. The woodland's full authoritative cleared extraction-rack list (the same
    // Core read-out published as stage4.extractionCorridors: N racks give N - 1) is passed to the adapter, so no proposed tree
    // can stand in any extraction rack. Default targets: every other management rack (the session's areas; extraction racks
    // are never areas).
    private static ExtendEngineOutcome RunExtendEngine(MultiSessionState active, MultiAreaSessionView view, MultiExtendRequest request)
    {
        string source = request.SourceRackId!;
        var targets = request.TargetRackIds is { Count: > 0 } chosen
            ? chosen.ToArray()
            : view.Areas.Select(a => a.AreaId).Where(id => !string.Equals(id, source, StringComparison.Ordinal)).ToArray();
        var corridors = ExtractionCorridorReadouts.For(active.Session.GenesisRecipe?.Recipe)
            ?? Array.Empty<MultiAreaExtractionCorridor>();
        var input = ExtrapolationSessionAdapter.FromSession(active.Session, source, targets, extractionCorridors: corridors);
        // The adapter reads under the session's own locks; the host lock held by the caller keeps it on this view's revision.
        if (input.EcologicalYear != view.Source.EcologicalYear)
            throw new P1Refusal("ExtrapolationSourceMoved", "the woodland changed while it was being read");
        return new ExtendEngineOutcome(input, ExtrapolationEngine.Build(input), corridors);
    }

    // A short, stable fingerprint of exactly what Accept would stage: the committed state (session, source token, revision),
    // the sample and target racks, and every proposed tree ID in order. Accept recomputes it and refuses any difference.
    private static string PreviewKeyOf(MultiAreaSessionView view, ExtendEngineOutcome outcome)
    {
        var text = new StringBuilder();
        text.Append(view.SessionId).Append('|').Append(view.PlanStateRevision).Append('|')
            .Append(view.Source.EcologicalYear).Append('|').Append(view.Source.AnnualRevision).Append('|')
            .Append(view.Source.WorkRevision).Append('|').Append(outcome.Result.SourceAreaId);
        foreach (var target in outcome.Result.Targets)
        {
            text.Append('|').Append(target.Comparability.TargetAreaId).Append(':').Append(target.Comparability.Classification);
            if (target.Proposal is not { } p) continue;
            text.Append(":c=").AppendJoin(',', p.CropTrees.Select(c => c.TreeId))
                .Append(":h=").AppendJoin(',', p.HabitatTrees.Select(h => h.TreeId))
                .Append(":r=").AppendJoin(',', p.Removals.Select(r => r.TreeId));
        }
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text.ToString()))).ToLowerInvariant()[..32];
    }

    private static MultiExtendPreviewDto ExtendPreviewDtoOf(MultiAreaSessionView view, ExtendEngineOutcome outcome)
    {
        var result = outcome.Result;
        var profile = result.Profile!;
        var source = new MultiExtendSourceDto(
            result.SourceAreaId,
            RackLabel(view, result.SourceAreaId),
            profile.Window.ToString(),
            profile.Window switch
            {
                SampleTreatmentWindow.BeforeFelling => "read from the trees marked to fell (not felled yet)",
                SampleTreatmentWindow.AfterFelling => "read from the trees already felled this year",
                _ => "read from the trees marked to fell and the trees already felled this year",
            },
            profile.CropTreeCount,
            profile.HabitatTreeCount,
            profile.RemovedStemCount,
            profile.CompetitorRemovalCount,
            profile.GeneralRemovalCount,
            Percent(profile.RemovedBasalAreaShare),
            profile.Tendency switch
            {
                ThinningTendency.Crown => "mostly larger rivals (a crown thinning)",
                ThinningTendency.Below => "mostly smaller trees (a thinning from below)",
                _ => "trees of every size",
            },
            profile.SourceExceededCap);

        var targets = result.Targets.Select(target =>
        {
            var comparability = target.Comparability;
            string areaId = comparability.TargetAreaId;
            var area = view.Areas.First(a => string.Equals(a.AreaId, areaId, StringComparison.Ordinal));
            var living = area.Trees.Where(t => t.IsLiving).Select(t => t.TreeId).ToHashSet(StringComparer.Ordinal);
            int manualCrop = area.CropTreeIds.Count(living.Contains);
            int manualHabitat = area.HabitatTreeIds.Count(living.Contains);
            var p = target.Proposal;
            var protectedByReason = p?.Protected.GroupBy(s => s.Reason).ToDictionary(g => g.Key, g => g.Count())
                ?? new Dictionary<ProtectedReason, int>();
            int Count(params ProtectedReason[] reasons) => reasons.Sum(r => protectedByReason.GetValueOrDefault(r));
            return new MultiExtendTargetDto(
                areaId,
                RackLabel(view, areaId),
                comparability.Classification.ToString(),
                comparability.Classification switch
                {
                    ComparabilityClass.Comparable => "Comparable",
                    ComparabilityClass.PartiallyComparable => "Partly comparable",
                    _ => "Not comparable",
                },
                Array.AsReadOnly(comparability.Warnings.Select(w => PlainFinding(w.Message)).ToArray()),
                Array.AsReadOnly(comparability.Reasons.Select(r => PlainFinding(r.Message)).ToArray()),
                Array.AsReadOnly((p?.CropTrees.Select(c => c.TreeId) ?? Enumerable.Empty<string>()).ToArray()),
                Array.AsReadOnly((p?.HabitatTrees.Select(h => h.TreeId) ?? Enumerable.Empty<string>()).ToArray()),
                Array.AsReadOnly((p?.Removals.Select(r => new MultiExtendRemovalDto(r.TreeId,
                    r.Kind == RemovalKind.CompetitorRelease ? "Competitor" : "Thinning", r.ReleasedCropTreeId)) ??
                    Enumerable.Empty<MultiExtendRemovalDto>()).ToArray()),
                p is null ? null : Percent(p.Summary.ProjectedBasalAreaRemovalShare),
                p is null ? null : Math.Round(p.Summary.ResidualBasalAreaM2PerHa, 1),
                p is null ? null : Math.Round(p.Summary.PreCutBasalAreaM2PerHa, 1),
                p is not null && p.Summary.BasalAreaCapBound,
                manualCrop,
                manualHabitat,
                Count(ProtectedReason.PendingFell, ProtectedReason.ApprovedFell, ProtectedReason.PendingPrune, ProtectedReason.ApprovedPrune),
                Count(ProtectedReason.ExtractionCorridor),
                p?.Summary.SkippedStemCount ?? 0,
                TargetSummary(comparability.Classification, p, outcome.Input.AreaOf(areaId).HasEarlierFell),
                p?.HabitatTrees.ToDictionary(h => h.TreeId, h => h.Reason, StringComparer.Ordinal) ?? new Dictionary<string, string>(),
                p?.Summary.HabitatShortfall ?? 0);
        }).ToArray();

        int crops = targets.Sum(t => t.CropTreeIds.Count), habitat = targets.Sum(t => t.HabitatTreeIds.Count),
            removals = targets.Sum(t => t.Removals.Count);
        return new MultiExtendPreviewDto(
            FenceOf(view),
            PreviewKeyOf(view, outcome),
            result.EcologicalYear,
            source,
            Array.AsReadOnly(targets),
            crops,
            habitat,
            removals,
            outcome.Corridors.Count,
            crops + habitat + removals == 0
                ? "Nothing to add: no rack is comparable enough, or every suitable tree is already marked or ordered."
                : "Nothing is marked or cut until you choose Accept into Work Plan. Accepted fellings stay Pending until you approve and execute them.");
    }

    private static string TargetSummary(ComparabilityClass classification, ExtrapolationProposal? p, bool hasEarlierFell)
    {
        if (classification == ComparabilityClass.NotComparable || p is null) return "No proposal: this rack is too different from the sample.";
        var s = p.Summary;
        if (hasEarlierFell && p.CropTrees.Count == 0 && p.HabitatTrees.Count == 0 && p.Removals.Count == 0)
            return p.Skipped.Count > 0
                ? "No more trees can be felled within this year's thinning limits."
                : "After counting this year's cuts and Fell orders, no more trees fit the sample pattern.";
        return string.Create(CultureInfo.InvariantCulture,
            $"{Plural(s.ProposedCropTreeCount, "Crop Tree", "Crop Trees")}, {Plural(s.ProposedHabitatTreeCount, "Habitat Tree", "Habitat Trees")}, {Plural(s.ProposedRemovalCount, "tree", "trees")} to fell · {Percent(s.ProjectedBasalAreaRemovalShare)} of basal area removed this year, {s.ResidualBasalAreaM2PerHa:0.0} m²/ha left");
    }

    private static string Plural(int n, string one, string many) =>
        n.ToString(CultureInfo.InvariantCulture) + " " + (n == 1 ? one : many);

    private static string Percent(double share) =>
        (share * 100).ToString("0", CultureInfo.InvariantCulture) + "%";

    // "Rack N" in the page's own rack order (store.js rackName), never the engine area ID.
    private static string RackLabel(MultiAreaSessionView view, string areaId)
    {
        for (int i = 0; i < view.Areas.Count; i++)
            if (string.Equals(view.Areas[i].AreaId, areaId, StringComparison.Ordinal)) return "Rack " + (i + 1).ToString(CultureInfo.InvariantCulture);
        return "that rack";
    }

    // The engine's findings are already plain English; species and soil-moisture names are turned into the player's words.
    private static readonly (string Raw, string Plain)[] FindingWords =
    {
        (Phase2Species.SitkaId, "Sitka spruce"), (Phase2Species.OakId, "sessile oak"), (Phase2Species.BeechId, "European beech"),
        ("scots-pine", "Scots pine"), ("downy-birch", "downy birch"), ("common-alder", "common alder"),
        (nameof(SiteMoistureClass.NeutralLegacy), "unclassified"),
        (nameof(SiteMoistureClass.DryFreeDraining), "dry free-draining"),
        (nameof(SiteMoistureClass.FreshMoistMineral), "fresh moist mineral"),
        (nameof(SiteMoistureClass.SeasonallyWetAerated), "seasonally wet"),
        (nameof(SiteMoistureClass.WetMovingAlluvial), "wet alluvial"),
        (nameof(SiteMoistureClass.StagnantPoorBog), "stagnant bog"),
        ("stems/ha", "trees per hectare"),
    };

    private static string PlainFinding(string message)
    {
        foreach (var (raw, plain) in FindingWords) message = message.Replace(raw, plain, StringComparison.Ordinal);
        return message;
    }

    // Provisional rule I-1: only a current-year treatment of the sample rack can be extended.
    private static Notice NoSourceTreatmentNotice(MultiAreaSessionView view, string sourceAreaId)
    {
        string rack = RackLabel(view, sourceAreaId);
        return new Notice("ExtendTreatmentNoSourceTreatment",
            rack + " has no felling this year to copy. Mark trees to fell in " + rack +
            " (or fell them this year), then preview again. Nothing changed.");
    }

    private static Notice ExtendRefusalNotice(MultiAreaSessionView view, P1Refusal refusal) => refusal.Code switch
    {
        "ExtrapolationUnknownArea" => new("ExtendTreatmentUnknownRack", "That rack is not part of this woodland. Nothing changed."),
        "ExtrapolationTargetIsSource" => new("ExtendTreatmentTargetIsSource", "The sample rack cannot also be a target rack. Nothing changed."),
        "ExtrapolationDuplicateTarget" => new("ExtendTreatmentBadRequest", "A target rack was chosen twice. Nothing changed."),
        "ExtrapolationNoTargets" => new("ExtendTreatmentNoTargets", "This woodland has no other rack to extend the treatment to."),
        "ExtrapolationSourceMoved" => new("ExtendTreatmentPreviewStale", StalePreviewMessage),
        _ => new(refusal.Code, "The treatment could not be extended: " + refusal.Message + ". Nothing changed."),
    };

    private enum ExtendStepKind { Crop, Habitat, Fell }

    private sealed record ExtendStep(ExtendStepKind Kind, string AreaId, string TreeId, string? Reason);

    // rackDispositions (optional, Scenario 2, repair round 3): the destination the player confirmed for each staged-rack tree
    // in the proposal whose earlier destination is not known. Applied in the same step that puts the tree back.
    private sealed record MultiExtendRequest(MultiAreaFence? Fence, string? SourceRackId, List<string>? TargetRackIds = null,
        string? PreviewKey = null, List<MultiExtendRackDisposition?>? RackDispositions = null);
    private sealed record MultiExtendRackDisposition(string? AreaId, string? TreeId, string? Disposition);

    private sealed record MultiExtendSourceDto(
        string RackId,
        string RackLabel,
        string Window,
        string WindowText,
        int CropTreeCount,
        int HabitatTreeCount,
        int RemovedTreeCount,
        int CompetitorRemovalCount,
        int ThinningRemovalCount,
        string RemovedBasalAreaPercent,
        string TendencyText,
        bool SampleAboveSafeguard);

    private sealed record MultiExtendRemovalDto(string TreeId, string Kind, string? ReleasesCropTreeId);

    private sealed record MultiExtendTargetDto(
        string RackId,
        string RackLabel,
        string Classification,
        string ClassificationLabel,
        IReadOnlyList<string> Warnings,
        IReadOnlyList<string> Reasons,
        IReadOnlyList<string> CropTreeIds,
        IReadOnlyList<string> HabitatTreeIds,
        IReadOnlyList<MultiExtendRemovalDto> Removals,
        string? ProjectedBasalAreaRemovalPercent,
        double? ResidualBasalAreaM2PerHa,
        double? PreCutBasalAreaM2PerHa,
        bool SafeguardTrimmed,
        int ManualCropMarksKept,
        int ManualHabitatMarksKept,
        int ExistingOrdersKept,
        int ExtractionRackTreesKept,
        int TrimmedRemovalCount,
        string Summary,
        IReadOnlyDictionary<string, string> HabitatReasons,
        int HabitatShortfall);

    private sealed record MultiExtendPreviewDto(
        MultiAreaFence Fence,
        string PreviewKey,
        int Year,
        MultiExtendSourceDto Source,
        IReadOnlyList<MultiExtendTargetDto> Targets,
        int ProposedCropTreeCount,
        int ProposedHabitatTreeCount,
        int ProposedRemovalCount,
        int ExtractionRackCount,
        string Note);
}
