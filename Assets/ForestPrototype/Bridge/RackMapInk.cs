using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;

// The stem-form icons a competitor badge carries, as the 2D game names them (map-key.js STEM_PATHS).
internal enum StemIcon { Straight, Sweep, Forked, Coarse, Cavity, Defect, Unrecorded }

// How tall a competitor stands beside its Crop Tree: taller, level (within 1 m) or shorter. None when a height is missing.
internal enum HeightIcon { None, Taller, Level, Shorter }

// One competitor badge: the engine's rank, the stem icon and the height icon.
internal readonly struct FieldTag
{
    public readonly int Rank;
    public readonly StemIcon Stem;
    public readonly HeightIcon Height;
    public FieldTag(int rank, StemIcon stem, HeightIcon height) => (Rank, Stem, Height) = (rank, stem, height);

    // The width of the badge in its own 26-unit-high drawing: the height icon needs a third cell.
    public float Width => Height == HeightIcon.None ? 42 : 58;
}

// The tablet map's and Tree Inspector's markers, drawn as the 2D game draws them, so a tree looks the
// same in both places. Every colour and shape below is copied from Tools/MultiRackSitkaP1Lab/src/Ui/multi
// (2D commit 837a67863), with its name there:
//   map/view25d/geometry.js  MG_COLOURS and the marker radii
//   map/view25d/contract.js  COMPETITOR_COLOURS
//   map/map-key.js           STEM_PATHS, fieldTagData and fieldTag: the competitor badge and its rules
//   art/crowns/*.png         the top-down crown pictures (Resources/TabletCrowns)
// These differ on purpose from the floor rings and the paint cans in the 3D walk: there a mark
// matches the paint on the bark, here it matches the map. The tablet's key names each one.
internal static class RackMapInk
{
    internal static readonly Color32 CropGold = new(0xf5, 0xd5, 0x7a, 255);       // cropGold
    internal static readonly Color32 HabitatGreen = new(0x50, 0xe3, 0x8b, 255);   // the Habitat badge's rim
    internal static readonly Color32 PendingAmber = new(0xed, 0xc7, 0x74, 255);   // pendingAmber
    internal static readonly Color32 ApprovedBlue = new(0x88, 0xc5, 0xe8, 255);   // approvedBlue
    internal static readonly Color32 CandidateAmber = new(0xff, 0xc2, 0x3d, 255); // candidateAmber
    internal static readonly Color32 Bracket = new(255, 255, 255, 255);           // bracketWhite, the selection
    internal static readonly Color32 RackLine = new(0xe6, 0xee, 0xf4, 255);       // rack bounds
    internal static readonly Color32 Tag = new(0x08, 0x17, 0x12, 255);            // map-key.js tag background
    internal static readonly Color32 TagText = new(0xee, 0xf3, 0xe6, 255);        // map-key.js tag text and icons
    internal static readonly Color32 Soil = new(0x4b, 0x3c, 0x26, 255);           // bare floor under the crowns
    internal static readonly Color32 Worn = new(0x33, 0x27, 0x1c, 255);           // the extraction rack's worn strip
    internal static readonly Color32 Rut = new(0x1f, 0x17, 0x11, 255);            // its wheel ruts
    static readonly Color32[] Competitor = {                                      // COMPETITOR_COLOURS, rank 1 first
        new(0xd9, 0x48, 0x48, 255), new(0xe6, 0x6c, 0x37, 255), new(0xf0, 0x93, 0x36, 255),
        new(0xf2, 0xb8, 0x4b, 255), new(0xee, 0xd2, 0x68, 255)
    };
    internal static Color32 CompetitorColour(int rank) => Competitor[Mathf.Clamp(rank, 1, Competitor.Length) - 1];

    // fieldTagData: only the recorded class selects a stem. Class C alone cannot tell coarse limbs from a
    // fork or a cavity, so a specific shape is used only for a matching note.
    internal static StemIcon StemOf(string quality, string defect) => quality switch {
        "ClassA" => StemIcon.Straight,
        "ClassB" => StemIcon.Sweep,
        "ClassC" => defect switch {
            "Coarse branching" => StemIcon.Coarse, "Forked stem" => StemIcon.Forked, "Trunk cavity" => StemIcon.Cavity, _ => StemIcon.Defect
        },
        _ => StemIcon.Unrecorded
    };

