using UnityEngine;

// One local group at a time. Facing gives a preview. An aim or selection holds
// the group while the walker looks up or circles it, until they move away.
internal sealed class RackLensFocus
{
    internal const float Reach = 5, Release = 5.6f;
    string held, best, gap;
    bool enabled, stillNear;
    float bestScore, gapScore;
    Vector2 here, forward;

    public string Crop { get; private set; }
    public string Candidate { get; private set; }
    public void Begin(bool on, Vector2 position, Vector2 heading)
    {
        enabled = on;
        here = position;
        forward = heading.normalized;
        best = gap = null;
        stillNear = false;
        bestScore = gapScore = float.MaxValue;
        if (!on) held = null;
    }

    public void Consider(string id, Vector2 at, bool marked, bool aimed)
    {
        if (!enabled) return;
        var delta = at - here;
        float metres = delta.magnitude;
        if (marked && id == held && metres <= Release) stillNear = true;
        if (metres > Reach) return;
        if (marked && aimed)
        {
            held = id;
            stillNear = true;
            return;
        }
        float facing = Vector2.Dot(forward, delta.normalized);
        // Keep amber quieter and closer to the line of sight than a marked crown.
        if (facing < (marked ? .77f : .91f)) return;
        float score = metres + (1 - facing) * 12;
        if (marked && score < bestScore) (best, bestScore) = (id, score);
        if (!marked && score < gapScore) (gap, gapScore) = (id, score);
    }

    public void End()
    {
        if (!stillNear) held = null;
        Crop = held ?? best;
        Candidate = Crop == null ? gap : null;
    }
}
