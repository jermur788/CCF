using UnityEngine;
using UnityEngine.UIElements;

// Vector details share one visual key on the reticle, selector and rack map.
internal static class RackInk
{
    static readonly Color Ink = new Color32(23, 19, 15, 255);
    static readonly Color Gold = new Color32(247, 217, 131, 255);
    static readonly Color Cream = new Color32(255, 245, 220, 255);
    static readonly Color Blue = new Color32(116, 183, 255, 255);
    static readonly Color Orange = new Color32(255, 154, 78, 255);

    internal static void Disc(Painter2D p, Vector2 c, float r, Color colour, float width = 0)
    {
        p.BeginPath();
        p.Arc(c, r, Angle.Degrees(0), Angle.Degrees(360));
        if (width > 0) { p.lineWidth = width; p.strokeColor = colour; p.Stroke(); }
        else { p.fillColor = colour; p.Fill(); }
    }

    internal static void Stroke(Painter2D p, Color colour, float width, params Vector2[] path)
    {
        p.BeginPath();
        p.MoveTo(path[0]);
        for (int i = 1; i < path.Length; i++) p.LineTo(path[i]);
        if (width == 0) { p.ClosePath(); p.fillColor = colour; p.Fill(); }
        else { p.lineWidth = width; p.strokeColor = colour; p.Stroke(); }
    }

    public static void Symbol(Painter2D p, Vector2 c, string kind, float r)
    {
        if (kind == "CropTree") Disc(p, c, r, Blue, 2.5f);
        else if (kind == "HabitatTree")
        {
            var tip = c - Vector2.up * r;
            Stroke(p, Cream, 2.3f, tip, c + new Vector2(r, r), c + new Vector2(-r, r), tip);
        }
        else
        {
            var slant = new Vector2(r * .45f, -r);
            foreach (float dx in new[] { -.42f, .42f })
                Stroke(p, Orange, 2.7f, c + Vector2.right * dx * r - slant, c + Vector2.right * dx * r + slant);
        }
    }

    public static void Reticle(Painter2D p, bool inReach, string spray)
    {
        var c = new Vector2(32, 32);
        Disc(p, c, 4.5f, Ink);
        Disc(p, c, 2.5f, Color.white);
        float radius = inReach ? 13 : 10;
        Disc(p, c, radius, Ink, 5);
        Disc(p, c, radius, Color.white, 2.5f);
        if (inReach)
            foreach (var axis in new[] { Vector2.right, Vector2.left, Vector2.up, Vector2.down })
            {
                Stroke(p, Ink, 5, c + axis * 15, c + axis * 22);
                Stroke(p, Color.white, 2.5f, c + axis * 15, c + axis * 22);
            }
        if (spray == null) return;
        var chip = c + new Vector2(23, 21);
        Disc(p, chip, 10, Ink);
        Symbol(p, chip, spray, 5);
    }

    public static float Scale(Rect area, Rect bounds) =>
        Mathf.Max(0, Mathf.Min((area.width - 22) / bounds.width, (area.height - 22) / bounds.height));

