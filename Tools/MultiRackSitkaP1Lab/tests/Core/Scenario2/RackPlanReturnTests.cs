using static SitkaP1.Core.Scenario2.Tests.Support;
using static SitkaP1.Core.Scenario2.Tests.WorkingWoodlandTests;

namespace SitkaP1.Core.Scenario2.Tests;

// The Scenario 2 return seam (WorkingMixedForestRackPlanReturns.cs): Edit plan on an approved rack plan, and putting trees
// taken out of a draft rack back in. Both are atomic: a refusal leaves the very same root. Each committed state must pass the
// save validator (Reload) so PlanStateRevision stays consistent.
internal static class RackPlanReturnTests
{
    private static MultiAreaContinuation Start() => WorkingMixedForestPreset.CreateSession().Session;

    internal static void Register()
    {
        T.Add("Trees a draft rack can take back are exactly the trees taken out of it, at every offered position", Returnable);
        T.Add("Edit plan returns an approved mixed rack plan to draft whole, with its destinations and executors", EditPlanMixed);
        T.Add("Edit plan refuses, changing nothing, when it cannot return the plan safely", EditPlanRefusals);
        T.Add("Undo of Remove Fell Mark & Set as Crop Tree puts the rack order back with its destination in one change", UndoCropSwap);
        T.Add("A rack tree marked as a Habitat Tree is not put back until the Habitat mark is removed", HabitatEquivalent);
        T.Add("Putting trees back never adds an arbitrary, retained, dead, duplicate or surplus tree, and is all or nothing", ReturnRefusals);
    }

    private static Dictionary<string, FellingDisposition> Dispositions(MultiAreaContinuation c) =>
        c.ReadEconomyView().PendingFellDispositions.ToDictionary(p => p.Key.TargetKey, p => p.Value, StringComparer.Ordinal);

    private static string? RefusalOf(Action a)
    {
        try { a(); }
        catch (P1Refusal e) { return e.Code; }
        return null;
    }

    // A refusal with the given code that leaves the very same root behind.
    private static void RefusesUnchanged(MultiAreaContinuation c, string code, Action a, string what)
    {
        var before = Root(c);
        T.Eq(code, RefusalOf(a), what);
        T.True(ReferenceEquals(before, Root(c)), what + ": nothing changed");
    }

    private static void Returnable()
    {
        var c = Start();
        foreach (double x in c.ReadExtractionRackSections().SelectMany(s => s.CandidateCentresXM))
        {
            var queued = c.QueueExtractionRack(Fence(c), x).View.Pending;
            T.True(c.ReadStagedExtractionRack()!.ReturnableTrees.Count == 0, "a complete rack has nothing to take back at " + x);
            foreach (var o in queued.Skip(1)) c.RemovePending(Fence(c), o.AreaId, o.TreeId);
            var staged = c.ReadStagedExtractionRack()!;
            T.True(staged.ReturnableTrees.Select(o => o.TreeId).SequenceEqual(queued.Skip(1).Select(o => o.TreeId).Order(StringComparer.Ordinal)) ||
                staged.ReturnableTrees.Select(o => o.TreeId).Order(StringComparer.Ordinal).SequenceEqual(queued.Skip(1).Select(o => o.TreeId).Order(StringComparer.Ordinal)),
                "returnable trees are exactly the removed rack trees at " + x);
            T.True(staged.ReturnableTrees.All(o => o.Reason == queued[0].Reason), "returnable trees carry the rack's own reason");
            // All of them back in one change: the rack is whole again, with the original reason on every order.
            c.ReturnRackOrders(Fence(c), staged.ReturnableTrees.Select(o => new RackOrderReturn(o.AreaId, o.TreeId, FellingDisposition.SellAndExtract, false)).ToArray());
            var whole = c.ReadStagedExtractionRack()!;
            T.True(whole.IsComplete && Root(c).Pending.Select(o => o.TreeId).Order(StringComparer.Ordinal)
                .SequenceEqual(queued.Select(o => o.TreeId).Order(StringComparer.Ordinal)) && Root(c).Pending.All(o => o.Reason == queued[0].Reason),
                "the rack is whole again at " + x);
            foreach (var o in Root(c).Pending.ToArray()) c.RemovePending(Fence(c), o.AreaId, o.TreeId);
        }
        Reload(c);
    }

