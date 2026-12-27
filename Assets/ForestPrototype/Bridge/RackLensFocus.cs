using UnityEngine;

// One local group at a time. Facing gives a preview. An aim or selection holds
// the group while the walker looks up or circles it, until they move away.
internal sealed class RackLensFocus
{
    internal const float Reach = 5, Release = 5.6f;
    string held, best, gap, dismissed;
    bool stillFacingDismissed;
    bool enabled, stillNear;
    float bestScore, gapScore;
    Vector2 here, forward;

    public string Crop { get; private set; }
    public string Candidate { get; private set; }

    // Dismissing a group also suppresses its facing preview until the walker
    // turns away or aims directly at the painted trunk again.
    public void Dismiss()
    {
        dismissed = Crop;
        held = null;
    }

    public void Begin(bool on, Vector2 position, Vector2 heading)
    {
        enabled = on;
        here = position;
        forward = heading.normalized;
        best = gap = null;
        stillNear = false;
        bestScore = gapScore = float.MaxValue;
        stillFacingDismissed = false;
        if (!on) held = dismissed = null;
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
            dismissed = null;
            held = id;
            stillNear = true;
            return;
        }
        float facing = Vector2.Dot(forward, delta.normalized);
        // Keep amber quieter and closer to the line of sight than a marked crown.
        if (facing < (marked ? .77f : .91f)) return;
        if (marked && id == dismissed)
        {
            stillFacingDismissed = true;
            return;
        }
        float score = metres + (1 - facing) * 12;
        if (marked && score < bestScore) (best, bestScore) = (id, score);
        if (!marked && score < gapScore) (gap, gapScore) = (id, score);
    }

    // A held group can travel a little farther than a facing preview.
    public float Strength(float metres)
    {
        float limit = held == null ? Reach : Release;
        return Mathf.SmoothStep(1, 0, Mathf.InverseLerp(4.5f, limit, metres));
    }

    public void End()
    {
        if (!stillFacingDismissed) dismissed = null;
        if (!stillNear) held = null;
        Crop = held ?? best;
        Candidate = Crop == null ? gap : null;
    }
}