    public static void Map(Painter2D p, Rect area, RackHudState s)
    {
        if (s.Map == null) return;
        var map = s.Map;
        float scale = Scale(area, map.Bounds);
        Vector2 Project(Vector2 point) =>
            area.center + Vector2.Scale(point - map.Bounds.center, new Vector2(scale, -scale));
        if (scale <= 0) return;
        var lo = Project(map.Bounds.min);
        var hi = Project(map.Bounds.max);
        Stroke(p, new Color32(56, 76, 52, 255), 0, lo, new(lo.x, hi.y), hi, new(hi.x, lo.y));
        Stroke(p, new Color32(82, 98, 65, 255), 2, lo, new(lo.x, hi.y), hi, new(hi.x, lo.y), lo);
        foreach (var tree in map.Crowns)
        {
            var c = Project(tree.Point);
            float r = Mathf.Max(1.5f, tree.Radius * scale);
            Disc(p, c + new Vector2(.17f, .22f) * r, .98f * r, new Color32(11, 34, 24, 130));
        }
        foreach (var tree in map.Crowns)
            Crown(p, Project(tree.Point), Mathf.Max(1.5f, tree.Radius * scale), tree.Species);
        // The part of the rack the guide is asking about (the second half of Rack 1), north up like
        // the rest of the map. Nothing is drawn when no section is active.
        if (SectionOnMap(area, s) is { } section)
        {
            Stroke(p, new Color(1, .84f, .48f, .16f), 0, section.min, new(section.xMin, section.yMax), section.max, new(section.xMax, section.yMin));
            Dashed(p, Gold, 2.5f, section);
        }
        if (s.Occupied == map.Rack)
        {
            var c = Project(s.Position);
            var d = new Vector2(s.Heading.x, -s.Heading.y);
            var side = new Vector2(-d.y, d.x);
            Stroke(p, new Color(1, .84f, .48f, .32f), 0, c, c + d * 45 + side * 32, c + d * 45 - side * 32);
            Stroke(p, Cream, 0, c + d * 12, c - d * 8 + side * 8, c - d * 5, c - d * 8 - side * 8);
        }
        // A backing disc must never obscure the symbol on a close neighbour.
        float size = Mathf.Clamp(scale * .6f, 4.6f, 8);
        foreach (var tree in map.Crowns)
            if (!string.IsNullOrEmpty(tree.Mark)) Disc(p, Project(tree.Point), size + 3, Ink);
        foreach (var tree in map.Crowns)
            if (!string.IsNullOrEmpty(tree.Mark)) Symbol(p, Project(tree.Point), tree.Mark, size);
    }

    // The floor ring patterns of RackRings, flat on a map: the same arcs, inner ring, dots and ticks,
    // so a marker reads the same on the tablet as round the trunk. Each ring sits on a dark outline.
    internal static void Ring(Painter2D p, Vector2 c, float r, RingKind kind, Color colour)
    {
        var shape = RackRings.Shape(kind);
        float width = Mathf.Clamp(r * .16f, 2, 3.5f);
        void Arc(float from, float to, float radius, Color ink, float w)
        {
            p.BeginPath();
            // Painter2D measures angles clockwise from +x on screen; a whole turn is drawn as one arc.
            p.Arc(c, radius, Angle.Turns(from), Angle.Turns(to));
            p.lineWidth = w;
            p.strokeColor = ink;
            p.lineCap = LineCap.Butt;
            p.Stroke();
        }
        void Pass(Color ink, float extra)
        {
            foreach (var (from, to) in shape.Arcs) Arc(from, to, r, ink, width + extra);
            if (shape.InnerArcs != null) foreach (var (from, to) in shape.InnerArcs) Arc(from, to, r * .78f, ink, width + extra);
            float dots = shape.Arcs.Length > 0 ? r + width * 1.8f : r;
            for (int i = 0; i < shape.Dots; i++)
            {
                float a = i * 2 * Mathf.PI / shape.Dots;
                Disc(p, c + new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * dots, width * .62f + extra / 2, ink);
            }
            for (int i = 0; i < shape.Ticks; i++)
            {
                float a = (.125f + (float)i / shape.Ticks) * 2 * Mathf.PI;
                var dir = new Vector2(Mathf.Cos(a), Mathf.Sin(a));
                Stroke(p, ink, width + extra, c + dir * (r - width * 1.6f), c + dir * (r + width * 2.2f));
            }
        }
        Pass(new Color(.05f, .07f, .06f, .85f), 2.2f);
        Pass(colour, 0);
    }

    // Where the guide's section lies on the map drawn in area, in panel units, or null when there is
    // none or the map shows another rack. World z runs up the map, so a low z is low on screen.
    internal static Rect? SectionOnMap(Rect area, RackHudState s)
    {
        var map = s.Map;
        if (map == null || !s.Guide.HasSection || map.Rack != s.Occupied) return null;
        float scale = Scale(area, map.Bounds);
        if (scale <= 0) return null;
        var clipped = Rect.MinMaxRect(Mathf.Max(s.Guide.Section.xMin, map.Bounds.xMin), Mathf.Max(s.Guide.Section.yMin, map.Bounds.yMin),
            Mathf.Min(s.Guide.Section.xMax, map.Bounds.xMax), Mathf.Min(s.Guide.Section.yMax, map.Bounds.yMax));
        if (clipped.width <= 0 || clipped.height <= 0) return null;
        Vector2 Project(Vector2 point) => area.center + Vector2.Scale(point - map.Bounds.center, new Vector2(scale, -scale));
        var a = Project(clipped.min);
        var b = Project(clipped.max);
        return Rect.MinMaxRect(Mathf.Min(a.x, b.x), Mathf.Min(a.y, b.y), Mathf.Max(a.x, b.x), Mathf.Max(a.y, b.y));
    }