    // fieldTagData: taller or shorter only when more than 1 m apart, in the 2D game's double arithmetic.
    // A missing height (0 in a summary) shows no height icon.
    internal static HeightIcon HeightOf(float tree, float crop)
    {
        if (!(tree > 0 && crop > 0)) return HeightIcon.None;
        double t = tree, c = crop;
        return t > c + 1 ? HeightIcon.Taller : c > t + 1 ? HeightIcon.Shorter : HeightIcon.Level;
    }

    internal static FieldTag TagOf(int rank, string quality, string defect, float height, float cropHeight) =>
        new(rank, StemOf(quality, defect), HeightOf(height, cropHeight));

    // The names the symbol key gives each icon (FIELD_ICONS, shortened to one word or two).
    internal static string Name(StemIcon icon) => icon switch {
        StemIcon.Straight => "Straight", StemIcon.Sweep => "Sweep", StemIcon.Forked => "Forked", StemIcon.Coarse => "Coarse",
        StemIcon.Cavity => "Cavity", StemIcon.Defect => "Other defect", _ => "Not recorded"
    };
    internal static string Name(HeightIcon icon) => icon switch {
        HeightIcon.Taller => "Taller", HeightIcon.Level => "Level", HeightIcon.Shorter => "Shorter", _ => ""
    };

    // The icons the symbol key always names, as the 2D key does, then any other that is in use.
    internal static readonly StemIcon[] UsualStems = { StemIcon.Straight, StemIcon.Sweep };
    internal static readonly HeightIcon[] Heights = { HeightIcon.Taller, HeightIcon.Level, HeightIcon.Shorter };

    // ---- Crown pictures ------------------------------------------------------------------------------------
    static readonly HashSet<string> Pictured = new() { "sitka-spruce", "sessile-oak", "beech", "scots-pine", "downy-birch", "common-alder" };
    static readonly Dictionary<string, Texture2D> pictures = new();

    // Three pictures per species, chosen by the tree, so a stand does not look stamped. Null for a species
    // without pictures: the map then draws a plain crown instead.
    internal static string CrownPath(string species, int seed) =>
        species != null && Pictured.Contains(species) ? $"TabletCrowns/{species}-{seed % 3 + 1}" : null;

    internal static Texture2D CrownPicture(string species, int seed)
    {
        string path = CrownPath(species, seed);
        if (path == null) return null;
        if (!pictures.TryGetValue(path, out var picture) || !picture)
            pictures[path] = picture = Resources.Load<Texture2D>(path);
        return picture;
    }

    // The 2D map darkens the pictures a little so marks read over them: spruce a little more.
    internal static Color32 CrownTint(string species) =>
        species == "sitka-spruce" ? new Color32(184, 184, 184, 255) : new Color32(204, 204, 204, 255);

    // The plain crown for a species without pictures: a muted disc with a darker rim.
    internal static void PlainCrown(Painter2D p, Vector2 c, float r)
    {
        RackInk.Disc(p, c, r, new Color32(64, 92, 60, 255));
        RackInk.Disc(p, c + new Vector2(-.12f, -.15f) * r, r * .55f, new Color32(92, 124, 82, 255));
        if (r >= 4) RackInk.Disc(p, c, r, new Color32(12, 22, 14, 255), Mathf.Clamp(r * .07f, 1, 2.4f));
    }

    // ---- Rings and badges on the map ------------------------------------------------------------------------
    // Ring radii as multiples of the marker's base radius: the crown, a little proud of its edge.
    internal const float CropScale = 1.2f, HabitatScale = 1.1f, FellScale = 1.1f, CompetitorScale = 1f, BracketScale = 1.3f;
    // The 2.5D view draws a candidate ring at 1.45 crowns. On the smaller glass, with every candidate
    // in the half shown at once, that would tangle, so it sits on the crown's own edge here.
    internal const float CandidateScale = 1.04f;
    internal const float LeastBaseM = 1.05f, HaloOpacity = .4f;

    internal static float BaseRadius(float crownRadiusM) => Mathf.Max(crownRadiusM * 1.02f, LeastBaseM);
    // A marker on the glass: its true size on the ground, never smaller than reads at 1280x720.
    internal static float OnGlass(float crownRadiusM, float factor, float unitsPerMetre) =>
        Mathf.Max(BaseRadius(crownRadiusM) * factor * unitsPerMetre, RackTablet.RingRadius(unitsPerMetre));

