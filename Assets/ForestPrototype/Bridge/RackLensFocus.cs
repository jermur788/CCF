using UnityEngine;

// One local group at a time. Facing gives a preview. An aim or selection holds
// the group while the walker looks up or circles it, until they move away.
internal sealed class RackLensFocus
{
    internal const float Reach = 17, Release = 19;
    string held, best, dismissed;
    bool stillFacingDismissed;
    bool enabled, stillNear;
    float bestScore;
    Vector2 here, forward;

    public string Crop { get; private set; }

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
        best = null;
        stillNear = false;
        bestScore = float.MaxValue;
        stillFacingDismissed = false;
        if (!on) held = dismissed = null;
    }

    public void Consider(string id, Vector2 at, bool marked, bool aimed)
    {
        if (!enabled || !marked) return;
        var delta = at - here;
        float metres = delta.magnitude;
        if (id == held && metres <= Release) stillNear = true;
        if (metres > Reach) return;
        if (aimed)
        {
            dismissed = null;
            held = id;
            stillNear = true;
            return;
        }
        float facing = Vector2.Dot(forward, delta.normalized);
        if (facing < .77f) return;
        if (id == dismissed)
        {
            stillFacingDismissed = true;
            return;
        }
        // Keep the current group at ties and while crossing the mid-point.
        float score = metres + (1 - facing) * 12 - (id == Crop ? .8f : 0);
        if (score < bestScore) (best, bestScore) = (id, score);
    }

    // A held group can travel a little farther than a facing preview.
    public float Strength(float metres)
    {
        float limit = held == null ? Reach : Release;
        return Mathf.SmoothStep(1, 0, Mathf.InverseLerp(15f, limit, metres));
    }

    public void SuppressPreview() => best = null;

    public void End()
    {
        if (!stillFacingDismissed) dismissed = null;
        // A nearer facing preview must not steal a deliberate aim as we circle it.
        if (!stillNear) held = null;
        // Dismissing a facing preview must not immediately promote its neighbour.
        Crop = held ?? (dismissed == null ? best : null);
    }
}
