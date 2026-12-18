using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

// MULTI-2D UI & map controls: Habitat Tree marks, the displayed Crop / Habitat candidate lists, the "Prune All Eligible
// Crop Trees" quote, and one tree's growth history, exposed to the /multi page. Every value is the engine's own; the page
// renders them and sends fenced commands. The routes themselves are registered in MultiRoutes.cs with their neighbours.
internal sealed partial class PlayerApi
{
    // The engine's own Prune refusal for a retained Habitat Tree (MultiAreaContinuation.Commands.Prune.cs), repeated word for
    // word so the read-out and the command say the same thing.
    private const string HabitatPruneRefusalCode = "HabitatTreePruneExcluded";
    private const string HabitatPruneRefusalReason = "a retained Habitat Tree is not pruned for timber; unmark it first";

    // ---- N-1: Prune eligibility of a Habitat Tree ---------------------------------------------------------------------------
    // Core's Stage 4 read-out and the ecology prune status report the species pruning guards only; they do not consult the
    // session's Habitat marks. The engine still refuses every Prune of a Habitat Tree, so projecting the raw flag would offer
    // a lift the engine refuses. Both projections are corrected here, once, before any tier is chosen. Nothing in Core changes.

    private static HashSet<(string AreaId, string TreeId)> HabitatKeysOf(MultiAreaSessionView view)
    {
        var keys = new HashSet<(string AreaId, string TreeId)>();
        foreach (var area in view.Areas)
            foreach (string treeId in area.HabitatTreeIds) keys.Add((area.AreaId, treeId));
        return keys;
    }

    private static MultiAreaUiReadout? WithHabitatPruneTruth(MultiAreaUiReadout? readout, MultiAreaSessionView view)
    {
        if (readout is null) return null;
        var habitat = HabitatKeysOf(view);
        if (habitat.Count == 0) return readout;
        var areas = new MultiAreaUiArea[readout.Areas.Count];
        bool changed = false;
        for (int a = 0; a < readout.Areas.Count; a++)
        {
            var area = readout.Areas[a];
            var trees = new MultiAreaUiTree[area.Trees.Count];
            bool areaChanged = false;
            for (int t = 0; t < area.Trees.Count; t++)
            {
                var tree = area.Trees[t];
                if (tree.LifeState == LifeState.Living && habitat.Contains((area.AreaId, tree.TreeId)))
                {
                    tree = tree with
                    {
                        PruneEligible = false,
                        PruneRefusalCode = HabitatPruneRefusalCode,
                        PruneRefusalReason = HabitatPruneRefusalReason,
                        NextPruneEligibleYear = null, // no later year makes a retained Habitat Tree prunable
                    };
                    areaChanged = true;
                }
                trees[t] = tree;
            }
            areas[a] = areaChanged ? area with { Trees = Array.AsReadOnly(trees) } : area;
            changed |= areaChanged;
        }
        return changed ? readout with { Areas = Array.AsReadOnly(areas) } : readout;
    }

    private static MultiAreaEcologyDto? WithHabitatPruneTruth(MultiAreaEcologyDto? ecology, MultiAreaSessionView view)
    {
        if (ecology is null || ecology.PruneStatusByTreeId.Count == 0) return ecology;
        // The ecology prune status is keyed by tree ID only; tree IDs carry their area prefix and are unique per woodland.
        var habitatIds = new HashSet<string>(view.Areas.SelectMany(area => area.HabitatTreeIds), StringComparer.Ordinal);
        if (habitatIds.Count == 0) return ecology;
        Dictionary<string, MultiAreaSpeciesPruneStatus>? corrected = null;
        foreach (var (treeId, status) in ecology.PruneStatusByTreeId)
        {
            if (!habitatIds.Contains(treeId)) continue;
            corrected ??= new Dictionary<string, MultiAreaSpeciesPruneStatus>(ecology.PruneStatusByTreeId, StringComparer.Ordinal);
            corrected[treeId] = status with
            {
                Eligible = false,
                RefusalCode = HabitatPruneRefusalCode,
                RefusalReason = HabitatPruneRefusalReason,
                NextEligibleYear = null,
            };
        }
        return corrected is null ? ecology : ecology with { PruneStatusByTreeId = corrected };
    }