    static void Arc(Painter2D p, Vector2 c, float r, float from, float to, float width, Color colour)
    {
        p.BeginPath();
        p.Arc(c, r, Angle.Turns(from), Angle.Turns(to));
        p.lineWidth = width;
        p.lineCap = LineCap.Butt;
        p.strokeColor = colour;
        p.Stroke();
    }

    static Color Fade(Color colour, float alpha) => new(colour.r, colour.g, colour.b, colour.a * alpha);

    // The Crop Tree: a soft gold halo with a clear gold line on it.
    internal static void Crop(Painter2D p, Vector2 c, float r)
    {
        Arc(p, c, r, 0, 1, Mathf.Clamp(r * .3f, 5, 9), Fade(CropGold, HaloOpacity));
        Arc(p, c, r, 0, 1, Mathf.Clamp(r * .08f, 1.8f, 2.6f), CropGold);
    }

    internal static void Solid(Painter2D p, Vector2 c, float r, Color colour, float width = 0)
    {
        if (width == 0) width = Mathf.Clamp(r * .1f, 2, 2.6f);
        Arc(p, c, r, 0, 1, width + 2.5f, Fade(Tag, .55f));
        Arc(p, c, r, 0, 1, width, colour);
    }

    // A dashed ring with a dark edge under it, so it reads over the crown pictures.
    internal static void Dashed(Painter2D p, Vector2 c, float r, Color colour, float width = 0, float dash = 9.4f, float gap = 5.5f)
    {
        if (width == 0) width = Mathf.Clamp(r * .1f, 1.8f, 2.4f);
        int dashes = Mathf.Max(6, Mathf.RoundToInt(2 * Mathf.PI * r / (dash + gap)));
        float share = dash / (dash + gap);
        Arc(p, c, r, 0, 1, width + 2.6f, Fade(Tag, .6f));
        for (int i = 0; i < dashes; i++) Arc(p, c, r, (float)i / dashes, (i + share) / dashes, width, colour);
    }

    // White corner brackets round the tree pointed at or picked.
    internal static void Brackets(Painter2D p, Vector2 c, float r, float width)
    {
        float arm = r * .42f;
        foreach (var corner in new[] { new Vector2(-1, -1), new Vector2(1, -1), new Vector2(1, 1), new Vector2(-1, 1) })
        {
            var at = c + corner * r;
            var path = new[] { at - new Vector2(corner.x * arm, 0), at, at - new Vector2(0, corner.y * arm) };
            RackInk.Stroke(p, Tag, width + 2.5f, path);
            RackInk.Stroke(p, Bracket, width, path);
        }
    }

    // The 2D map's round, dark "C" badge with a gold rim. The letter is an open arc rather than
    // text, so it stays centred at every zoom and keeps its place in the drawing order.
    internal static void CropBadge(Painter2D p, Vector2 c, float r)
    {
        RackInk.Disc(p, c, r, Tag);
        RackInk.Disc(p, c, r, CropGold, Mathf.Max(1.6f, r * .16f));
        Arc(p, c, r * .42f, .13f, .87f, Mathf.Max(1.6f, r * .18f), TagText);
    }

    internal static void HabitatBadge(Painter2D p, Vector2 c, float r)
    {
        RackInk.Disc(p, c, r, Tag);
        RackInk.Disc(p, c, r, HabitatGreen, Mathf.Max(1.6f, r * .16f));
        var x = Vector2.right * r * .32f;
        var y = Vector2.up * r * .48f;
        float width = Mathf.Max(1.6f, r * .18f);
        RackInk.Stroke(p, TagText, width, c - x - y, c - x + y);
        RackInk.Stroke(p, TagText, width, c + x - y, c + x + y);
        RackInk.Stroke(p, TagText, width, c - x, c + x);
    }

    // A tree to fell: two amber slashes on a dark disc.
    internal static void FellBadge(Painter2D p, Vector2 c, float r)
    {
        RackInk.Disc(p, c, r, Tag);
        Slashes(p, c, r * .8f);
    }

    internal static void Slashes(Painter2D p, Vector2 c, float r)
    {
        var offset = new Vector2(.35f, -.65f) * r;
        foreach (float side in new[] { -.38f, .38f })
        {
            var at = c + Vector2.right * side * r;
            RackInk.Stroke(p, PendingAmber, Mathf.Max(2, r * .26f), at - offset, at + offset);
        }
    }

