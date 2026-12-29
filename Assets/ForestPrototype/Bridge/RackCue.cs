using System;
using UnityEngine;

// A pin belongs to one walk. Panning away, lowering the map and reaching
// the trunk all keep it. A new woodland snapshot can retire a missing tree.
internal sealed class RackWaypoint
{
    public string Id { get; private set; }
    public Vector2 Point { get; private set; }
    public string Label { get; private set; }
    string markAtPin;

    // An existing mark is a valid destination. Only a new, confirmed mark finishes the trip.
    public void CheckMark(string mark)
    {
        if (!string.IsNullOrEmpty(mark) && mark != markAtPin) Clear();
        markAtPin = mark;
    }

    public void Set(int rack, RackCrown tree)
    {
        if (tree.MapOnly) { Clear(); return; }
        markAtPin = tree.Mark;
        Id = tree.Id;
        Point = tree.Point;
        Label = RackCoach.Short(RackStand.Name(rack + 1, tree.Id));
    }
    public void Clear() => Id = Label = null;
    public void Check(System.Collections.Generic.IReadOnlyList<RackMapSummary> maps)
    {
        if (Id == null) return;
        foreach (var map in maps)
            foreach (var tree in map.Crowns)
                if (tree.Id == Id) { Set(map.Rack, tree); return; }
        Clear();
    }
}

// Bearings follow the tablet: +Z north, +X east. A compass target can
// also be a spot on the ground during a later guided visit.
internal readonly struct RackCue
{
    public readonly string Tree, Id;
    public readonly Vector2 Point;
    public readonly float DistanceM, Turn, Heading;
    public bool Shown => Tree != null;
    public const float HalfSpan = 60;
    public bool AtEdge => Mathf.Abs(Turn) > HalfSpan;
    public float Fraction => Mathf.InverseLerp(-HalfSpan, HalfSpan, Turn);
    public string Metres => FormattableString.Invariant($"{Mathf.RoundToInt(DistanceM)} m");

    public RackCue(string label, string id, Vector2 point, Vector2 eye, Vector2 forward)
    {
        Tree = label;
        Id = id;
        Point = point;
        DistanceM = Vector2.Distance(point, eye);
        Heading = Bearing(forward);
        Turn = DistanceM < .01f ? 0 : Mathf.DeltaAngle(Heading, Bearing(point - eye));
    }

    static float Bearing(Vector2 d) => Mathf.Atan2(d.x, d.y) * Mathf.Rad2Deg;

    public static RackCue Choose(RackCue lesson, RackCue pin, FootHud hud) =>
        hud == FootHud.Hidden ? default : pin.Shown ? pin : lesson;
}
