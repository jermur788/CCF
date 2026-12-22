using System.Collections.Generic;
using UnityEngine;

// Where open sky reaches the floor of the rack walk, read only from the living
// stems and crown radii in the snapshot. Display only: this is a drawing rule
// for scenery, not a light model or an ecological result.
internal sealed class RackCanopy
{
    const float CellM = .5f;
    // Skylight reaches the floor from a little way off, so a one-metre chink
    // between crowns stays dim while the middle of a thinned gap is bright.
    const float ReachM = 3f;

    readonly Rect known;
    readonly int columns, rows;
    readonly bool[] open;
    readonly List<(Vector2 centre, float radius)> crowns = new();

    // `known` is the ground for which Management sent every tree. Beyond it
    // nothing is known, so it counts as closed canopy rather than as a gap.
    public RackCanopy(Rect known, IEnumerable<(Vector3 position, float radius)> livingCrowns)
    {
        this.known = known;
        foreach (var (position, radius) in livingCrowns) crowns.Add((new Vector2(position.x, position.z), radius));
        columns = Mathf.Max(0, Mathf.CeilToInt(known.width / CellM));
        rows = Mathf.Max(0, Mathf.CeilToInt(known.height / CellM));
        open = new bool[columns * rows];
        for (int row = 0; row < rows; row++)
        for (int col = 0; col < columns; col++)
        {
            Vector2 p = known.min + new Vector2(col + .5f, row + .5f) * CellM;
            open[row * columns + col] = known.Contains(p) && Clearance(p.x, p.y) > 0;
        }
    }

    // Metres to the nearest crown's edge. Zero or less is under a crown.
    public float Clearance(float x, float z)
    {
        var p = new Vector2(x, z);
        if (!known.Contains(p)) return float.NegativeInfinity;
        float nearest = float.PositiveInfinity;
        foreach (var (centre, radius) in crowns) nearest = Mathf.Min(nearest, (p - centre).magnitude - radius);
        return nearest;
    }

    // The open share (0 to 1) of the canopy within reach of this point.
    public float Light(float x, float z)
    {
        int reach = Mathf.CeilToInt(ReachM / CellM), total = 0, clear = 0;
        int col = Mathf.FloorToInt((x - known.xMin) / CellM), row = Mathf.FloorToInt((z - known.yMin) / CellM);
        for (int j = -reach; j <= reach; j++)
        for (int i = -reach; i <= reach; i++)
        {
            if (i * i + j * j > reach * reach) continue;
            total++;
            int a = col + i, b = row + j;
            if (a >= 0 && b >= 0 && a < columns && b < rows && open[b * columns + a]) clear++;
        }
        return clear / (float)total;
    }
}
