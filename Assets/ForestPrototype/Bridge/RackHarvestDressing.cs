using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;
using Cut = RackUndergrowthSites.Cut;
using Trunk = RackUndergrowthSites.Trunk;

// What a felling leaves in a mixed wood: branch mats beside the fresh stumps and one timber stack on the
// verge outside the entry gate. Scenery only. The engine's snapshot has no brash, stack or gate, so none of
// this is a record. How much lies there says nothing about volume, product, price or what was sold.
//
// Read from the snapshot: brash lies only beside a stump of the walked rack that was cut in the last two
// years, and a stack stands only if there is such a stump. No stump, no brash and no stack.
internal static class RackHarvestDressing
{
    internal const float FreshForYears = RackStumps.FreshForYears;
    // Gameplay calibration: a mat for about every third fresh stump, up to a limit that guards the frame time.
    internal const int StumpsPerMat = 3, MostMats = 18;
    const float ReachM = 2.6f;       // A mat lies this close to the stump it came from.
    internal const float HalfLength = 2, HalfWidth = .89f, MatSink = .012f;
    // The girth at which the stack of thicker logs is shown, from the middle one of the fresh stumps. Display only.
    internal const float ThickCm = 24;

    internal readonly struct Mat
    {
        public readonly bool second;
        public readonly Vector2 position;
        public readonly float yaw, scale;
        public Mat(bool second, Vector2 position, float yaw, float scale) => (this.second, this.position, this.yaw, this.scale) = (second, position, yaw, scale);
        // A point of the mat on the ground, from its own length and width in metres.
        public Vector2 At(float along, float across)
        {
            var p = Quaternion.Euler(0, yaw, 0) * new Vector3(along, 0, across) * scale;
            return position + new Vector2(p.x, p.z);
        }
    }

    // A stump dated after the year of the stand is a fault in the data and shows no felling.
    internal static List<Cut> Fresh(List<Cut> cuts) => cuts.FindAll(cut => cut.walked && cut.years is >= 0 and <= FreshForYears);

    internal static List<Mat> Mats(string stand, Rect area, RackRelief relief, RackSightline line, List<Trunk> trunks, List<Cut> cuts, Vector2 start)
    {
        var mats = new List<Mat>();
        var fresh = Fresh(cuts);
        // The same stumps in any order give the same mats.
        fresh.Sort((a, b) => a.position.z != b.position.z ? a.position.z.CompareTo(b.position.z) : a.position.x.CompareTo(b.position.x));
        int most = Mathf.Min(MostMats, (fresh.Count + StumpsPerMat - 1) / StumpsPerMat);
        // Spread the mats along the rack instead of filling its first metres.
        for (int turn = 0; turn < StumpsPerMat && mats.Count < most; turn++)
        for (int i = turn; i < fresh.Count && mats.Count < most; i += StumpsPerMat)
        {
            var cut = fresh[i];
            var dice = new RackUndergrowthSites.Dice(FormattableString.Invariant($"{stand}/brash/{cut.position.x:F1}/{cut.position.z:F1}"));
            for (int attempt = 0; attempt < 40; attempt++)
            {
                float angle = dice.Next() * 2 * Mathf.PI, away = Mathf.Lerp(.8f, ReachM, dice.Next());
                var mat = new Mat(dice.Next() < .5f, new Vector2(cut.position.x + away * Mathf.Cos(angle), cut.position.z + away * Mathf.Sin(angle)),
                    dice.Next() * 360, Mathf.Lerp(.42f, .8f, dice.Next() * (1 - attempt / 50f)));
                if (!Fits(mat, area, relief, line, trunks, cuts, mats, start)) continue;
                mats.Add(mat);
                break;
            }
        }
        return mats;
    }