    internal static void Dashed(Painter2D p, Color colour, float width, Rect box, float dash = 7, float gap = 5)
    {
        var corners = new[] { box.min, new Vector2(box.xMax, box.yMin), box.max, new Vector2(box.xMin, box.yMax), box.min };
        for (int i = 0; i < 4; i++)
        {
            var from = corners[i];
            var along = corners[i + 1] - from;
            float length = along.magnitude;
            if (length <= 0) continue;
            var step = along / length;
            for (float t = 0; t < length; t += dash + gap)
                Stroke(p, colour, width, from + step * t, from + step * Mathf.Min(length, t + dash));
        }
    }

    // Spruce has radiating points, oak a lobed edge and beech a rounded canopy.
    internal static void Crown(Painter2D p, Vector2 c, float radius, string species)
    {
        bool spruce = species == "sitka-spruce";
        bool oak = species == "sessile-oak";
        Color shade = spruce ? new Color32(39, 88, 75, 255) :
            oak ? new Color32(96, 123, 58, 255) : new Color32(151, 110, 53, 255);
        Color light = spruce ? new Color32(106, 163, 128, 255) :
            oak ? new Color32(178, 191, 94, 255) : new Color32(218, 172, 92, 255);
        void Layer(Vector2 centre, float r, Color colour)
        {
            if (!spruce && !oak) { Disc(p, centre, r, colour); return; }
            int lobes = spruce ? 9 : 6;
            Vector2 Point(int i, float length)
            {
                float a = i * Mathf.PI / lobes;
                return centre + new Vector2(Mathf.Sin(a), -Mathf.Cos(a)) * length;
            }
            p.BeginPath();
            p.MoveTo(Point(0, r * .68f));
            for (int i = 1; i < lobes * 2; i += 2)
            {
                if (oak) p.QuadraticCurveTo(Point(i, r * 1.36f), Point(i + 1, r * .68f));
                else { p.LineTo(Point(i, r)); p.LineTo(Point(i + 1, r * .68f)); }
            }
            p.ClosePath();
            p.fillColor = colour;
            p.Fill();
        }
        Layer(c, radius, shade);
        Layer(c - new Vector2(.13f, .16f) * radius, radius * .76f, light);
    }

