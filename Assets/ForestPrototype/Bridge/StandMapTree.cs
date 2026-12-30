using System;
using System.Collections.Generic;
using UnityEngine;

// Display rules from view25d/geometry.js. These dimensions never feed picking,
// inspection or the simulation. The bridge's compact summaries can omit all three.
internal readonly struct StandMapTree
{
    internal readonly string Form;
    internal readonly Matrix4x4 Trunk, Crown;
    internal readonly Vector4 Tint, Stem;
    internal readonly StandMapAssets.Model Model;

    internal static bool Knows(string species) => species is "sitka-spruce" or "scots-pine" or "common-alder" or
        "downy-birch" or "sessile-oak" or "beech";

    static double Unit(uint id, uint seed)
    {
        unchecked
        {
            uint h = id * 374761393u ^ seed * 1274126177u;
            h = (h ^ h >> 13) * 1274126177u;
            return (h ^ h >> 16) / 4294967296.0;
        }
    }

    static string Choose(RackCrown tree, uint hash, RackMapSummary rack, IReadOnlyList<RackMapSummary> stand)
    {
        bool habitat = tree.Mark == "HabitatTree", crop = tree.Mark == "CropTree";
        switch (tree.Species)
        {
            case "sitka-spruce":
                return RackSitkaForms.Pick(tree.Id, habitat, crop, tree.VisualForm);
            case "scots-pine":
                return (hash % 3) switch { 0 => "mature", 1 => "dominant", _ => "suppressed" };
            case "common-alder":
            case "downy-birch":
                return "cluster";
            case "sessile-oak":
            case "beech":
                // Planted trees use the Stand Map's original woodland/open models.
                if (tree.Id.StartsWith("PL-", StringComparison.Ordinal))
                    return Exposed(tree, rack, stand) ? "open" : "mature";
                bool oak = tree.Species == "sessile-oak";
                uint pick = WoodlandSpruce.Variation(tree.Id + "/form");
                bool other = (pick & 0x10000) != 0;
                if (habitat) return other ? "habitat_broken" : oak ? "habitat_cavity" : "habitat_rot_fungi";
                if (crop) return other ? "crop_b" : "crop_a";
                return (pick % 100) switch {
                    < 30 => "crop_a", < 55 => "crop_b", < 72 => "forked", < 88 => "swept",
                    _ => tree.Height >= (oak ? 8.5f : 5) ? "wolf" : "crop_a"
                };
            default: throw new FormatException("Unsupported Stand Map species " + tree.Species);
        }
    }

    // rackExposedEdges probes 0.5 m outside each half-metre cell, so a shared
    // rack boundary does not give a planted oak or beech an open-grown crown.
    static bool Exposed(RackCrown tree, RackMapSummary rack, IReadOnlyList<RackMapSummary> stand)
    {
        float reach = Mathf.Max(3, tree.Radius);
        var polygon = rack.Outline;
        var a = polygon[^1];
        foreach (var b in polygon)
        {
            var edge = b - a;
            var normal = new Vector2(edge.y, -edge.x).normalized;
            if (rack.Contains((a + b) / 2 + normal * .05f)) normal = -normal;
            int cells = Mathf.CeilToInt(edge.magnitude * 2);
            for (int i = 0; i < cells; i++)
            {
                var cell = edge / cells;
                var start = a + i * cell;
                var closest = start + cell * Mathf.Clamp01(Vector2.Dot(tree.Point - start, cell) / cell.sqrMagnitude);
                if ((closest - tree.Point).sqrMagnitude > reach * reach) continue;
                var probe = start + (cell + normal) * .5f;
                bool shared = false;
                foreach (var neighbour in stand)
                    if (neighbour != rack && neighbour.Contains(probe)) { shared = true; break; }
                if (!shared) return true;
            }
            a = b;
        }
        return false;
    }

    public StandMapTree(StandMapAssets assets, RackCrown tree, RackMapSummary rack, IReadOnlyList<RackMapSummary> stand)
    {
        uint hash = 2166136261u;
        foreach (char c in tree.Id) hash = unchecked((hash ^ c) * 16777619u);
        Form = Choose(tree, hash, rack, stand);
        Model = assets.Get(tree.Species, Form);
        float h = tree.Height > 0 ? tree.Height : 14;
        float r = tree.Radius > 0 ? tree.Radius : 1.5f;
        float dbh = tree.Dbh > 0 ? tree.Dbh * .01f : .18f;
        bool sitka = tree.Species == "sitka-spruce";
        double value = sitka ? .88 + .24 * Unit(hash, 53) : .92 + ((hash >> 20) % 1000) * .00016;
        double hue = sitka ? .04 * (Unit(hash, 54) * 2 - 1) : (((hash >> 4) % 100) / 100.0 - .5) * .08;
        Tint = tree.Mark switch {
            "PendingFell" => new Vector4(1.32f, 1.08f, .52f),
            "ApprovedFell" => new Vector4(.70f, .92f, 1.35f),
            _ => new Vector4((float)(value * (1 - hue)), (float)value, (float)(value * (1 + hue)))
        };

        // Compose in Three's coordinates. The shader reverses Z once, after the transform.
        var foot = new Vector3(tree.Point.x, 0, -tree.Point.y);
        Stem = new Vector4(1, 0, 0, 0);
        if (Model.Profile.Length > 0)
        {
            float height = h / Model.Height, radius = Mathf.Max(.001f, r / Model.Radius);
            float diameter = Model.StemDiameter(1.3f / height);
            float yaw = 180 - ((WoodlandSpruce.Variation(tree.Id) >> 8) & 255) / 255f * 360;
            Trunk = Crown = Matrix4x4.TRS(foot, Quaternion.AngleAxis(yaw, Vector3.up), new Vector3(radius, height, radius));
            Stem = new Vector4(diameter > 0 ? dbh / diameter / radius : 1, 0, 0, 0);
            return;
        }

        var turn = Quaternion.AngleAxis(((hash >> 8) % 3600) * .1f, Vector3.up);
        float ratio = tree.Species switch {
            "scots-pine" => .45f, "sessile-oak" => .38f, "beech" => .34f, "downy-birch" => .40f, _ => .36f
        };
        float bottom = tree.CrownBase > 0 ? Mathf.Min(tree.CrownBase, h * .85f) : h * ratio;
        dbh = Mathf.Max(.08f, dbh);
        if (Form == "cluster")
        {
            float span = Mathf.Max(1, h - bottom), width = Mathf.Max(.1f, dbh * 1.15f);
            Trunk = Matrix4x4.TRS(foot, turn, new Vector3(width, Mathf.Max(.8f, bottom + span * .28f), width));
            Crown = Matrix4x4.TRS(foot + Vector3.up * (bottom + span / 2), turn, new Vector3(r, span / 2, r));
            return;
        }

        // Pine and planted broadleaves use tree-manifest.js's independent trunk
        // and crown scales, including the small stable lean and area-preserving stretch.
        float axis = (float)Unit(hash, 55) * 2 * Mathf.PI;
        turn = Quaternion.AngleAxis((float)Unit(hash, 56) * 4 - 2, new Vector3(Mathf.Cos(axis), 0, Mathf.Sin(axis))) * turn;
        float stretch = ((float)Unit(hash, 57) * 2 - 1) * .05f;
        float aspect = stretch < 0 ? 1 / (1 - stretch) : 1 + stretch;
        float sx = r / Model.Radius, sy = (h - bottom) / (Model.Height - Model.CrownBase);
        if (tree.Species == "sessile-oak" && Form == "open") sx = Mathf.Max(sx, sy / 1.25f);
        float offset = bottom - Model.CrownBase * sy;
        float trunkWidth = dbh / Model.Diameter, trunkHeight = h / Model.Height;
        Trunk = Matrix4x4.TRS(foot, turn, new Vector3(trunkWidth, trunkHeight, trunkWidth));
        Crown = Matrix4x4.TRS(foot + turn * (Vector3.up * offset), turn, new Vector3(sx * aspect, sy, sx / aspect));
        if (Model.Joint > 0)
            Stem = new Vector4(sx * aspect / trunkWidth, (offset / Model.Joint + sy) / trunkHeight,
                sx / aspect / trunkWidth, Model.Joint);
    }
}
