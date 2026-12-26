using System.Text.Json.Serialization;
using SitkaP1.Core;

namespace SitkaP1.Ui;

// P1-A.2: Explicit opt-in ("replyMode": "delta") trimmed replies for routine tree selection (POST api/multi/competition)
// and routine mark / work-plan edits (crop/mark, crop/unmark, habitat/mark, habitat/unmark, pending/add, pending/remove,
// prune/add, prune/remove, economy/executor, economy/disposition). Callers that omit replyMode or pass "full" keep the
// exact full response, and HTTP 409 refusals always return the exact full refusal payload.
internal sealed partial class PlayerApi
{
    private const string ReplyModeFull = "full";
    private const string ReplyModeDelta = "delta";

    private enum MultiDeltaKind
    {
        None = 0,
        CropMark,
        CropUnmark,
        HabitatMark,
        HabitatUnmark,
        PendingAdd,
        PendingRemove,
        PruneAdd,
        PruneRemove,
        EconomyExecutor,
        EconomyDisposition,
    }

    private sealed record MultiCompetitionTargetRequest(string? AreaId, string? TreeId);

    private readonly record struct MultiDeltaRequestMeta(
        string? ReplyMode,
        MultiCompetitionTargetRequest? CompetitionTarget,
        string? AreaId,
        string? TreeId);

    private sealed record MultiCompetitionDeltaPayload(
        string ReplyMode,
        MultiAreaFence Fence,
        string AreaId,
        PlayerCompetitionReport? Competition,
        Notice? Refusal);

    private sealed record MultiAreaMarkDeltaDto(
        string AreaId,
        IReadOnlyList<string> CropTreeIds,
        IReadOnlyList<string> HabitatTreeIds);

    private sealed record MultiTreePruneDeltaDto(
        string AreaId,
        string TreeId,
        bool PruneEligible,
        string? PruneRefusalCode,
        string? PruneRefusalReason,
        int? NextPruneEligibleYear,
        string? PrunePlanState,
        MultiAreaSpeciesPruneStatus? EcologyPruneStatus);

