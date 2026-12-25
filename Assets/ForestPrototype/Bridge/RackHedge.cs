using System.Collections.Generic;
using UnityEngine;

// Display only. The stone-faced earth bank and hedge that closes the rack walk,
// made from two 4 m modules whose ends all share one profile. Each side is one
// unbroken run, mitred at 45 degrees into the next, so there is no open end or
// gap to see through. The walls in RackGround do the stopping, not these meshes.
internal static class RackHedge
{
    // Furthest that stone or leaf reaches from the centre line.
    internal const float HalfWidth = 1.35f;
    internal const float ModuleM = 4;
    // The delivered base lies 16 to 17 mm below the soil line.
    internal const float Toe = 1.2f, Skirt = .016f;
    // Inside this line the bank follows the drawn floor. The slope up to the
    // outer foot is hidden within the bank.
    const float FloorFrom = .8f;
    // RackGround draws the pasture beyond the stand at this height, from the ground's own level, out to here.
    internal const float PastureHeight = -.03f;
    const int ModulesPerMesh = 3;
    // An opening for the entry gate: half its clear width, and how far its rounded end reaches on each side.
    internal const float GateHalfWidth = 1.95f, FadeM = 1.2f;

    // One side of the stand. Distances run along it from its first corner.
    internal readonly struct Side
    {
        public readonly Vector3 corner, along, inward;
        public readonly float length;
        public Side(Vector3 corner, Vector3 inward, float length)
        {
            this.corner = corner;
            this.inward = inward;
            this.length = length;
            along = Vector3.Cross(Vector3.up, inward);
        }

        // The mitre: a line nearer the wood is shorter at both corners, so that
        // it meets the same line of the next side on the diagonal.
        public Vector3 Point(float distance, float inset) =>
            corner + along * (inset + distance * (length - 2 * inset) / length) + inward * inset;
    }

    internal static Side[] Sides(Rect area) => new[] {
        new Side(new Vector3(area.xMin, 0, area.yMin), Vector3.forward, area.width),
        new Side(new Vector3(area.xMax, 0, area.yMin), Vector3.left, area.height),
        new Side(new Vector3(area.xMax, 0, area.yMax), Vector3.back, area.width),
        new Side(new Vector3(area.xMin, 0, area.yMax), Vector3.right, area.height) };

    // `gate` is where the middle of the entry gate stands on the first side, or null for an unbroken bank.
    public static void Enclose(Rect area, RackRelief relief, float? gate = null)
    {
        var parts = Resources.Load<GameObject>("AgedWood/HedgeBank").GetComponentsInChildren<MeshFilter>();
        var materials = parts[0].GetComponent<MeshRenderer>().sharedMaterials;
        var parent = new GameObject("Hedge bank").transform;
        int modules = 0;
        var sides = Sides(area);
        var sources = System.Array.ConvertAll(parts, p => p.sharedMesh);
        foreach (var side in sides)
            foreach (var (mesh, count) in gate is float at && side.inward == Vector3.forward ? Opened(side, relief, sources, at - side.corner.x) : Build(side, relief, sources))
            {
                var run = new GameObject("Hedge bank run");
                run.transform.SetParent(parent, false);
                run.AddComponent<MeshFilter>().sharedMesh = mesh;
                run.AddComponent<MeshRenderer>().sharedMaterials = materials;
                mesh.UploadMeshData(true);
                modules += count;
            }
        Debug.Log($"CCF_RACK_HEDGE modules={modules} runs={parent.childCount}");
    }

    // The ground under one point of the bank.
    internal static float Ground(Side side, RackRelief relief, float distance, float inset)
    {
        float Floor(float at)
        {
            var p = side.Point(distance, at);
            return relief.Height(p.x, p.z);
        }
        float Land(float at)
        {
            var p = side.Point(distance, at);
            return relief.Land(p.x, p.z);
        }
        if (inset >= FloorFrom) return Floor(inset);
        return Land(inset) + Mathf.Lerp(PastureHeight, Floor(FloorFrom) - Land(FloorFrom), Mathf.InverseLerp(-FloorFrom, FloorFrom, inset));
    }

    // The side in two runs with a gap round `middle`, a distance along it.
    internal static List<(Mesh mesh, int modules)> Opened(Side side, RackRelief relief, Mesh[] variants, float middle)
    {
        var runs = Build(side, relief, variants, 0, middle - GateHalfWidth);
        runs.AddRange(Build(side, relief, variants, middle + GateHalfWidth, side.length));
        return runs;
    }

