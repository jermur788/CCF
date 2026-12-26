using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;

// The tablet map's markers, drawn as the Woodland Map's 2.5D view draws them, so a tree looks the
// same in both places. Every colour and size below is copied from Tools/MultiRackSitkaP1Lab/src/Ui/
// multi (integration/2d-sim ed600e95), with its name there:
//   map/view25d/geometry.js  MG_COLOURS, HALO_RINGS, HALO_OPACITY and the marker radii
//   map/view25d/contract.js  COMPETITOR_COLOURS and the badge rim
//   map/map-key.js           the dark tag behind small text
// These differ on purpose from the floor rings and the paint cans in the 3D walk: there a mark
// matches the paint on the bark, here it matches the map. The tablet's key names each one.
internal static class RackMapInk
{
    internal static readonly Color32 CropGold = new(0xf5, 0xd5, 0x7a, 255);       // cropGold
    internal static readonly Color32 HabitatGreen = new(0x3f, 0x9b, 0x54, 255);   // habitatGreen
    internal static readonly Color32 PendingAmber = new(0xed, 0xc7, 0x74, 255);   // pendingAmber
    internal static readonly Color32 ApprovedBlue = new(0x88, 0xc5, 0xe8, 255);   // approvedBlue
    internal static readonly Color32 CandidateAmber = new(0xff, 0xc2, 0x3d, 255); // candidateAmber
    internal static readonly Color32 Neutral = new(0xdf, 0xe6, 0xea, 255);        // neutral, the competitor ring
    internal static readonly Color32 Bracket = new(255, 255, 255, 255);           // bracketWhite, the selection
    internal static readonly Color32 ActiveRack = new(0xe6, 0xee, 0xf4, 255);     // rack bounds, the rack in use
    internal static readonly Color32 OtherRack = new(0xa9, 0xbc, 0xcb, 255);      // rack bounds, the others
    internal static readonly Color32 Tag = new(0x08, 0x17, 0x12, 255);            // map-key.js tag background
    internal static readonly Color32 TagText = new(0xee, 0xf3, 0xe6, 255);        // map-key.js tag text
    internal static readonly Color32 Rim = new(0x10, 0x17, 0x1a, 255);            // the competitor badge's rim
    static readonly Color32[] Competitor = {                                      // COMPETITOR_COLOURS, rank 1 first
        new(0xd9, 0x48, 0x48, 255), new(0xe6, 0x6c, 0x37, 255), new(0xf0, 0x93, 0x36, 255),
        new(0xf2, 0xb8, 0x4b, 255), new(0xee, 0xd2, 0x68, 255)
    };
    internal static Color32 CompetitorColour(int rank) => Competitor[Mathf.Clamp(rank, 1, Competitor.Length) - 1];

    internal static void Number(Label label, int rank)
    {
        label.text = rank.ToString();
        label.style.backgroundColor = (Color)CompetitorColour(rank);
        label.style.color = rank == 1 ? Color.white : (Color)Rim;
    }

    internal static void Shield(Painter2D p, Rect box, bool crop)
    {
        var c = box.center;
        Vector2 Point(float x, float y) => c + new Vector2(x, y);
        var outline = new[] { Point(0,-14), Point(12,-10), Point(11,5), Point(0,14), Point(-11,5), Point(-12,-10), Point(0,-14) };
        RackInk.Stroke(p, Tag, 0, outline);
        RackInk.Stroke(p, crop ? new Color32(255,182,32,255) : HabitatGreen, 3, outline);
    }

    // Ring radii as multiples of the marker's base radius: the crown, a little proud of its edge.
    internal const float CropScale = 1.2f, HabitatScale = 1.06f, FellScale = 1.1f, CompetitorScale = 1.06f, BracketScale = 1.3f;
    // The 2.5D view draws a candidate ring at 1.45 crowns. On the smaller glass, with every candidate
    // in the half shown at once, that would tangle, so it sits on the crown's own edge here.
    internal const float CandidateScale = 1.04f;
    internal const float LeastBaseM = 1.05f, HaloOpacity = .42f;
    // The Crop halo's stops: clear, full, full, clear, as fractions of the ring.
    internal static readonly float[] Halo = { .62f, .84f, .97f, 1.12f };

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

