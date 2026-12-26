using UnityEngine;

// Zoom and pan of the tablet's stand map. Zoom 1 shows every visible rack. The centre may
// move only as far as keeps the window inside the racks, so the map can never be lost.
internal readonly struct RackTabletView
{
    public const float MinZoom = 1, MaxZoom = 8;
    // One wheel notch, and keyboard panning in map widths per second.
    public const float WheelStep = 1.25f, KeysPerSecond = .6f;

    public readonly float Zoom;
    public readonly Vector2 Centre;

    public RackTabletView(float zoom, Vector2 centre)
    {
        Zoom = zoom;
        Centre = centre;
    }

    public static RackTabletView Fit(Rect bounds) => new(MinZoom, bounds.center);

    public float Scale(Rect area, Rect bounds) => RackInk.Scale(area, bounds) * Zoom;

    // Snapshot metres are east (+X) and north (+Z). Panel coordinates run downwards.
    // The map stays north up in every hold. Only the arrow depends on the camera.
    public static Vector2 Direction(Vector2 metres) => new(metres.x, -metres.y);
    public static Vector2 North => Direction(Vector2.up);

    public static Vector2 Arrow(Vector2 heading) => heading.sqrMagnitude < 1e-6f ? North : Direction(heading).normalized;

    static readonly string[] Points = { "N", "NE", "E", "SE", "S", "SW", "W", "NW" };
    public static string Bearing(Vector2 heading)
    {
        var d = Arrow(heading);
        int angle = (Mathf.RoundToInt(Mathf.Atan2(d.x, -d.y) * Mathf.Rad2Deg) + 360) % 360;
        return $"North up   ·   Facing {Points[(angle + 22) / 45 % 8]}   {angle:000}°";
    }

    public Vector2 Project(Vector2 world, Rect area, Rect bounds)
    {
        float s = Scale(area, bounds);
        return area.center + Direction(world - Centre) * s;
    }

    public Vector2 Unproject(Vector2 local, Rect area, Rect bounds)
    {
        float s = Mathf.Max(Scale(area, bounds), 1e-4f);
        var d = local - area.center;
        return Centre + Direction(d) / s;
    }

    // Keep the world point under the pointer where it is while zooming.
    public RackTabletView ZoomAt(float factor, Vector2 anchor, Rect bounds)
    {
        float zoom = Mathf.Clamp(Zoom * factor, MinZoom, MaxZoom);
        var centre = anchor - (anchor - Centre) * (Zoom / zoom);
        return new RackTabletView(zoom, centre).Clamped(bounds);
    }

    public RackTabletView Pan(Vector2 metres, Rect bounds) => new RackTabletView(Zoom, Centre + metres).Clamped(bounds);

    public RackTabletView Clamped(Rect bounds)
    {
        float zoom = float.IsFinite(Zoom) ? Mathf.Clamp(Zoom, MinZoom, MaxZoom) : MinZoom;
        var reach = bounds.size * (.5f * (1 - 1 / zoom));
        var centre = float.IsFinite(Centre.x) && float.IsFinite(Centre.y) ? Centre : bounds.center;
        centre = new Vector2(Mathf.Clamp(centre.x, bounds.center.x - reach.x, bounds.center.x + reach.x),
            Mathf.Clamp(centre.y, bounds.center.y - reach.y, bounds.center.y + reach.y));
        return new RackTabletView(zoom, centre);
    }
}
