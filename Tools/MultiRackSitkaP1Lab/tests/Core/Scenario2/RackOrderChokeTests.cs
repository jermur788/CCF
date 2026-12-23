using static SitkaP1.Core.Scenario2.Tests.Support;
using static SitkaP1.Core.Scenario2.Tests.WorkingWoodlandTests;

namespace SitkaP1.Core.Scenario2.Tests;

// The Scenario 2 rack-order choke point (WorkingMixedForestRackOrderChoke.cs): every server route that adds or removes one
// Fell order goes through AddFellOrder / RemoveFellOrder. Each way a tree can come back is crossed with a Crop or Habitat
// detour where the player can take one, and with both non-sale destinations, and always ends in Approve -> Execute with the
// rack recorded, every strip tree felled and the retained volume the quote froze.
internal static class RackOrderChokeTests
{
    private const double Centre = 10;
    private static MultiAreaContinuation Start() => WorkingMixedForestPreset.CreateSession().Session;

    internal static void Register()
    {
        T.Add("Every way of putting a rack tree back, with a Crop or Habitat detour and a non-sale destination, executes as the rack", Matrix);
        T.Add("Put back of several trees gives each its own remembered destination, and the rack executes whole", PutBackSeveral);
        T.Add("After a load the destinations are unknown: the screen is told, and the trees come back as Sell & Extract", UnknownAfterLoad);
        T.Add("The staged rack names only trees really kept as a Crop or Habitat Tree", HeldTrees);
        T.Add("Removing the last rack order leaves nothing to return to: a re-add is ordinary thinning", LastOrder);
        T.Add("Every other woodland adds and removes exactly as the engine's own commands, even with a rack queued", OtherWoodlandUnchanged);
    }

    private static Dictionary<string, FellingDisposition> Dispositions(MultiAreaContinuation c) =>
        c.ReadEconomyView().PendingFellDispositions.ToDictionary(p => p.Key.TargetKey, p => p.Value, StringComparer.Ordinal);

    private static int Living(MultiAreaContinuation c) => Root(c).Areas.Sum(a => a.State.Trees.Count(t => t.IsLiving));

    private delegate void PutBack(MultiAreaContinuation c, MultiAreaWorkOrder order, FellingDisposition chosen);

    // Each path, as the server sees it. "By hand" is every caller of pending/add: the Fell button, middle click, Spacebar,
    // a competitor tick, the Habitat confirmation, Extend Treatment and the 3D walk all reach AddFellOrder.
    private static readonly (string Name, PutBack Do)[] Paths =
    [
        ("re-added by hand", (c, o, _) =>
        {
            c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
            c.AddFellOrder(Fence(c), o.AreaId, o.TreeId, "Owner-selected felling");
        }),
        ("Put back", (c, o, _) =>
        {
            c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
            c.ReturnRackOrders(Fence(c), [new RackOrderReturn(o.AreaId, o.TreeId, null, false)]);
        }),
        ("Z after removal", (c, o, d) =>
        {
            c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
            c.ReturnRackOrders(Fence(c), [new RackOrderReturn(o.AreaId, o.TreeId, d, false)]);
        }),
        ("Crop: Z of Remove Fell Mark & Set as Crop Tree", (c, o, _) =>
        {
            c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
            c.MarkCrop(Fence(c), o.AreaId, o.TreeId);
            c.ReturnRackOrders(Fence(c), [new RackOrderReturn(o.AreaId, o.TreeId, null, RemoveCropMark: true)]);
        }),
        ("Crop: mark removed, then added to the Fell Plan", (c, o, _) =>
        {
            c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
            c.MarkCrop(Fence(c), o.AreaId, o.TreeId);
            c.UnmarkCrop(Fence(c), o.AreaId, o.TreeId);
            c.AddFellOrder(Fence(c), o.AreaId, o.TreeId, "Owner-selected felling");
        }),
        ("Habitat: Remove designation and add to Fell Plan", (c, o, _) =>
        {
            c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
            c.MarkHabitat(Fence(c), o.AreaId, o.TreeId);
            c.UnmarkHabitat(Fence(c), o.AreaId, o.TreeId);
            c.AddFellOrder(Fence(c), o.AreaId, o.TreeId, "Owner-selected felling");
        }),
        ("Habitat: Z twice (the mark off, then the order back)", (c, o, _) =>
        {
            c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
            c.MarkHabitat(Fence(c), o.AreaId, o.TreeId);
            c.UnmarkHabitat(Fence(c), o.AreaId, o.TreeId);
            c.ReturnRackOrders(Fence(c), [new RackOrderReturn(o.AreaId, o.TreeId, null, false)]);
        }),
    ];

