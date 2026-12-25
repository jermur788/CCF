using System;
using Newtonsoft.Json.Linq;
using UnityEngine;

// The shape of the ground, exactly as the Woodland Map's engine sends it in the snapshot: a grid of heights in
// metres, 0 being the engine's own datum. Read only. Nothing here makes, smooths or changes a height, and no
// water, wind or growth is worked out from it.
//
// Flat ground has no RackTerrain at all: the walk then holds null and builds the floor it always had.
internal sealed class RackTerrain
{
    const string Contract = "ccf-elevation-grid";
    const int Version = 1;
    // A guard against a broken file, far above the 49 by 49 nodes of the largest woodland.
    const int MostNodes = 2048;

    readonly float originX, originZ, cell;
    readonly int columns, rows;      // Nodes, not cells.
    readonly float[] heights;        // Row by row from the south-west node, each row running east.

    public float Lowest { get; }
    public float Highest { get; }
    // The steepest place on the ground, in degrees.
    public float Steepest { get; }

    // The block at stand.elevationGrid. Null means flat ground, which is also what an older Woodland Map means when it
    // sends no block. Anything unknown or broken throws FormatException, so the walk refuses to open and never shows
    // flat ground where the map has a hill.
    public static RackTerrain Read(JToken block)
    {
        if (block == null || block.Type == JTokenType.Null) return null;
        if (block is not JObject || RackStand.Text(block, "contract") != Contract || Whole(block, "version", 1, int.MaxValue) != Version)
            throw new FormatException();
        return RackStand.Flag(block, "isFlat") ? null : new RackTerrain(block);
    }

    RackTerrain(JToken block)
    {
        originX = RackStand.Number(block, "originXM");
        originZ = RackStand.Number(block, "originZM");
        cell = RackStand.Number(block, "cellSizeM");
        columns = Whole(block, "cols", 2, MostNodes);
        rows = Whole(block, "rows", 2, MostNodes);
        if (cell <= 0 || block["heightsM"] is not JArray list || list.Count != columns * rows) throw new FormatException();
        heights = new float[list.Count];
        (Lowest, Highest) = (float.PositiveInfinity, float.NegativeInfinity);
        for (int i = 0; i < heights.Length; i++)
        {
            var value = list[i];
            if (value.Type is not (JTokenType.Float or JTokenType.Integer) || !float.IsFinite((float)value)) throw new FormatException();
            heights[i] = (float)value;
            Lowest = Mathf.Min(Lowest, heights[i]);
            Highest = Mathf.Max(Highest, heights[i]);
        }
        // Between four nodes the ground is steepest at one of them.
        for (int row = 0; row < rows - 1; row++)
        for (int col = 0; col < columns - 1; col++)
        for (int corner = 0; corner < 4; corner++)
            Steepest = Mathf.Max(Steepest, Slope(col, row, corner & 1, corner >> 1).magnitude);
        Steepest = Mathf.Atan(Steepest) * Mathf.Rad2Deg;
    }

    static int Whole(JToken item, string key, int least, int most)
    {
        float value = RackStand.Number(item, key);
        if (item[key].Type != JTokenType.Integer || value < least || value > most) throw new FormatException();
        return (int)item[key];
    }

    float Node(int col, int row) => heights[row * columns + col];

    // Which four nodes a place lies between, and how far along from the first. A place outside the grid takes the nearest edge.
    (int col, int row, float u, float v) Find(float x, float z)
    {
        float u = Mathf.Clamp((x - originX) / cell, 0, columns - 1), v = Mathf.Clamp((z - originZ) / cell, 0, rows - 1);
        int col = Mathf.Min((int)u, columns - 2), row = Mathf.Min((int)v, rows - 2);
        return (col, row, u - col, v - row);
    }

    // Metres of rise per metre east (x) and per metre north (y).
    Vector2 Slope(int col, int row, float u, float v)
    {
        float sw = Node(col, row), se = Node(col + 1, row), nw = Node(col, row + 1), ne = Node(col + 1, row + 1);
        return new Vector2(Mathf.Lerp(se - sw, ne - nw, v), Mathf.Lerp(nw - sw, ne - se, u)) / cell;
    }

    public float Height(float x, float z)
    {
        var (col, row, u, v) = Find(x, z);
        return Mathf.Lerp(Mathf.Lerp(Node(col, row), Node(col + 1, row), u), Mathf.Lerp(Node(col, row + 1), Node(col + 1, row + 1), u), v);
    }

    public Vector2 Slope(float x, float z)
    {
        var (col, row, u, v) = Find(x, z);
        var slope = Slope(col, row, u, v);
        // Beyond an edge the ground goes on level, away from it.
        if (x < originX || x > originX + (columns - 1) * cell) slope.x = 0;
        if (z < originZ || z > originZ + (rows - 1) * cell) slope.y = 0;
        return slope;
    }

    // Straight out of the ground.
    public Vector3 Up(float x, float z)
    {
        var slope = Slope(x, z);
        return new Vector3(-slope.x, 1, -slope.y).normalized;
    }

    // How high a ball resting on the ground stands above the ground under its middle: nothing where it is level.
    public float Ride(float x, float z, float radius)
    {
        float here = Height(x, z), ride = 0;
        for (int ring = 1; ring <= 8; ring++)
        for (int spoke = 0; spoke < 24; spoke++)
        {
            float reach = radius * ring / 8, turn = spoke * Mathf.PI / 12;
            float lift = radius - Mathf.Sqrt(radius * radius - reach * reach);
            ride = Mathf.Max(ride, Height(x + reach * Mathf.Cos(turn), z + reach * Mathf.Sin(turn)) - here - lift);
        }
        return ride;
    }

    // The places along an axis where the ground can bend. Between them it is even.
    public int Lines(bool east) => east ? columns : rows;
    public float Line(bool east, int i) => (east ? originX : originZ) + i * cell;

    // Turn the light directions of a mesh whose points were each moved up by the height of the ground under them.
    public void Shear(float x, float z, ref Vector3 normal, ref Vector3 tangent)
    {
        var slope = Slope(x, z);
        normal = new Vector3(normal.x - slope.x * normal.y, normal.y, normal.z - slope.y * normal.y).normalized;
        tangent = new Vector3(tangent.x, tangent.y + slope.x * tangent.x + slope.y * tangent.z, tangent.z).normalized;
    }
}
