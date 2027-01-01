using System.Globalization;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.WoodlandImport.Inspection;
using SitkaP1.Core.NaturalProcesses.Deadwood;

[assembly: InternalsVisibleTo("UnityBridge.Tests")]

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    private const string BridgePrefix = "api/unity-bridge/";
    private const int LeaseSeconds = 60;
    internal TimeProvider BridgeClock { get; init; } = TimeProvider.System;

    // One lock for admission, lease transitions and proposal commits. Always multiHost.SyncLock
    // before Core's session lock. Ordinary writers stay counted across awaits, including body reads.
    private int activeWriters;
    private string? leaseId;
    private long renewedAt;

    private static readonly HashSet<string> BridgeReadOnlyPosts = new(StringComparer.Ordinal)
    {
        "api/hit", "api/competition", "api/multi/hit", "api/multi/cell", "api/multi/competition",
        "api/multi/scots-pine/tree", "api/multi/birch-alder/tree", "api/multi/candidates",
        "api/multi/tree/history", "api/multi/stand", "api/multi/prune/batch/quote",
        "api/multi/history/year", "api/multi/history/timeline", "api/multi/year/preview-review",
        "api/multi/plan/projection", "api/multi/economy/quote", "api/multi/economy/history/year",
        "api/multi/woodland/preview", "api/multi/extend-treatment/preview", "api/multi/quick-mark/preview",
        "api/multi/extraction-rack/options",
    };

    private void AddUnityBridgeRoutes()
    {
        foreach (var (path, route) in routes.ToArray())
        {
            if (BridgeReadOnlyPosts.Contains(path)) continue;
            if (route.Method == "POST")
                routes[path] = route with { Handle = context => GuardWriterAsync(context, route.Handle) };
            else if (route.PostHandle is not null)
                routes[path] = route with { PostHandle = context => GuardWriterAsync(context, route.PostHandle) };
        }

        routes.Add(BridgePrefix + "rack-map-summary", new("GET", RackMapSummaryAsync));
        routes.Add(BridgePrefix + "rack-snapshot", new("GET", RackSnapshotAsync));
        routes.Add(BridgePrefix + "walk", new("GET", ReadWalkAsync, RegisterWalkAsync));
        routes.Add(BridgePrefix + "walk/cancel", new("POST", CancelWalkAsync));
        routes.Add(BridgePrefix + "status", new("GET", BridgeStatusAsync));
        routes.Add(BridgePrefix + "lock", new("POST", context => ChangeLeaseAsync(context, release: false)));
        routes.Add(BridgePrefix + "unlock", new("POST", context => ChangeLeaseAsync(context, release: true)));
        routes.Add(BridgePrefix + "proposals", new("POST", ProposalsAsync));
    }

    private async Task GuardWriterAsync(HttpContext context, Func<HttpContext, Task> handler)
    {
        int remaining;
        lock (multiHost.SyncLock)
        {
            remaining = RemainingSecondsLocked();
            if (remaining == 0) activeWriters++;
        }
        if (remaining > 0)
        {
            await BridgeRefusalAsync(context, LockedNotice(remaining));
            return;
        }
        try { await handler(context); }
        finally { lock (multiHost.SyncLock) activeWriters--; }
    }

    private int RemainingSecondsLocked()
    {
        if (leaseId is null) return 0;
        var left = TimeSpan.FromSeconds(LeaseSeconds) - BridgeClock.GetElapsedTime(renewedAt);
        if (left > TimeSpan.Zero) return (int)Math.Ceiling(left.TotalSeconds);
        leaseId = null;
        walk!.State = "expired";
        return 0;
    }

    private static Notice LockedNotice(int seconds) => new("UnityBridgeLocked",
        $"The 3D view has the woodland open. Close it to edit here. The lock expires in {seconds} seconds unless renewed.");

    private static readonly Notice InvalidLease = new("UnityBridgeLeaseInvalid",
        "The 3D edit lock is missing, expired or belongs to another view. Acquire a new lock and read the rack again.");

    // Page commands recognise error, while read-style and dialog callers recognise refusal.
    private static Task BridgeRefusalAsync(HttpContext context, Notice refusal) =>
        WriteJsonAsync(context, 409, new { error = refusal, refusal });

    private Task BridgeStatusAsync(HttpContext context)
    {
        int remainingSeconds;
        lock (multiHost.SyncLock) remainingSeconds = RemainingSecondsLocked();
        return WriteJsonAsync(context, 200, new
        {
            locked = remainingSeconds > 0, remainingSeconds, liveMarking = true, contract = BridgeContract,
            // The walk registration accepts "preferences" (MultiApi.UnityBridge.Live.cs WalkPreferences).
            walkPreferences = true,
            // The proposals request accepts "planting" (MultiApi.UnityBridge.Planting.cs). An older server refuses that member.
            draftPlantingRemoval = true,
            draftPlanting = true,
            groundPin = true,
        });
    }

    private sealed record LeaseRequest(JsonElement LeaseId = default);

    private async Task ChangeLeaseAsync(HttpContext context, bool release)
    {
        var request = await ReadMultiRequestAsync<LeaseRequest>(context, release ? ["leaseId"] : []);
        if (request is null) return;
        bool acquire = request.LeaseId.ValueKind == JsonValueKind.Undefined;
        if (!acquire && (request.LeaseId.ValueKind != JsonValueKind.String ||
                         string.IsNullOrWhiteSpace(request.LeaseId.GetString())))
        {
            await WriteErrorAsync(context, 400, "BadRequest", "leaseId must be a non-empty string.");
            return;
        }

        await BridgeWriteAsync(context, () =>
        {
            int left = RemainingSecondsLocked();
            if (acquire && left > 0) return LockedNotice(left);
            if (acquire && activeWriters != 0)
                return new Notice("UnityBridgeBusy", "A woodland change is in progress. Try again shortly.");
            if (!acquire && (left == 0 || request.LeaseId.GetString() != leaseId)) return InvalidLease;
            if (release)
            {
                leaseId = null;
                walk!.State = "returned";
                return new { locked = false, remainingSeconds = 0 };
            }

            if (acquire)
            {
                CheckOpeningLocked();
                leaseId = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
                if (walk?.State != "opening") walk = new Walk(null);
                walk.State = "walking";
            }
            renewedAt = BridgeClock.GetTimestamp();
            return new
            {
                leaseId, expiresInSeconds = LeaseSeconds, heartbeatSeconds = 15,
                expiresAtUtc = BridgeClock.GetUtcNow().AddSeconds(LeaseSeconds),
            };
        });
    }

    // The body has arrived. Recheck inspection at commit, then send the response outside the lock.
    private Task BridgeWriteAsync(HttpContext context, Func<object> writeLocked)
    {
        BuiltInWoodlandEntry? inspection;
        object? payload;
        lock (multiHost.SyncLock)
        {
            inspection = InspectionBlockerLocked();
            payload = inspection is null ? writeLocked() : null;
        }
        if (inspection is not null) return WriteInspectionCommitRefusalAsync(context, inspection);
        if (payload is Notice { Code: "BadRequest" } bad) return WriteErrorAsync(context, 400, bad.Code, bad.Message);
        if (payload is Notice refusal) return BridgeRefusalAsync(context, refusal);
        return WriteJsonAsync(context, 200, payload);
    }

    private Task RackSnapshotAsync(HttpContext context)
    {
        var query = context.Request.Query;
        double buffer = 25;
        if (query.Any(p => p.Key is not ("rack" or "bufferM") || p.Value.Count != 1) ||
            !int.TryParse(query["rack"], NumberStyles.Integer, CultureInfo.InvariantCulture, out int index) ||
            (query.ContainsKey("bufferM") && (!double.TryParse(query["bufferM"], NumberStyles.Float,
                CultureInfo.InvariantCulture, out buffer) || !double.IsFinite(buffer))))
            return WriteErrorAsync(context, 400, "BadRequest", "Send one integer rack index and an optional finite bufferM in metres.");

        MultiAreaCompositeUiSnapshot snapshot;
        (bool ObserveOnly, object? Walk, JsonElement? Objective, object? Progress) live;
        MultiSessionState activeState;
        lock (multiHost.SyncLock)
        {
            activeState = multiHost.Current;
            snapshot = activeState.Adapter.ReadCompositeUiSnapshot();
            live = LiveSnapshotLocked();
        }
        var view = snapshot.View;
        if (index < 0 || index >= view.Areas.Count)
            return WriteErrorAsync(context, 400, "UnknownRack", $"Choose a rack from 0 to {view.Areas.Count - 1}.");

        var selected = view.Areas[index];
        double bufferM = Math.Clamp(buffer, 0, 40);
        return WriteJsonAsync(context, 200, new
        {
            stand = BridgeStand(view),
            rack = new { index, selected.AreaId, bounds = BoundsOf(selected.Polygon),
                polygon = selected.Polygon.Select(v => new { xM = v.XM, zM = v.ZM }) },
            bufferM, fence = FenceOf(view), workPlanApproved = view.Approved is not null,
            trees = StandingTrees(snapshot, index, bufferM, TreeTabAssessment(view, activeState)),
            plantedSaplings = PlantedSaplings(snapshot, index, bufferM),
            stumps = HarvestStumps(snapshot, index, bufferM),
            // Contract 2 members follow every older field, so a contract-1 reader sees the same fields in the same order.
            observeOnly = live.ObserveOnly, walk = live.Walk, objective = live.Objective, progress = live.Progress,
            rivalsOf = RivalsOf(view, index),
            regeneration = RegenerationOf(snapshot, index, bufferM),
            plannedPlanting = PlannedPlanting(snapshot, selected.AreaId),
        });
    }

    private static object BridgeStand(MultiAreaSessionView view)
    {
        var bounds = BoundsOf(view.Areas.SelectMany(a => a.Polygon));
        return new
        {
            bounds, widthM = bounds.MaxXM - bounds.MinXM, lengthM = bounds.MaxZM - bounds.MinZM,
            rackCount = view.Areas.Count, year = view.Source.EcologicalYear, elevationM = 0,
            coordinateFrame = "Local metres, +X east, +Z north, +Y up. Origin (0,0,0) is the experiment datum, west by minXM and south by minZM of the stand bounds.",
            // Additive and last: Core's versioned ground contract (TerrainElevationBlock). Every other height in these payloads
            // stays relative to the ground, so a client that draws hills adds the grid's height at each x, z itself.
            elevationGrid = TerrainElevationBridge.For(view.Terrain),
        };
    }

    private Task RackMapSummaryAsync(HttpContext context)
    {
        if (context.Request.Query.Count != 0)
            return WriteErrorAsync(context, 400, "BadRequest", "The map summary covers every rack and takes no parameters.");

        // Read one committed stand without polling the walk or advancing lease expiry.
        MultiAreaCompositeUiSnapshot snapshot;
        MultiSessionState activeState;
        HudEconomy? economy;
        lock (multiHost.SyncLock)
        {
            activeState = multiHost.Current;
            snapshot = activeState.Adapter.ReadCompositeUiSnapshot();
            economy = TryReadHudEconomy(activeState.Session, snapshot.View);
        }
        return WriteJsonAsync(context, 200, RackMapSummaryForSession(snapshot, activeState, economy));
    }

    private static object RackMapSummary(MultiAreaCompositeUiSnapshot snapshot) =>
        RackMapSummaryForSession(snapshot, null, null);

    private static object RackMapSummaryForSession(MultiAreaCompositeUiSnapshot snapshot, MultiSessionState? activeState,
        HudEconomy? economy)
    {
        var view = snapshot.View;
        var trees = StandingTrees(snapshot, null, 0, TreeTabAssessment(view, activeState)).ToLookup(t => t.RackIndex);
        return new
        {
            stand = BridgeStand(view), fence = FenceOf(view), workPlanApproved = view.Approved is not null,
            racks = view.Areas.Select((area, index) => new
            {
                index, area.AreaId, bounds = BoundsOf(area.Polygon),
                polygon = area.Polygon.Select(v => new { xM = v.XM, zM = v.ZM }),
                cropTreeCount = area.CropTreeIds.Count, habitatTreeCount = area.HabitatTreeIds.Count,
                pendingFellCount = trees[index].Count(t => t.PendingFell),
                approvedFellCount = trees[index].Count(t => t.ApprovedFell),
                trees = trees[index].Select(t => new MapTree(t.TreeId, t.xM, t.zM, t.SpeciesId, t.IsLiving,
                    t.SitkaVisualForm, t.CropTree, t.HabitatTree, t.PendingFell, t.ApprovedFell)),
            }),
            hud = new { racks = HudRacks(snapshot), economy },
        };
    }

    private static IEnumerable<object> HudRacks(MultiAreaCompositeUiSnapshot snapshot)
    {
        var lifecycle = snapshot.Readout.DeadwoodLifecycle;
        for (int index = 0; index < snapshot.View.Areas.Count; index++)
        {
            string areaId = snapshot.View.Areas[index].AreaId;
            var canopy = snapshot.Readout.Areas[index].Canopy;
            var summary = lifecycle?.Areas.FirstOrDefault(a => a.AreaId == areaId)?.Summary;
            // With decay, the record list also contains standing and fully decayed stems.
            yield return new
            {
                index, areaId,
                deadwoodLogCount = lifecycle is null ? canopy.FallenDeadwoodCount : summary?.FallenCount,
                deadwoodVolumeM3 = summary?.TotalVolumeM3,
                areaM2 = summary is null ? (double?)null : canopy.PolygonAreaM2,
            };
        }
    }

    private sealed record HudEconomy(long CashBalanceCents, string CashBalanceDisplay,
        int RemainingLandownerMinutes, string RemainingLandownerHoursDisplay);

    private static HudEconomy? TryReadHudEconomy(MultiAreaContinuation session, MultiAreaSessionView view)
    {
        if (!session.SelectedModels.IsEconomyEnabled) return null;
        try
        {
            // Only committed balances belong here. The Stand Map's full snapshot also quotes pending work.
            var economy = session.ReadEconomyView();
            if (economy.SessionId != view.SessionId || economy.Source != view.Source ||
                economy.PlanStateRevision != view.PlanStateRevision) return null;
            return new HudEconomy(economy.CashBalanceCents, EconomyDefaults.FormatEuros(economy.CashBalanceCents),
                economy.RemainingLandownerMinutes, FormatMinutesAndHours(economy.RemainingLandownerMinutes));
        }
        catch (P1Refusal)
        {
            return null;
        }
    }

    // Most trees are unmarked. Omitted mark flags mean false, as for a fresh Unity DTO.
    private sealed record MapTree(string TreeId, float xM, float zM, string SpeciesId, bool IsLiving,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? SitkaVisualForm,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool CropTree,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool HabitatTree,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool PendingFell,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool ApprovedFell);

    private sealed record BridgeBounds(double MinXM, double MinZM, double MaxXM, double MaxZM);

    private static BridgeBounds BoundsOf(IEnumerable<MultiAreaVertex> vertices) =>
        new(vertices.Min(v => v.XM), vertices.Min(v => v.ZM), vertices.Max(v => v.XM), vertices.Max(v => v.ZM));

    // A null selection returns each standing stem once in its own rack, without a buffer.
    private static IEnumerable<LiveStandingTree> StandingTrees(MultiAreaCompositeUiSnapshot snapshot, int? index, double bufferM,
        MarteloscopeStandAssessment marteloscope)
    {
        var view = snapshot.View;
        var pending = view.Pending.Select(order => order.TreeId).ToHashSet(StringComparer.Ordinal);
        // Approval moves the orders out of Pending, so without this an approved Fell would look unmarked.
        var approved = (view.Approved?.Orders ?? []).Where(order => order.Action == WorkAction.Fell)
            .Select(order => order.TreeId).ToHashSet(StringComparer.Ordinal);
        for (int i = 0; i < view.Areas.Count; i++)
        {
            var area = view.Areas[i];
            var deadwood = snapshot.Readout.Areas[i].Canopy.FallenDeadwood;
            var snags = deadwood.Where(d => d.Life is { Posture: DeadwoodPosture.Standing,
                    Stage: not DeadwoodDecayStage.CompleteBreakdown })
                .Select(d => d.TreeId).ToHashSet(StringComparer.Ordinal);
            foreach (var tree in area.Trees)
            {
                if (!tree.IsLiving)
                {
                    if (LifeStates.Of(tree) != LifeState.BiologicallyDead) continue;
                    // Without ongoing decay, use Core's initial posture. With decay, a missing
                    // record (e.g. extracted timber) or a completed record cannot be a snag.
                    bool standing = snapshot.Readout.DeadwoodLifecycle is null
                        ? DeadwoodStem.InitialPosture(DeadwoodLifecycleRules.EntryKindFor(tree.Death!.Cause)) == DeadwoodPosture.Standing
                        : snags.Contains(tree.TreeId);
                    if (!standing) continue;
                }
                if (index is int selected && i != selected && !WithinBuffer(tree, view.Areas[selected].Polygon, bufferM))
                    continue;

                // Stem form and candidate flags for living stems only (null for a snag), after every older field.
                var assessment = tree.IsLiving ? marteloscope.Find(tree.TreeId) : null;
                string species = snapshot.Ecology?.SpeciesByTreeId.GetValueOrDefault(tree.TreeId) ?? Phase2Species.SitkaId;
                yield return new LiveStandingTree(tree.TreeId, area.AreaId, i, index.HasValue && i != index, tree.XM, 0, tree.ZM,
                    species, tree.HeightM, tree.DbhCm, tree.CrownRadiusM, tree.IsLiving,
                    area.CropTreeIds.Contains(tree.TreeId), area.HabitatTreeIds.Contains(tree.TreeId),
                    pending.Contains(tree.TreeId), approved.Contains(tree.TreeId), FormOf(assessment), CandidateOf(assessment),
                    SitkaVisualForm.Resolve(assessment, species, marteloscope.MedianCompetitionIndex));
            }
        }
    }

    // Keep scenery out of trees: older players treat every entry there as a standing stem.
    // speciesId comes from the same Core species map as trees, so a felled oak or beech keeps its species.
    // The map leaves Sitka spruce out (and is absent when the species model is off), so a missing entry is Sitka spruce.
    private static IEnumerable<object> HarvestStumps(MultiAreaCompositeUiSnapshot snapshot, int index, double bufferM)
    {
        var view = snapshot.View;
        for (int i = 0; i < view.Areas.Count; i++)
        {
            var area = view.Areas[i];
            foreach (var tree in area.Trees)
            {
                if (LifeStates.Of(tree) != LifeState.FelledStump) continue;
                if (i != index && !WithinBuffer(tree, view.Areas[index].Polygon, bufferM)) continue;
                yield return new
                {
                    tree.TreeId, area.AreaId, rackIndex = i, inBuffer = i != index,
                    xM = tree.XM, yM = 0, zM = tree.ZM, tree.DbhCm, fellYear = tree.Death!.EcologicalYear,
                    speciesId = snapshot.Ecology?.SpeciesByTreeId.GetValueOrDefault(tree.TreeId) ?? Phase2Species.SitkaId,
                };
            }
        }
    }

    // Living planted juveniles of every species (not yet promoted to adult trees) in the selected rack and its edge buffer,
    // with the shelter state Core already derived. Core keeps all planted species in this one list and natural plants
    // elsewhere (see NaturalPlants). The 3D view only draws them.
    private static IEnumerable<object> PlantedSaplings(MultiAreaCompositeUiSnapshot snapshot, int index, double bufferM)
    {
        var ecology = snapshot.Ecology;
        if (ecology is null) yield break;
        var areas = snapshot.View.Areas;
        var rackOf = RackIndexByAreaId(areas);
        // A juvenile can be sheltered again after a shelter expires; any effective shelter wins.
        var shelters = ecology.Shelters.GroupBy(s => s.JuvenileId, StringComparer.Ordinal)
            .ToDictionary(g => g.Key, g => g.Any(s => s.IsEffective), StringComparer.Ordinal);
        foreach (var juvenile in ecology.Planted.OrderBy(j => j.JuvenileId, StringComparer.Ordinal))
        {
            if (!juvenile.Alive || !juvenile.IsActive) continue;
            int rack = rackOf[juvenile.AreaId];
            if (rack != index && !WithinBuffer(juvenile.XM, juvenile.ZM, areas[index].Polygon, bufferM)) continue;
            bool hasShelter = shelters.TryGetValue(juvenile.JuvenileId, out bool active);
            yield return new
            {
                id = juvenile.JuvenileId, species = PlantedSpeciesName(juvenile.SpeciesId), xM = juvenile.XM, zM = juvenile.ZM, heightM = juvenile.HeightM,
                hasShelter, shelterActive = hasShelter && active,
            };
        }
    }

    private static bool WithinBuffer(AnnualTree tree, IReadOnlyList<MultiAreaVertex> polygon, double metres) =>
        WithinBuffer(tree.XM, tree.ZM, polygon, metres);

    // Racks do not overlap. For an outside stem the nearest point lies on an edge
    // (possibly its endpoint), even on the angled boundaries of the built-in experiment.
    private static bool WithinBuffer(float xM, float zM, IReadOnlyList<MultiAreaVertex> polygon, double metres)
    {
        var a = polygon[^1];
        foreach (var b in polygon)
        {
            double dx = b.XM - a.XM, dz = b.ZM - a.ZM;
            double x = xM - a.XM, z = zM - a.ZM;
            double t = Math.Clamp((x * dx + z * dz) / (dx * dx + dz * dz), 0, 1);
            x -= t * dx;
            z -= t * dz;
            if (x * x + z * z <= metres * metres) return true;
            a = b;
        }
        return false;
    }

    // RivalOf, RequestId and WalkId are optional contract-2 members (MultiApi.UnityBridge.Live.cs). Planting is optional too
    // (MultiApi.UnityBridge.Planting.cs); only a request that sends it may leave Proposals out.
    private sealed record Proposal(string TreeId, string Mark, string? RivalOf = null);
    private sealed record ProposalRequest(string LeaseId, MultiAreaFence Fence, Proposal[] Proposals,
        string? RequestId = null, Guid? WalkId = null, PlantingProposal[]? Planting = null);
    private sealed record ProposalResult(string TreeId, string Mark, bool Accepted, string Code, string Reason, object? Tree);

    private async Task ProposalsAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<ProposalRequest>(context, [.. MultiFenceMembers, "leaseId", "proposals"],
            optionalWith: ("proposals", "planting"));
        if (request is null) return;
        request = request with { Proposals = request.Proposals ?? [] };
        if (string.IsNullOrWhiteSpace(request.LeaseId) || (request.Proposals.Length == 0 && request.Planting is not { Length: > 0 }) ||
            request.Proposals.Any(p => p is null || string.IsNullOrEmpty(p.TreeId) || p.TreeId.Length > MaxIdLength ||
                p.TreeId.Any(c => char.IsWhiteSpace(c) || char.IsControl(c)) ||
                p.Mark is not ("CropTree" or "HabitatTree" or "PendingFell" or "ClearMark")))
        {
            await WriteErrorAsync(context, 400, "BadRequest",
                "Send a leaseId and a non-empty proposals list with a treeId and a supported mark for each tree.");
            return;
        }
        if ((LiveProposalProblem(request) ?? PlantingProblem(request.Planting)) is { } problem)
        {
            await WriteErrorAsync(context, 400, "BadRequest", problem + "; nothing changed");
            return;
        }
        string? bodyHash = request.RequestId is null ? null : RequestHash(request);

        // Reject every occurrence of a repeated ID, regardless of proposal order.
        var duplicates = request.Proposals.GroupBy(p => p.TreeId).Where(g => g.Count() > 1)
            .Select(g => g.Key).ToHashSet(StringComparer.Ordinal);
        await BridgeWriteAsync(context, () =>
        {
            if (LiveProposalGateLocked(request, bodyHash) is { } answered) return answered;
            var active = multiHost.Current;
            var view = active.Adapter.Read();
            if (ValidateFenceNotice(request.Fence, view) is { } stale) return stale;
            var reply = ApplyProposalsLocked(active.Session, view, request, duplicates);
            // Remember only a completed batch. A lease lost before the first command returns a Notice instead.
            if (request.RequestId is { } requestId && reply is not Notice) walk!.Requests.Remember(requestId, bodyHash!, reply);
            return reply;
        });
    }

    private object ApplyProposalsLocked(MultiAreaContinuation session, MultiAreaSessionView view,
        ProposalRequest request, HashSet<string> duplicates)
    {
        var results = new List<ProposalResult>();
        foreach (var item in request.Proposals)
        {
            var id = item.TreeId;
            var area = view.Areas.FirstOrDefault(a => a.Trees.Any(t => t.TreeId == id));
            try
            {
                if (duplicates.Contains(id))
                    throw new P1Refusal("DuplicateProposal", "Send only one proposal for this tree.");
                // Crop and Habitat commands otherwise allow changing trees outside the approved orders.
                if (view.Approved is not null)
                    throw new P1Refusal("WorkPlanAlreadyApproved", "Cancel the approved Work Plan before editing.");
                if (area is null)
                    throw new P1Refusal("UnknownTreeId", "No tree with this ID exists in the current woodland.");
                if (OutsideLiveWalkRack(view, area))
                    throw new P1Refusal("UnknownTreeId", "This tree is outside this rack. You can only mark trees in the rack you are walking.");

                bool crop = area.CropTreeIds.Contains(id);
                bool habitat = area.HabitatTreeIds.Contains(id);
                bool pending = view.Pending.Any(o => o.TreeId == id);
                var fence = FenceOf(view);
                // Unlock cannot interleave. Check monotonic expiry again at each command boundary,
                // even if resolving a large batch took the rest of the lease.
                if (RemainingSecondsLocked() == 0)
                {
                    if (results.All(r => !r.Accepted)) return InvalidLease;
                    throw new P1Refusal(InvalidLease.Code, InvalidLease.Message);
                }
                (MultiAreaCommandResult command, string reason) = item.Mark switch
                {
                    "CropTree" => (session.MarkCrop(fence, area.AreaId, id),
                        habitat ? "Replaced Habitat Tree with Crop Tree." : "Marked as a Crop Tree."),
                    "HabitatTree" => (session.MarkHabitat(fence, area.AreaId, id),
                        crop ? "Replaced Crop Tree with Habitat Tree." : "Marked as a Habitat Tree."),
                    // Through the Scenario 2 rack-order choke point (the engine's own AddPending on every other woodland).
                    "PendingFell" => (session.AddFellOrder(fence, area.AreaId, id, FellReason(view, id, item.RivalOf)),
                        "Added a pending Fell order."),
                    "ClearMark" when crop => (session.UnmarkCrop(fence, area.AreaId, id), "Removed the Crop Tree mark."),
                    "ClearMark" when habitat => (session.UnmarkHabitat(fence, area.AreaId, id), "Removed the Habitat Tree mark."),
                    "ClearMark" when pending => (session.RemoveFellOrder(fence, area.AreaId, id), "Removed the pending Fell order."),
                    _ => throw new P1Refusal("NothingToClear", "This tree has no mark or pending Fell order to clear."),
                };
                view = command.View;
                walk!.Record(id, crop ? "CropTree" : habitat ? "HabitatTree" : pending ? "PendingFell" : null, item.Mark);
                results.Add(new(id, item.Mark, true, "Accepted", reason, TreeMarksOf(view, id)));
            }
            catch (P1Refusal refusal)
            {
                // The engine uses one code for a queued Fell and a queued Prune. The snapshot shows only the Fell.
                results.Add(new(id, item.Mark, false, refusal.Code, refusal.Code == "WorkDuplicateTreeId"
                    ? "This tree already has a pending Fell or Prune order." : refusal.Message, TreeMarksOf(view, id)));
            }
        }
        var planted = new List<PlantingResult>();
        if (request.Planting is { Length: > 0 } planting)
        {
            // The same rule as for marks: a lease that ended before anything was accepted refuses the whole request.
            if (results.All(r => !r.Accepted) && RemainingSecondsLocked() == 0) return InvalidLease;
            view = ApplyPlantingLocked(session, view, planting, planted);
        }
        int accepted = results.Count(r => r.Accepted);
        int rejected = results.Count - accepted;
        var progress = walk!.Progress();
        // requestId is echoed only when the request named one, so a contract-1 reply keeps its old leading fields.
        if (planted.Count == 0)
            return request.RequestId is { } requestId
                ? new { requestId, fence = FenceOf(view), accepted, rejected, results, progress }
                : new { fence = FenceOf(view), accepted, rejected, results, progress };
        // Only a request with planting gets the planting member, last. accepted, rejected and results still count marks alone.
        var reply = new Dictionary<string, object>();
        if (request.RequestId is { } sentId) reply["requestId"] = sentId;
        reply["fence"] = FenceOf(view);
        reply["accepted"] = accepted;
        reply["rejected"] = rejected;
        reply["results"] = results;
        reply["progress"] = progress;
        reply["planting"] = new { accepted = planted.Count(p => p.Accepted), rejected = planted.Count(p => !p.Accepted), results = planted };
        return reply;
    }
}
