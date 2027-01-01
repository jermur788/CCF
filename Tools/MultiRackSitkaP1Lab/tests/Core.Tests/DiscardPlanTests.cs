using System.Text.Json.Nodes;
using SitkaP1.Core.NaturalProcesses;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

internal static class DiscardPlanTests
{
    internal static void Register()
    {
        T.Add("Discard: current, stale and empty plans through the real routes", () => Routes().GetAwaiter().GetResult());
        T.Add("Discard: mixed orders match individual removals through the next year", () => Compare(false));
        T.Add("Discard: approved work matches cancellation through the next year", () => Compare(true));
        T.Add("Discard: staged extraction rack matches individual removals", () =>
        {
            var batch = WorkingMixedForestHillsidePreset.CreateSession(StormModelVersion.StormFree).Session;
            var old = WorkingMixedForestHillsidePreset.CreateSession(StormModelVersion.StormFree).Session;
            foreach (var session in new[] { old, batch })
            {
                session.QueueExtractionRack(Fence(session.ReadView()), 54);
                var first = session.ReadView().Pending.First();
                session.SetFellingDisposition(Fence(session.ReadView()), first.AreaId, first.TreeId, FellingDisposition.KeepForUse);
            }
            RemoveIndividually(old);
            batch.DiscardPlan(Fence(batch.ReadView()));
            SameState(old, batch, "rack discarded");
        });
    }

    private static async Task Routes()
    {
        using var h = new Harness();
        static JsonNode FenceOf(JsonNode view) => new JsonObject
        {
            ["sessionId"] = view["sessionId"]!.DeepClone(), ["source"] = view["source"]!.DeepClone(),
            ["planStateRevision"] = view["planStateRevision"]!.DeepClone(),
        };
        var start = await h.Call("multi/view");
        var first = start["view"]!;
        var fence = FenceOf(first);
        var empty = await h.Call("multi/plan/discard", new { fence });
        T.True(JsonNode.DeepEquals(first, empty["view"]) && !(bool)empty["hasUnsavedProgress"]!, "empty is a clean no-op");
        foreach (var rack in first["areas"]!.AsArray())
        {
            var tree = rack!["trees"]!.AsArray().First(t => (bool)t!["isLiving"]!)!;
            var added = await h.Call("multi/pending/add", new { fence, areaId = rack["areaId"], treeId = tree["treeId"], reason = "Thinning" });
            fence = FenceOf(added["view"]!);
        }
        var pending = await h.Call("multi/view");
        var stale = await h.Call("multi/plan/discard", new { fence = FenceOf(first) }, 409);
        T.Eq("PlayerPlanStateStale", (string?)stale["refusal"]!["code"], "stale refusal");
        T.True(JsonNode.DeepEquals(pending, await h.Call("multi/view")), "no partial removal");
        var result = await h.Call("multi/plan/discard", new { fence });
        T.True((bool)result["hasUnsavedProgress"]! && result["view"]!["pending"]!.AsArray().Count == 0, "discarded and dirty");
    }