    // ---- The competitor badge (fieldTag) -------------------------------------------------------------------
    static void RoundRect(Painter2D p, Rect r, float radius)
    {
        radius = Mathf.Min(radius, r.width / 2, r.height / 2);
        p.BeginPath();
        p.MoveTo(new Vector2(r.xMin + radius, r.yMin));
        p.ArcTo(new Vector2(r.xMax, r.yMin), new Vector2(r.xMax, r.yMax), radius);
        p.ArcTo(new Vector2(r.xMax, r.yMax), new Vector2(r.xMin, r.yMax), radius);
        p.ArcTo(new Vector2(r.xMin, r.yMax), new Vector2(r.xMin, r.yMin), radius);
        p.ArcTo(new Vector2(r.xMin, r.yMin), new Vector2(r.xMax, r.yMin), radius);
        p.ClosePath();
    }

    // The badge's frame in its own 26-high drawing, scaled into the box. The rank number is a label laid over it.
    internal static void DrawTag(Painter2D p, Rect box, FieldTag tag)
    {
        float k = box.height / 26;
        Rect At(float x, float y, float w, float h) => new(box.x + x * k, box.y + y * k, w * k, h * k);
        Color rank = CompetitorColour(tag.Rank);
        RoundRect(p, At(1, 1, tag.Width - 2, 24), 6 * k);
        p.fillColor = Tag;
        p.Fill();
        p.lineWidth = 1.8f * k;
        p.strokeColor = rank;
        p.Stroke();
        RoundRect(p, At(2, 2, 19, 22), 4 * k);
        p.fillColor = rank;
        p.Fill();
        DrawStem(p, box.position + new Vector2(23, 3) * k, k, tag.Stem, TagText);
        if (tag.Height != HeightIcon.None) DrawHeight(p, box.position + new Vector2(39, 3) * k, k, tag.Height, TagText);
    }

    // One stem icon in its 16 x 20 cell (STEM_PATHS, drawn one unit lower as fieldBadge does).
    internal static void DrawStem(Painter2D p, Vector2 origin, float k, StemIcon icon, Color colour)
    {
        Vector2 P(float x, float y) => origin + new Vector2(x, y + 1) * k;
        p.lineWidth = 2 * k;
        p.strokeColor = colour;
        p.lineCap = LineCap.Round;
        p.lineJoin = LineJoin.Round;
        void Line(params Vector2[] points)
        {
            p.BeginPath();
            p.MoveTo(points[0]);
            for (int i = 1; i < points.Length; i++) p.LineTo(points[i]);
            p.Stroke();
        }
        switch (icon)
        {
            case StemIcon.Straight:   // M8 16V1M5 16h6M6 2h4
                Line(P(8, 16), P(8, 1)); Line(P(5, 16), P(11, 16)); Line(P(6, 2), P(10, 2));
                break;
            case StemIcon.Sweep:      // M8 16C15 9 2 9 8 1M5 16h6
                p.BeginPath(); p.MoveTo(P(8, 16)); p.BezierCurveTo(P(15, 9), P(2, 9), P(8, 1)); p.Stroke();
                Line(P(5, 16), P(11, 16));
                break;
            case StemIcon.Forked:     // M8 16V9L3 2m5 7 5-7
                Line(P(8, 16), P(8, 9), P(3, 2)); Line(P(8, 9), P(13, 2));
                break;
            case StemIcon.Coarse:     // M8 16V9L4 5V2m4 8 5-6V1M5 6H1m9 2h5M8 9V3
                Line(P(8, 16), P(8, 9), P(4, 5), P(4, 2)); Line(P(8, 10), P(13, 4), P(13, 1));
                Line(P(5, 6), P(1, 6)); Line(P(10, 8), P(15, 8)); Line(P(8, 9), P(8, 3));
                break;
            case StemIcon.Cavity:     // M8 16v-4a4 4 0 1 1 0-8V1M8 4a4 4 0 0 1 0 8: a ring of radius 4 on the stem
                Line(P(8, 16), P(8, 12)); Line(P(8, 4), P(8, 1));
                p.BeginPath(); p.Arc(P(8, 8), 4 * k, Angle.Degrees(0), Angle.Degrees(360)); p.Stroke();
                break;
            case StemIcon.Defect:     // M8 16v-4M8 5V1M5 6l6 5m0-5-6 5
                Line(P(8, 16), P(8, 12)); Line(P(8, 5), P(8, 1)); Line(P(5, 6), P(11, 11)); Line(P(11, 6), P(5, 11));
                break;
            default:                  // unrecorded: M3 9h10
                Line(P(3, 9), P(13, 9));
                break;
        }
    }

