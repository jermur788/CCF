using System.Text.Json.Serialization;
using SitkaP1.Core;

namespace SitkaP1.Ui;

// Draft planting and tree shelters from the 3D walk. An optional "planting" list on the proposals request, one entry per
// order. Each entry goes through the same engine command as the 2D page's Plant and Shelter tools (MultiRoutes.cs), so every
// planting rule and refusal is the engine's own. They become ordinary draft orders in the Work Plan. A request without
// planting, or with an empty list, gets exactly the reply it always had. status.draftPlanting says that this server reads it.
internal sealed partial class PlayerApi
{
    private sealed record PlantingProposal(string Kind, string AreaId, [property: JsonPropertyName("xM")] double? XM,
        [property: JsonPropertyName("zM")] double? ZM, string? SpeciesId = null);

    // xM and zM are written as they appear on the wire: the serialiser would turn XM into xm.
    private sealed record PlantingResult(string Kind, string AreaId, string? SpeciesId, double xM, double zM,
        bool Accepted, string Code, string Reason, string? OrderId);

    // Shape checks only (400). Where, what and whether a sapling may be planted is the engine's decision.
    private static string? PlantingProblem(PlantingProposal?[]? planting)
    {
        foreach (var item in planting ?? [])
        {
            if (item is null || item.Kind is not ("Plant" or "Shelter")) return "each planting entry needs kind \"Plant\" or \"Shelter\"";
            if (string.IsNullOrWhiteSpace(item.AreaId) || item.AreaId.Length > MaxIdLength) return "each planting entry needs the areaId of its rack";
            if (item.XM is not { } x || item.ZM is not { } z || !float.IsFinite((float)x) || !float.IsFinite((float)z))
                return "each planting entry needs xM and zM in metres";
            // Unity's own JSON writer sends an unset string as "", so an empty speciesId on a Shelter counts as left out.
            if (item.Kind == "Plant" ? string.IsNullOrWhiteSpace(item.SpeciesId) || item.SpeciesId.Length > MaxIdLength : !string.IsNullOrEmpty(item.SpeciesId))
                return "a Plant entry needs a speciesId, and a Shelter entry has none";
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
            double x = item.XM!.Value, z = item.ZM!.Value;
            try
            {
                if (walk?.Live is not null && walk.RackIndex is int rack && view.Areas[rack].AreaId != item.AreaId)
                    throw new P1Refusal("OutsideWalkRack", "This place is outside this rack. You can only plant in the rack you are walking.");
                if (RemainingSecondsLocked() == 0) throw new P1Refusal(InvalidLease.Code, InvalidLease.Message);
                var fence = FenceOf(view);
                view = (species is null ? session.AddShelter(fence, item.AreaId, (float)x, (float)z)
                    : session.AddPlant(fence, item.AreaId, species, (float)x, (float)z)).View;
                string orderId = session.ReadPhase2View().PendingOrders[^1].OrderId; // the engine appends the new order
                walk!.Planting.Add(new { orderId, kind = item.Kind, areaId = item.AreaId, speciesId = species, xM = x, zM = z });
                results.Add(new(item.Kind, item.AreaId, species, x, z, true, "Accepted",
                    species is null ? "Added a draft tree shelter." : "Added a draft planting.", orderId));
            }
            catch (P1Refusal refusal)
            {
                results.Add(new(item.Kind, item.AreaId, species, x, z, false, refusal.Code, refusal.Message, null));
            }
        }
        return view;
    }
}