    // ---- read-only queries (POST because they carry the caller's fence; 409 refusal on a stale fence) -----------------------

    // POST api/multi/prune/batch/quote — the engine's batch-prune quote of the committed root: eligible Crop Trees, excluded
    // ones with their reason codes, count, minutes, contractor cents and landowner hours. Changes nothing.
    private async Task ReadMultiBatchPruneQuoteAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiFenceRequest>(context, MultiFenceMembers);
        if (request is null) return;
        int status;
        object payload;
        // Every command takes the host lock too, so the fence check and the quote read the same committed root.
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var view = active.Adapter.Read();
            Notice? refusal = ValidateFenceNotice(request.Fence!, view);
            BatchPruneQuote? quote = null;
            if (refusal is null)
            {
                try { quote = active.Session.QuoteBatchPrune(); }
                catch (P1Refusal r) { refusal = new Notice(r.Code, r.Message); } // e.g. Stage4ModelRequired
            }
            status = refusal is null ? StatusCodes.Status200OK : StatusCodes.Status409Conflict;
            payload = refusal is null
                ? new MultiBatchPruneQuotePayload(FenceOf(view), quote!, BatchPruneDisplayOf(quote!))
                : new MultiReadOnlyRefusalPayload(FenceOf(view), refusal);
        }
        await WriteJsonAsync(context, status, payload);
    }

    // POST api/multi/candidates — every displayed Crop and Habitat candidate of the whole woodland, ordinal by tree ID,
    // from one marteloscope assessment (one engine lock) of the committed root. Changes nothing.
    private async Task ReadMultiCandidatesAsync(HttpContext context)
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
            if (refusal is not null)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiReadOnlyRefusalPayload(FenceOf(view), refusal);
            }
            else
            {
                var assessment = DisplayCandidates(view, active.Session.ReadMarteloscope());
                status = StatusCodes.Status200OK;
                payload = new MultiCandidatesPayload(FenceOf(view),
                    Array.AsReadOnly(assessment.CropCandidates.Select(CandidateDto).ToArray()),
                    Array.AsReadOnly(assessment.HabitatCandidates.Select(CandidateDto).ToArray()));
            }
        }
        await WriteJsonAsync(context, status, payload);
    }

    // Gameplay calibration for the Working Mixed Forest guide. Check all living neighbours,
    // including other species and stems across a rack boundary. Manual marks remain unrestricted.
    private static MarteloscopeStandAssessment DisplayCandidates(MultiAreaSessionView view, MarteloscopeStandAssessment assessment)
    {
        if (view.Experiment.ExperimentId != "mad-fm-working-mixed-forest-v1") return assessment;
        var living = view.Areas.SelectMany(area => area.Trees).Where(t => t.IsLiving).ToDictionary(t => t.TreeId);
        bool Overshadowed(MarteloscopeTreeAssessment row)
        {
            var tree = living[row.TreeId];
            return living.Values.Any(n => n.DbhCm >= 1.10f * tree.DbhCm &&
                Math.Pow(n.XM - tree.XM, 2) + Math.Pow(n.ZM - tree.ZM, 2) <= 3 * 3);
        }
        var rows = assessment.Trees.Select(row => row.IsCropCandidate && Overshadowed(row)
            ? row with { IsCropCandidate = false } : row).ToArray();
        return new MarteloscopeStandAssessment(assessment.LivingCount, assessment.TopHeightM, assessment.TopHeightStemCount,
            assessment.MedianCompetitionIndex, assessment.MedianSlendernessRatio, assessment.MedianCrownSpreadRatio,
            assessment.CropCandidateMinDbhCm, Array.AsReadOnly(rows));
    }

    private static MultiCandidateDto CandidateDto(MarteloscopeTreeAssessment a) =>
        new(a.AreaId, a.TreeId, a.Quality, a.Vigor, a.DefectNote);

    // POST api/multi/tree/history — one tree's recorded DBH/height checkpoints: the simulation start, each pre-thinning
    // checkpoint that recorded it, then the current year. 409 UnknownTreeId when the tree is not in that area. Changes nothing.
    private async Task ReadMultiTreeHistoryAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiTreeRequest>(context, MultiTreeMembers);
        if (request is null) return;
        int status;
        object payload;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            var view = active.Adapter.Read();
            Notice? refusal = ValidateFenceNotice(request.Fence!, view);
            var area = view.Areas.FirstOrDefault(a => string.Equals(a.AreaId, request.AreaId, StringComparison.Ordinal));
            if (refusal is null && (area is null || !area.Trees.Any(t => string.Equals(t.TreeId, request.TreeId, StringComparison.Ordinal))))
                refusal = new Notice("UnknownTreeId", "no tree of this area has exact ID '" + request.TreeId + "'");
            if (refusal is not null)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiReadOnlyRefusalPayload(FenceOf(view), refusal);
            }
            else
            {
                status = StatusCodes.Status200OK;
                payload = new MultiTreeHistoryPayload(FenceOf(view), request.AreaId!, request.TreeId!,
                    active.Session.ReadTreeGrowthHistory(request.TreeId!));
            }
        }
        await WriteJsonAsync(context, status, payload);
    }

    // Server-formatted text for the Work Plan modal (the page does no money or time arithmetic), and the excluded Crop Trees
    // counted by the engine's reason code, in first-seen order.
    private static MultiBatchPruneDisplayDto BatchPruneDisplayOf(BatchPruneQuote quote) => new(
        EconomyDefaults.FormatEuros(quote.ContractorCostCents),
        EconomyDefaults.FormatEuros(quote.ContractorCostCentsPerTree),
        EconomyDefaults.FormatEuros(quote.ContractorHourlyRateCents) + "/h",
        FormatMinutesAndHours(quote.TotalPersonMinutes),
        FormatMinutesAndHours(quote.LandownerMinutes),
        // The R4 eligibility window, from the engine's own constants, so the page never repeats a rule value.
        FormatWindowNumber(BatchPruneRules.MinDbhCm) + "–" + FormatWindowNumber(BatchPruneRules.MaxDbhCm) + " cm",
        FormatWindowNumber(BatchPruneRules.MinHeightM) + " m",
        Array.AsReadOnly(quote.Excluded.GroupBy(e => e.ReasonCode, StringComparer.Ordinal)
            .Select(g => new MultiBatchPruneExclusionCountDto(g.Key, g.Count())).ToArray()));

    private static string FormatWindowNumber(float value) =>
        value.ToString("0.##", System.Globalization.CultureInfo.InvariantCulture);

    private sealed record MultiBatchPruneExclusionCountDto(string ReasonCode, int Count);

    private sealed record MultiBatchPruneDisplayDto(string ContractorCostDisplay, string ContractorCostPerTreeDisplay,
        string ContractorRateDisplay, string TotalPersonTimeDisplay, string LandownerTimeDisplay,
        string DbhWindowDisplay, string MinHeightDisplay,
        IReadOnlyList<MultiBatchPruneExclusionCountDto> ExcludedByReason);

    private sealed record MultiBatchPruneQuotePayload(MultiAreaFence Fence, BatchPruneQuote Quote, MultiBatchPruneDisplayDto Display);

    private sealed record MultiCandidateDto(string AreaId, string TreeId, TimberQualityClass Quality, CrownVigor Vigor, string DefectNote);

    private sealed record MultiCandidatesPayload(MultiAreaFence Fence, IReadOnlyList<MultiCandidateDto> Crop,
        IReadOnlyList<MultiCandidateDto> Habitat);

    private sealed record MultiTreeHistoryPayload(MultiAreaFence Fence, string AreaId, string TreeId,
        IReadOnlyList<TreeGrowthCheckpoint> Checkpoints);
}