    // One height icon in its 16 x 20 cell: a filled triangle up (taller), a disc (level) or a triangle down (shorter).
    internal static void DrawHeight(Painter2D p, Vector2 origin, float k, HeightIcon icon, Color colour)
    {
        Vector2 P(float x, float y) => origin + new Vector2(x, y) * k;
        p.fillColor = colour;
        p.BeginPath();
        switch (icon)
        {
            case HeightIcon.Taller: p.MoveTo(P(3, 14)); p.LineTo(P(8, 5)); p.LineTo(P(13, 14)); p.ClosePath(); break;   // M3 14l5-9 5 9Z
            case HeightIcon.Shorter: p.MoveTo(P(3, 6)); p.LineTo(P(13, 6)); p.LineTo(P(8, 15)); p.ClosePath(); break;   // M3 6h10l-5 9Z
            case HeightIcon.Level: p.Arc(P(8, 10), 4.5f * k, Angle.Degrees(0), Angle.Degrees(360)); break;
            default: return;
        }
        p.Fill();
    }

    // ---- The keys -----------------------------------------------------------------------------------------
    // One entry of the tablet's map key: the marker itself, small, in a 34 x 34 drawing.
    internal static void Key(Painter2D p, Rect box, string kind)
    {
        float k = Mathf.Min(box.width, box.height) / 34;
        var c = box.center;
        switch (kind)
        {
            case "Crop": CropBadge(p, c, 15 * k); break;
            case "Habitat": HabitatBadge(p, c, 15 * k); break;
            case "Fell":
                Dashed(p, c, 13 * k, PendingAmber, 3.2f * k, 8 * k, 5 * k);
                Slashes(p, c, 10 * k);
                break;
            case "Competitor":
            {
                RoundRect(p, new Rect(c.x - 14 * k, c.y - 13 * k, 28 * k, 26 * k), 6 * k);
                p.fillColor = CompetitorColour(1);
                p.Fill();
                // A plain "1", drawn because these icons carry no text.
                RackInk.Stroke(p, Color.white, 3 * k, c + new Vector2(-4, -4) * k, c + new Vector2(1, -8) * k, c + new Vector2(1, 8) * k);
                break;
            }
            case "Half": RackInk.Dashed(p, CropGold, 2.5f * k, new Rect(c.x - 13 * k, c.y - 10 * k, 26 * k, 20 * k), 6 * k, 4 * k); break;
            case "Candidate": Arc(p, c, 12 * k, 0, 1, 2.4f * k, CandidateAmber); break;
        }
    }
}

// A competitor badge as an element: the drawn frame and icons, with the rank number as a label on top.
// The same element serves the map, the tablet's list and the Tree Inspector's list.
internal sealed class RackFieldTag : VisualElement
{
    readonly Label number;
    FieldTag tag;
    float height = 26;

    public RackFieldTag()
    {
        AddToClassList("field-tag");
        pickingMode = PickingMode.Ignore;
        number = new Label { pickingMode = PickingMode.Ignore, enableRichText = false };
        number.AddToClassList("field-tag-number");
        Add(number);
        generateVisualContent += ctx => RackMapInk.DrawTag(ctx.painter2D, new Rect(0, 0, tag.Width * height / 26, height), tag);
    }

    public FieldTag Value => tag;
    public float Width => tag.Width * height / 26;
    public float Height => height;

    public void Set(FieldTag next, float size)
    {
        bool changed = !next.Equals(tag) || !Mathf.Approximately(size, height);
        tag = next;
        height = size;
        float k = size / 26;
        style.width = tag.Width * k;
        style.height = size;
        number.text = tag.Rank.ToString();
        number.style.left = 2 * k;
        number.style.top = 2 * k;
        number.style.width = 19 * k;
        number.style.height = 22 * k;
        number.style.fontSize = 15 * k;
        number.style.color = tag.Rank == 1 ? Color.white : (Color)new Color32(0x0b, 0x14, 0x12, 255);
        if (changed) MarkDirtyRepaint();
    }
}