    private static void Matrix()
    {
        foreach (var (name, path) in Paths)
        foreach (var chosen in new[] { FellingDisposition.KeepForUse, FellingDisposition.LeaveAsDeadwood })
        {
            string what = name + " with " + chosen;
            var c = Start();
            var rack = c.QueueExtractionRack(Fence(c), Centre).View.Pending;
            var tree = rack[2];
            var other = rack[10];
            c.SetFellingDisposition(Fence(c), tree.AreaId, tree.TreeId, chosen);
            c.SetFellingDisposition(Fence(c), other.AreaId, other.TreeId, FellingDisposition.KeepForUse);
            path(c, tree, chosen);
            var root = Root(c);
            T.True(root.Pending.Count == rack.Count && root.Pending.All(o => o.Reason == tree.Reason), what + ": every order carries the rack reason");
            T.True(c.ReadStagedExtractionRack()!.IsComplete, what + ": the rack is complete again");
            T.True(!root.Areas[0].CropTreeIds.Contains(tree.TreeId) && !root.Records.IsHabitat(tree.AreaId, tree.TreeId), what + ": no mark left");
            var d = Dispositions(c);
            T.True(d[tree.TreeId] == chosen && d[other.TreeId] == FellingDisposition.KeepForUse, what + ": both destinations as set");
            Reload(c); // the draft passes the save validator (PlanStateRevision consistent)
            ExecuteAsRack(c, rack.Count, keep: chosen == FellingDisposition.KeepForUse ? [tree.TreeId, other.TreeId] : [other.TreeId],
                leave: chosen == FellingDisposition.LeaveAsDeadwood ? [tree.TreeId] : [], what);
        }
    }

    // Approve -> Execute: the rack is recorded with every strip tree, exactly that many trees die, the frozen destinations
    // are the expected ones and the retained volume is the volume of the Keep for Own Use stems.
    private static void ExecuteAsRack(MultiAreaContinuation c, int stems, string[] keep, string[] leave, string what)
    {
        int living = Living(c);
        long retainedBefore = Root(c).Economy!.RetainedTimber.RetainedTimberCm3;
        c.Approve(Fence(c));
        var quote = Root(c).Economy!.ApprovedQuote!.Quote.HarvestJob!;
        var lines = quote.StemDispositions;
        T.True(lines.Where(l => l.Disposition == FellingDisposition.KeepForUse).Select(l => l.TreeId).Order(StringComparer.Ordinal)
            .SequenceEqual(keep.Order(StringComparer.Ordinal)), what + ": the frozen Keep for Own Use stems");
        T.True(lines.Where(l => l.Disposition == FellingDisposition.LeaveAsDeadwood).Select(l => l.TreeId).Order(StringComparer.Ordinal)
            .SequenceEqual(leave.Order(StringComparer.Ordinal)), what + ": the frozen Leave as Fallen Deadwood stems");
        long expectedRetained = lines.Where(l => l.Disposition == FellingDisposition.KeepForUse).Sum(l => l.StemVolumeCm3);
        T.True(expectedRetained > 0 && quote.RetainedStemVolumeCm3 == expectedRetained, what + ": the quote retains the Keep stems' volume");
        var plan = Root(c).Approved!;
        c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
        var cut = c.ReadExecutedExtractionRacks();
        T.True(cut.Count == 1 && cut[0].CentreXM == Centre && cut[0].FellCount == stems, what + ": the rack is recorded with all " + stems + " trees");
        T.Eq(living - stems, Living(c), what + ": exactly the strip trees were felled");
        T.Eq(retainedBefore + expectedRetained, Root(c).Economy!.RetainedTimber.RetainedTimberCm3, what + ": the retained volume");
        Reload(c);
    }

