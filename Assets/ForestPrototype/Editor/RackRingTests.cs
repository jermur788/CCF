using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

// Floor rings: each kind has its own colour and pattern, rivals follow a muted crimson-to-warm-tint
// scale by rank, and the Field Frame map outlines only the section the guide is asking about.
public sealed class RackRingTests
{
    static (int, bool, int, int, bool) Pattern(RingKind kind)
    {
        var shape = RackRings.Shape(kind);
        return (shape.Arcs.Length, shape.InnerArcs != null, shape.Dots, shape.Ticks, shape.Halo);
    }

    [Test]
    public void EachRingKindHasItsOwnColourAndPattern()
    {
        var kinds = new[] { RingKind.Crop, RingKind.CropCandidate, RingKind.Habitat, RingKind.HabitatCandidate, RingKind.Competitor, RingKind.Pending };
        Assert.That(kinds.Select(Pattern).Distinct().Count(), Is.EqualTo(kinds.Length), "no two kinds share a pattern");
        // The four the walk asks about must differ by colour too, not by pattern alone.
        var colours = new[] { RingKind.Crop, RingKind.CropCandidate, RingKind.Habitat, RingKind.Competitor }
            .Select(k => RackRings.Colour(k, 1)).ToArray();
        Assert.That(colours.Distinct().Count(), Is.EqualTo(4));
        Assert.That(RackRings.Colour(RingKind.CropCandidate), Is.EqualTo(new Color32(255, 194, 61, 255)), "the 2D candidate amber");
        Assert.That(RackRings.Colour(RingKind.HabitatCandidate), Is.EqualTo(new Color32(123, 232, 154, 255)), "the 2D habitat green");
    }

    static (float H, float S, float V) Hsv(Color32 colour)
    {
        Color.RGBToHSV(colour, out float h, out float s, out float v);
        return (h * 360, s, v);
    }

    static float HueGap(float a, float b) => Mathf.Abs(Mathf.DeltaAngle(a, b));

    // The owner's rule: stronger rivals a deeper red, weaker ones lighter and softer. Round 3 muted the
    // scale (deep crimson to a light warm tint) and relaxed "rank 1 saturation above 0.85" to a muted
    // crimson; the rest of the rule is unchanged. Deliberately not the 2D map's red-to-yellow scale.
    [Test]
    public void RivalRingsRunFromDeepRedToLightCoralByRank()
    {
        var scale = Enumerable.Range(1, 5).Select(RackRings.RivalColour).ToArray();
        for (int rank = 1; rank <= 5; rank++)
        {
            Assert.That(RackRings.Colour(RingKind.Competitor, rank), Is.EqualTo(scale[rank - 1]));
            Assert.That(RackRings.Colour(RingKind.Pending, rank), Is.EqualTo(scale[rank - 1]));
            Assert.That(HueGap(Hsv(scale[rank - 1]).H, 0), Is.LessThan(10), $"rank {rank} stays red, not orange or yellow");
        }
        Assert.That(RackRings.RivalColour(9), Is.EqualTo(scale[4]), "ranks past five use the last colour");
        Assert.That(Hsv(scale[0]).S, Is.InRange(.75f, .9f), "rank 1 is a deep crimson, muted rather than pure");
        Assert.That(Hsv(scale[0]).V, Is.LessThan(.75f), "rank 1 is deep, not bright");
        Assert.That(Hsv(scale[4]).S, Is.LessThan(.3f), "rank 5 is a light warm tint");
        for (int rank = 1; rank < 5; rank++)
        {
            var (strong, weak) = (Hsv(scale[rank - 1]), Hsv(scale[rank]));
            Assert.That(weak.S, Is.LessThan(strong.S), $"rank {rank + 1} is paler than rank {rank}");
            float step = Vector3.Distance(new Vector3(scale[rank].r, scale[rank].g, scale[rank].b),
                new Vector3(scale[rank - 1].r, scale[rank - 1].g, scale[rank - 1].b));
            Assert.That(step, Is.GreaterThan(45), $"ranks {rank} and {rank + 1} can be told apart");
        }
        // Coral must not be mistaken for the amber candidates or the orange Fell paint.
        var amber = Hsv(RackRings.Colour(RingKind.CropCandidate)).H;
        var paint = Hsv(RackRings.Colour(RingKind.Pending, 0)).H;
        foreach (var colour in scale)
        {
            Assert.That(HueGap(Hsv(colour).H, amber), Is.GreaterThan(35));
            Assert.That(HueGap(Hsv(colour).H, paint), Is.GreaterThan(20));
        }
        Assert.That(RackRings.Colour(RingKind.Pending, 0), Is.EqualTo(new Color32(255, 122, 26, 255)), "an unranked fell keeps the paint orange");
    }

