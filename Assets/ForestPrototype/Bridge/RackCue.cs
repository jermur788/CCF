using System;
using UnityEngine;

// A pin belongs to one walk. Panning away, lowering the map and reaching
// the trunk all keep it. A new woodland snapshot can retire a missing tree.
internal sealed class RackWaypoint
{
    public string Id { get; private set; }
    public Vector2 Point { get; private set; }
    public string Label { get; private set; }
    public void Set(int rack, RackCrown tree)
    {
        if (tree.MapOnly) { Clear(); return; }
        Id = tree.Id;
        Point = tree.Point;
        Label = "Pin · " + RackCoach.Short(RackStand.Name(rack + 1, tree.Id));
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

// The marker that points the player to the one tree a guided step is about: over the trunk while it is in view, and at the
// side of the view to turn to while it is not. It moves only as the player does, and never flashes.
internal readonly struct RackCue
{
    public readonly string Tree;
    public readonly float DistanceM;
    // Where the tree is: across the screen from the left as a fraction, and its height from the bottom.
    public readonly Vector2 At;
    public readonly bool InFront;
    // How far to turn, in degrees: to the right above 0, to the left below it.
    public readonly float Turn;
    public RackCue(string tree, float distanceM, Vector3 view, float turn) =>
        (Tree, DistanceM, At, InFront, Turn) = (tree, distanceM, view, view.z > 0, turn);
    public bool Shown => Tree != null;
}

// Which way the marker's pointer goes: down to the trunk, or out to the side.
internal enum CueSide { Over, Left, Right }

internal static class RackCues
{
    // Turned further away than this the tree counts as behind the player.
    internal const float BehindDeg = 120;
    // The marker over a trunk stays above the aim point, so it never covers the bark the player is painting.
    internal const float LowestOver = .6f;
    // Almost straight behind, a small turn would throw the marker from one side to the other. It keeps its side there.
    internal const float KeepSideDeg = 165;

    // free: the part of the screen no panel covers, as fractions from the bottom left. size: the marker's, in the same measure.
    internal static (CueSide Side, Vector2 Centre) Place(in RackCue cue, CueSide before, Vector2 size, Rect free)
    {
        var half = size / 2;
        float top = free.yMax - half.y;
        if (cue.InFront && cue.At.x >= free.xMin && cue.At.x <= free.xMax)
            return (CueSide.Over, new Vector2(Between(cue.At.x, free.xMin + half.x, free.xMax - half.x), Between(cue.At.y, Mathf.Max(LowestOver, free.yMin + half.y), top)));
        var side = Mathf.Abs(cue.Turn) > KeepSideDeg && before != CueSide.Over ? before :
            // In view but under a panel: towards the panel, whichever way the tree itself lies.
            cue.InFront && cue.At.x is >= 0 and <= 1 ? (cue.At.x < free.xMin ? CueSide.Left : CueSide.Right) :
            cue.Turn < 0 ? CueSide.Left : CueSide.Right;
        return (side, new Vector2(side == CueSide.Left ? free.xMin + half.x : free.xMax - half.x, Between(LowestOver, free.yMin + half.y, top)));
    }

    static float Between(float value, float least, float most) => Mathf.Clamp(value, least, Mathf.Max(least, most));

    internal static string Words(in RackCue cue)
    {
        string far = FormattableString.Invariant($"{cue.Tree}   ·   {Mathf.Max(1, Mathf.RoundToInt(cue.DistanceM))} m");
        return Mathf.Abs(cue.Turn) > BehindDeg ? far + "\nBehind you" : far;
    }
}
