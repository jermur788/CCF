using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Core;

internal static class WindthrowWork
{
    /// <summary>Refusal code for a storm log that has decayed into the forest floor (standing deadwood &amp; decay recorded).</summary>
    internal const string SalvageTargetDecayedCode = "SalvageTargetDecayed";

    /// <summary>
    /// The one salvage eligibility gate (SetSalvage, the Economy quote and execution all call it): a known, unextracted storm
    /// log. When the woodland records standing deadwood and gradual decay, a log that has decayed into the forest floor (Stage 5)
    /// is refused too: it left the active deadwood, so it has no timber or retained volume to award.
    /// </summary>
    internal static FallenDeadwoodRecord RequireAvailable(MultiAreaRoot root, string deadwoodId)
    {
        var natural = root.JayWindstorms;
        if (natural?.ExtractedDeadwoodIds.Contains(deadwoodId) == true)
            throw new P1Refusal(nameof(NaturalProcessRefusalCode.DeadwoodAlreadyExtracted), NaturalProcessText.RefusalAlreadyExtracted);
        var wood = root.Stage4?.Deadwood.FirstOrDefault(wood => wood.DeadwoodId == deadwoodId)
            ?? throw new P1Refusal(nameof(NaturalProcessRefusalCode.UnknownDeadwood), "No fallen stem has that ID.");
        if (wood.Cause != StormAdapter.WindthrowCause)
            throw new P1Refusal(nameof(NaturalProcessRefusalCode.SalvageTargetNotWindthrow), "Choose a windthrown stem.");
        if (root.DeadwoodLifecycle?.Completed.Any(done => string.Equals(done.DeadwoodId, deadwoodId, StringComparison.Ordinal)) == true)
            throw new P1Refusal(SalvageTargetDecayedCode,
                "This storm log has decayed into the forest floor, so there is no timber left to salvage.");
        return wood;
    }

    internal static MultiAreaJayWindstormsState ApplyApproved(MultiAreaRoot root, MultiAreaApprovedPlan plan, EconomySettlementReceipt settlement)
    {
        if (!ReferenceEquals(plan, root.Approved) || settlement.PlanId != plan.PlanId || settlement.ExecutionKey != plan.ExecutionKey)
            throw new P1Refusal(nameof(NaturalProcessRefusalCode.SalvageRequiresApprovedWorkPlan), NaturalProcessText.RefusalNeedsWorkPlan);
        var natural = root.JayWindstorms!;
        IReadOnlyList<string> extracted = natural.ExtractedDeadwoodIds.ToArray();
        var job = settlement.HarvestJob!;
        var yields = job.Stems.ToDictionary(stem => stem.TreeId, StringComparer.Ordinal);
        var lines = job.StemDispositions.ToDictionary(line => line.TreeId, StringComparer.Ordinal);
        foreach (var order in plan.SalvageOrders)
        {
            var wood = RequireAvailable(root, order.DeadwoodId);
            var stem = yields[wood.TreeId];
            var line = lines[wood.TreeId];
            bool sell = order.Choice == SalvageChoice.SellAndExtract;
            long recoveredCm3 = sell && stem.SaleVolumeCm3 > 0 ? stem.SaleVolumeCm3 : stem.StemVolumeCm3;
            decimal volume = recoveredCm3 / 1_000_000m;
            // D-062 prices individual grades. Feed their already-graded value to the Part 1 single-stem contract
            // as its equivalent unit price. The existing integer-cent harvest settlement owns the cash and floor.
            decimal unitPrice = sell && volume > 0m ? (line.CreditedTimberRevenueCents / 100m) / volume : 0m;
            var result = SalvageAccounting.Apply(new SalvageRequest(new[] { ContractRecord(wood) },
                extracted, new[] { new SalvageOrder(wood.DeadwoodId, order.Choice, plan.PlanId, (double)volume) },
                new SalvagePricing(unitPrice, job.MinimumJobFloorCents / 100m)));
            if (result.Refusal is { } refusal)
                throw new P1Refusal(refusal.Code.ToString(), refusal.Detail);
            if (result.GrossSaleRevenue * 100m != line.CreditedTimberRevenueCents ||
                (order.Choice == SalvageChoice.KeepForUse && line.RetainedTimberCm3 != recoveredCm3))
                throw new InvalidOperationException("The salvage outcome differs from its grouped harvest settlement.");
            extracted = result.ExtractedDeadwoodIds;
        }
        return natural with { ExtractedDeadwoodIds = extracted.ToHashSet(StringComparer.Ordinal) };
    }

    internal static IEnumerable<(int Year, string DeadwoodId, FellingDisposition Disposition)> RecordedExtractions(MultiAreaRoot root)
    {
        if (root.JayWindstorms is not { ExtractedDeadwoodIds.Count: > 0 } natural || root.Economy is null)
            yield break;
        var extracted = root.Stage4!.Deadwood.Where(wood => natural.ExtractedDeadwoodIds.Contains(wood.DeadwoodId))
            .ToDictionary(wood => wood.TreeId, wood => wood.DeadwoodId, StringComparer.Ordinal);
        foreach (var receipt in root.Economy.Settlements)
        {
            if (receipt.HarvestJob is not { } harvest) continue;
            foreach (var line in harvest.StemDispositions)
                if (extracted.TryGetValue(line.TreeId, out string? deadwoodId))
                    yield return (receipt.EcologicalYear, deadwoodId, line.Disposition);
        }
    }

    internal static NaturalProcesses.FallenDeadwoodRecord ContractRecord(FallenDeadwoodRecord wood) =>
        new(wood.DeadwoodId, wood.TreeId, wood.Cause, wood.DeathYear, DeadwoodForm.Fallen, wood.HeightM, wood.DbhCm);
}

internal sealed partial class MultiAreaContinuation
{
    internal MultiAreaCommandResult SetSalvage(MultiAreaFence fence, string deadwoodId, SalvageChoice choice)
    {
        lock (sync)
        {
            RequireFence(fence);
            if (!Enum.IsDefined(choice))
                throw new P1Refusal(nameof(NaturalProcessRefusalCode.UnknownSalvageChoice), "Choose a salvage option.");
            if (root.Approved is not null)
                throw new P1Refusal("WorkPlanAlreadyApproved", "Cancel the approved plan before changing salvage orders.");
            _ = WindthrowWork.RequireAvailable(root, deadwoodId);
            if (root.Economy is null)
                throw new P1Refusal("EconomyModelRequired", "Salvage extraction uses the grouped harvest settlement. Enable Money when starting the woodland.");
            var state = root.JayWindstorms!;
            var orders = state.PendingSalvage.Where(order => order.DeadwoodId != deadwoodId).ToList();
            if (choice != SalvageChoice.LeaveAsFallenDeadwood)
                orders.Add(new WindthrowSalvageOrder(deadwoodId, choice));
            var ordered = orders.OrderBy(order => order.DeadwoodId, StringComparer.Ordinal).ToArray();
            if (ordered.SequenceEqual(state.PendingSalvage))
                return WithView(null, null);
            root = root with
            {
                JayWindstorms = state with { PendingSalvage = Array.AsReadOnly(ordered) },
                PlanStateRevision = checked(root.PlanStateRevision + 1),
            };
            return WithView(null, null);
        }
    }
}