    private static void PutBackSeveral()
    {
        var c = Start();
        var rack = c.QueueExtractionRack(Fence(c), Centre).View.Pending;
        var (keep, leave, sell) = (rack[2], rack[5], rack[7]);
        c.SetFellingDisposition(Fence(c), keep.AreaId, keep.TreeId, FellingDisposition.KeepForUse);
        c.SetFellingDisposition(Fence(c), leave.AreaId, leave.TreeId, FellingDisposition.LeaveAsDeadwood);
        foreach (var o in new[] { keep, leave, sell }) c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
        var staged = c.ReadStagedExtractionRack()!;
        T.Eq(3, staged.ReturnableTrees.Count, "three trees can go back");
        T.True(staged.KnownReturnChoices[(keep.AreaId, keep.TreeId)] == FellingDisposition.KeepForUse &&
            staged.KnownReturnChoices[(leave.AreaId, leave.TreeId)] == FellingDisposition.LeaveAsDeadwood &&
            staged.KnownReturnChoices[(sell.AreaId, sell.TreeId)] == FellingDisposition.SellAndExtract, "the screen is told each remembered destination");
        int revision = Root(c).PlanStateRevision;
        c.ReturnRackOrders(Fence(c), staged.ReturnableTrees.Select(o => new RackOrderReturn(o.AreaId, o.TreeId, null, false)).ToArray());
        var d = Dispositions(c);
        T.True(d[keep.TreeId] == FellingDisposition.KeepForUse && d[leave.TreeId] == FellingDisposition.LeaveAsDeadwood && !d.ContainsKey(sell.TreeId),
            "each comes back with its own destination");
        T.Eq(revision + 3 + 2, Root(c).PlanStateRevision, "one step per order and per non-sale destination");
        T.True(c.ReadStagedExtractionRack()!.IsComplete, "the rack is whole");
        ExecuteAsRack(c, rack.Count, keep: [keep.TreeId], leave: [leave.TreeId], "Put back of three trees");
    }

    private static void UnknownAfterLoad()
    {
        var c = Start();
        var rack = c.QueueExtractionRack(Fence(c), Centre).View.Pending;
        var t = rack[2];
        c.SetFellingDisposition(Fence(c), t.AreaId, t.TreeId, FellingDisposition.KeepForUse);
        c.RemoveFellOrder(Fence(c), t.AreaId, t.TreeId);
        T.True(c.ReadStagedExtractionRack()!.KnownReturnChoices.ContainsKey((t.AreaId, t.TreeId)), "known before saving");
        var loaded = Reload(c);
        var staged = loaded.ReadStagedExtractionRack()!;
        T.True(staged.ReturnableTrees.Any(o => o.TreeId == t.TreeId) && staged.KnownReturnChoices.Count == 0,
            "after the load the tree can still go back, but its destination is unknown (nothing about it is saved)");
        loaded.AddFellOrder(Fence(loaded), t.AreaId, t.TreeId, "Owner-selected felling");
        T.True(loaded.ReadStagedExtractionRack()!.IsComplete && Dispositions(loaded).Count == 0, "it comes back as Sell & Extract, as the screen said");
        // An explicit destination still wins over memory.
        var c2 = Start();
        var r2 = c2.QueueExtractionRack(Fence(c2), Centre).View.Pending;
        c2.SetFellingDisposition(Fence(c2), r2[2].AreaId, r2[2].TreeId, FellingDisposition.KeepForUse);
        c2.RemoveFellOrder(Fence(c2), r2[2].AreaId, r2[2].TreeId);
        c2.ReturnRackOrders(Fence(c2), [new RackOrderReturn(r2[2].AreaId, r2[2].TreeId, FellingDisposition.LeaveAsDeadwood, false)]);
        T.True(Dispositions(c2)[r2[2].TreeId] == FellingDisposition.LeaveAsDeadwood, "a named destination is used as named");
    }

