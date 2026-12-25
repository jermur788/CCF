using UnityEngine;

// The strip of the walked rack that scenery leaves open: the worn rack between the trees where the
// floor found one, and always the middle line of the rack that the snapshot gives, which is where the
// player starts and looks along. Many racks are a working strip with trees throughout and no open lane.
// The last metres before the entry gate stay open too, so that the way in is seen and nothing blocks it.
internal sealed class RackSightline
{
    internal const float HalfWidth = 1.4f, ApproachM = 8;
    readonly RackRelief relief;
    public readonly Rect rack;
    readonly float? gate;      // Where the gate stands along X, at the rack's least Z.
    readonly bool lengthways;  // The rack runs along Z.

    public RackSightline(RackRelief relief, Rect rack, float? gate = null)
    {
        this.relief = relief;
        this.rack = rack;
        this.gate = gate;
        lengthways = rack.height >= rack.width;
    }

    // Metres outside the open strip. Negative inside it.
    public float Distance(float x, float z)
    {
        float middle = (lengthways ? Mathf.Abs(x - rack.center.x) : Mathf.Abs(z - rack.center.y)) - HalfWidth;
        if (gate is float at)
        {
            var past = new Vector2(Mathf.Abs(x - at) - HalfWidth, z - rack.yMin - ApproachM);
            middle = Mathf.Min(middle, past.x > 0 && past.y > 0 ? past.magnitude : Mathf.Max(past.x, past.y));
        }
        return Mathf.Min(relief.Distance(x, z), middle);
    }
}
