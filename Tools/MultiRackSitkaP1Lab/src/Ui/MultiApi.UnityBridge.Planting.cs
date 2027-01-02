using System.Text.Json.Serialization;
using SitkaP1.Core;

namespace SitkaP1.Ui;

// The walk uses the same planting commands as the Stand Map. It can undo only the orders it added.
// A request without planting, or with an empty list, gets exactly the reply it always had.
internal sealed partial class PlayerApi
{
    private sealed record PlantingProposal(string Kind, string AreaId, [property: JsonPropertyName("xM")] double? XM,
        [property: JsonPropertyName("zM")] double? ZM, string? SpeciesId = null, string? OrderId = null);

    // xM and zM are written as they appear on the wire: the serialiser would turn XM into xm.
    private sealed record PlantingResult(string Kind, string AreaId, string? SpeciesId, double? xM, double? zM,
        bool Accepted, string Code, string Reason, string? OrderId);

    // Include Stand Map orders from the same snapshot as the fence. Neighbouring racks contribute no drafts.
    private static IEnumerable<object> PlannedPlanting(MultiAreaCompositeUiSnapshot snapshot, string areaId)
    {
        if (snapshot.Ecology is not { } ecology) yield break;
        static object Entry(MultiAreaEcologyPlantingOrder order, string state) => new
        {
            order.OrderId, order.Kind, order.AreaId, order.SpeciesId, xM = order.XM, zM = order.ZM, state,
        };
        foreach (var order in ecology.PendingPlanting)
            if (order.AreaId == areaId) yield return Entry(order, "pending");
        foreach (var order in ecology.ApprovedPlanting)
            if (order.AreaId == areaId) yield return Entry(order, "approved");
    }

    // Shape checks only (400). Where, what and whether a sapling may be planted is the engine's decision.
    private static string? PlantingProblem(PlantingProposal?[]? planting)
    {
        foreach (var item in planting ?? [])
        {
            // Preserve the original bad-kind reply for older requests.
            if (item is null || item.Kind is not ("Plant" or "Shelter" or "SpotClear" or "Remove"))
                return "each planting entry needs kind \"Plant\" or \"Shelter\"";
            if (string.IsNullOrWhiteSpace(item.AreaId) || item.AreaId.Length > MaxIdLength) return "each planting entry needs the areaId of its rack";
            if (item.Kind == "Remove")
            {
                if (string.IsNullOrWhiteSpace(item.OrderId) || item.OrderId.Length > MaxIdLength ||
                    item.OrderId.Any(c => char.IsWhiteSpace(c) || char.IsControl(c)))
                    return "a Remove entry needs the orderId of a draft added during this walk";
                if (item.XM is not null || item.ZM is not null || item.SpeciesId is not null)
                    return "send only kind, areaId and orderId for a Remove entry";
                continue;
            }
            if (item.OrderId is not null) return "only a Remove entry takes an orderId";
            if (item.XM is not { } x || item.ZM is not { } z || !float.IsFinite((float)x) || !float.IsFinite((float)z))
                return "each planting entry needs xM and zM in metres";
            // Unity's own JSON writer sends an unset string as "", so an empty speciesId on a Shelter or SpotClear counts as left out.
            if (item.Kind == "Plant" ? string.IsNullOrWhiteSpace(item.SpeciesId) || item.SpeciesId.Length > MaxIdLength : !string.IsNullOrEmpty(item.SpeciesId))
                return item.Kind == "SpotClear" ? "a SpotClear entry has no speciesId" :
                    "a Plant entry needs a speciesId, and a Shelter entry has none";
        }
        return null;
    }

    // Runs after the request's marks, in list order, so a Shelter can follow the Plant it protects. Returns the view after the
    // last accepted order. A refused entry changes nothing and does not stop the entries after it.
    private MultiAreaSessionView ApplyPlantingLocked(MultiAreaContinuation session, MultiAreaSessionView view,
        PlantingProposal[] planting, List<PlantingResult> results)
    {
        foreach (var item in planting)
        {
            string? species = item.Kind == "Plant" ? item.SpeciesId : null;
            try
            {
                if (item.Kind == "Remove")
                {
                    var draft = RequireWalkPlanting(session, view, item.AreaId, item.OrderId!);
                    if (RemainingSecondsLocked() == 0) throw new P1Refusal(InvalidLease.Code, InvalidLease.Message);
                    view = session.RemovePlanting(FenceOf(view), draft.OrderId).View;
                    walk!.Planting.Remove(draft);
                    results.Add(new(item.Kind, draft.AreaId, draft.SpeciesId, draft.xM, draft.zM, true,
                        "Accepted", "Removed the draft order.", draft.OrderId));
                    continue;
                }
                double x = item.XM!.Value, z = item.ZM!.Value;
                if (walk?.Live is not null && walk.RackIndex is int rack && view.Areas[rack].AreaId != item.AreaId)
                    throw new P1Refusal("OutsideWalkRack", "This place is outside this rack. You can only plant in the rack you are walking.");
                if (RemainingSecondsLocked() == 0) throw new P1Refusal(InvalidLease.Code, InvalidLease.Message);
                var fence = FenceOf(view);
                var (command, reason) = item.Kind switch
                {
                    "Plant" => (session.AddPlant(fence, item.AreaId, species!, (float)x, (float)z), "Added a draft planting."),
                    "Shelter" => (session.AddShelter(fence, item.AreaId, (float)x, (float)z), "Added a draft tree shelter."),
                    "SpotClear" => (session.AddSpotClear(fence, item.AreaId, (float)x, (float)z), "Added a draft order to clear undergrowth."),
                    _ => throw new InvalidOperationException("Unexpected planting kind after validation."),
                };
                view = command.View;
                string orderId = session.ReadPhase2View().PendingOrders[^1].OrderId; // the engine appends the new order
                walk!.Planting.Add(new(orderId, item.Kind, item.AreaId, species, x, z));
                results.Add(new(item.Kind, item.AreaId, species, x, z, true, "Accepted", reason, orderId));
            }
            catch (P1Refusal refusal)
            {
                results.Add(new(item.Kind, item.AreaId, species, item.XM, item.ZM, false, refusal.Code, refusal.Message, null));
            }
        }
        return view;
    }

    private WalkPlanting RequireWalkPlanting(MultiAreaContinuation session, MultiAreaSessionView view, string areaId, string orderId)
    {
        if (view.Approved is not null)
            throw new P1Refusal("WorkPlanAlreadyApproved", "Cancel the approved Work Plan before editing.");
        var order = session.ReadPhase2View().PendingOrders.FirstOrDefault(o => o.OrderId == orderId);
        if (order is null)
            throw new P1Refusal("UnknownWorkOrder", "There is no draft planting order with this ID.");
        if (order.AreaId != areaId || (walk!.RackIndex is int rack && view.Areas[rack].AreaId != areaId))
            throw new P1Refusal("OutsideWalkRack", "You can only remove a draft in the rack you are walking.");
        return walk.Planting.FirstOrDefault(p => p.OrderId == orderId)
            ?? throw new P1Refusal("PlantingNotFromWalk", "This walk did not add that order. Remove it on the Stand Map.");
    }
}
