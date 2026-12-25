using System.Globalization;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.Corridors;

namespace SitkaP1.Ui;

/// <summary>
/// Scenario 2 — Cut New Extraction Rack. Two routes over the engine's own rack-cut calls
/// (<c>MultiAreaContinuation.Commands.ExtractionRack.cs</c>):
/// <list type="bullet">
/// <item><c>POST api/multi/extraction-rack/options</c> (read-only, fenced): every offered 4.0 m strip with its engine geometry,
/// the trees it would remove, spacing advice, a quote summary and a plain reason when it is not allowed.</item>
/// <item><c>POST api/multi/extraction-rack/stage</c> (write, fenced, behind the 3D-walk lock and the survey guard like every other
/// writer): queues one offered strip as ordinary pending Fell orders. Nothing is cut until Approve and Execute.</item>
/// <item><c>POST api/multi/extraction-rack/return-to-draft</c> (write, same guards): Edit plan for an approved plan holding rack
/// orders. One atomic engine change puts every approved order back in the draft with its frozen choices.</item>
/// <item><c>POST api/multi/extraction-rack/return-orders</c> (write, same guards): puts trees taken out of the draft rack back
/// in it (undo, Put back), optionally removing the Crop mark that replaced the order, all or nothing. A destination is one of
/// the three exact names; without one the tree gets the destination it had when it was taken out, if this session knows it.
/// Re-adding such a tree through <c>pending/add</c> (or Extend Treatment, or the 3D walk) also returns it to the rack.</item>
/// </list>
/// The page computes no geometry, no spacing and no validity: it shows these values and sends back an offered centre.
/// Both routes refuse every woodland except Scenario 2, so no other woodland's payloads change.
/// </summary>
internal sealed partial class PlayerApi
{
    // A property, not a field: static field order across the partial files of PlayerApi is not defined.
    private static string[] MultiExtractionRackStageMembers => [.. MultiFenceMembers, "centreXM"];
    private static string[] MultiExtractionRackReturnMembers => [.. MultiFenceMembers, "orders"];

    private void AddExtractionRackRoutes()
    {
        routes.Add("api/multi/extraction-rack/options", new("POST", ReadExtractionRackOptionsAsync));
        routes.Add("api/multi/extraction-rack/stage", new("POST", context => MultiCommandAsync<MultiExtractionRackStageRequest>(
            context, MultiExtractionRackStageMembers, (active, request) => RefusableMulti(active, () =>
            {
                RequireRackCutWoodland(active.Session);
                double centre = request.CentreXM ?? double.NaN;
                // Only a centre the options route offers can be staged: the page never invents a position.
                if (!active.Session.ReadExtractionRackSections().Any(s => s.CandidateCentresXM.Contains(centre)))
                    throw new P1Refusal("ExtractionRackNotOffered", "choose one of the offered extraction rack positions");
                return active.Session.QueueExtractionRack(request.Fence!, centre);
            }))));
        routes.Add("api/multi/extraction-rack/return-to-draft", new("POST", context => MultiCommandAsync<MultiFenceRequest>(
            context, MultiFenceMembers, (active, request) => RefusableMulti(active, () =>
            {
                RequireRackCutWoodland(active.Session);
                return active.Session.ReturnApprovedRackPlanToDraft(request.Fence!);
            }))));
        routes.Add("api/multi/extraction-rack/return-orders", new("POST", context => MultiCommandAsync<MultiExtractionRackReturnRequest>(
            context, MultiExtractionRackReturnMembers, (active, request) => RefusableMulti(active, () =>
            {
                RequireRackCutWoodland(active.Session);
                var returns = new List<RackOrderReturn>();
                foreach (var item in request.Orders ?? [])
                {
                    if (item is null || string.IsNullOrWhiteSpace(item.AreaId) || string.IsNullOrWhiteSpace(item.TreeId))
                        throw new P1Refusal("UnknownTreeId", "each tree to put back needs its area and tree ID");
                    // Exactly one of the three destination names, or none (the destination the order had when it was taken out).
                    var disposition = ExactRackDisposition(item.Disposition);
                    returns.Add(new RackOrderReturn(item.AreaId, item.TreeId, disposition, item.RemoveCropMark ?? false));
                }
                return active.Session.ReturnRackOrders(request.Fence!, returns);
            }))));
    }

