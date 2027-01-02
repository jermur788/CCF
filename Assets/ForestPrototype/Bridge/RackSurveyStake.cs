using System.Collections.Generic;
using System.Linq;
using UnityEngine;

// The stake is scenery. The compass and the spade always use the original ground point.
internal sealed class RackSurveyStake
{
    const float FootRadius = .075f;
    readonly Vector2 pin, across;
    readonly RackRelief floor;
    readonly Vector2[] young, living;
    readonly List<(Vector3 foot, float dbh)> trunks;
    internal Transform Model { get; }
    IReadOnlyList<Vector2> lastPlan;

    internal RackSurveyStake(Vector2 pin, Vector3 start, RackRelief floor, List<(Vector3, float)> trunks,
        IEnumerable<Vector2> young, Vector2[] living)
    {
        this.pin = pin;
        this.floor = floor;
        this.trunks = trunks;
        this.young = young.Where(p => Vector2.Distance(p, pin) < 1).ToArray();
        this.living = living;
        // The imported tails run along local -X. Face the arrival spot once so they trail to the right.
        var toward = new Vector3(start.x - pin.x, 0, start.z - pin.y);
        var facing = Quaternion.LookRotation(toward == Vector3.zero ? Vector3.back : toward);
        var tails = facing * Vector3.left;
        across = new Vector2(tails.x, tails.z);
        Model = Object.Instantiate(Resources.Load<GameObject>("Waymark/fbx/SurveyStake"), Vector3.zero, facing).transform;
    }

    // RackPlanting replaces the list on confirmation, refresh or undo, never on a mouse move.
    internal void Place(IReadOnlyList<Vector2> planned)
    {
        planned ??= System.Array.Empty<Vector2>();
        if (lastPlan == planned) return;
        lastPlan = planned;
        Vector2 point = FindRoom(planned);
        Model.position = Seat(floor, point);
        if (System.Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1")
            Debug.Log(System.FormattableString.Invariant(
                $"CCF_SURVEY_STAKE x={point.x:F3} y={Model.position.y:F4} z={point.y:F3} slope={floor.SteepestSlope(point.x, point.y, FootRadius):F4}"));
    }

    Vector2 FindRoom(IReadOnlyList<Vector2> planned)
    {
        // Prefer the pin. Try the ribbon side first to leave the tube clear of both tails.
        // On very crowded ground, protect the post even if a branch crosses the ribbon.
        foreach (var space in new[] { Space.Ribbon, Space.Post, Space.PlantingOnly })
        {
            if (Clear(pin, planned, space)) return pin;
            var side = new Vector2(-across.y, across.x);
            for (int i = 0; i < 12; i++)
            {
                float angle = i * 30 * Mathf.Deg2Rad;
                var other = pin + .44f * (across * Mathf.Cos(angle) + side * Mathf.Sin(angle));
                if (Clear(other, planned, space)) return other;
            }
        }
        return pin + across * .44f;
    }

    enum Space { Ribbon, Post, PlantingOnly }

    bool Clear(Vector2 point, IReadOnlyList<Vector2> planned, Space space)
    {
        bool Hits(Vector2 tree, float radius)
        {
            var delta = tree - point;
            if (space != Space.Ribbon) return delta.magnitude < radius + FootRadius;
            float along = Mathf.Clamp(Vector2.Dot(delta, across), 0, .58f);
            return (delta - across * along).magnitude < radius + .23f;
        }
        foreach (var tree in living) if (Hits(tree, .11f)) return false;
        foreach (var tree in planned) if (Hits(tree, .11f)) return false;
        if (space == Space.PlantingOnly) return true;
        foreach (var tree in young) if (Vector2.Distance(tree, point) < .14f) return false;
        foreach (var (foot, dbh) in trunks)
            if (Hits(new Vector2(foot.x, foot.z), dbh * .0075f)) return false;
        return true;
    }

    static Vector3 Seat(RackRelief floor, Vector2 point)
    {
        // Keep 2 mm of the 100 mm skirt buried even at the downhill corner.
        float fall = FootRadius * floor.SteepestSlope(point.x, point.y, FootRadius);
        float y = floor.Height(point.x, point.y) - Mathf.Max(0, fall - .098f);
        return new Vector3(point.x, y, point.y);
    }
}
