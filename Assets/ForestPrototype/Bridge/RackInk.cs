using UnityEngine;
using UnityEngine.UIElements;

// Vector details share one visual key on the reticle, selector and rack map.
internal static class RackInk
{
    static readonly Color Ink = new Color32(23, 19, 15, 255);
    static readonly Color Gold = new Color32(247, 217, 131, 255);
    static readonly Color Cream = new Color32(255, 245, 220, 255);
    static readonly Color Blue = RackRings.CropHalo;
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
        // The Crop Tree halo: a soft glow round a thin bright line, as on the forest floor.
        if (kind == "CropTree")
        {
            Disc(p, c, r, new Color(Blue.r, Blue.g, Blue.b, .38f), 5f);
            Disc(p, c, r, Blue, 1.8f);
        }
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
        // A haloed kind (the Crop Tree, a competitor) glows softly about its line, like the floor halo.
        if (shape.Halo)
            foreach (var (glow, a) in new[] { (3.6f, .2f), (2.2f, .36f) })
            {
                var soft = new Color(colour.r, colour.g, colour.b, colour.a * a);
                foreach (var (from, to) in shape.Arcs) Arc(from, to, r, soft, width * glow);
            }
        // The Crop halo has no dark outline: a dark line inside the glow would read as a bullseye.
        if (kind != RingKind.Crop) Pass(new Color(.05f, .07f, .06f, shape.Halo ? .6f : .85f), shape.Halo ? 1.4f : 2.2f);
        Pass(colour, 0);
    }

    // One colour of the guide's ring key: the floor competitor ring's four soft arcs, thick and without
    // the dark map outline, so the panel shows the colour itself rather than a target.
    internal static void Swatch(Painter2D p, Vector2 c, float r, Color colour)
    {
        foreach (var (width, alpha) in new[] { (r * 1.1f, .28f), (r * .55f, 1f) })
            foreach (var (from, to) in RackRings.Shape(RingKind.Competitor).Arcs)
            {
                p.BeginPath();
                p.Arc(c, r, Angle.Turns(from), Angle.Turns(to));
                p.lineWidth = width;
                p.strokeColor = new Color(colour.r, colour.g, colour.b, colour.a * alpha);
                p.lineCap = LineCap.Butt;
                p.Stroke();
            }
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

    // The guide panel's drawings, one per key idea, on a pale card. Text sits in labels beside them.
    public static void Diagram(Painter2D p, Rect area, RackDiagram kind)
    {
        if (kind == RackDiagram.None || area.width <= 0 || area.height <= 0) return;
        float k = Mathf.Min(area.width / 320, area.height / 140);
        var origin = area.center - new Vector2(160, 70) * k;
        Vector2 At(float x, float y) => origin + new Vector2(x, y) * k;
        Color bark = new Color32(104, 76, 48, 255), barkDark = new Color32(70, 50, 32, 255);
        Color leaf = new Color32(76, 128, 70, 255), leafLight = new Color32(120, 166, 94, 255), leafDark = new Color32(46, 86, 52, 255);
        Color ground = new Color32(196, 182, 146, 255), faint = new Color32(150, 140, 112, 255);
        Color good = new Color32(46, 132, 76, 255), poor = new Color32(150, 70, 60, 255);
        void Crown(float x, float y, float r, Color dark, Color light)
        {
            Disc(p, At(x, y), r * k, dark);
            Disc(p, At(x - r * .28f, y - r * .3f), r * .62f * k, light);
        }
        switch (kind)
        {
            case RackDiagram.CropForm:
            {
                Stroke(p, ground, 0, At(0, 126), At(320, 126), At(320, 140), At(0, 140));
                // Keep: one straight, tall stem and a full, balanced crown.
                Stroke(p, bark, 0, At(72, 127), At(76, 40), At(84, 40), At(88, 127));
                foreach (var (x, y, r) in new[] { (80f, 30f, 26f), (60f, 44f, 17f), (100f, 44f, 17f), (80f, 14f, 15f) })
                    Crown(x, y, r, leaf, leafLight);
                Disc(p, At(132, 22), 11 * k, good);
                Stroke(p, Color.white, 2.4f * k, At(126, 22), At(130.5f, 27), At(138, 17));
                // Pass over: a stem that forks low, leans and carries a thin, one-sided crown.
                Stroke(p, bark, 0, At(226, 127), At(230, 84), At(236, 84), At(240, 127));
                Stroke(p, barkDark, 6 * k, At(232, 86), At(214, 52), At(206, 34));
                Stroke(p, barkDark, 6 * k, At(234, 86), At(252, 58), At(262, 44));
                foreach (var (x, y, r) in new[] { (204f, 30f, 12f), (264f, 40f, 13f), (276f, 50f, 8f) })
                    Crown(x, y, r, leafDark, leaf);
                Disc(p, At(296, 22), 11 * k, poor);
                Stroke(p, Color.white, 2.4f * k, At(291, 17), At(301, 27));
                Stroke(p, Color.white, 2.4f * k, At(301, 17), At(291, 27));
                break;
            }
            case RackDiagram.Competitors:
            {
                // From above: the Crop Tree's crown in the middle, neighbours pressing into it, and the
                // ground rings by rank, deepest red for the strongest competitor.
                Disc(p, At(36, 26), 10 * k, new Color32(236, 195, 120, 255));
                foreach (var a in new[] { 20f, 45f, 70f })
                {
                    var d = new Vector2(Mathf.Cos(a * Mathf.Deg2Rad), Mathf.Sin(a * Mathf.Deg2Rad));
                    Stroke(p, new Color32(222, 180, 104, 255), 2 * k, At(36, 26) + d * 14 * k, At(36, 26) + d * 24 * k);
                }
                var spots = new[] { (124f, 58f, 30f, 1), (204f, 52f, 28f, 2), (196f, 112f, 24f, 3), (126f, 114f, 22f, 4), (254f, 96f, 20f, 5) };
                foreach (var (x, y, r, _) in spots) Crown(x, y, r, leafDark, leaf);
                Crown(164, 84, 32, new Color32(92, 150, 82, 255), new Color32(150, 196, 116, 255));
                Disc(p, At(164, 84), 40 * k, new Color(Blue.r, Blue.g, Blue.b, .35f), 6 * k);
                Disc(p, At(164, 84), 40 * k, Blue, 1.8f * k);
                foreach (var (x, y, r, rank) in spots)
                    Disc(p, At(x, y), Mathf.Max(6, r * .42f) * k, RackRings.RivalColour(rank), 3.2f * k);
                break;
            }
            case RackDiagram.Habitat:
            {
                Stroke(p, ground, 0, At(0, 126), At(320, 126), At(320, 140), At(0, 140));
                // An older tree: a broad trunk, a hollow, a crack, a dead limb and a heavy side branch.
                Stroke(p, bark, 0, At(132, 127), At(142, 52), At(178, 52), At(190, 127));
                Stroke(p, bark, 9 * k, At(176, 64), At(214, 52), At(240, 56));
                Stroke(p, faint, 4 * k, At(146, 60), At(116, 38), At(98, 34));
                Stroke(p, faint, 2.5f * k, At(116, 38), At(108, 24));
                foreach (var (x, y, r) in new[] { (160f, 34f, 30f), (128f, 44f, 16f), (196f, 34f, 22f), (238f, 46f, 15f) })
                    Crown(x, y, r, leaf, leafLight);
                Disc(p, At(160, 92), 8 * k, new Color32(32, 22, 14, 255));
                Stroke(p, barkDark, 1.8f * k, At(172, 106), At(168, 116), At(171, 124));
                // A bird at the hollow.
                Stroke(p, new Color32(40, 40, 46, 255), 2.2f * k, At(184, 84), At(190, 80), At(196, 84), At(202, 80), At(208, 84));
                break;
            }
            case RackDiagram.HalfMap:
            {
                // From above, north up: the first half marked, the second half outlined still to mark.
                var lo = At(70, 4);
                var hi = At(250, 136);
                Stroke(p, new Color32(28, 52, 40, 255), 0, lo, new(hi.x, lo.y), hi, new(lo.x, hi.y));
                float mid = (lo.y + hi.y) / 2;
                for (int i = 0; i < 24; i++)
                {
                    float x = 82 + i * 37 % 160, y = 14 + i * 53 % 116;
                    Disc(p, At(x, y), 9 * k, i % 3 == 0 ? new Color32(52, 90, 60, 255) : new Color32(70, 112, 72, 255));
                }
                foreach (var (x, y, mark) in new[] { (100f, 20f, "CropTree"), (180f, 28f, "CropTree"), (140f, 52f, "CropTree"), (220f, 50f, "CropTree"),
                    (118f, 34f, "PendingFell"), (196f, 18f, "PendingFell"), (160f, 60f, "PendingFell"), (234f, 30f, "HabitatTree") })
                {
                    Disc(p, At(x, y), 8 * k, Ink);
                    Symbol(p, At(x, y), mark, 5.5f * k);
                }
                var section = Rect.MinMaxRect(lo.x + 3 * k, mid, hi.x - 3 * k, hi.y - 3 * k);
                Stroke(p, new Color(1, .84f, .48f, .16f), 0, section.min, new(section.xMax, section.yMin), section.max, new(section.xMin, section.yMax));
                Dashed(p, Gold, 2.2f * k, section, 7 * k, 5 * k);
                var me = At(160, 112);
                Stroke(p, Gold, 0, me + new Vector2(0, -11) * k, me + new Vector2(7, 6) * k, me + new Vector2(0, 2) * k, me + new Vector2(-7, 6) * k);
                break;
            }
        }
    }
}