    private static void EditPlanMixed()
    {
        var c = Start();
        var rack = c.QueueExtractionRack(Fence(c), 10).View.Pending;
        var leave = rack[2];
        var keep = rack[10];
        c.SetFellingDisposition(Fence(c), leave.AreaId, leave.TreeId, FellingDisposition.LeaveAsDeadwood);
        c.SetFellingDisposition(Fence(c), keep.AreaId, keep.TreeId, FellingDisposition.KeepForUse);
        // A mixed plan: an ordinary thinning order in another rack with its own destination, and an undergrowth clear done
        // by the landowner.
        var root = Root(c);
        var other = root.Areas[1];
        var thin = other.State.Trees.First(t => t.IsLiving);
        c.AddPending(Fence(c), other.AreaId, thin.TreeId, "Thinning");
        c.SetFellingDisposition(Fence(c), other.AreaId, thin.TreeId, FellingDisposition.KeepForUse);
        bool cleared = false;
        foreach (var cell in Root(c).Stage5?.Areas[2].Cells ?? [])
        {
            if (RefusalOf(() => c.AddClearUndergrowth(Fence(c), Root(c).Areas[2].AreaId, cell.Column, cell.Row)) is not null) continue;
            c.SetOrderExecutor(Fence(c), EconomyOrderKey.ForClear(Root(c).Areas[2].AreaId, cell.Column, cell.Row), WorkExecutor.Landowner);
            cleared = true;
            break;
        }
        T.True(cleared, "the mixed plan holds an undergrowth clear done by the landowner");
        var draft = Root(c);
        var draftDispositions = Dispositions(c);
        var draftExecutors = draft.Economy!.PendingOrderExecutors.OrderBy(p => p.Key).ToArray();
        T.Eq(3, draftDispositions.Count, "three non-sale destinations before approval");
        var draftQuote = c.ReadEconomyView().ApprovedQuote; // none yet
        T.True(draftQuote is null, "no approval yet");

        c.Approve(Fence(c));
        var approved = Root(c);
        var approvedQuote = approved.Economy!.ApprovedQuote!;
        int revision = approved.PlanStateRevision;
        c.ReturnApprovedRackPlanToDraft(Fence(c));
        var back = Root(c);
        T.True(back.Approved is null && back.Economy!.ApprovedQuote is null, "the approval is withdrawn");
        T.True(back.Pending.SequenceEqual(draft.Pending), "every Fell order is back: the same orders, reasons and order");
        T.True(back.Stage5!.PendingClears.SequenceEqual(draft.Stage5!.PendingClears) && back.Stage5.ApprovedClears.Count == 0, "the clear is back");
        T.True(back.Stage4!.PendingPrunes.SequenceEqual(draft.Stage4!.PendingPrunes), "prunes as before");
        T.True(back.Phase2!.PendingOrders.SequenceEqual(draft.Phase2!.PendingOrders), "planting as before");
        var backDispositions = Dispositions(c);
        T.True(backDispositions.Count == draftDispositions.Count && draftDispositions.All(p => backDispositions[p.Key] == p.Value),
            "every destination is back (Leave as Fallen Deadwood, two Keep for Own Use)");
        T.True(back.Economy!.PendingOrderExecutors.OrderBy(p => p.Key).SequenceEqual(draftExecutors), "every executor is back");
        T.Eq(revision + 1 + draft.Pending.Count + draft.Stage5.PendingClears.Count, back.PlanStateRevision,
            "one step for the withdrawal and one per returned order");
        var staged = c.ReadStagedExtractionRack()!;
        T.True(staged.IsComplete && !staged.Approved && staged.CentreXM == 10, "the rack is whole and in draft");

        // The draft passes the save validator. Loading it follows Policy A: destinations are not saved.
        var loaded = Reload(c);
        T.Eq(draft.Pending.Count, loaded.ReadView().Pending.Count, "the loaded draft has every order");
        T.True(loaded.ReadEconomyView().PendingFellDispositions.Count == 0, "Policy A: a loaded draft starts at Sell & Extract");

        // Approving again quotes exactly what was approved before; executing records the rack with its destinations.
        c.Approve(Fence(c));
        var again = Root(c).Economy!.ApprovedQuote!;
        T.Eq(approvedQuote.Quote.NetCashDeltaCents, again.Quote.NetCashDeltaCents, "the same quote as the first approval");
        T.True(FellingDispositionRules.SameResolved(approvedQuote.FrozenFellDispositions, again.FrozenFellDispositions), "the same frozen destinations");
        var plan = Root(c).Approved!;
        c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
        T.Eq(10d, c.ReadExecutedExtractionRacks().Single().CentreXM, "the rack is recorded");
        T.True(Root(c).Economy!.RetainedTimber.RetainedTimberCm3 > 0, "Keep for Own Use retained timber");
        Reload(c);
    }