    internal static List<(Mesh mesh, int modules)> Build(Side side, RackRelief relief, Mesh[] variants) => Build(side, relief, variants, 0, side.length);

    // A run that ends at an opening is mitred at the corner only. Its other end is square to the side.
    static float Square(Side side, float begin, float end, float distance, float inset)
    {
        float from = begin > 0 ? begin : inset, to = end < side.length ? end : side.length - inset;
        float along = Mathf.LerpUnclamped(from, to, (distance - begin) / (end - begin));
        return (along - inset) * side.length / (side.length - 2 * inset);
    }

    static List<(Mesh mesh, int modules)> Build(Side side, RackRelief relief, Mesh[] variants, float begin, float end)
    {
        var runs = new List<(Mesh, int)>();
        int count = Mathf.Max(1, Mathf.RoundToInt((end - begin) / ModuleM));
        float step = (end - begin) / count;
        // The modules are imported with their stone face towards -Z. Turn it inward.
        var turn = Quaternion.LookRotation(-side.inward);
        List<Vector3> points = null, normals = null, from = new(), fromNormals = new();
        List<Vector4> tangents = null, fromTangents = new();
        List<Vector2> uv = null, fromUv = new();
        List<int>[] faces = null;
        var fromFaces = new List<int>();
        int held = 0;

        for (int i = 0; i < count; i++)
        {
            if (points == null)
            {
                (points, normals, tangents, uv) = (new(), new(), new(), new());
                faces = new List<int>[variants[0].subMeshCount];
                for (int part = 0; part < faces.Length; part++) faces[part] = new List<int>();
            }
            var centre = side.Point(begin + (i + .5f) * step, 0);
            uint seed = WoodlandSpruce.Variation(System.FormattableString.Invariant($"hedge/{centre.x:F1}/{centre.z:F1}"));
            var source = variants[seed % (uint)variants.Length];
            source.GetVertices(from);
            source.GetNormals(fromNormals);
            source.GetTangents(fromTangents);
            source.GetUVs(0, fromUv);
            int first = points.Count;
            for (int v = 0; v < from.Count; v++)
            {
                // Turned about, a module runs from 4 m back to 0.
                float inset = -from[v].z, distance = begin + (i + 1 - from[v].x / ModuleM) * step;
                float open = Mathf.Min(begin > 0 ? distance - begin : FadeM, end < side.length ? end - distance : FadeM);
                // Beside an opening the bank ends in a rounded shoulder that dies into the turf, so its cut end is never seen.
                float shoulder = open < FadeM ? Mathf.Sqrt(Mathf.Max(0, 1 - Mathf.Pow(1 - Mathf.Max(0, open) / FadeM, 2))) : 1;
                if (shoulder < 1) inset *= Mathf.Lerp(.3f, 1, shoulder);
                if (begin > 0 || end < side.length) distance = Square(side, begin, end, distance, inset);
                var line = side.Point(distance, 0);
                // A real hedge is not trimmed level. Vary only the leaves above the
                // stone, by a noise of the place, so that neighbours still agree.
                float swell = .32f * (Mathf.PerlinNoise(71 + line.x * .19f, 23 + line.z * .19f) - .45f);
                float height = from[v].y + Mathf.Max(0, from[v].y - 1.15f) * swell;
                if (shoulder < 1) height = Mathf.Lerp(-.12f, height, shoulder);
                var place = side.Point(distance, inset);
                points.Add(new Vector3(place.x, height + Ground(side, relief, distance, inset), place.z));
                Vector3 normal = turn * fromNormals[v], tangent = turn * (Vector3)fromTangents[v];
                relief.Hills?.Shear(place.x, place.z, ref normal, ref tangent);
                normals.Add(normal);
                tangents.Add(new Vector4(tangent.x, tangent.y, tangent.z, fromTangents[v].w));
                uv.Add(fromUv[v]);
            }
            for (int part = 0; part < faces.Length; part++)
            {
                source.GetTriangles(fromFaces, part);
                foreach (int index in fromFaces) faces[part].Add(first + index);
            }
            if (++held < ModulesPerMesh && i < count - 1) continue;

            var mesh = new Mesh { name = "Hedge bank run", subMeshCount = faces.Length };
            if (points.Count > 65535) mesh.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
            mesh.SetVertices(points);
            mesh.SetNormals(normals);
            mesh.SetTangents(tangents);
            mesh.SetUVs(0, uv);
            for (int part = 0; part < faces.Length; part++) mesh.SetTriangles(faces[part], part);
            runs.Add((mesh, held));
            points = null;
            held = 0;
        }
        return runs;
    }
}
