using System.Text.Json;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // The target may be in a different rack from the walker. Validate its own ground under the registration lock.
    private static string? GroundPinProblem(JsonElement pin, MultiAreaSessionView view)
    {
        if (pin.ValueKind == JsonValueKind.Undefined) return null;
        if (pin.ValueKind != JsonValueKind.Object) return "groundPin must be a JSON object";
        foreach (var member in pin.EnumerateObject())
            if (member.Name is not ("x" or "z" or "rackId" or "label"))
                return "groundPin has an unknown member: " + member.Name;

        static bool Coordinate(JsonElement point, string name, out double value)
        {
            value = 0;
            return point.TryGetProperty(name, out var field) && field.ValueKind == JsonValueKind.Number &&
                field.TryGetDouble(out value) && double.IsFinite(value);
        }

        if (!Coordinate(pin, "x", out double x) || !Coordinate(pin, "z", out double z))
            return "groundPin needs finite x and z coordinates";
        if (!pin.TryGetProperty("rackId", out var id) || id.ValueKind != JsonValueKind.String)
            return "groundPin needs a rackId";
        string rackId;
        try
        {
            rackId = id.GetString()!;
            if (pin.TryGetProperty("label", out var label) && (label.ValueKind != JsonValueKind.String ||
                label.GetString() is not { Length: > 0 and <= MaxObjectiveText } text || text.Any(char.IsControl)))
                return "groundPin.label must be 1-120 characters without control characters";
        }
        catch (InvalidOperationException) // A JSON string can contain an unpaired surrogate escape.
        {
            return "groundPin text must be valid Unicode";
        }
        var area = view.Areas.FirstOrDefault(a => a.AreaId == rackId);
        if (area is null) return "groundPin.rackId must name a rack in this woodland";
        return OnRackGround(x, z, area.Polygon) ? null : "groundPin is outside its rack";
    }

    // Count crossings of the ray to the east. Include the boundary, even where two racks share an edge.
    private static bool OnRackGround(double x, double z, IReadOnlyList<MultiAreaVertex> polygon)
    {
        bool inside = false;
        var a = polygon[^1];
        foreach (var b in polygon)
        {
            double cross = (x - a.XM) * (b.ZM - a.ZM) - (z - a.ZM) * (b.XM - a.XM);
            if (cross == 0 && x >= Math.Min(a.XM, b.XM) && x <= Math.Max(a.XM, b.XM) &&
                z >= Math.Min(a.ZM, b.ZM) && z <= Math.Max(a.ZM, b.ZM)) return true;
            if ((a.ZM > z) != (b.ZM > z) && (cross < 0) == (b.ZM > a.ZM)) inside = !inside;
            a = b;
        }
        return inside;
    }
}