    // Exactly one of the three destination names, or null when none was sent; anything else is refused (review N5).
    internal static FellingDisposition? ExactRackDisposition(string? name) => name switch
    {
        null => null,
        nameof(FellingDisposition.SellAndExtract) => FellingDisposition.SellAndExtract,
        nameof(FellingDisposition.KeepForUse) => FellingDisposition.KeepForUse,
        nameof(FellingDisposition.LeaveAsDeadwood) => FellingDisposition.LeaveAsDeadwood,
        _ => throw new P1Refusal("EconomyDispositionUnknown", "unknown felling disposition: " + name),
    };

    private static void RequireRackCutWoodland(MultiAreaContinuation session)
    {
        if (!session.IsWorkingMixedForest)
            throw new P1Refusal("ExtractionRackScenarioOnly", "cutting a new extraction rack is part of Scenario 2 — Working Mixed Forest");
    }

    private async Task ReadExtractionRackOptionsAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiFenceRequest>(context, MultiFenceMembers);
        if (request is null) return;
        int status;
        object payload;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var view = active.Adapter.Read();
            Notice? refusal = ValidateFenceNotice(request.Fence!, view);
            if (refusal is null && !active.Session.IsWorkingMixedForest)
                refusal = new Notice("ExtractionRackScenarioOnly", "cutting a new extraction rack is part of Scenario 2 — Working Mixed Forest");
            if (refusal is not null)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiReadOnlyRefusalPayload(FenceOf(view), refusal);
            }
            else
            {
                status = StatusCodes.Status200OK;
                payload = BuildExtractionRackOptions(active.Session, view);
            }
        }
        await WriteJsonAsync(context, status, payload);
    }

    private static MultiExtractionRackOptionsPayload BuildExtractionRackOptions(MultiAreaContinuation session, MultiAreaSessionView view)
    {
        var fence = FenceOf(view);
        var executed = session.ReadExecutedExtractionRacks();
        // Every rack a new one must keep its distance from: those cleared at creation and those the player has cut.
        double[] rackCentres = session.ReadCreationExtractionRacks().Select(r => r.CentreXM)
            .Concat(executed.Select(r => r.CentreXM)).ToArray();
        var staged = session.ReadStagedExtractionRack();
        bool economyOn = session.SelectedModels.IsEconomyEnabled;
        var econOptions = economyOn ? session.ReadEconomyView().Options : null;
        var trees = view.Areas.SelectMany(a => a.Trees.Select(t => (Area: a, Tree: t))).ToArray();
        string? planNote = staged is not null
            ? "An extraction rack is already in your Work Plan. Approve and Execute it, or remove its orders, before choosing another."
            : view.Pending.Count > 0 || view.Approved is not null || HasOtherWork(session)
                ? "Your Work Plan already has orders. Execute or cancel them first, then come back to cut an extraction rack."
                : null;
        var sections = new List<MultiExtractionRackSectionDto>();
        foreach (var section in session.ReadExtractionRackSections())
        {
            var inSection = executed.FirstOrDefault(r => r.CentreXM >= section.WestXM && r.CentreXM < section.EastXM);
            var candidates = new List<MultiExtractionRackCandidateDto>();
            foreach (double centre in section.CandidateCentresXM)
                candidates.Add(Candidate(session, fence, section, centre, inSection, rackCentres, trees, econOptions));
            sections.Add(new MultiExtractionRackSectionDto(section.Index, section.AreaId, section.WestXM, section.EastXM,
                inSection?.CentreXM, Array.AsReadOnly(candidates.ToArray())));
        }
        return new MultiExtractionRackOptionsPayload(fence, CorridorKindRules.ExtractionRackDefaultWidthM,
            Year0RackClearance.Demo1MinManagementRackWidthM, RecommendedRackSpacing.MinM, RecommendedRackSpacing.MaxM,
            planNote, Array.AsReadOnly(sections.ToArray()), ExtractionRacksOf(session)!);
    }

    // Any unexecuted work beyond Fell orders (prunes, clears, planting, salvage) also blocks a new rack in the engine.
    private static bool HasOtherWork(MultiAreaContinuation session)
    {
        try { return session.QuoteWorkPlan(FenceOfSession(session)).NonHarvestLines.Count > 0; }
        catch (P1Refusal) { return false; }
    }

    private static MultiAreaFence FenceOfSession(MultiAreaContinuation session)
    {
        var econ = session.ReadEconomyView();
        return new MultiAreaFence(econ.SessionId, econ.Source, econ.PlanStateRevision);
    }

    private static MultiExtractionRackCandidateDto Candidate(MultiAreaContinuation session, MultiAreaFence fence,
        ExtractionRackSection section, double centre, ExecutedExtractionRack? inSection,
        IReadOnlyList<double> rackCentres, (MultiAreaAreaView Area, AnnualTree Tree)[] trees, EconomyOptions? econOptions)
    {
        const double half = CorridorKindRules.ExtractionRackDefaultWidthM / 2;
        double? nearest = rackCentres.Count == 0 ? null : rackCentres.Min(x => Math.Abs(x - centre));
        string? advice = nearest is double n ? SpacingAdviceText(n) : null;
        if (inSection is not null)
            return Refused(section, centre, "RackSectionHasRack", FormattableString.Invariant(
                $"Rack {section.Index} already has an extraction rack, {Metres(inSection.CentreXM)} from the west edge."), nearest, advice);
        try
        {
            var cut = session.AssessExtractionRack(fence, centre);
            var g = cut.Geometry;
            var quote = ProjectEconomyQuote(cut.Quote, econOptions);
            var h = cut.Quote.HarvestJob;
            var summary = new MultiExtractionRackQuoteDto(
                StemCount: cut.Orders.Count,
                TotalStemVolumeDisplay: h is null ? "0.000 m³" : FormatVolumeM3(h.TotalStemVolumeCm3),
                ContractorCostDisplay: quote.ContractorHarvestCostDisplay,
                TimberIncomeDisplay: quote.TimberSaleRevenueDisplay,
                NetCashDisplay: quote.NetCashDeltaDisplay,
                NetCashIsLoss: quote.NetCashIsLoss,
                MinimumFeeApplied: h is not null && h.MinimumJobAdjustmentCents > 0L,
                MinimumFeeDisplay: EconomyDefaults.FormatEuros(h?.MinimumJobFloorCents ?? econOptions?.MinimumHarvestJobCents ?? 0L),
                UpfrontCashRequiredDisplay: quote.UpfrontCashRequiredDisplay,
                AvailableCashDisplay: quote.AvailableCashBeforeDisplay,
                CashCovered: !quote.UpfrontCashBlocked,
                Verdict: quote.UpfrontCashVerdict);
            var ids = Array.AsReadOnly(cut.Orders.Select(o => new MultiExtractionRackTreeDto(o.AreaId, o.TreeId)).ToArray());
            bool allowed = cut.Quote.IsEligible;
            string? code = allowed ? null : quote.UpfrontCashBlocked ? "EconomyInsufficientCash" : cut.Quote.Issues.FirstOrDefault()?.Code;
            return new MultiExtractionRackCandidateDto(centre, centre - half, centre + half, 0, g.LengthM, g.WidthM, section.Index,
                allowed, code, allowed ? null : quote.UpfrontCashVerdict, null, nearest, advice, ids, summary, cut.Access);
        }
        catch (P1Refusal refusal)
        {
            IReadOnlyList<MultiExtractionRackTreeDto>? blocking = null;
            if (refusal.Code is "CropTreeRetained" or "HabitatTreeRetained")
            {
                // Name the retained trees standing in the strip, using the engine's own corridor geometry.
                var strip = CorridorGeometry.TryCreate([new(centre, 0), new(centre, StandLength(trees))], 2 * half).Geometry;
                bool crop = refusal.Code == "CropTreeRetained";
                blocking = strip is null ? null : Array.AsReadOnly(trees
                    .Where(p => p.Tree.IsLiving && (crop ? p.Area.CropTreeIds.Contains(p.Tree.TreeId) : p.Area.HabitatTreeIds.Contains(p.Tree.TreeId)) &&
                                strip.ContainsPoint(new(p.Tree.XM, p.Tree.ZM)))
                    .Select(p => new MultiExtractionRackTreeDto(p.Area.AreaId, p.Tree.TreeId)).ToArray());
            }
            return Refused(section, centre, refusal.Code, PlainRackRefusal(refusal, centre, rackCentres), nearest, advice, blocking);
        }
    }

    private static double StandLength((MultiAreaAreaView Area, AnnualTree Tree)[] trees) =>
        trees.Length == 0 ? 0 : trees.Max(p => p.Area.Polygon.Max(v => v.ZM));

    private static MultiExtractionRackCandidateDto Refused(ExtractionRackSection section, double centre, string code, string reason,
        double? nearest, string? advice, IReadOnlyList<MultiExtractionRackTreeDto>? blocking = null)
    {
        const double half = CorridorKindRules.ExtractionRackDefaultWidthM / 2;
        return new MultiExtractionRackCandidateDto(centre, centre - half, centre + half, null, null, CorridorKindRules.ExtractionRackDefaultWidthM,
            section.Index, false, code, reason, blocking, nearest, advice, null, null);
    }

    private static string PlainRackRefusal(P1Refusal refusal, double centre, IReadOnlyList<double> rackCentres) => refusal.Code switch
    {
        "RackRequiresEmptyPlan" => "Your Work Plan already has orders. Execute or cancel them first, then come back to cut an extraction rack.",
        "RackSpacingTooClose" when rackCentres.Count > 0 && rackCentres.MinBy(x => Math.Abs(x - centre)) is var near =>
            FormattableString.Invariant($"Too close to the extraction rack {Metres(near)} from the west edge ({Metres(Math.Abs(near - centre))} apart). Leave at least {Metres(Year0RackClearance.Demo1MinManagementRackWidthM)} between extraction racks."),
        "RackSpacingTooClose" => "Too close to an existing extraction rack. Leave at least 14 m between extraction racks.",
        "CropTreeRetained" => "A retained Crop Tree stands in this strip. Choose another position, or remove its Crop Tree mark first.",
        "HabitatTreeRetained" => "A protected Habitat Tree stands in this strip. Choose another position, or remove its Habitat Tree mark first.",
        "RackNoLivingStems" => "There are no living trees to cut in this strip.",
        "EconomyModelRequired" => "Money must be on: a contractor is hired for this cut.",
        "RackOutsideBlock" or "RackWidthInvalid" or "RackGeometryInvalid" => "This strip does not fit inside the woodland.",
        "RackRequiresRectangle" or "RackAlreadyCleared" => "This woodland cannot have a new extraction rack cut.",
        _ => "This extraction rack cannot be cut here.",
    };

    private static string SpacingAdviceText(double spacingM)
    {
        string gap = Metres(spacingM) + " from the nearest extraction rack";
        return RecommendedRackSpacing.Classify(spacingM) switch
        {
            SpacingAdvisory.WithinRecommendedBand => gap + " — within the usual 16–20 m spacing.",
            SpacingAdvisory.BelowRecommendedBand => gap + " — closer than the usual 16–20 m spacing.",
            _ => gap + " — wider than the usual 16–20 m spacing.",
        };
    }

    private static string Metres(double m) => m.ToString("0.#", CultureInfo.InvariantCulture) + " m";

    // Executed and staged extraction racks for the 2.5D view and the Work Plan, on Scenario 2 only (null and omitted elsewhere).
    private static MultiExtractionRacksDto? ExtractionRacksOf(MultiAreaContinuation session)
    {
        if (!session.IsWorkingMixedForest) return null;
        var executed = session.ReadExecutedExtractionRacks()
            .Select(r => new MultiExecutedExtractionRackDto(r.CentreXM, r.CentreXM - r.WidthM / 2, r.CentreXM + r.WidthM / 2,
                0, r.LengthM, r.WidthM, r.EcologicalYear, r.FellCount)).ToArray();
        var staged = session.ReadStagedExtractionRack();
        var atCreation = session.ReadCreationExtractionRacks().Select(CreationRackDto).ToArray();
        return new MultiExtractionRacksDto(Array.AsReadOnly(executed), staged is null ? null : new MultiStagedExtractionRackDto(
            staged.CentreXM, staged.CentreXM - CorridorKindRules.ExtractionRackDefaultWidthM / 2,
            staged.CentreXM + CorridorKindRules.ExtractionRackDefaultWidthM / 2, 0, staged.LengthM,
            staged.ExpectedCount, staged.StagedCount, staged.IsComplete, staged.Approved,
            Array.AsReadOnly(staged.Orders.Select(o => new MultiExtractionRackTreeDto(o.AreaId, o.TreeId)).ToArray()),
            staged.ReturnableTrees.Count == 0 ? null
                : Array.AsReadOnly(staged.ReturnableTrees.Select(o => new MultiExtractionRackReturnableDto(o.AreaId, o.TreeId,
                    staged.KnownReturnChoices.TryGetValue((o.AreaId, o.TreeId), out var known) ? known.ToString() : null)).ToArray()),
            staged.HeldTrees.Count == 0 ? null
                : Array.AsReadOnly(staged.HeldTrees.Select(t => new MultiExtractionRackHeldDto(t.AreaId, t.TreeId,
                    t.Habitat ? "HabitatTree" : "CropTree",
                    staged.KnownReturnChoices.TryGetValue((t.AreaId, t.TreeId), out var known) ? known.ToString() : null)).ToArray())),
            atCreation.Length == 0 ? null : atCreation);
    }

    private sealed record MultiExtractionRackReturnRequest(MultiAreaFence? Fence, IReadOnlyList<MultiExtractionRackReturnItem?>? Orders);

    private sealed record MultiExtractionRackReturnItem(string? AreaId, string? TreeId, string? Disposition, bool? RemoveCropMark);

    private sealed record MultiExtractionRackStageRequest(MultiAreaFence? Fence,
        [property: JsonPropertyName("centreXM")] double? CentreXM);

    private sealed record MultiExtractionRackOptionsPayload(MultiAreaFence Fence, double StripWidthM, double MinimumSpacingM,
        double RecommendedSpacingMinM, double RecommendedSpacingMaxM, string? PlanNote,
        IReadOnlyList<MultiExtractionRackSectionDto> Sections, MultiExtractionRacksDto Racks);

    private sealed record MultiExtractionRackSectionDto(int Index, string AreaId, double WestXM, double EastXM,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] double? ExistingRackCentreXM,
        IReadOnlyList<MultiExtractionRackCandidateDto> Candidates);

    private sealed record MultiExtractionRackCandidateDto(
        [property: JsonPropertyName("centreXM")] double CentreXM,
        [property: JsonPropertyName("westXM")] double WestXM,
        [property: JsonPropertyName("eastXM")] double EastXM,
        [property: JsonPropertyName("southZM")] double? SouthZM,
        [property: JsonPropertyName("northZM")] double? NorthZM,
        double WidthM, int SectionIndex, bool Allowed,
        string? RefusalCode, string? Reason,
        IReadOnlyList<MultiExtractionRackTreeDto>? BlockingTrees,
        double? NearestRackSpacingM, string? SpacingAdvice,
        IReadOnlyList<MultiExtractionRackTreeDto>? Trees,
        MultiExtractionRackQuoteDto? Quote,
        // Core's terrain access advice, verbatim; omitted on flat and display-only ground, so those bytes are unchanged.
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ExtractionRackAccess? Access = null);

    private sealed record MultiExtractionRackTreeDto(string AreaId, string TreeId);

    private sealed record MultiExtractionRackQuoteDto(int StemCount, string TotalStemVolumeDisplay, string ContractorCostDisplay,
        string TimberIncomeDisplay, string NetCashDisplay, bool NetCashIsLoss, bool MinimumFeeApplied, string MinimumFeeDisplay,
        string UpfrontCashRequiredDisplay, string AvailableCashDisplay, bool CashCovered, string Verdict);

    private sealed record MultiExtractionRacksDto(IReadOnlyList<MultiExecutedExtractionRackDto> Executed,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiStagedExtractionRackDto? Staged,
        // The racks a hillside Scenario 2 starts with; omitted for a woodland that started without any.
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<MultiCreationExtractionRackDto>? AtCreation = null);

    private sealed record MultiExecutedExtractionRackDto(
        [property: JsonPropertyName("centreXM")] double CentreXM,
        [property: JsonPropertyName("westXM")] double WestXM,
        [property: JsonPropertyName("eastXM")] double EastXM,
        [property: JsonPropertyName("southZM")] double SouthZM,
        [property: JsonPropertyName("northZM")] double NorthZM,
        double WidthM, int EcologicalYear, int FellCount);

    private sealed record MultiStagedExtractionRackDto(
        [property: JsonPropertyName("centreXM")] double CentreXM,
        [property: JsonPropertyName("westXM")] double WestXM,
        [property: JsonPropertyName("eastXM")] double EastXM,
        [property: JsonPropertyName("southZM")] double SouthZM,
        [property: JsonPropertyName("northZM")] double NorthZM,
        int ExpectedCount, int StagedCount, bool IsComplete, bool Approved,
        IReadOnlyList<MultiExtractionRackTreeDto> Trees,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<MultiExtractionRackReturnableDto>? ReturnableTrees,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<MultiExtractionRackHeldDto>? HeldTrees);

    // knownDisposition: the destination the order had when it was taken out, remembered this session; null when unknown
    // (after a load or restart), and then the tree comes back as Sell & Extract.
    private sealed record MultiExtractionRackReturnableDto(string AreaId, string TreeId, string? KnownDisposition);

    // mark: "CropTree" or "HabitatTree", the mark that now keeps this strip tree out of the rack. knownDisposition (repair
    // round 3): as for a returnable tree, so the page can ask for the destination before a held tree goes back.
    private sealed record MultiExtractionRackHeldDto(string AreaId, string TreeId, string Mark, string? KnownDisposition);
}
