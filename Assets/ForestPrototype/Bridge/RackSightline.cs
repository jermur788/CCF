using UnityEngine;

// The strip of the walked rack that scenery leaves open: the worn rack between the trees where the
// floor found one, and always the middle line of the rack that the snapshot gives, which is where the
// player starts and looks along. Many racks are a working strip with trees throughout and no open lane.
internal sealed class RackSightline
{
    internal const float HalfWidth = 1.4f;
    readonly RackRelief relief;
    public readonly Rect rack;
    readonly bool lengthways;  // The rack runs along Z.

    public RackSightline(RackRelief relief, Rect rack)
    {
        this.relief = relief;
        this.rack = rack;
        lengthways = rack.height >= rack.width;
    }

    // Metres outside the open strip. Negative inside it.
    public float Distance(float x, float z)
    {
        float middle = (lengthways ? Mathf.Abs(x - rack.center.x) : Mathf.Abs(z - rack.center.y)) - HalfWidth;
        return Mathf.Min(relief.Distance(x, z), middle);
    }
}