    private static void EditPlanRefusals()
    {
        var c = Start();
        RefusesUnchanged(c, "WorkPlanNotApproved", () => c.ReturnApprovedRackPlanToDraft(Fence(c)), "no approved plan");
        var tree = Root(c).Areas[0].State.Trees.First(t => t.IsLiving);
        c.AddPending(Fence(c), Root(c).Areas[0].AreaId, tree.TreeId, "Thinning");
        c.Approve(Fence(c));
        RefusesUnchanged(c, "RackPlanReturnNoRack", () => c.ReturnApprovedRackPlanToDraft(Fence(c)), "a plan with no rack orders");
        c.CancelApproved(Fence(c));
        c.QueueExtractionRack(Fence(c), 30);
        var stale = Fence(c);
        c.Approve(Fence(c));
        RefusesUnchanged(c, "PlayerPlanStateStale", () => c.ReturnApprovedRackPlanToDraft(stale), "a stale fence");
        // A retained Habitat Tree in the plan cannot happen through the ordinary commands (MarkHabitat refuses a planned
        // tree), so the per-order rules are exercised on ReturnRackOrders below. A Money-off woodland is refused outright.
        var off = ForestMakerGenerator.CreateSession(WorkingMixedForestPreset.Recipe, MultiAreaModelSelection.Phase2).Session;
        RefusesUnchanged(off, "EconomyModelRequired", () => off.ReturnApprovedRackPlanToDraft(Fence(off)), "Money off");
    }

    private static void UndoCropSwap()
    {
        var c = Start();
        var rack = c.QueueExtractionRack(Fence(c), 10).View.Pending;
        var t = rack[2];
        c.SetFellingDisposition(Fence(c), t.AreaId, t.TreeId, FellingDisposition.LeaveAsDeadwood);
        c.SetFellingDisposition(Fence(c), rack[10].AreaId, rack[10].TreeId, FellingDisposition.KeepForUse);
        // Remove Fell Mark & Set as Crop Tree: two ordinary commands.
        c.RemovePending(Fence(c), t.AreaId, t.TreeId);
        c.MarkCrop(Fence(c), t.AreaId, t.TreeId);
        T.True(!c.ReadStagedExtractionRack()!.IsComplete, "the rack is partial while the tree is a Crop Tree");
        T.True(c.ReadStagedExtractionRack()!.ReturnableTrees.Count == 0, "a Crop Tree is not offered back without its undo");
        int revision = Root(c).PlanStateRevision;
        c.ReturnRackOrders(Fence(c), [new RackOrderReturn(t.AreaId, t.TreeId, FellingDisposition.LeaveAsDeadwood, RemoveCropMark: true)]);
        var root = Root(c);
        T.True(!root.Areas[0].CropTreeIds.Contains(t.TreeId), "the Crop mark is off");
        T.True(root.Pending.Count == rack.Count && root.Pending.Last().Reason == t.Reason && root.Pending.Last().TreeId == t.TreeId,
            "the order is back with the rack's reason");
        T.True(c.ReadStagedExtractionRack()!.IsComplete, "the rack counts as complete again");
        var dispositions = Dispositions(c);
        T.True(dispositions[t.TreeId] == FellingDisposition.LeaveAsDeadwood && dispositions[rack[10].TreeId] == FellingDisposition.KeepForUse,
            "its destination is back and the other choice is kept");
        T.Eq(revision + 3, root.PlanStateRevision, "one step each for the order, the Crop mark and the destination");
        Reload(c);
        var plan = c.Approve(Fence(c)).View.Approved!;
        c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
        T.Eq(10d, c.ReadExecutedExtractionRacks().Single().CentreXM, "the restored rack executes as a rack");
    }