    [Test]
    public void RingsShowMarksCandidatesAndRanksOnly()
    {
        Assert.That(RackStand.RingFor(RackStep.Free, "CropTree", false, false, 0, 0), Is.EqualTo((RingKind.Crop, 0)));
        Assert.That(RackStand.RingFor(RackStep.Review, "HabitatTree", false, false, 0, 0), Is.EqualTo((RingKind.Habitat, 0)));
        Assert.That(RackStand.RingFor(RackStep.Crop, "PendingFell", false, false, 0, 3), Is.EqualTo((RingKind.Pending, 3)));
        Assert.That(RackStand.RingFor(RackStep.HalfRival, "PendingFell", false, false, 2, 1), Is.EqualTo((RingKind.Pending, 2)),
            "the named Crop Tree's own rank comes first");
        Assert.That(RackStand.RingFor(RackStep.Crop, "", true, true, 0, 0), Is.EqualTo((RingKind.CropCandidate, 0)));
        Assert.That(RackStand.RingFor(RackStep.HalfHabitat, "", true, true, 0, 0), Is.EqualTo((RingKind.HabitatCandidate, 0)));
        Assert.That(RackStand.RingFor(RackStep.Competitors, "", true, false, 4, 4), Is.EqualTo((RingKind.Competitor, 4)));
        Assert.That(RackStand.RingFor(RackStep.Competitors, "", true, false, 0, 2), Is.Null, "only rivals of the Crop Tree in view");
        Assert.That(RackStand.RingFor(RackStep.Crop, "", false, true, 0, 0), Is.Null, "a non-candidate gets no suggestion");
        Assert.That(RackStand.RingFor(RackStep.Tablet, "", true, true, 1, 1), Is.Null, "no suggestions once the marks are done");
    }

    [Test]
    public void RingsLieFlatOnTheFloorAtTheirRadius()
    {
        var vertices = new List<Vector3>();
        var colours = new List<Color>();
        var triangles = new List<int>();
        var centre = new Vector3(4, 0, 7);
        RackRings.Append(vertices, colours, triangles, centre, .5f, RingKind.Crop, Color.blue, (x, z) => .25f * x);
        Assert.That(vertices.Count, Is.GreaterThan(0));
        Assert.That(colours.Count, Is.EqualTo(vertices.Count));
        Assert.That(triangles.Count % 6, Is.Zero);
        // Deliberate change (round 3): the Crop ring is one soft halo band, no longer a ring with an
        // inner partner, so every vertex lies within the halo's reach of the radius.
        float reach = RackRings.Reach(RingKind.Crop);
        foreach (var v in vertices)
        {
            Assert.That(v.y, Is.EqualTo(.25f * v.x + RackRings.Lift).Within(1e-4f), "follows the floor");
            float r = new Vector2(v.x - centre.x, v.z - centre.z).magnitude;
            Assert.That(r, Is.InRange(.5f - reach - 1e-4f, .5f + reach + 1e-4f), "within the halo band");
        }
    }

    static RackHudState State(RackMapSummary map, RackGuide guide, int occupied = 0) =>
        new(occupied, 1, 2, true, true, false, false, false, false, null, null, null, null, null, null, null, null, null,
            RackPage.Hidden, default, default, map, new Vector2(10, 30), Vector2.up, new RackDisplay(), new[] { map },
            RackStep.HalfCrop, true, null, null, null, 0, Vector3.zero, guide);

    [Test]
    public void TheMapOutlinesOnlyTheActiveSectionNorthUp()
    {
        var map = new RackMapSummary(0, Rect.MinMaxRect(0, 0, 20, 40), new[] { new RackCrown("A", "sitka-spruce", "", new Vector2(10, 10), 2) });
        var area = new Rect(0, 0, 222, 222);
        var secondHalf = new RackGuide(RackStep.HalfCrop, "", "", new string[3], new bool[3], false, Rect.MinMaxRect(0, 0, 20, 20));
        var drawn = RackInk.SectionOnMap(area, State(map, secondHalf));
        Assert.That(drawn.HasValue);
        var box = drawn.Value;
        // z 0 to 20 is the southern half: the lower half of a north-up map, the full rack width.
        Assert.That(box.yMin, Is.EqualTo(area.center.y).Within(.01f));
        Assert.That(box.height, Is.EqualTo(100).Within(.01f));
        Assert.That(box.width, Is.EqualTo(100).Within(.01f));
        Assert.That(box.center.x, Is.EqualTo(area.center.x).Within(.01f));
        Assert.That(RackInk.SectionOnMap(area, State(map, default)), Is.Null, "nothing without an active section");
        Assert.That(RackInk.SectionOnMap(area, State(map, secondHalf, occupied: 1)), Is.Null, "nothing on another rack's map");
    }

    // The ring mesh takes vertex colours as they are; this project renders in linear space, so the
    // sRGB tints must be converted or the 2D reds and oranges wash out to tan.
    [Test]
    public void RingColoursAreConvertedForALinearColourSpace()
    {
        var red = RackStand.RingTint(RingKind.Competitor, 3, false, default);
        var linear = RackStand.VertexColour(red, ColorSpace.Linear);
        Assert.That(linear, Is.EqualTo(red.linear));
        Assert.That(linear.g, Is.LessThan(red.g * .5f), "rank 3 green is 0.38 in sRGB, 0.12 in linear");
        Assert.That(linear.a, Is.EqualTo(red.a), "transparency is not a colour");
        Assert.That(RackStand.VertexColour(red, ColorSpace.Gamma), Is.EqualTo(red));
    }

    [Test]
    public void ARivalStepRingsAllFiveRankedCompetitors()
    {
        Assert.That(RackStand.Suggestions(RackStep.HalfRival), Is.EqualTo(5));
        Assert.That(RackStand.Suggestions(RackStep.Competitors), Is.EqualTo(5));
        Assert.That(RackStand.Suggestions(RackStep.Crop), Is.EqualTo(3));
    }
}