    private static MultiAreaContinuation Mixed(bool approved)
    {
        // This seeded first year has windthrow to salvage.
        var recipe = ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId) with
        {
            PresetId = null, Seed = 311, WidthM = 40, LengthM = 40, LaneCount = 2, StartAgeYears = 50, StemsPerHa = 900,
            JayWindstorms = new JayWindstormsOptions(true, true, OuterEdge.East, StormModelVersion.WindthrowV1),
        };
        var session = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2WithEconomy).Session;
        session.Advance(Fence(session.ReadView()), false);
        var frame = session.ReadCompositeUiSnapshot();
        var dead = frame.Readout.Areas.SelectMany(a => a.Canopy.FallenDeadwood).First(w => w.Cause == "windthrow");
        var ids = frame.View.Areas[0].Trees.Where(t => t.IsLiving).Select(t => t.TreeId).Take(3).ToArray();
        var prune = frame.View.Areas[1].Trees.First(t => t.IsLiving && frame.Ecology!.PruneStatusByTreeId[t.TreeId].Eligible);
        var cell = frame.Readout.Areas[1].Ground[0];
        var pt = Phase2Support.FindPoint(session, "MA-B", 1.0f);
        MultiAreaFence Current() => Fence(session.ReadView());
        session.MarkCrop(Current(), "MA-A", ids[0]);
        session.MarkHabitat(Current(), "MA-A", ids[1]);
        session.AddPending(Current(), "MA-A", ids[2], "Thinning");
        session.SetFellingDisposition(Current(), "MA-A", ids[2], FellingDisposition.KeepForUse);
        session.AddScheduledPrune(Current(), "MA-B", prune.TreeId);
        session.SetOrderExecutor(Current(), EconomyOrderKey.ForPrune("MA-B", prune.TreeId), WorkExecutor.Landowner);
        session.AddClearUndergrowth(Current(), "MA-B", cell.Column, cell.Row);
        session.AddSpotClear(Current(), "MA-B", pt.X, pt.Z);
        session.AddPlant(Current(), "MA-B", Phase2Species.BeechId, pt.X, pt.Z);
        session.AddShelter(Current(), "MA-B", pt.X, pt.Z);
        session.SetSalvage(Current(), dead.DeadwoodId, SalvageChoice.SellAndExtract);
        if (approved) session.Approve(Current());
        return session;
    }

    private static void RemoveIndividually(MultiAreaContinuation session)
    {
        MultiAreaFence Current() => Fence(session.ReadView());
        var root = Root(session);
        foreach (var o in root.Phase2!.PendingOrders.Reverse()) session.RemovePlanting(Current(), o.OrderId);
        foreach (var o in root.Stage5!.PendingClears) session.RemoveClearUndergrowth(Current(), o.AreaId, o.Column, o.Row);
        foreach (var o in root.Stage4!.PendingPrunes) session.RemovePrune(Current(), o.AreaId, o.TreeId);
        foreach (var o in root.JayWindstorms?.PendingSalvage ?? []) session.SetSalvage(Current(), o.DeadwoodId, SalvageChoice.LeaveAsFallenDeadwood);
        foreach (var o in root.Pending) session.RemoveFellOrder(Current(), o.AreaId, o.TreeId);
    }

    private static void Compare(bool approved)
    {
        var old = Mixed(approved);
        var batch = Mixed(approved);
        SameState(old, batch, "same start");
        var before = Root(batch);
        var fence = Fence(batch.ReadView());
        T.Refuses("PlayerSessionMismatch", () => batch.DiscardPlan(Fence(old.ReadView())));
        T.Refuses("PlayerSourceStale", () => batch.DiscardPlan(fence with { Source = fence.Source with { EcologicalYear = 0 } }));
        T.Refuses("PlayerPlanStateStale", () => batch.DiscardPlan(fence with { PlanStateRevision = 0 }));
        T.True(ReferenceEquals(before, Root(batch)), "all three fence refusals preserve the entire root");
        if (approved) old.CancelApproved(Fence(old.ReadView()));
        else RemoveIndividually(old);
        batch.DiscardPlan(fence);
        var after = Root(batch);
        T.True(!after.HasUnexecutedWork && before.Areas == after.Areas && before.StandRecords == after.StandRecords &&
            before.Events == after.Events && before.AnnualHistory == after.AnnualHistory, "trees, marks and history untouched");
        T.Eq(before.Economy!.CashBalanceCents, after.Economy!.CashBalanceCents, "cash");
        T.Eq(fence.Source, batch.ReadView().Source, "stand and year");
        SameState(old, batch, "discarded");
        old.Advance(Fence(old.ReadView()), false);
        batch.Advance(Fence(batch.ReadView()), false);
        SameState(old, batch, "one year later");
    }

    private static void SameState(MultiAreaContinuation old, MultiAreaContinuation batch, string when)
    {
        T.Eq(old.ProgressMarker(), batch.ProgressMarker(), when + " progress marker");
        T.True(ScenarioTwoHillsideTests.SaveText(old) == ScenarioTwoHillsideTests.SaveText(batch), when + " full save");
    }
}