    private static void HeldTrees()
    {
        var c = Start();
        var rack = c.QueueExtractionRack(Fence(c), Centre).View.Pending;
        T.True(c.ReadStagedExtractionRack()!.HeldTrees.Count == 0, "a complete rack holds nothing back");
        var (crop, habitat, plain) = (rack[2], rack[5], rack[7]);
        foreach (var o in new[] { crop, habitat, plain }) c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
        T.True(c.ReadStagedExtractionRack()!.HeldTrees.Count == 0, "trees only taken out are not called kept");
        c.MarkCrop(Fence(c), crop.AreaId, crop.TreeId);
        c.MarkHabitat(Fence(c), habitat.AreaId, habitat.TreeId);
        var staged = c.ReadStagedExtractionRack()!;
        T.True(staged.HeldTrees.Count == 2 && staged.HeldTrees.Single(h => !h.Habitat).TreeId == crop.TreeId &&
            staged.HeldTrees.Single(h => h.Habitat).TreeId == habitat.TreeId, "exactly the Crop and the Habitat Tree are named as kept");
        T.True(staged.ReturnableTrees.Select(o => o.TreeId).SequenceEqual([plain.TreeId]), "only the unmarked tree goes straight back");
        // The Habitat tree back by the confirmation path: no longer held, the rack takes it.
        c.UnmarkHabitat(Fence(c), habitat.AreaId, habitat.TreeId);
        c.AddFellOrder(Fence(c), habitat.AreaId, habitat.TreeId, "Owner-selected felling");
        T.True(c.ReadStagedExtractionRack()!.HeldTrees.Select(h => h.TreeId).SequenceEqual([crop.TreeId]) &&
            Root(c).Pending.Last().Reason == crop.Reason, "the Habitat tree went back into the rack; only the Crop Tree is still held");
    }

    private static void LastOrder()
    {
        var c = Start();
        var rack = c.QueueExtractionRack(Fence(c), Centre).View.Pending;
        foreach (var o in rack) c.RemoveFellOrder(Fence(c), o.AreaId, o.TreeId);
        T.True(c.ReadStagedExtractionRack() is null, "no rack is staged once its last order is out");
        T.Eq("RackNotStaged", RefusalOf(() => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(rack[0].AreaId, rack[0].TreeId, null, false)])),
            "the engine still refuses a return without a staged rack");
        c.AddFellOrder(Fence(c), rack[0].AreaId, rack[0].TreeId, "Owner-selected felling");
        T.True(Root(c).Pending.Single().Reason == "Owner-selected felling", "a re-added tree is ordinary thinning, never a rack order");
        Reload(c);
    }

    private static void OtherWoodlandUnchanged()
    {
        // The three-species preset can queue a rack in the engine, but it is not Scenario 2: both twins must stay identical.
        var a = WorkingMixedForestPreset.CreateThreeSpeciesSession().Session;
        var b = WorkingMixedForestPreset.CreateThreeSpeciesSession().Session;
        T.True(!a.IsWorkingMixedForest, "not Scenario 2");
        var rack = a.QueueExtractionRack(Fence(a), Centre).View.Pending;
        b.QueueExtractionRack(Fence(b), Centre);
        var t = rack[2];
        a.RemoveFellOrder(Fence(a), t.AreaId, t.TreeId);
        b.RemovePending(Fence(b), t.AreaId, t.TreeId);
        a.AddFellOrder(Fence(a), t.AreaId, t.TreeId, "Thinning");
        b.AddPending(Fence(b), t.AreaId, t.TreeId, "Thinning");
        T.True(Root(a).Pending.Select(o => (o.TreeId, o.Reason)).SequenceEqual(Root(b).Pending.Select(o => (o.TreeId, o.Reason))) &&
            Root(a).PlanStateRevision == Root(b).PlanStateRevision && Root(a).Pending.Last().Reason == "Thinning",
            "the same plan and revision as the engine's own AddPending (an ordinary order)");
        T.True(a.ReadStagedExtractionRack()!.KnownReturnChoices.Count == 0, "nothing is remembered outside Scenario 2");
        T.Eq(RefusalOf(() => b.AddPending(Fence(b), t.AreaId, rack[3].TreeId, "")), RefusalOf(() => a.AddFellOrder(Fence(a), t.AreaId, rack[3].TreeId, "")),
            "the same refusal");
    }

    private static string? RefusalOf(Action a)
    {
        try { a(); }
        catch (P1Refusal e) { return e.Code; }
        return null;
    }
}
