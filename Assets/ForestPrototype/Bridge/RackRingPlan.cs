using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

// Which trees get a floor ring, and how big. There is deliberately no limit by distance or count:
// every candidate for the current step in the active half (or the whole rack, on a walk without
// one) is ringed, so the player can see the next one from the far end of the rack.
internal readonly struct RingTree
{
    public readonly string Id, Mark;
    public readonly Vector3 Base;
    public readonly float CrownRadius, Dbh;
    // Markable: living, in this rack and tall enough for paint. InSection: in the part of the rack
    // the guide is asking about.
    public readonly bool Buffer, Markable, InSection, Habitat;
    public RingTree(string id, string mark, Vector3 at, float crownRadius, float dbh, bool buffer, bool markable,
        bool inSection, bool habitatCandidate) =>
        (Id, Mark, Base, CrownRadius, Dbh, Buffer, Markable, InSection, Habitat) =
            (id, mark ?? "", at, crownRadius, dbh, buffer, markable, inSection, habitatCandidate);
}

internal readonly struct PlannedRing
{
    public readonly RingTree Tree;
    public readonly RingKind Kind;
    public readonly int Rank;
    public readonly float Radius;
    // Not part of the competitor list the player has open.
    public readonly bool Dim;
    // apart: how far outside the crown's edge, for a second ring on the same tree.
    public PlannedRing(RingTree tree, RingKind kind, int rank, bool dim, float apart = 0) =>
        (Tree, Kind, Rank, Radius, Dim) = (tree, kind, rank, RackRings.Footprint(tree.CrownRadius, tree.Dbh) + apart, dim);
}

internal static class RackRingPlan
{
    // While a competitor list is open the other marks step back, as they do on the Woodland Map
    // (adapter.js SELECTION_OTHER_DIM).
    internal const float OtherDim = .52f;

    // suggested: the trees to ring as Crop Candidates, the same list the checklist and the tablet use
    // (RackHalf.Suggested). focus: the ranked rivals of the Crop Trees being released (RackRelease), or of
    // the one whose list is open. best: a tree's best rank for any Crop
    // Tree, 0 when unranked. inspected: the Crop Tree whose list is open, or null. marking: false on
    // a walk for looking only, which shows rings for an open list and nothing else.
    internal static List<PlannedRing> Rings(IEnumerable<RingTree> trees, RackStep step, IReadOnlyCollection<string> suggested, IReadOnlyList<RackRank> focus,
        Func<string, int> best, string inspected, bool marking)
    {
        var rings = new List<PlannedRing>();
        var ranks = new Dictionary<string, int>();
        var crop = new HashSet<string>(suggested);
        if (focus != null) foreach (var r in focus) ranks[r.Id] = r.Rank;
        foreach (var tree in trees)
        {
            int rank = ranks.TryGetValue(tree.Id, out int n) ? n : 0;
            bool listed = inspected != null && (tree.Id == inspected || rank > 0);
            if (listed)
            {
                // The open list names these trees, so each is ringed wherever it stands and whatever
                // its state. One that carries a mark keeps that mark's own ring.
                var kind = tree.Mark switch {
                    "CropTree" => RingKind.Crop, "HabitatTree" => RingKind.Habitat,
                    "PendingFell" or "ApprovedFell" => RingKind.Pending, _ => RingKind.Competitor
                };
                rings.Add(new PlannedRing(tree, kind, kind is RingKind.Competitor or RingKind.Pending ? rank : 0, false));
                continue;
            }
            if (!marking || tree.Buffer) continue;
            if (tree.Mark == "" && (inspected != null || !tree.Markable)) continue;
            var ring = RackStand.RingFor(step, tree.Mark, crop.Contains(tree.Id), tree.Habitat && tree.InSection, rank,
                tree.Mark is "PendingFell" or "ApprovedFell" ? best(tree.Id) : 0);
            if (ring is not { } shown) continue;
            rings.Add(new PlannedRing(tree, shown.Kind, shown.Rank, inspected != null));
            // A competitor that is also this step's candidate keeps that ring too, just outside its own:
            // the guide counts and names every candidate, so none may lose its ring.
            if (shown.Kind == RingKind.Competitor &&
                RackStand.RingFor(step, "", crop.Contains(tree.Id), tree.Habitat && tree.InSection, 0, 0) is { } also)
                rings.Add(new PlannedRing(tree, also.Kind, 0, false, RackRings.Apart));
        }
        return rings;
    }
}
