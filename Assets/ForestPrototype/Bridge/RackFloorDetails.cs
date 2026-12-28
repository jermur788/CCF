using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Small folded leaves share the Section Five cutout atlas. Build them in little
// handfuls so they can rest on individual slopes, including across a rack edge.
internal sealed class RackFloorDetails
{
    readonly List<Vector3> points = new();
    readonly List<Vector2> uv = new();
    readonly List<int> triangles = new();
    readonly System.Random random = new(31947);
    float Unit() => (float)random.NextDouble();

    public readonly Mesh Oak, Beech, Shoots, Blades;
    public readonly Material Leaves, Upright;

    public RackFloorDetails(Material scatter)
    {
        Upright = new Material(scatter) { name = "Upright moss and blades" };
        Upright.SetFloat("_Cushion", 2);
        var catalog = SectionFiveVisualCatalog.Load();
        if (catalog && catalog.oakLitter)
        {
            foreach (var renderer in catalog.oakLitter.GetComponentsInChildren<MeshRenderer>(true))
            foreach (var material in renderer.sharedMaterials)
                if (!Leaves && material && material.name == "Broadleaf_Litter")
                {
                    Leaves = new Material(material) { name = "Weathered leaf litter" };
                    Leaves.SetColor("_BaseColor", new Color(.78f, .75f, .71f));
                }
        }
        Oak = LeavesFor(0);
        Beech = LeavesFor(.5f);
        Shoots = Tuft(false);
        Blades = Tuft(true);
    }

    Mesh LeavesFor(float u)
    {
        for (int i = 0; i < 9; i++)
        {
            float angle = Unit() * 2 * Mathf.PI;
            var axis = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle));
            var across = new Vector3(-axis.z, 0, axis.x);
            // Leaf direction is independent of its position in the handful.
            var centre = new Vector3((Unit() - .5f) * .32f, .0006f * i, (Unit() - .5f) * .19f);
            float length = (.073f + Unit() * .047f) * (u == 0 ? 1 : .83f);
            float v = Unit() < .5f ? 0 : .5f;
            for (int row = 0; row < 3; row++)
            {
                float t = row * .5f;
                var mid = centre + axis * (length * (t - .5f)) + Vector3.up * (row == 1 ? .001f : length * .09f);
                for (int col = 0; col < 3; col++)
                {
                    points.Add(mid + across * ((col - 1) * length * .47f) + Vector3.up * (col == 1 ? 0 : .007f));
                    uv.Add(new Vector2(u + .01f + .24f * col, v + .01f + .48f * t));
                    if (row > 0 && col > 0) Quad(points.Count - 1, 3);
                }
            }
        }
        return Finish(u == 0 ? "Curled oak litter" : "Curled beech litter");
    }

    Mesh Tuft(bool arch)
    {
        // Use the opaque heart of the scatter moss quadrant. Each blade has
        // width at its base and tapers to a point, avoiding stacked alpha cards.
        for (int i = 0; i < (arch ? 18 : 48); i++)
        {
            float angle = Unit() * 2 * Mathf.PI;
            var axis = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle));
            var side = new Vector3(-axis.z, 0, axis.x) * (.0025f + .0045f * Unit());
            var foot = axis * (.107f * Mathf.Sqrt(Unit())) - Vector3.up * .016f;
            var tip = foot + axis * (.026f * Unit()) + Vector3.up * (.032f + .032f * Unit());
            int a = points.Count;
            points.Add(foot - side);
            points.Add(foot + side);
            points.Add(tip);
            float u = .68f + Unit() * .13f;
            uv.Add(new Vector2(u, .17f));
            uv.Add(new Vector2(u + .018f, .17f));
            uv.Add(new Vector2(u, .32f));
            triangles.Add(a); triangles.Add(a + 1); triangles.Add(a + 2);
            if (!arch) continue;
            // Taller, open fans at the feet of plants already present.
            points[a + 2] += axis * .024f + Vector3.up * (.045f + .07f * Unit());
            points.Add(points[a + 2] + side);
            points.Add(points[a + 2] + axis * (.04f + .08f * Unit()) - Vector3.up * .016f);
            uv.Add(new Vector2(u + .012f, .32f));
            uv.Add(new Vector2(u, .37f));
            triangles.Add(a + 2); triangles.Add(a + 1); triangles.Add(a + 3);
            triangles.Add(a + 2); triangles.Add(a + 3); triangles.Add(a + 4);
        }
        var mesh = Finish(arch ? "Fine ground blades" : "Moss shoot tuft");
        // The soft pile catches skylight on both sides. Lean the lighting normals
        // towards the ground normal while retaining some variation between tips.
        var normals = mesh.normals;
        for (int i = 0; i < normals.Length; i++)
            normals[i] = (Vector3.up + .24f * normals[i]).normalized;
        mesh.normals = normals;
        mesh.RecalculateTangents();
        return mesh;
    }

    void Quad(int k, int stride)
    {
        triangles.Add(k - stride - 1); triangles.Add(k - stride); triangles.Add(k);
        triangles.Add(k - stride - 1); triangles.Add(k); triangles.Add(k - 1);
    }

    Mesh Finish(string name)
    {
        var mesh = new Mesh { name = name };
        mesh.SetVertices(points);
        mesh.SetUVs(0, uv);
        mesh.SetTriangles(triangles, 0);
        mesh.RecalculateNormals();
        mesh.RecalculateTangents();
        points.Clear(); uv.Clear(); triangles.Clear();
        return mesh;
    }

    public void Dispose()
    {
        CoreUtils.Destroy(Leaves);
        CoreUtils.Destroy(Upright);
        CoreUtils.Destroy(Oak);
        CoreUtils.Destroy(Beech);
        CoreUtils.Destroy(Shoots);
        CoreUtils.Destroy(Blades);
    }
}
