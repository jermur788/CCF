using System;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;

// A Stand Map pin is a place, independent of the tablet's tree and the lesson's gold marker.
internal sealed class RackGroundPin
{
    public Vector2 Point { get; }
    public string Label { get; }

    RackGroundPin(Vector2 point, string label) => (Point, Label) = (point, label);

    public static RackGroundPin Read(JObject snapshot, JObject[] neighbours)
    {
        if (snapshot["walk"] is not JObject walk || walk["groundPin"] is not JObject pin ||
            pin.Properties().Any(p => p.Name is not ("x" or "z" or "rackId" or "label")) ||
            !Coordinate(pin["x"], out double x) || !Coordinate(pin["z"], out double z) ||
            pin["rackId"]?.Type != JTokenType.String || string.IsNullOrEmpty((string)pin["rackId"])) return null;

        string label = "Waymark";
        if (pin["label"] is JToken text)
        {
            if (text.Type != JTokenType.String || (string)text is not { Length: > 0 and <= 120 } value ||
                value.Any(char.IsControl)) return null;
            // Keep the compass on one line even with Unicode separators or direction overrides.
            string plain = string.Concat(value.Where(c => char.GetUnicodeCategory(c) is not
                (System.Globalization.UnicodeCategory.Format or System.Globalization.UnicodeCategory.LineSeparator
                    or System.Globalization.UnicodeCategory.ParagraphSeparator))).Trim();
            if (plain.Length > 0) label = plain;
        }

        // Only a matching footprint from this walk proves a cross-rack pin is on the ground.
        bool Matches(JObject data) => data?["rack"] is JObject rack &&
            JToken.DeepEquals(rack["areaId"], pin["rackId"]) && Contains(rack["polygon"] as JArray, x, z);
        return Matches(snapshot) || neighbours.Any(Matches) ? new RackGroundPin(new Vector2((float)x, (float)z), label) : null;
    }

    // Prefer a straight eight-metre approach along the starting rack. Keep the
    // distance floor and the footprint even for a pin across a shared edge.
    internal Vector2 Approach(RackMapSummary rack, Func<Vector2, bool> clear, Func<Vector2, float> obstruction)
    {
        Rect bounds = rack.Bounds;
        Vector2? best = null;
        float score = float.PositiveInfinity;
        void Consider(Vector2 foot)
        {
            Vector2 offset = foot - Point;
            float distance = offset.magnitude;
            if (distance < 3 || !rack.Contains(foot)) return;
            float across = bounds.height >= bounds.width ? offset.x : offset.y;
            float cost = Mathf.Abs(distance - 8) + .5f * Mathf.Abs(across);
            if (distance < 6 || distance > 10) cost += 20;
            if (cost >= score || !clear(foot)) return;
            // A clear view beats the ideal distance. If the pin itself is in
            // a trunk, favour the longest unobstructed fraction of the view.
            float blocked = obstruction(foot);
            if (blocked > 0) cost += 1000 + blocked * 1000;
            if (cost >= score) return;
            best = foot;
            score = cost;
        }

        // Try the preferred band first, then widen to the rack if necessary.
        for (int i = 0; i < 72; i++)
        {
            float angle = i * Mathf.PI / 36;
            var direction = new Vector2(Mathf.Sin(angle), Mathf.Cos(angle));
            for (float distance = 6; distance <= 10; distance += .5f)
                Consider(Point + direction * distance);
        }
        if (score >= 20)
            for (float x = bounds.xMin + .5f; x < bounds.xMax; x += .5f)
            for (float z = bounds.yMin + .5f; z < bounds.yMax; z += .5f)
                Consider(new Vector2(x, z));
        return best ?? throw new FormatException("No clear rack start at least three metres from the waymark.");
    }

    static bool Coordinate(JToken token, out double value)
    {
        value = 0;
        if (token is not JValue { Value: double or long } number) return false;
        value = Convert.ToDouble(number.Value);
        return float.IsFinite((float)value);
    }

    // Test the wire coordinates before rounding them to Unity floats. The bridge includes
    // both sides of a shared edge, unlike the half-open cells of the regeneration grid.
    static bool Contains(JArray polygon, double x, double z)
    {
        if (polygon == null || polygon.Count < 3 || polygon.Last is not JObject last ||
            !Coordinate(last["xM"], out double ax) || !Coordinate(last["zM"], out double az)) return false;
        bool inside = false;
        foreach (var vertex in polygon)
        {
            if (vertex is not JObject b || !Coordinate(b["xM"], out double bx) || !Coordinate(b["zM"], out double bz))
                return false;
            double cross = (x - ax) * (bz - az) - (z - az) * (bx - ax);
            if (cross == 0 && x >= Math.Min(ax, bx) && x <= Math.Max(ax, bx) &&
                z >= Math.Min(az, bz) && z <= Math.Max(az, bz)) return true;
            if ((az > z) != (bz > z) && (cross < 0) == (bz > az)) inside = !inside;
            (ax, az) = (bx, bz);
        }
        return inside;
    }
}