    static bool Fits(Mat mat, Rect area, RackRelief relief, RackSightline line, List<Trunk> trunks, List<Cut> cuts, List<Mat> mats, Vector2 start)
    {
        // Branches may lie up to a trunk or stump, but no trunk stands through a mat.
        for (int i = -4; i <= 4; i++)
        for (int j = -2; j <= 2; j++)
        {
            var p = mat.At(HalfLength * i / 4, HalfWidth * j / 2);
            float gap = .16f * mat.scale;
            if (!RackUndergrowthSites.Inside(area, p.x, p.y, 1.35f) || line.Distance(p.x, p.y) < .05f || (p - start).magnitude < 2) return false;
            foreach (var trunk in trunks)
                if (RackUndergrowthSites.Flat(trunk.position, p.x, p.y) < trunk.dbh * .0075f + gap) return false;
            foreach (var cut in cuts)
                if (RackUndergrowthSites.Flat(cut.position, p.x, p.y) < cut.dbh * .008f + gap) return false;
            foreach (var (position, _) in relief.SaplingBases)
                if (RackUndergrowthSites.Flat(position, p.x, p.y) < .2f + gap) return false;
            foreach (var other in mats)
                if ((other.position - p).magnitude < .75f) return false;
        }
        return true;
    }

    // The delivered mat is a flat slab of litter with square ends, under loose branches and sprays. Sink it more
    // towards its edge, along an uneven line, so that a low ragged heap shows instead of a rug. The sprays sink
    // less, and lie on the ground round the heap.
    internal const float HeapSink = .02f, EdgeSink = .17f, SpraySink = .1f;

    internal static float Sink(Mat mat, float along, float across, bool spray)
    {
        float noise = Mathf.PerlinNoise(400 + mat.position.x * 3.1f + along * 1.7f, 400 + mat.position.y * 3.1f + across * 1.7f);
        float inside = Mathf.Min(HalfLength - Mathf.Abs(along), HalfWidth - Mathf.Abs(across)) - .35f * noise;
        return Mathf.Lerp(spray ? SpraySink : EdgeSink, HeapSink, Mathf.SmoothStep(0, 1, Mathf.InverseLerp(.02f, .4f, inside)));
    }

    // One mesh for every mat, laid point by point over the drawn floor so that no end hangs in the air.
    public static void Lay(string stand, Rect area, RackRelief relief, RackSightline line, List<Trunk> trunks, List<Cut> cuts, Vector2 start)
    {
        var mats = Mats(stand, area, relief, line, trunks, cuts, start);
        Debug.Log($"CCF_RACK_BRASH mats={mats.Count} freshStumps={Fresh(cuts).Count}");
        if (mats.Count == 0) return;
        foreach (var mat in mats)
            Debug.Log(FormattableString.Invariant($"CCF_RACK_MAT x={mat.position.x:F2} z={mat.position.y:F2} yaw={mat.yaw:F0} scale={mat.scale:F2}"));
        var sources = new[] { "BrashMatA", "BrashMatB" };
        var parts = Array.ConvertAll(sources, name => Resources.Load<GameObject>("MixedWoodland/" + name).GetComponentInChildren<MeshFilter>());
        var mesh = Build(mats, Array.ConvertAll(parts, part => part.sharedMesh), relief);
        var shown = new GameObject("Rack brash");
        shown.AddComponent<MeshFilter>().sharedMesh = mesh;
        shown.AddComponent<MeshRenderer>().sharedMaterials = parts[0].GetComponent<MeshRenderer>().sharedMaterials;
        mesh.UploadMeshData(true);
        // Plants and loose pieces settle round the mats.
        foreach (var mat in mats)
            for (int i = -2; i <= 2; i++)
            {
                var p = mat.At(HalfLength * i / 2.5f, 0);
                relief.Obstacles.Add((new Vector3(p.x, 0, p.y), HalfWidth * .8f * mat.scale));
            }
    }