    // A crown for the tablet's stand map, after the 2.5D overhead's dark, layered canopy: three
    // tiers of the species shape from shade to light, a dark rim so touching crowns stay separate,
    // and a little tone and turn from the tree's id so a stand does not look stamped.
    internal static void TabletCrown(Painter2D p, Vector2 c, float radius, string species, int seed)
    {
        bool spruce = species == "sitka-spruce";
        bool oak = species == "sessile-oak";
        float tone = .9f + (seed % 23) / 22f * .2f;
        float turn = (seed / 23 % 360) * Mathf.Deg2Rad;
        Color Tone(Color32 c32) => new(c32.r / 255f * tone, c32.g / 255f * tone, c32.b / 255f * tone, 1);
        Color rim = new Color32(6, 14, 9, 255);
        Color[] tiers = spruce
            ? new[] { Tone(new Color32(30, 58, 42, 255)), Tone(new Color32(52, 90, 60, 255)), Tone(new Color32(88, 128, 84, 255)), Tone(new Color32(136, 168, 116, 255)) }
            : oak
                ? new[] { Tone(new Color32(62, 82, 38, 255)), Tone(new Color32(96, 118, 54, 255)), Tone(new Color32(138, 156, 76, 255)), Tone(new Color32(184, 196, 112, 255)) }
                : new[] { Tone(new Color32(104, 74, 36, 255)), Tone(new Color32(146, 106, 52, 255)), Tone(new Color32(190, 146, 74, 255)), Tone(new Color32(228, 190, 116, 255)) };
        int lobes = spruce ? 11 : oak ? 7 : 0;
        void Outline(Vector2 centre, float r, float spin)
        {
            p.BeginPath();
            if (lobes == 0) { p.Arc(centre, r, Angle.Degrees(0), Angle.Degrees(360)); return; }
            Vector2 Point(int i, float length)
            {
                float a = turn + spin + i * Mathf.PI / lobes;
                return centre + new Vector2(Mathf.Sin(a), -Mathf.Cos(a)) * length;
            }
            p.MoveTo(Point(0, r * .76f));
            for (int i = 1; i < lobes * 2; i += 2)
            {
                if (oak) p.QuadraticCurveTo(Point(i, r * 1.24f), Point(i + 1, r * .76f));
                else { p.LineTo(Point(i, r)); p.LineTo(Point(i + 1, r * .76f)); }
            }
            p.ClosePath();
        }
        Outline(c, radius, 0);
        p.fillColor = tiers[0];
        p.Fill();
        if (radius >= 4)
        {
            p.lineWidth = Mathf.Clamp(radius * .07f, 1, 2.4f);
            p.strokeColor = rim;
            p.Stroke();
        }
        // Lit from the upper left, as the overhead's sun.
        var light = new Vector2(-.1f, -.13f) * radius;
        float half = lobes == 0 ? 0 : Mathf.PI / lobes;
        Outline(c + light * .6f, radius * .74f, half);
        p.fillColor = tiers[1];
        p.Fill();
        if (radius < 5) return;
        Outline(c + light * 1.2f, radius * .48f, 0);
        p.fillColor = tiers[2];
        p.Fill();
        Disc(p, c + light * 2.1f, radius * .17f, tiers[3]);
    }

    public static void Portrait(Painter2D p, Rect area, bool band)
    {
        Vector2 At(float x, float y) => new(x * area.width / 320, y * area.height / 146);
        Color wood = new Color32(104, 76, 48, 255);
        Color pine = new Color32(33, 75, 58, 255);
        Disc(p, At(50, 46), area.width * .067f, new Color32(236, 195, 120, 255));
        for (int i = 0; i < 3; i++)
            Stroke(p, Color.Lerp(new Color32(197, 200, 169, 255), pine, i * .29f), 0,
                At(0, 94 + i * 18), At(44, 80 + i * 20), At(135, 105 + i * 17), At(200, 146), At(0, 146));
        if (band)
        {
            Stroke(p, wood, 0, At(33, 0), At(99, 0), At(105, 146), At(28, 146));
            for (int i = 0; i < 23; i++)
            {
                int x = 35 + i * 23 % 63, y = i * 39 % 140;
                Stroke(p, i % 2 == 0 ? Ink : new Color32(178, 139, 102, 255), 1.5f,
                    At(x, y), At(x - 2, y + 11), At(x + 2, y + 23));
            }
            Stroke(p, new Color32(48, 111, 209, 255), 0, At(30, 55), At(102, 55), At(104, 85), At(29, 85));
            Stroke(p, Cream, 2, At(80, 68), At(112, 68), At(128, 40));
            return;
        }
        Stroke(p, wood, 0, At(79, 135), At(84, 127), At(87, 22), At(91, 127), At(96, 135));
        for (int j = 0; j < 46; j++)
        {
            float y = 104 - j * 1.92f, span = (j % 2 == 0 ? 1 : -1) * (y * .42f + j * 13 % 7);
            Stroke(p, Color.Lerp(pine, new Color32(110, 142, 83, 255), (j * 17 % 11) * .056f), 0,
                At(87, y - 10), At(87 + span, y + 6), At(87 + span * .74f, y + 3),
                At(87 + span * .66f, y + 7), At(87 + span * .42f, y + 2), At(87, y + 6));
        }
        foreach (int y in new[] { 53, 119 })
        {
            Stroke(p, pine, 1.3f, At(88, y), At(140, y), At(158, y - 14), At(174, y - 14));
            Disc(p, At(88, y), 4, pine);
            Disc(p, At(88, y), 3, Gold);
        }
    }
}