    private static void HabitatEquivalent()
    {
        var c = Start();
        var rack = c.QueueExtractionRack(Fence(c), 10).View.Pending;
        var t = rack[5];
        c.RemovePending(Fence(c), t.AreaId, t.TreeId);
        c.MarkHabitat(Fence(c), t.AreaId, t.TreeId);
        T.True(c.ReadStagedExtractionRack()!.ReturnableTrees.Count == 0, "a Habitat Tree is not offered back");
        RefusesUnchanged(c, "HabitatTreeRetained",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(t.AreaId, t.TreeId, FellingDisposition.SellAndExtract, false)]), "Habitat Tree kept");
        RefusesUnchanged(c, "HabitatTreeRetained",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(t.AreaId, t.TreeId, FellingDisposition.SellAndExtract, true)]), "a Crop undo never lifts a Habitat mark");
        c.UnmarkHabitat(Fence(c), t.AreaId, t.TreeId);
        T.True(c.ReadStagedExtractionRack()!.ReturnableTrees.Single().TreeId == t.TreeId, "offered back once the Habitat mark is off");
        c.ReturnRackOrders(Fence(c), [new RackOrderReturn(t.AreaId, t.TreeId, FellingDisposition.SellAndExtract, false)]);
        T.True(c.ReadStagedExtractionRack()!.IsComplete, "the rack is whole");
        Reload(c);
    }

    private static void ReturnRefusals()
    {
        var c = Start();
        RefusesUnchanged(c, "RackNotStaged",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn("MA-A", "MA-A-0001", FellingDisposition.SellAndExtract, false)]), "no staged rack");
        // A felled tree from an executed rack, for the dead-tree check.
        c.QueueExtractionRack(Fence(c), 30);
        var first = c.Approve(Fence(c)).View.Approved!;
        var felled = first.Orders[0];
        c.Execute(Fence(c), first.PlanId, first.ExecutionKey);

        var rack = c.QueueExtractionRack(Fence(c), 10).View.Pending;
        var a = rack[1];
        var b = rack[4];
        RefusesUnchanged(c, "RackOrderReturnTooMany",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(a.AreaId, a.TreeId, FellingDisposition.SellAndExtract, false)]), "a whole rack");
        c.RemovePending(Fence(c), a.AreaId, a.TreeId);
        RefusesUnchanged(c, "RackOrderReturnEmpty", () => c.ReturnRackOrders(Fence(c), []), "nothing named");
        RefusesUnchanged(c, "WorkDuplicateTreeId",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(b.AreaId, b.TreeId, FellingDisposition.SellAndExtract, false)]), "a tree still in the plan");
        RefusesUnchanged(c, "WorkTreeNotLive",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(felled.AreaId, felled.TreeId, FellingDisposition.SellAndExtract, false)]), "a felled tree");
        var outside = Root(c).Areas[0].State.Trees.First(t => t.IsLiving && Math.Abs(t.XM - 10) > 3);
        RefusesUnchanged(c, "RackOrderNotFromRack",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(Root(c).Areas[0].AreaId, outside.TreeId, FellingDisposition.SellAndExtract, false)]), "a tree outside the strip");
        RefusesUnchanged(c, "MultiAreaUnknownArea",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn("MA-Z", a.TreeId, FellingDisposition.SellAndExtract, false)]), "an unknown area");
        RefusesUnchanged(c, "EconomyDispositionUnknown",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(a.AreaId, a.TreeId, (FellingDisposition)9, false)]), "an unknown destination");
        c.MarkCrop(Fence(c), a.AreaId, a.TreeId);
        RefusesUnchanged(c, "CropTreeRetained",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(a.AreaId, a.TreeId, FellingDisposition.SellAndExtract, false)]), "a Crop Tree without its undo");
        c.RemovePending(Fence(c), b.AreaId, b.TreeId);
        RefusesUnchanged(c, "WorkDuplicateTreeId", () => c.ReturnRackOrders(Fence(c), [
            new RackOrderReturn(b.AreaId, b.TreeId, FellingDisposition.SellAndExtract, false),
            new RackOrderReturn(b.AreaId, b.TreeId, FellingDisposition.SellAndExtract, false)]), "the same tree twice");
        // All or nothing: b is fine, the outside tree is not, so b does not come back either.
        RefusesUnchanged(c, "RackOrderNotFromRack", () => c.ReturnRackOrders(Fence(c), [
            new RackOrderReturn(b.AreaId, b.TreeId, FellingDisposition.KeepForUse, false),
            new RackOrderReturn(Root(c).Areas[0].AreaId, outside.TreeId, FellingDisposition.SellAndExtract, false)]), "one bad tree refuses the whole change");
        var stale = Fence(c);
        c.ReturnRackOrders(Fence(c), [new RackOrderReturn(a.AreaId, a.TreeId, FellingDisposition.SellAndExtract, true),
            new RackOrderReturn(b.AreaId, b.TreeId, FellingDisposition.KeepForUse, false)]);
        T.True(c.ReadStagedExtractionRack()!.IsComplete, "both back together");
        RefusesUnchanged(c, "PlayerPlanStateStale",
            () => c.ReturnRackOrders(stale, [new RackOrderReturn(b.AreaId, b.TreeId, FellingDisposition.SellAndExtract, false)]), "a stale fence");
        c.Approve(Fence(c));
        RefusesUnchanged(c, "WorkPlanAlreadyApproved",
            () => c.ReturnRackOrders(Fence(c), [new RackOrderReturn(b.AreaId, b.TreeId, FellingDisposition.SellAndExtract, false)]), "an approved plan");
        Reload(c);
    }
}