    internal static Mesh Build(List<Mat> mats, Mesh[] sources, RackRelief relief)
    {
        List<Vector3> points = new(), normals = new(), from = new(), fromNormals = new();
        List<Vector4> tangents = new(), fromTangents = new();
        List<Vector2> uv = new(), fromUv = new();
        var faces = new[] { new List<int>(), new List<int>() };
        var fromFaces = new List<int>();
        foreach (var mat in mats)
        {
            var source = sources[mat.second ? 1 : 0];
            source.GetVertices(from);
            source.GetNormals(fromNormals);
            source.GetTangents(fromTangents);
            source.GetUVs(0, fromUv);
            int first = points.Count;
            var spray = new bool[from.Count];
            source.GetTriangles(fromFaces, 1);
            foreach (int index in fromFaces) spray[index] = true;
            var turn = Quaternion.Euler(0, mat.yaw, 0);
            for (int v = 0; v < from.Count; v++)
            {
                var p = turn * (from[v] + Vector3.down * Sink(mat, from[v].x, from[v].z, spray[v])) * mat.scale;
                float x = mat.position.x + p.x, z = mat.position.y + p.z;
                points.Add(new Vector3(x, relief.Height(x, z) + p.y - MatSink, z));
                Vector3 normal = turn * fromNormals[v], tangent = turn * (Vector3)fromTangents[v];
                relief.Hills?.Shear(x, z, ref normal, ref tangent);
                normals.Add(normal);
                tangents.Add(new Vector4(tangent.x, tangent.y, tangent.z, fromTangents[v].w));
                uv.Add(fromUv[v]);
            }
            for (int part = 0; part < faces.Length; part++)
            {
                source.GetTriangles(fromFaces, part);
                foreach (int index in fromFaces) faces[part].Add(first + index);
            }
        }
        var mesh = new Mesh { name = "Rack brash", subMeshCount = faces.Length, indexFormat = points.Count > 65535 ? IndexFormat.UInt32 : IndexFormat.UInt16 };
        mesh.SetVertices(points);
        mesh.SetNormals(normals);
        mesh.SetTangents(tangents);
        mesh.SetUVs(0, uv);
        for (int part = 0; part < faces.Length; part++) mesh.SetTriangles(faces[part], part);
        return mesh;
    }

    // ---- The gate and the verge outside it ----

    // The gate closes the end of the rack nearest the stand's own datum. The snapshot names no entrance, so
    // that end is a display choice, and the gate only appears in a mixed wood. Of the places within 3 m of
    // the rack's middle it takes the one with the most room in front of it.
    internal static float GateX(Rect area, Rect rack, IEnumerable<(Vector3 position, float dbh)> trunks)
    {
        float best = rack.center.x, room = float.NegativeInfinity;
        for (int i = 0; i <= 12; i++)
        {
            float x = rack.center.x + (i % 2 == 0 ? 1 : -1) * .5f * ((i + 1) / 2);
            float most = area.xMax - RackHedge.GateHalfWidth - 6, least = area.xMin + RackHedge.GateHalfWidth + 6;
            if (x < least || x > most) continue;
            float nearest = 3;
            foreach (var (position, _) in trunks)
                nearest = Mathf.Min(nearest, new Vector2(Mathf.Max(0, Mathf.Abs(position.x - x) - 1.2f), Mathf.Max(0, position.z - area.yMin - 1.5f)).magnitude);
            if (nearest > room + .05f) (best, room) = (x, nearest);
        }
        return best;
    }

    // The model's posts stand at 0 and 3.45 m along it, 16 mm deep.
    internal const float GateLength = 3.45f, GateSkirt = .016f, GateInset = .3f;

    internal static Vector3 GatePlace(Rect area, float x, RackRelief relief)
    {
        float z = area.yMin + GateInset, least = float.PositiveInfinity, climb = GateClimb(area, x, relief);
        // Both posts are covered: stand the gate on the lowest ground round either foot. On a hill its bars rise
        // with the ground from one post to the other, so compare the feet along that rise.
        foreach (float post in new[] { -.5f, .5f })
        for (int i = 0; i < 9; i++)
        {
            float along = post * GateLength + (i % 3 - 1) * .1f;
            least = Mathf.Min(least, relief.Height(x + along, z + (i / 3 - 1) * .1f) - climb * along);
        }
        return new Vector3(x, least, z);
    }

    // Metres the ground rises per metre from the hanging post to the other one. Zero on flat ground.
    internal static float GateClimb(Rect area, float x, RackRelief relief) =>
        (relief.Land(x + GateLength / 2, area.yMin + GateInset) - relief.Land(x - GateLength / 2, area.yMin + GateInset)) / GateLength;