    private sealed record MultiCommandDeltaPayload(
        string ReplyMode,
        MultiAreaFence Fence,
        int PreviousPlanStateRevision,
        WoodlandStandSummary WoodlandSummary,
        IReadOnlyList<MultiAreaMarkDeltaDto>? AreaMarks,
        IReadOnlyList<MultiAreaWorkOrder>? Pending,
        MultiAreaApprovedPlan? Approved,
        bool PendingChanged,
        IReadOnlyList<MultiAreaPruneOrder>? PendingPrunes,
        bool PrunesChanged,
        IReadOnlyList<MultiTreePruneDeltaDto>? TreePrunes,
        IReadOnlyList<string>? CropCandidateIds,
        IReadOnlyList<string>? HabitatCandidateIds,
        bool CandidatesChanged,
        bool EconomyEnabled,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiEconomySnapshotDto? Economy,
        bool HasUnsavedProgress,
        Notice? Refusal,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiReviewPreviewDto? ReviewPreview = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? CompetitionAreaId = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] PlayerCompetitionReport? Competition = null);

    private static bool IsBoundedDeltaId(string? text) =>
        !string.IsNullOrEmpty(text) && text.Length <= MaxIdLength && !text.Any(ch => char.IsWhiteSpace(ch) || char.IsControl(ch));

    private static bool TryParseDeltaOptions(
        string? replyMode,
        MultiCompetitionTargetRequest? competitionTarget,
        out bool wantsDelta,
        out MultiCompetitionTargetRequest? validCompTarget,
        out string? error)
    {
        wantsDelta = false;
        validCompTarget = null;
        error = null;
        if (replyMode is not null)
        {
            if (string.Equals(replyMode, ReplyModeDelta, StringComparison.Ordinal))
                wantsDelta = true;
            else if (!string.Equals(replyMode, ReplyModeFull, StringComparison.Ordinal))
            {
                error = "replyMode must be 'full' or 'delta'; nothing changed";
                return false;
            }
        }
        if (competitionTarget is not null)
        {
            if (!IsBoundedDeltaId(competitionTarget.AreaId) || !IsBoundedDeltaId(competitionTarget.TreeId))
            {
                error = "competitionTarget requires non-empty areaId and treeId without whitespace; nothing changed";
                return false;
            }
            validCompTarget = competitionTarget;
        }
        return true;
    }

    // Evaluates one tree's Stage 4 + Ecology prune readout directly from ReadStage4View() without rebuilding
    // canopy light or ground cells, then applies the exact N-1 Habitat prune rule from MultiApi.Habitat.cs.
    private static MultiTreePruneDeltaDto? BuildSingleTreePruneDelta(
        MultiSessionState activeState,
        MultiAreaSessionView view,
        MultiAreaStage4View stage4,
        string areaId,
        string treeId)
    {
        int areaIndex = -1;
        for (int i = 0; i < view.Areas.Count; i++)
        {
            if (string.Equals(view.Areas[i].AreaId, areaId, StringComparison.Ordinal))
            {
                areaIndex = i;
                break;
            }
        }
        if (areaIndex < 0 || areaIndex >= stage4.Areas.Count) return null;
        var area = view.Areas[areaIndex];
        var s4Area = stage4.Areas[areaIndex];
        int treeIndex = -1;
        for (int i = 0; i < area.Trees.Count; i++)
        {
            if (string.Equals(area.Trees[i].TreeId, treeId, StringComparison.Ordinal))
            {
                treeIndex = i;
                break;
            }
        }
        if (treeIndex < 0 || treeIndex >= s4Area.Trees.Count) return null;
        var tree = area.Trees[treeIndex];
        var s4Tree = s4Area.Trees[treeIndex];
        var models = activeState.Session.SelectedModels;
        bool hasEcology = models.Species != SpeciesModelVersion.Off;
        string spId = view.TreeSpecies is not null && view.TreeSpecies.TryGetValue(treeId, out var sp)
            ? sp : Phase2Species.SitkaId;
        Phase2Species? broadleaf = Phase2Species.BroadleafOrNull(spId);
        bool isPine = ScotsPineLive.IsPine(spId);
        string? nativeBroadleafId = BirchAlderLive.IsBirchAlder(spId) ? spId : null;
        string? planState = stage4.PendingPrunes.Any(o => string.Equals(o.TreeId, treeId, StringComparison.Ordinal))
            ? "PendingPrune"
            : stage4.ApprovedPrunes.Any(o => string.Equals(o.TreeId, treeId, StringComparison.Ordinal))
                ? "ApprovedPrune"
                : null;
        var status = MultiAreaSpeciesPruneHelper.Evaluate(
            tree,
            new TreePruningState(s4Tree.PruningLifts, s4Tree.CrownBaseHeightM, s4Tree.LastPruningYear),
            stage4.EcologicalYear,
            broadleaf,
            models.IsStage4,
            planState,
            isPine,
            nativeBroadleafId);
        if (tree.IsLiving && IsHabitatIn(area, treeId))
        {
            status = status with
            {
                Eligible = false,
                RefusalCode = HabitatPruneRefusalCode,
                RefusalReason = HabitatPruneRefusalReason,
                NextEligibleYear = null,
            };
        }
        return new MultiTreePruneDeltaDto(
            areaId,
            treeId,
            status.Eligible,
            status.RefusalCode,
            status.RefusalReason,
            status.NextEligibleYear,
            planState,
            hasEcology ? status : null);
    }

    // Caller holds multiHost.SyncLock. Builds the exact command delta for a succeeded routine command (result.RefusalCode is null).
    private static MultiCommandDeltaPayload BuildCommandDeltaLocked(
        MultiSessionState activeState,
        MultiAreaSessionView afterView,
        MultiDeltaKind deltaKind,
        int previousPlanStateRevision,
        string? targetAreaId,
        string? targetTreeId,
        bool wasHabitatBefore,
        MultiCompetitionTargetRequest? competitionTarget)
    {
        var fence = FenceOf(afterView);
        var summary = MultiAreaContinuation.StandSummaryOf(afterView);

        IReadOnlyList<MultiAreaMarkDeltaDto>? areaMarks = null;
        if (deltaKind is MultiDeltaKind.CropMark or MultiDeltaKind.CropUnmark
            or MultiDeltaKind.HabitatMark or MultiDeltaKind.HabitatUnmark)
        {
            var area = afterView.Areas.FirstOrDefault(a => string.Equals(a.AreaId, targetAreaId, StringComparison.Ordinal));
            if (area is not null)
                areaMarks = Array.AsReadOnly(new[] { new MultiAreaMarkDeltaDto(area.AreaId, area.CropTreeIds, area.HabitatTreeIds) });
        }

        bool pendingChanged = deltaKind is MultiDeltaKind.PendingAdd or MultiDeltaKind.PendingRemove;
        IReadOnlyList<MultiAreaWorkOrder>? pending = pendingChanged ? afterView.Pending : null;
        MultiAreaApprovedPlan? approved = pendingChanged ? afterView.Approved : null;

        bool prunesChanged = deltaKind is MultiDeltaKind.PruneAdd or MultiDeltaKind.PruneRemove;
        bool needTreePrune = prunesChanged
            || deltaKind is MultiDeltaKind.HabitatMark or MultiDeltaKind.HabitatUnmark
            || (deltaKind == MultiDeltaKind.CropMark && wasHabitatBefore);
        IReadOnlyList<MultiAreaPruneOrder>? pendingPrunes = null;
        IReadOnlyList<MultiTreePruneDeltaDto>? treePrunes = null;
        if (prunesChanged || needTreePrune)
        {
            var s4View = activeState.Session.ReadStage4View();
            if (prunesChanged) pendingPrunes = s4View.PendingPrunes;
            if (needTreePrune && targetAreaId is not null && targetTreeId is not null)
            {
                var tp = BuildSingleTreePruneDelta(activeState, afterView, s4View, targetAreaId, targetTreeId);
                if (tp is not null) treePrunes = Array.AsReadOnly(new[] { tp });
            }
        }

        bool candidatesChanged = deltaKind is MultiDeltaKind.CropMark or MultiDeltaKind.CropUnmark
            or MultiDeltaKind.HabitatMark or MultiDeltaKind.HabitatUnmark
            or MultiDeltaKind.PendingAdd or MultiDeltaKind.PendingRemove;
        IReadOnlyList<string>? cropCandidateIds = null;
        IReadOnlyList<string>? habitatCandidateIds = null;
        if (candidatesChanged)
        {
            var assessment = CachedDisplayMarteloscope(afterView, activeState);
            cropCandidateIds = Array.AsReadOnly(assessment.CropCandidates.Select(c => c.TreeId).ToArray());
            habitatCandidateIds = Array.AsReadOnly(assessment.HabitatCandidates.Select(c => c.TreeId).ToArray());
        }

        bool economyEnabled = activeState.Session.SelectedModels.IsEconomyEnabled;
        MultiEconomySnapshotDto? economy = TryBuildEconomySnapshot(activeState.Session, afterView);
        bool hasUnsavedProgress = activeState.HasUnsavedProgress;
        MultiReviewPreviewDto? reviewPreview = TryPreviewForView(activeState, afterView);

        string? compAreaId = null;
        PlayerCompetitionReport? compReport = null;
        if (competitionTarget is not null)
        {
            var comp = activeState.Adapter.Competition(fence, competitionTarget.AreaId!, competitionTarget.TreeId!);
            if (comp.RefusalCode is null && comp.Competition is not null)
            {
                compAreaId = comp.AreaId;
                compReport = comp.Competition;
            }
        }

        return new MultiCommandDeltaPayload(
            ReplyModeDelta,
            fence,
            previousPlanStateRevision,
            summary,
            areaMarks,
            pending,
            approved,
            pendingChanged,
            pendingPrunes,
            prunesChanged,
            treePrunes,
            cropCandidateIds,
            habitatCandidateIds,
            candidatesChanged,
            economyEnabled,
            economy,
            hasUnsavedProgress,
            Refusal: null,
            ReviewPreview: reviewPreview,
            CompetitionAreaId: compAreaId,
            Competition: compReport);
    }
}