    // A soft gold halo with a clear gold line inside it.
    internal static void Crop(Painter2D p, Vector2 c, float r)
    {
        // Bands stand in for the shader's smooth fade between the halo's stops.
        const int steps = 5;
        for (int i = 0; i < steps; i++)
        {
            float t = (i + .5f) / steps, inner = (Halo[1] - Halo[0]) / steps * r, outer = (Halo[3] - Halo[2]) / steps * r;
            Arc(p, c, Mathf.Lerp(Halo[0], Halo[1], t) * r, 0, 1, inner + .4f, Fade(CropGold, HaloOpacity * t));
            Arc(p, c, Mathf.Lerp(Halo[3], Halo[2], t) * r, 0, 1, outer + .4f, Fade(CropGold, HaloOpacity * t));
        }
        Arc(p, c, (Halo[1] + Halo[2]) / 2 * r, 0, 1, (Halo[2] - Halo[1]) * r + .4f, Fade(CropGold, HaloOpacity));
        Arc(p, c, Halo[2] * r, 0, 1, Mathf.Clamp(r * .06f, 1.8f, 3.4f), CropGold);
    }

    internal static void Solid(Painter2D p, Vector2 c, float r, Color colour, float width = 0)
    {
        if (width == 0) width = Mathf.Clamp(r * .1f, 2.4f, 4.5f);
        Arc(p, c, r, 0, 1, width + 2, Fade(Tag, .55f));
        Arc(p, c, r, 0, 1, width, colour);
    }

    internal static void Dashed(Painter2D p, Vector2 c, float r, Color colour)
    {
        float width = Mathf.Clamp(r * .16f, 3, 7);
        int dashes = Mathf.Clamp(Mathf.RoundToInt(2 * Mathf.PI * r / 17), 8, 14);
        Arc(p, c, r, 0, 1, width + 1.5f, Fade(Tag, .4f));
        for (int i = 0; i < dashes; i++) Arc(p, c, r, (float)i / dashes, (i + .6f) / dashes, width, colour);
    }

    internal static void Dotted(Painter2D p, Vector2 c, float r, Color colour)
    {
        int dots = Mathf.Clamp(Mathf.RoundToInt(2 * Mathf.PI * r / 10), 8, 30);
        float size = Mathf.Clamp(r * .07f, 1.7f, 3);
        for (int i = 0; i < dots; i++)
        {
            float a = 2 * Mathf.PI * i / dots;
            var at = c + new Vector2(Mathf.Cos(a), Mathf.Sin(a)) * r;
            RackInk.Disc(p, at, size + 1, Fade(Tag, .6f));
            RackInk.Disc(p, at, size, colour);
        }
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

    // The 2.5D view's round, dark "C" badge with a gold rim. The letter is an open arc rather than
    // text, so it stays centred at every zoom and keeps its place in the drawing order.
    internal static void CropBadge(Painter2D p, Vector2 c, float r)
    {
        RackInk.Disc(p, c, r, Tag);
        RackInk.Disc(p, c, r, CropGold, Mathf.Max(1.8f, r * .16f));
        Arc(p, c, r * .42f, .13f, .87f, Mathf.Max(2, r * .2f), TagText);
    }

    internal static void HabitatBadge(Painter2D p, Vector2 c, float r)
    {
        RackInk.Disc(p, c, r, Tag);
        RackInk.Disc(p, c, r, new Color32(80, 227, 139, 255), 2);
        var x = Vector2.right * r * .34f;
        var y = Vector2.up * r * .53f;
        float width = Mathf.Max(2, r * .2f);
        RackInk.Stroke(p, TagText, width, c - x - y, c - x + y);
        RackInk.Stroke(p, TagText, width, c + x - y, c + x + y);
        RackInk.Stroke(p, TagText, width, c - x, c + x);
    }

    internal static void Slashes(Painter2D p, Vector2 c, float r)
    {
        var offset = new Vector2(.35f, -.65f) * r;
        foreach (float side in new[] { -.38f, .38f })
        {
            var at = c + Vector2.right * side * r;
            RackInk.Stroke(p, PendingAmber, Mathf.Max(2.5f, r * .28f), at - offset, at + offset);
        }
    }

    // One entry of the tablet's key: the marker itself, small.
    internal static void Key(Painter2D p, Rect box, string kind)
    {
        var c = box.center;
        float r = Mathf.Min(box.width, box.height) * .42f;
        switch (kind)
        {
            case "Crop": CropBadge(p, c, r); break;
            case "Habitat": HabitatBadge(p, c, r); break;
            case "Half": RackInk.Dashed(p, CropGold, 2.5f, new Rect(c.x - r, c.y - r * .8f, r * 2, r * 1.6f), 5, 3); break;
            case "Fell":
                Slashes(p, c, r);
                for (int i = 0; i < 6; i++) Arc(p, c, r, i / 6f, (i + .6f) / 6, 3.4f, PendingAmber);
                break;
            case "Competitor": RackInk.Disc(p, c, r * .86f, CompetitorColour(1)); RackInk.Disc(p, c, r * .86f, Rim, 2); break;
            case "Candidate": Arc(p, c, r, 0, 1, 2, CandidateAmber); break;
        }
    }
}
