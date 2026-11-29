namespace SitkaP1.Core;

using SitkaP1.Core.Phase1;

internal sealed partial class MultiAreaContinuation
{
    /// <summary>
    /// Phase 2: add one fenced Plant order (one nursery Oak or Beech at an exact point of one area). Pending only: no juvenile,
    /// cover, tree or clock changes until the approved plan is executed. No stock, cash or minutes exist or change.
    /// </summary>
    internal MultiAreaCommandResult AddPlant(MultiAreaFence fence, string areaId, string speciesId, float xM, float zM) =>
        AddPlanting(fence, number => new MultiAreaPlantOrder(Phase2Planting.OrderIdFor(number), areaId, speciesId, xM, zM));

    /// <summary>Phase 2: add one fenced Shelter order for the planted juvenile (or same-batch Plant) at a point. Pending only.</summary>
    internal MultiAreaCommandResult AddShelter(MultiAreaFence fence, string areaId, float xM, float zM) =>
        AddPlanting(fence, number => new MultiAreaShelterOrder(Phase2Planting.OrderIdFor(number), areaId, xM, zM));

    /// <summary>Phase 2: add one fenced 1 m² SpotClear order centred on a point. Pending only.</summary>
    internal MultiAreaCommandResult AddSpotClear(MultiAreaFence fence, string areaId, float xM, float zM) =>
        AddPlanting(fence, number => new MultiAreaSpotClearOrder(Phase2Planting.OrderIdFor(number), areaId, xM, zM));

    // The whole pending planting batch plus the new order is validated now (a clean refusal names the later order) and again,
    // atomically, at Execute.
    private MultiAreaCommandResult AddPlanting(MultiAreaFence fence, Func<int, MultiAreaPlantingOrder> create)
    {
        lock (sync)
        {
            RequireFence(fence);
            var phase2 = RequirePhase2();
            if (root.Approved is not null)
                throw new P1Refusal("WorkPlanAlreadyApproved", "an approved plan is awaiting execution; cancel it before editing");
            var order = create(phase2.NextOrderNumber);
            AreaIndex(order.AreaId);
            var batch = phase2.PendingOrders.Append(order).ToArray();
            RequireValidPlantingBatch(phase2, batch);
            // The first Scots pine / native broadleaf order of a woodland opens its own (neutral) feature state so that the
            // year loop runs for it and the Save v3 block carries it. A woodland carries its site moisture in exactly one
            // feature state, so the two families never own it at once. A pine state that holds no pine stems is only a site
            // placeholder (a whole-stand class chosen at creation on a non-two-zone recipe); a native order takes that site
            // over rather than forcing the player to recreate the woodland. A woodland that actually grows Scots pine keeps
            // its state and refuses the native order.
            var plant = order as MultiAreaPlantOrder;
            bool pine = plant is not null && ScotsPineLive.IsPine(plant.SpeciesId);
            bool native = plant is not null && BirchAlderLive.IsBirchAlder(plant.SpeciesId);
            SiteMoistureSetting? takenOverSite = null;
            if (pine && root.BirchAlder is not null)
                throw new P1Refusal("SiteMoistureConflict",
                    "this woodland keeps its site moisture with Downy birch and Common alder; a Scots pine order would need a second site state");
            if (native && root.ScotsPine is { } pineState)
            {
                if (!HoldsNoPineStems(root))
                    throw new P1Refusal("SiteMoistureConflict",
                        "this woodland grows Scots pine, which owns its site-moisture state; plant Downy birch or Common alder in a woodland without Scots pine");
                takenOverSite = pineState.Site;
            }
            var scotsPine = pine && root.ScotsPine is null ? MultiAreaScotsPineState.Create(SiteMoistureSetting.Neutral)
                : takenOverSite is not null ? null
                : root.ScotsPine;
            var birchAlder = native && root.BirchAlder is null
                ? MultiAreaBirchAlderState.Create(takenOverSite ?? SiteMoistureSetting.Neutral)
                : root.BirchAlder;
            root = root with
            {
                Phase2 = phase2 with { PendingOrders = Array.AsReadOnly(batch), NextOrderNumber = checked(phase2.NextOrderNumber + 1) },
                PlanStateRevision = checked(root.PlanStateRevision + 1),
                ScotsPine = scotsPine,
                BirchAlder = birchAlder,
            };
            return WithView(null, null);
        }
    }

    /// <summary>
    /// True when the woodland's Scots pine state is only a site placeholder: it holds no pine tree, no pine sapling, no live
    /// pine recruit and no tight-stocking record. A whole-stand moisture class chosen at creation on a non-two-zone recipe
    /// produces exactly such a state, and a native Plant order may take its site over.
    /// </summary>
    private static bool HoldsNoPineStems(MultiAreaRoot at) =>
        at.Phase2 is not { } phase2 ||
        (!phase2.TreeSpecies.Values.Any(ScotsPineLive.IsPine) &&
         !phase2.Juveniles.Any(j => ScotsPineLive.IsPine(j.SpeciesId)) &&
         at.ScotsPine?.Recruits.Any(r => r.IsActive) != true &&
         (at.ScotsPine?.TightEarlyStockingTreeIds.Count ?? 0) == 0);

    /// <summary>Phase 2: remove one pending planting order before approval. Never touches ecology.</summary>
    internal MultiAreaCommandResult RemovePlanting(MultiAreaFence fence, string orderId)
    {
        lock (sync)
        {
            RequireFence(fence);
            var phase2 = RequirePhase2();
            if (root.Approved is not null)
                throw new P1Refusal("WorkPlanAlreadyApproved", "the plan is approved; cancel it before editing");
            var match = phase2.PendingOrders.FirstOrDefault(order => order.OrderId == orderId)
                ?? throw new P1Refusal("UnknownWorkOrder", "no pending planting order has that ID");
            var pending = phase2.PendingOrders.Where(order => !ReferenceEquals(order, match)).ToArray();
            root = root with
            {
                Phase2 = phase2 with { PendingOrders = Array.AsReadOnly(pending) },
                Economy = WithoutPendingExecutor(root.Economy, EconomyOrderKey.ForPlanting(match)),
                PlanStateRevision = checked(root.PlanStateRevision + 1),
            };
            return WithView(null, null);
        }
    }
}
