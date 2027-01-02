using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // ---- Phase 1 Step 2: Time Pacing, Decision -> Outcome History, and Woodland Structure -------------------------------

    // Read-only deterministic preview of the next suggested management review year. Zero mutation.
    private async Task PreviewMultiReviewAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiFenceRequest>(context, MultiFenceMembers);
        if (request is null) return;
        int status;
        MultiPreviewReviewPayload payload;
        MultiViewBudgetLimit budget;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            try
            {
                var preview = active.Session.PreviewNextReviewYear(request.Fence!);
                var view = active.Adapter.Read();
                var fence = FenceOf(view);
                var boundedView = BoundSessionViewForAux(view, active);
                bool isOverdue = string.Equals(preview.Label, MultiAreaTimePacingConstants.OverdueReviewPeriodLabel, StringComparison.Ordinal);
                status = StatusCodes.Status200OK;
                payload = new MultiPreviewReviewPayload(
                    preview.CurrentYear, preview.Eligible, preview.SuggestedTargetYear, preview.SuggestedGapYears,
                    preview.AnchorFellYear, preview.IsObservationPeriod, isOverdue, preview.MaxTicksPerPress, preview.StopReason,
                    preview.CalibrationNote, preview.Label, fence, boundedView, Refusal: null);
                budget = ActiveStandBudget(view.Areas.Count, active.Session.GenesisStemCount);
            }
            catch (P1Refusal refusal)
            {
                active.InvalidateAssessmentCache();
                var view = active.Adapter.Read();
                status = StatusCodes.Status409Conflict;
                payload = new MultiPreviewReviewPayload(
                    null, null, null, null, null, null, null, null, null, null, null,
                    FenceOf(view), BoundSessionViewForAux(view, active), new Notice(refusal.Code, refusal.Message));
                budget = ActiveStandBudget(view.Areas.Count, active.Session.GenesisStemCount);
            }
        }
        await WriteBoundedJsonAsync(context, status, payload, budget);
    }

    // Bounded multi-year advance (1..5 years per press) calling Core's AdvanceYears(fence, targetYear, ct), or — when the
    // optional "cycles" member is present — the separate multi-cycle skip AdvanceCycles(fence, cycles, ct) (2 or 3 cycles).
    // NEVER passes consentToCancelWork = true and never cancels open work.
    private async Task SkipMultiYearsAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiSkipRequest>(context, MultiSkipMembers);
        if (request is null) return;
        AdvanceYearsResult? result = null;
        Notice? refusalNotice = null;
        MultiAreaCompositeUiSnapshot snapshot;
        MultiSessionState active;
        int totalRecordedYears;
        bool economyEnabled;
        MultiEconomySnapshotDto? economy;
        int genesisStems;
        bool hasUnsavedProgress;
        Core.WoodlandImport.Inspection.BuiltInWoodlandEntry? inspectionBlock;
        lock (multiHost.SyncLock)
        {
            active = multiHost.Current;
            // Commit-time survey check: the body is already read, and nothing runs between this check and the skip.
            inspectionBlock = InspectionBlockerLocked();
            if (inspectionBlock is null)
            {
                try
                {
                    int currentYear = request.Fence!.Source.EcologicalYear;
                    int targetYear = request.TargetYear!.Value;
                    if (request.Cycles.ValueKind == JsonValueKind.Undefined)
                    {
                        if ((long)targetYear - currentYear > MultiAreaTimePacingConstants.MaxTicksPerPress)
                            refusalNotice = ValidateFenceNotice(request.Fence, active.Adapter.Read())
                                ?? new Notice(nameof(TimePacingStopReason.InvalidTargetYear),
                                    $"Skip to Review can advance at most {MultiAreaTimePacingConstants.MaxTicksPerPress} years in one press.");
                        else
                            result = active.Session.AdvanceYears(request.Fence, targetYear, context.RequestAborted);
                    }
                    else if (request.Cycles.ValueKind != JsonValueKind.Number || !request.Cycles.TryGetInt32(out int cycles)
                        || cycles < MultiAreaTimePacingConstants.MinCyclesPerSkip || cycles > MultiAreaTimePacingConstants.MaxCyclesPerSkip)
                    {
                        refusalNotice = new Notice(nameof(TimePacingStopReason.InvalidTargetYear),
                            $"Choose {MultiAreaTimePacingConstants.MinCyclesPerSkip} or {MultiAreaTimePacingConstants.MaxCyclesPerSkip} cycles for a multi-cycle skip.");
                    }
                    else
                    {
                        // The confirmed target must be the year the player was shown. The fence carries the year the page
                        // read, and a stale fence is refused by Core, so a mismatch here means nothing is stepped.
                        long expectedTarget = currentYear + (long)cycles * MultiAreaTimePacingConstants.SuggestedGapYears;
                        if (targetYear != expectedTarget)
                            refusalNotice = new Notice(nameof(TimePacingStopReason.InvalidTargetYear),
                                "the confirmed target year does not match the chosen number of cycles from the current year");
                        else
                            result = active.Session.AdvanceCycles(request.Fence, cycles, context.RequestAborted);
                    }
                }
                catch (P1Refusal refusal)
                {
                    refusalNotice = new Notice(refusal.Code, refusal.Message);
                }
            }
            if (refusalNotice is not null || (result is not null && result.IsRefusal))
                active.InvalidateAssessmentCache();
            snapshot = active.Adapter.ReadCompositeUiSnapshot();
            totalRecordedYears = active.Session.ReadHistoryIndex(pageSize: 1).TotalRecordedYears;
            economyEnabled = active.Session.SelectedModels.IsEconomyEnabled;
            economy = TryBuildEconomySnapshot(active.Session, snapshot.View);
            genesisStems = active.Session.GenesisStemCount;
            // Playtest repair 2026-12-18 (B1): a skip changes the woodland, so its reply carries the unsaved-work flag too;
            // without it the page kept the value from before the skip and Quit closed without asking.
            hasUnsavedProgress = active.HasUnsavedProgress;
        }
        if (inspectionBlock is not null)
        {
            await WriteInspectionCommitRefusalAsync(context, inspectionBlock);
            return;
        }

        var budget = ActiveStandBudget(snapshot.View.Areas.Count, genesisStems);
        if (refusalNotice is not null)
        {
            bool invalidTarget = refusalNotice.Code == nameof(TimePacingStopReason.InvalidTargetYear);
            var refusalBounded = SerializeBoundedMultiView(snapshot, totalRecordedYears, reviewPreview: null, out byte[] refusalBytes,
                economyEnabled, economy, budget,
                envelopeSerializer: frame => JsonSerializer.SerializeToUtf8Bytes(new MultiSkipPayload(
                    null, null, request.TargetYear, Array.Empty<MultiSkipStepDto>(), false,
                    invalidTarget ? TimePacingStopReason.InvalidTargetYear : null, invalidTarget ? refusalNotice.Message : null,
                    null, null, null,
                    frame.View, frame.Scenes, frame.Stage4, frame.Ecology,
                    refusalNotice, frame.HistoryTruncated, totalRecordedYears,
                    frame.ProjectionCompacted, frame.Stage4Compacted, frame.PayloadBudgetExceeded, economyEnabled, economy,
                    frame.PruneLogTruncated, hasUnsavedProgress), ResponseJson),
                sessionState: active);
            await WriteBoundedBytesAsync(context, StatusCodes.Status409Conflict, refusalBytes, budget, refusalBounded.PayloadBudgetExceeded);
            return;
        }

        var completed = result!.CompletedYears
            .Select(step => new MultiSkipStepDto(step.YearBefore, step.YearAfter, step.YearRecord))
            .ToArray();

        bool isRefusal = result.IsRefusal;
        Notice? notice = isRefusal
            ? new Notice(result.StopReason.ToString(), result.StopDetail ?? DefaultSkipRefusalMessage(result.StopReason))
            : null;
        int status = isRefusal ? StatusCodes.Status409Conflict : StatusCodes.Status200OK;

        var completedReadOnly = Array.AsReadOnly(completed);
        var bounded = SerializeBoundedMultiView(snapshot, totalRecordedYears, reviewPreview: null, out byte[] rawBytes,
            economyEnabled, economy, budget,
            envelopeSerializer: frame => JsonSerializer.SerializeToUtf8Bytes(new MultiSkipPayload(
                result.StartYear, result.DestinationYear, result.RequestedTargetYear,
                completedReadOnly, result.ReachedTarget, result.StopReason, result.StopDetail,
                result.IsObservationPeriod, result.AnchorFellYear, result.CalibrationNote,
                frame.View, frame.Scenes, frame.Stage4, frame.Ecology,
                notice, frame.HistoryTruncated, totalRecordedYears,
                frame.ProjectionCompacted, frame.Stage4Compacted, frame.PayloadBudgetExceeded, economyEnabled, economy,
                frame.PruneLogTruncated, hasUnsavedProgress), ResponseJson),
            sessionState: active);
        await WriteBoundedBytesAsync(context, status, rawBytes, budget, bounded.PayloadBudgetExceeded);
    }

    // Read-only newest-first paged index of recorded years. Clamps pageSize to 1..50 (default 10). 400 on invalid query params.
    private Task ReadMultiHistoryIndexAsync(HttpContext context)
    {
        int pageSize = DefaultHistoryPageSize;
        int? beforeYear = null;
        foreach (var (key, values) in context.Request.Query)
        {
            if (values.Count != 1)
                return WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                    FormattableString.Invariant($"duplicate query parameter '{key}'; nothing changed"));
            string raw = values[0] ?? "";
            if (string.Equals(key, "pageSize", StringComparison.Ordinal))
            {
                if (!TryParseExactInt(raw, allowNegative: true, out int parsed))
                    return WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                        "pageSize must be a base-10 integer; nothing changed");
                pageSize = Math.Clamp(parsed, MinHistoryPageSize, MaxHistoryPageSize);
            }
            else if (string.Equals(key, "beforeYear", StringComparison.Ordinal))
            {
                if (!TryParseExactInt(raw, allowNegative: false, out int parsed))
                    return WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                        "beforeYear must be a non-negative integer; nothing changed");
                beforeYear = parsed;
            }
            else
            {
                return WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                    FormattableString.Invariant($"unknown query parameter '{key}'; nothing changed"));
            }
        }
        var page = multiHost.Current.Session.ReadHistoryIndex(pageSize, beforeYear);
        return WriteJsonAsync(context, StatusCodes.Status200OK, page);
    }

    private static Notice? ValidateFenceNotice(MultiAreaFence fence, MultiAreaSessionView currentView) =>
        !string.Equals(fence.SessionId, currentView.SessionId, StringComparison.Ordinal)
            ? new Notice("PlayerSessionMismatch", "this request does not belong to the current multi-area session")
            : fence.Source != currentView.Source
                ? new Notice("PlayerSourceStale",
                    "the source, year or a revision changed since this view was read; nothing changed, re-read the current view")
                : fence.PlanStateRevision != currentView.PlanStateRevision
                    ? new Notice("PlayerPlanStateStale",
                        "the Work Plan changed since this view was read; nothing changed, re-read the current view")
                    : null;

    // Read-only full Decision -> Outcome detail for WorkYear = year and ObservedYear = year + 1.
    // Validates the caller's fence read-only against the current view before querying ReadHistoryYear(year).
    //
    // The fence check and the history read are ONE host-lock acquisition. Core locks its own session object separately for
    // Adapter.Read() and for ReadHistoryYear(), so each is atomic but a pair of them is not. Every route that can replace the
    // woodland (Save v2 Restore, which swaps the root of this very session object and mints a new session ID; a Save v3 or
    // new-woodland swap; Execute, Advance and skip) also runs under multiHost.SyncLock. Holding it here means a 200 carries
    // history of exactly the root the fence was checked against (a later reader, such as the Chapter 2 tutorial, credits the
    // response to that fence without any further check). Only the immutable result is serialised after the lock is released.
    private async Task ReadMultiHistoryYearAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiHistoryYearRequest>(context, MultiHistoryYearMembers);
        if (request is null) return;

        int status;
        MultiViewBudgetLimit budget;
        MultiAreaSessionView? refusalView = null; // the view the 409 body reports
        Notice? refusalNotice = null;
        HistoryYearDetail? detail = null;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var currentView = active.Adapter.Read();
            budget = ActiveStandBudget(currentView.Areas.Count, active.Session.GenesisStemCount);
            int year = request.Year!.Value;
            Notice? fenceRefusal = ValidateFenceNotice(request.Fence!, currentView);
            status = StatusCodes.Status409Conflict;
            refusalView = currentView;
            if (fenceRefusal is not null)
            {
                refusalNotice = fenceRefusal;
            }
            else if (year < 0)
            {
                refusalNotice = new Notice("HistoryYearInvalid", "history year must be non-negative");
            }
            else if (year > currentView.Source.EcologicalYear)
            {
                refusalNotice = new Notice("HistoryYearNotRecorded",
                    FormattableString.Invariant($"year {year} exceeds the current ecological year ({currentView.Source.EcologicalYear}) and has no recorded data"));
            }
            else
            {
                try
                {
                    var read = active.Session.ReadHistoryYear(year);
                    if (!read.HasRecordedData)
                    {
                        refusalNotice = new Notice("HistoryYearNotRecorded",
                            FormattableString.Invariant($"year {year} has no recorded work or annual outcome in this session"));
                    }
                    else
                    {
                        status = StatusCodes.Status200OK;
                        refusalView = null;
                        detail = read;
                    }
                }
                catch (P1Refusal refusal)
                {
                    refusalView = active.Adapter.Read();
                    refusalNotice = new Notice(refusal.Code, refusal.Message);
                }
            }
        }

        if (detail is not null)
        {
            await WriteBoundedJsonAsync(context, status, detail, budget);
            return;
        }
        await WriteBoundedJsonAsync(context, status,
            new MultiHistoryYearRefusalPayload(FenceOf(refusalView!), BoundSessionViewForAux(refusalView!), refusalNotice!), budget);
    }

    // Read-only per-year Economy financial history (POST api/multi/economy/history/year).
    // Returns NOT RECORDED with null cents when Off; recorded financial ledger rows when On.
    private async Task ReadMultiEconomyHistoryYearAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiHistoryYearRequest>(context, MultiHistoryYearMembers);
        if (request is null) return;
        int status;
        object payload;
        MultiViewBudgetLimit budget;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var currentView = active.Adapter.Read();
            budget = ActiveStandBudget(currentView.Areas.Count, active.Session.GenesisStemCount);
            Notice? fenceRefusal = ValidateFenceNotice(request.Fence!, currentView);
            if (fenceRefusal is not null)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiHistoryYearRefusalPayload(FenceOf(currentView), BoundSessionViewForAux(currentView), fenceRefusal);
            }
            else if (request.Year!.Value < 0)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiHistoryYearRefusalPayload(FenceOf(currentView), BoundSessionViewForAux(currentView),
                    new Notice("HistoryYearInvalid", "history year must be non-negative"));
            }
            else if (request.Year!.Value > currentView.Source.EcologicalYear)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiHistoryYearRefusalPayload(FenceOf(currentView), BoundSessionViewForAux(currentView),
                    new Notice("HistoryYearNotRecorded",
                        FormattableString.Invariant($"year {request.Year.Value} exceeds the current ecological year ({currentView.Source.EcologicalYear}) and has no recorded data")));
            }
            else
            {
                try
                {
                    var econHistory = active.Session.ReadEconomyHistoryYear(request.Year.Value);
                    var options = active.Session.SelectedModels.IsEconomyEnabled ? active.Session.ReadEconomyView().Options : null;
                    status = StatusCodes.Status200OK;
                    payload = ProjectEconomyHistoryYear(econHistory, options);
                }
                catch (P1Refusal refusal)
                {
                    var fresh = active.Adapter.Read();
                    status = StatusCodes.Status409Conflict;
                    payload = new MultiHistoryYearRefusalPayload(FenceOf(fresh), BoundSessionViewForAux(fresh),
                        new Notice(refusal.Code, refusal.Message));
                }
            }
        }
        await WriteBoundedJsonAsync(context, status, payload, budget);
    }

    // Read-only nearest-neighbour spatial woodland structure descriptors (M_i, T_i) over the current committed root.
    private Task ReadMultiStructureAsync(HttpContext context)
    {
        if (context.Request.Query.Count > 0)
            return WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                "structure does not accept query parameters; nothing changed");
        var summary = multiHost.Current.Session.ComputeStructure();
        return WriteJsonAsync(context, StatusCodes.Status200OK, new MultiStructurePayload(
            summary.MeanMingling, summary.MeanDiameterDifferentiation, summary.FocalLivingTreeCount,
            summary.ValidDiameterFocalCount, summary.EffectiveNeighbourCount, summary.MaxNeighbourCountK,
            summary.Areas, summary.ProvenanceLabel, summary.ProvenanceLabel, summary.HonestyLabel));
    }

    // ---- CCF-2D-UI-REDESIGN (spec multi-2d-ui-redesign-v1) read-only presentation projections ---------------------------

    private const int DefaultTimelineMaxYears = 120;
    private const int MaxTimelineMaxYears = 200;

    // R3: read-only projected whole-woodland basal area before -> after the exact Fell set of the current plan (the approved
    // plan when one exists, otherwise the pending Fell orders). It only calls the existing pure summary helpers on the
    // committed roster and on the same roster without those trees: no execution, work event, time advance or RNG.
    private async Task ReadMultiPlanProjectionAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiFenceRequest>(context, MultiFenceMembers);
        if (request is null) return;
        int status;
        object payload;
        lock (multiHost.SyncLock)
        {
            var view = multiHost.Current.Adapter.Read();
            Notice? refusal = ValidateFenceNotice(request.Fence!, view);
            if (refusal is not null)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiReadOnlyRefusalPayload(FenceOf(view), refusal);
            }
            else
            {
                status = StatusCodes.Status200OK;
                payload = BuildPlanProjection(view);
            }
        }
        await WriteJsonAsync(context, status, payload);
    }

    private static MultiPlanProjectionPayload BuildPlanProjection(MultiAreaSessionView view)
    {
        bool approved = view.Approved is not null;
        var orders = approved ? view.Approved!.Orders : view.Pending;
        var felled = new HashSet<(string AreaId, string TreeId)>();
        foreach (var order in orders)
            if (order.Action == WorkAction.Fell) felled.Add((order.AreaId, order.TreeId));

        var before = new (IEnumerable<AnnualTree> Trees, float AreaHa, int CropTreeCount)[view.Areas.Count];
        var after = new (IEnumerable<AnnualTree> Trees, float AreaHa, int CropTreeCount)[view.Areas.Count];
        var areas = new MultiPlanProjectionAreaDto[view.Areas.Count];
        for (int i = 0; i < view.Areas.Count; i++)
        {
            var area = view.Areas[i];
            var retained = area.Trees.Where(tree => !felled.Contains((area.AreaId, tree.TreeId))).ToArray();
            before[i] = (area.Trees, area.AreaHa, area.CropTreeIds.Count);
            after[i] = (retained, area.AreaHa, area.CropTreeIds.Count);
            var standBefore = WorkRules.Summarize(area.Trees, area.AreaHa);
            var standAfter = WorkRules.Summarize(retained, area.AreaHa);
            areas[i] = new MultiPlanProjectionAreaDto(area.AreaId, felled.Count(key => key.AreaId == area.AreaId),
                standBefore.LivingCount, standAfter.LivingCount, standBefore.BasalAreaM2PerHa, standAfter.BasalAreaM2PerHa);
        }
        var wholeBefore = WoodlandStandSummaries.Compute(before);
        var wholeAfter = WoodlandStandSummaries.Compute(after);
        return new MultiPlanProjectionPayload(
            view.SessionId, view.PlanStateRevision, view.Source,
            FellSet: felled.Count == 0 ? "None" : approved ? "Approved" : "Pending",
            FellCount: felled.Count,
            Before: new MultiPlanProjectionStandDto(wholeBefore.LivingCount, wholeBefore.AreaHa, wholeBefore.BasalAreaM2PerHa),
            After: new MultiPlanProjectionStandDto(wholeAfter.LivingCount, wholeAfter.AreaHa, wholeAfter.BasalAreaM2PerHa),
            Areas: Array.AsReadOnly(areas),
            Provenance: HistoryProvenanceCatalog.LabelOf(HistoryProvenance.Derived),
            Note: "Projection only: living-tree basal area over the whole woodland area, with and without the planned Fell set. " +
                "Nothing is executed and no year passes.");
    }

    // R8/R9: one bounded, read-only chart series over the recorded years, taken from ONE committed snapshot (the caller's
    // fence is checked and every read happens under the session lock). Whole-woodland figures are display aggregates of the
    // recorded per-rack values: area-weighted basal area and the pooled quadratic mean DBH (sqrt of the stem-weighted mean of
    // squared per-rack QMD). Anything the engine did not record is null with a NOT RECORDED provenance label.
    private async Task ReadMultiHistoryTimelineAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiTimelineRequest>(context, MultiFenceMembers);
        if (request is null) return;
        if ((request.StartYear is int s && s < 0) || (request.MaxYears is int m && m < 1))
        {
            await WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                "startYear must be non-negative and maxYears at least 1; nothing changed");
            return;
        }
        int status;
        object payload;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var view = active.Adapter.Read();
            Notice? refusal = ValidateFenceNotice(request.Fence!, view);
            if (refusal is not null)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiReadOnlyRefusalPayload(FenceOf(view), refusal);
            }
            else
            {
                status = StatusCodes.Status200OK;
                payload = BuildTimeline(active, view, request.StartYear ?? 0,
                    Math.Min(request.MaxYears ?? DefaultTimelineMaxYears, MaxTimelineMaxYears));
            }
        }
        await WriteJsonAsync(context, status, payload);
    }

    private static MultiTimelinePayload BuildTimeline(MultiSessionState active, MultiAreaSessionView view, int startYear, int maxYears)
    {
        string recorded = HistoryProvenanceCatalog.LabelOf(HistoryProvenance.Recorded);
        string current = HistoryProvenanceCatalog.LabelOf(HistoryProvenance.Current);
        string notRecorded = HistoryProvenanceCatalog.LabelOf(HistoryProvenance.NotRecorded);
        int currentYear = view.Source.EcologicalYear;
        int first = Math.Min(startYear, currentYear);
        int last = Math.Min(currentYear, first + maxYears - 1);
        var areaHa = view.Areas.ToDictionary(a => a.AreaId, a => (double)a.AreaHa, StringComparer.Ordinal);

        var annualByAfter = new Dictionary<int, MultiAreaYearRecord>();
        var annualByBefore = new Dictionary<int, MultiAreaYearRecord>();
        foreach (var record in view.AnnualHistory)
        {
            annualByAfter[record.YearAfter] = record;
            annualByBefore[record.YearBefore] = record;
        }
        var eventsByYear = view.Events.GroupBy(e => e.EcologicalYear).ToDictionary(g => g.Key, g => g.ToArray());
        var index = active.Session.ReadHistoryIndex(pageSize: Math.Max(1, currentYear + 2));
        var countsByYear = index.Items.ToDictionary(item => item.Year, item => item.ExecutedActionCounts);
        bool economyActive = active.Session.SelectedModels.IsEconomyEnabled;

        // Natural regeneration: the recorded per-area annual accounts of each annual transition (start and end abundance).
        var regenEnd = new Dictionary<int, double?>();
        double? regenStartYear0 = null;
        foreach (var record in view.AnnualHistory)
        {
            if (record.YearAfter > last) continue;
            var outcome = active.Session.ReadHistoryYear(record.YearBefore).AnnualOutcomeNextYear;
            if (outcome is null) continue;
            var accounts = outcome.Areas.SelectMany(a => a.NaturalRegeneration).ToArray();
            if (accounts.Length == 0) continue;
            regenEnd[record.YearAfter] = accounts.Sum(r => r.EndingAbundance);
            if (record.YearBefore == 0) regenStartYear0 = accounts.Sum(r => r.StartingAbundance);
        }

        var years = new List<MultiTimelineYearDto>();
        int cumulativeFells = 0;
        int cumulativeDeaths = 0;
        long cumRevenue = 0, cumSold = 0, cumDeadwood = 0, cumFelledVolume = 0;
        for (int y = 0; y <= last; y++)
        {
            var counts = countsByYear.TryGetValue(y, out var c) ? c : ExecutedActionCounts.Zero;
            cumulativeFells += counts.Fell;
            eventsByYear.TryGetValue(y, out var yearEvents);

            MultiTimelineStandDto? start = null;
            if (y > 0 && annualByAfter.TryGetValue(y, out var ending))
                start = AggregateStand(ending.Areas.Select(a => (a.AreaId, a.After)).ToArray(), areaHa, recorded,
                    "Recorded at the end of the annual step " + (y - 1) + " → " + y);
            else if (y == 0 && yearEvents is { Length: > 0 })
                start = AggregateStand(yearEvents[0].Areas.Select(a => (a.AreaId, a.Before)).ToArray(), areaHa, recorded,
                    "Recorded on the first work receipt of Year 0, before that work");
            else if (y == 0 && annualByBefore.TryGetValue(0, out var firstStep))
                start = AggregateStand(firstStep.Areas.Select(a => (a.AreaId, a.Before)).ToArray(), areaHa, recorded,
                    "Recorded at the start of the annual step 0 → 1");
            else if (y == currentYear)
                start = AggregateStand(view.Areas.Select(a => (a.AreaId, a.Stand)).ToArray(), areaHa, current,
                    "Current reading of the woodland (no annual step has recorded this year)");

            MultiTimelineStandDto? afterWork = null;
            if (counts.Fell > 0 && yearEvents is { Length: > 0 })
                afterWork = AggregateStand(yearEvents[^1].Areas.Select(a => (a.AreaId, a.After)).ToArray(), areaHa, recorded,
                    "Recorded on the last work receipt of Year " + y + ", after that work");

            int? deaths = null;
            if (y > 0 && annualByAfter.TryGetValue(y, out var step))
            {
                deaths = step.Areas.Sum(a => a.NaturalDeaths.Count);
                cumulativeDeaths += deaths.Value;
            }

            double? regen = y == 0 ? regenStartYear0 : regenEnd.TryGetValue(y, out var r) ? r : null;

            MultiTimelineEconomyDto? economy = null;
            if (economyActive)
            {
                var eh = active.Session.ReadEconomyHistoryYear(y);
                if (eh.EconomyActive)
                {
                    long sold = 0, deadwood = 0, felledVolume = 0;
                    foreach (var settlement in eh.Settlements)
                    {
                        if (settlement.HarvestJob is not { } job) continue;
                        sold += job.SaleVolumeCm3;
                        deadwood += job.DeadwoodStemVolumeCm3;
                        felledVolume += job.TotalStemVolumeCm3;
                    }
                    long revenue = eh.TotalTimberRevenueCents ?? 0L;
                    cumRevenue += revenue;
                    cumSold += sold;
                    cumDeadwood += deadwood;
                    cumFelledVolume += felledVolume;
                    economy = new MultiTimelineEconomyDto(
                        revenue, cumRevenue, eh.NetCashDeltaCents, eh.ClosingCashCents,
                        felledVolume, cumFelledVolume, sold, cumSold, deadwood, cumDeadwood,
                        cumFelledVolume / 1_000_000.0, cumSold / 1_000_000.0, cumDeadwood / 1_000_000.0,
                        EconomyDefaults.FormatEuros(cumRevenue), FormatVolumeM3(cumFelledVolume), FormatVolumeM3(cumSold),
                        FormatVolumeM3(cumDeadwood), eh.ClosingCashCents is long closing ? EconomyDefaults.FormatEuros(closing) : null,
                        recorded);
                }
            }

            if (y < first) continue;
            years.Add(new MultiTimelineYearDto(y, start, afterWork, counts.Fell > 0, counts, cumulativeFells,
                deaths, y == 0 || deaths is not null ? cumulativeDeaths : null,
                regen, regen is null ? notRecorded : recorded, economy));
        }

        MultiTimelineCurrentDeadwoodDto? deadwoodNow = null;
        var comparison = active.Session.ReadHistoryYear(currentYear).LaterObservedComparison;
        if (comparison.TotalCurrentDeadwoodCount is int count)
            deadwoodNow = new MultiTimelineCurrentDeadwoodDto(currentYear, count, comparison.TotalCurrentDeadwoodVolumeM3, current);

        bool complete = last >= currentYear;
        return new MultiTimelinePayload(
            view.SessionId, FenceOf(view), currentYear, first, last, complete, complete ? null : last + 1,
            economyActive, areaHa.Values.Sum(), Array.AsReadOnly(years.ToArray()), deadwoodNow,
            DiameterMetric: "QuadraticMeanDbhCm",
            DiameterMetricLabel: "Quadratic mean DBH",
            DiameterMetricNote: "Quadratic mean DBH is the diameter of the tree of average basal area. The annual record stores " +
                "it per rack; arithmetic average DBH is not recorded by year.",
            RegenerationLabel: "Natural regeneration abundance (engine occupancy index, not a seedling count)",
            WholeWoodlandNote: "Whole-woodland values combine the recorded per-rack values: basal area weighted by rack area, " +
                "quadratic mean DBH pooled by living stems.",
            DeadwoodNote: "Deadwood returned to the forest floor is not recorded by year. Current deadwood is a reading of today " +
                "only. Felled stems left as deadwood are recorded with Money On.");
    }

    private static MultiTimelineStandDto? AggregateStand(IReadOnlyList<(string AreaId, AnnualStand Stand)> areas,
        IReadOnlyDictionary<string, double> areaHa, string provenance, string source)
    {
        if (areas.Count != areaHa.Count) return null;
        int living = 0;
        double weightedBasal = 0.0, totalHa = 0.0, squaredQmdSum = 0.0;
        foreach (var (areaId, stand) in areas)
        {
            if (!areaHa.TryGetValue(areaId, out double ha)) return null;
            living += stand.LivingCount;
            totalHa += ha;
            weightedBasal += stand.BasalAreaM2PerHa * ha;
            squaredQmdSum += stand.LivingCount * stand.QuadraticMeanDbhCm * stand.QuadraticMeanDbhCm;
        }
        if (totalHa <= 0.0) return null;
        double? qmd = living > 0 ? Math.Sqrt(squaredQmdSum / living) : null;
        return new MultiTimelineStandDto(living, weightedBasal / totalHa, qmd, provenance, source);
    }

    private sealed record MultiTimelineRequest(MultiAreaFence? Fence, int? StartYear, int? MaxYears);

    private sealed record MultiReadOnlyRefusalPayload(MultiAreaFence Fence, Notice Refusal);

    private sealed record MultiPlanProjectionStandDto(int LivingCount, double AreaHa, double BasalAreaM2PerHa);

    private sealed record MultiPlanProjectionAreaDto(string AreaId, int FellCount, int LivingBefore, int LivingAfter,
        double BasalAreaBeforeM2PerHa, double BasalAreaAfterM2PerHa);

    private sealed record MultiPlanProjectionPayload(
        string SessionId,
        int PlanStateRevision,
        MultiAreaSourceToken Source,
        string FellSet,
        int FellCount,
        MultiPlanProjectionStandDto Before,
        MultiPlanProjectionStandDto After,
        IReadOnlyList<MultiPlanProjectionAreaDto> Areas,
        string Provenance,
        string Note);

    private sealed record MultiTimelineStandDto(int LivingCount, double BasalAreaM2PerHa, double? QuadraticMeanDbhCm,
        string Provenance, string Source);

    private sealed record MultiTimelineEconomyDto(
        long TimberRevenueCents,
        long CumulativeTimberRevenueCents,
        long? NetCashDeltaCents,
        long? ClosingCashCents,
        long FelledVolumeCm3,
        long CumulativeFelledVolumeCm3,
        long SoldVolumeCm3,
        long CumulativeSoldVolumeCm3,
        long DeadwoodVolumeCm3,
        long CumulativeDeadwoodVolumeCm3,
        double CumulativeFelledVolumeM3,
        double CumulativeSoldVolumeM3,
        double CumulativeDeadwoodVolumeM3,
        string CumulativeTimberRevenueDisplay,
        string CumulativeFelledVolumeDisplay,
        string CumulativeSoldVolumeDisplay,
        string CumulativeDeadwoodVolumeDisplay,
        string? ClosingCashDisplay,
        string Provenance);

    private sealed record MultiTimelineYearDto(
        int Year,
        MultiTimelineStandDto? Start,
        MultiTimelineStandDto? AfterWork,
        bool ExecutedThinning,
        ExecutedActionCounts ExecutedActions,
        int CumulativeFelledStems,
        int? NaturalDeaths,
        int? CumulativeNaturalDeaths,
        double? RegenerationAbundance,
        string RegenerationProvenance,
        MultiTimelineEconomyDto? Economy);

    private sealed record MultiTimelineCurrentDeadwoodDto(int AsOfYear, int Count, double? VolumeM3, string Provenance);

    private sealed record MultiTimelinePayload(
        string SessionId,
        MultiAreaFence Fence,
        int CurrentYear,
        int StartYear,
        int EndYear,
        bool Complete,
        int? NextStartYear,
        bool EconomyActive,
        double TotalAreaHa,
        IReadOnlyList<MultiTimelineYearDto> Years,
        MultiTimelineCurrentDeadwoodDto? CurrentDeadwood,
        string DiameterMetric,
        string DiameterMetricLabel,
        string DiameterMetricNote,
        string RegenerationLabel,
        string WholeWoodlandNote,
        string DeadwoodNote);

    private static MultiAreaFence FenceOf(MultiAreaSessionView view) =>
        new(view.SessionId, view.Source, view.PlanStateRevision);

    private static MultiReviewPreviewDto? TryPreviewForView(MultiSessionState active, MultiAreaSessionView view)
    {
        try
        {
            var p = active.Session.PreviewNextReviewYear(FenceOf(view));
            bool isOverdue = string.Equals(p.Label, MultiAreaTimePacingConstants.OverdueReviewPeriodLabel, StringComparison.Ordinal);
            return new MultiReviewPreviewDto(p.CurrentYear, p.Eligible, p.SuggestedTargetYear, p.SuggestedGapYears,
                p.AnchorFellYear, p.IsObservationPeriod, isOverdue, p.MaxTicksPerPress, p.StopReason, p.CalibrationNote, p.Label);
        }
        catch (P1Refusal)
        {
            return null;
        }
    }

    private static string DefaultSkipRefusalMessage(TimePacingStopReason reason) => reason switch
    {
        TimePacingStopReason.WorkPlanOpen => MultiAreaTimePacingConstants.WorkPlanOpenLabel,
        TimePacingStopReason.StandCannotAdvance => MultiAreaTimePacingConstants.StandCannotAdvanceLabel,
        TimePacingStopReason.InvalidTargetYear => "requested target year is outside [currentYear + 1, currentYear + 5]",
        _ => "unable to advance years",
    };

    private static bool TryParseExactInt(string raw, bool allowNegative, out int value)
    {
        value = 0;
        if (raw.Length == 0) return false;
        int start = 0;
        if (raw[0] == '-')
        {
            if (!allowNegative || raw.Length == 1) return false;
            start = 1;
        }
        for (int i = start; i < raw.Length; i++)
        {
            if (raw[i] < '0' || raw[i] > '9') return false;
        }
        var styles = allowNegative ? NumberStyles.AllowLeadingSign : NumberStyles.None;
        return int.TryParse(raw, styles, CultureInfo.InvariantCulture, out value);
    }

    // A long skip always starts at the current year, even when the next review
    // is anchored to a previous Fell. Use the same gap as the skip validator.
    private sealed record CycleOption(int Cycles, int Years, long TargetYear);

    private static CycleOption[] CycleOptions(int year, int gap) =>
        [new(2, 2 * gap, year + 2L * gap), new(3, 3 * gap, year + 3L * gap)];

    private sealed record MultiReviewPreviewDto(
        int CurrentYear,
        bool Eligible,
        int SuggestedTargetYear,
        int SuggestedGapYears,
        int? AnchorFellYear,
        bool IsObservationPeriod,
        bool IsOverdue,
        int MaxTicksPerPress,
        TimePacingStopReason? StopReason,
        string CalibrationNote,
        string Label)
    {
        public CycleOption[] CycleSkips => CycleOptions(CurrentYear, SuggestedGapYears);
        public int ReviewYears => SuggestedTargetYear - CurrentYear;
    }

    private sealed record MultiPreviewReviewPayload(
        int? CurrentYear,
        bool? Eligible,
        int? SuggestedTargetYear,
        int? SuggestedGapYears,
        int? AnchorFellYear,
        bool? IsObservationPeriod,
        bool? IsOverdue,
        int? MaxTicksPerPress,
        TimePacingStopReason? StopReason,
        string? CalibrationNote,
        string? Label,
        MultiAreaFence Fence,
        object View,
        Notice? Refusal)
    {
        public CycleOption[] CycleSkips => CurrentYear is int year && SuggestedGapYears is int gap
            ? CycleOptions(year, gap) : [];
        public int? ReviewYears => SuggestedTargetYear - CurrentYear;
    }

    private sealed record MultiSkipStepDto(int YearBefore, int YearAfter, MultiAreaYearRecord YearRecord);

    private sealed record MultiSkipPayload(
        int? StartYear,
        int? DestinationYear,
        int? RequestedTargetYear,
        IReadOnlyList<MultiSkipStepDto> CompletedYears,
        bool ReachedTarget,
        TimePacingStopReason? StopReason,
        string? StopDetail,
        bool? IsObservationPeriod,
        int? AnchorFellYear,
        string? CalibrationNote,
        object View,
        object Scenes,
        object? Stage4,
        MultiAreaEcologyDto? Ecology,
        Notice? Refusal,
        bool HistoryTruncated = false,
        int TotalRecordedYears = 0,
        bool ProjectionCompacted = false,
        bool Stage4Compacted = false,
        bool PayloadBudgetExceeded = false,
        bool EconomyEnabled = false,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiEconomySnapshotDto? Economy = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool PruneLogTruncated = false,
        bool HasUnsavedProgress = false);

    private sealed record MultiHistoryYearRefusalPayload(
        MultiAreaFence Fence,
        object View,
        Notice Refusal);

    private sealed record MultiStructurePayload(
        double? MeanMingling,
        double? MeanDiameterDifferentiation,
        int FocalLivingTreeCount,
        int ValidDiameterFocalCount,
        int EffectiveNeighbourCount,
        int MaxNeighbourCountK,
        IReadOnlyList<WoodlandAreaStructureSummary> Areas,
        string Provenance,
        string ProvenanceLabel,
        string HonestyLabel);
}