    // A field gate on a slope keeps its posts plumb and lets its bars rise with the ground. That is a shear, which
    // no single Transform can make, but a turn inside a stretch inside another turn can. The angles are the standard
    // split of the shear y + climb * x into those three.
    internal static Transform Sheared(string name, Vector3 place, float climb)
    {
        float grow = Mathf.Sqrt(1 + climb * climb / 4), half = Mathf.Abs(climb) / 2;
        float first = Mathf.Atan2(climb, 0), second = Mathf.Atan2(climb / 2, 1);
        var outer = new GameObject(name).transform;
        outer.SetPositionAndRotation(place, Quaternion.Euler(0, 0, (second + first) / 2 * Mathf.Rad2Deg));
        outer.localScale = new Vector3(grow + half, grow - half, 1);
        var inner = new GameObject("Bars").transform;
        inner.SetParent(outer, false);
        inner.localRotation = Quaternion.Euler(0, 0, (second - first) / 2 * Mathf.Rad2Deg);
        return inner;
    }

    public static void Enter(Rect area, float x, RackRelief relief, List<Cut> cuts)
    {
        var place = GatePlace(area, x, relief);
        var gate = Object.Instantiate(Resources.Load<GameObject>("MixedWoodland/EntryGate"));
        gate.name = "Entry gate";
        // The delivered gate runs along its own X from the hanging post. Middle it on the opening.
        var bounds = gate.GetComponentInChildren<MeshFilter>().sharedMesh.bounds;
        if (relief.Hills == null) gate.transform.position = place - Vector3.right * bounds.center.x;
        else
        {
            gate.transform.SetParent(Sheared("Entry gate on a slope", place, GateClimb(area, x, relief)), false);
            gate.transform.localPosition = Vector3.left * bounds.center.x;
        }

        var fresh = Fresh(cuts);
        string stack = Stack(fresh);
        Debug.Log(FormattableString.Invariant($"CCF_RACK_GATE x={place.x:F2} z={place.z:F2} stack={stack ?? "none"} freshStumps={fresh.Count}"));
        if (stack == null) return;
        var logs = Object.Instantiate(Resources.Load<GameObject>("MixedWoodland/" + stack));
        logs.name = "Timber stack";
        var (at, lean) = relief.Hills == null ? (StackPlace(area, x), Quaternion.identity) : StackSeat(StackPlace(area, x), relief);
        logs.transform.SetPositionAndRotation(at, lean * Quaternion.Euler(0, 6, 0));
    }

    // Which stack stands on the verge, or null where nothing of this rack was felled lately. Its size follows
    // the middle girth of those stumps and nothing else.
    internal static string Stack(List<Cut> fresh)
    {
        if (fresh.Count == 0) return null;
        var girths = fresh.ConvertAll(cut => cut.dbh);
        girths.Sort();
        return girths[girths.Count / 2] >= ThickCm ? "StackLarge" : "StackSmall";
    }

    // On a hill the stack lies with the ground, and is let in until no corner of it hangs in the air.
    internal static (Vector3 place, Quaternion lean) StackSeat(Vector3 place, RackRelief relief)
    {
        const float reach = 1.8f;
        float middle = relief.Land(place.x, place.z), drop = 0;
        float east = (relief.Land(place.x + reach, place.z) - relief.Land(place.x - reach, place.z)) / (2 * reach);
        float north = (relief.Land(place.x, place.z + reach) - relief.Land(place.x, place.z - reach)) / (2 * reach);
        for (int i = -4; i <= 4; i++)
        for (int j = -4; j <= 4; j++)
        {
            float x = reach * i / 4, z = reach * j / 4;
            drop = Mathf.Max(drop, middle + east * x + north * z - relief.Land(place.x + x, place.z + z));
        }
        return (place + Vector3.up * (middle - drop), Quaternion.FromToRotation(Vector3.up, new Vector3(-east, 1, -north)));
    }

    // On the pasture outside, seen through the gate. The walls keep the player inside.
    internal static Vector3 StackPlace(Rect area, float gateX) => new(gateX + .9f, RackHedge.PastureHeight, area.yMin - 3.2f);
}
