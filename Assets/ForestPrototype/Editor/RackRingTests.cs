using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

// Floor rings: thin lines at the crown's edge. Each kind has its own colour and pattern, rivals follow a muted crimson-to-warm-tint
// scale by rank, and the tablet projects the guide section north up.
public sealed class RackRingTests
{
    // Deliberate change (thin rings, 2026-12-25): the pattern is now how the thin line is broken, and dots.
    static (int, bool, bool) Pattern(RingKind kind)
    {
        var shape = RackRings.Shape(kind);
        return (shape.Dashes, shape.Line, shape.Dots);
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
        Assert.That(RackStand.RingFor(RackStep.Competitors, "", true, false, 0, 2), Is.Null, "only rivals of the Crop Tree being released");
        Assert.That(RackStand.RingFor(RackStep.Crop, "", false, true, 0, 0), Is.Null, "a non-candidate gets no suggestion");
        Assert.That(RackStand.RingFor(RackStep.Tablet, "", true, true, 0, 1), Is.Null, "no suggestions once the marks are done");
        // Deliberate change (2026-12-25): this used to be null, which is how the remaining competitors vanished.
        Assert.That(RackStand.RingFor(RackStep.Tablet, "", true, true, 1, 1), Is.EqualTo((RingKind.Competitor, 1)));
    }

    static RingMesh Drawn(RingKind kind, float radius, System.Func<float, float, float> floor = null, Vector3 centre = default)
    {
        var mesh = new RingMesh();
        RackRings.Append(mesh, centre, radius, kind, Color.red, floor ?? ((x, z) => 0));
        return mesh;
    }

    // Deliberate change (thin rings, 2026-12-25): the mesh now holds the middle of each line, and
    // RackRing.shader gives it its width. So every point lies on the ring itself, not in a band round it.
    [Test]
    public void TeachingCueAndBothSuggestionsBypassLocalRivalFade()
    {
        foreach (var kind in new[] { RingKind.HabitatFocus, RingKind.CropCandidate, RingKind.HabitatCandidate })
            Assert.That(Drawn(kind, 2).Patterns.All(p => p.w < 0), Is.True);
        foreach (var kind in new[] { RingKind.Pending, RingKind.Competitor })
            Assert.That(Drawn(kind, 2).Patterns.All(p => p.w >= 0), Is.True);
    }

    [Test]
    public void CullingBoundsIncludeBothEdgesOnUnevenGround()
    {
        float Surface(float x, float z) => .08f * Mathf.Sin(x * 4 + z) + .1f * z;
        var line = Drawn(RingKind.Crop, 2, Surface);
        var mesh = new Mesh();
        try
        {
            line.Fill(mesh);
            foreach (var edge in line.Edges)
            {
                Assert.That(edge.y - Surface(edge.x, edge.z), Is.EqualTo(RackRings.Lift).Within(.0001f));
                Assert.That(mesh.bounds.Contains(edge), Is.True);
            }
        }
        finally { UnityEngine.Object.DestroyImmediate(mesh); }
    }

    [Test]
    public void RingsLieFlatOnTheFloorAtTheirRadius()
    {
        var centre = new Vector3(4, 0, 7);
        var mesh = Drawn(RingKind.Crop, .5f, (x, z) => .25f * x, centre);
        Assert.That(mesh.Points.Count, Is.GreaterThan(0));
        Assert.That(mesh.Triangles.Count % 6, Is.Zero);
        foreach (int count in new[] { mesh.Along.Count, mesh.Patterns.Count, mesh.Colours.Count })
            Assert.That(count, Is.EqualTo(mesh.Points.Count));
        for (int i = 0; i < mesh.Points.Count; i++)
        {
            Vector3 p = mesh.Points[i], out_ = p - centre;
            var along = mesh.Along[i];
            Assert.That(p.y, Is.EqualTo(.25f * p.x + RackRings.Lift).Within(1e-4f), "follows the floor");
            Assert.That(new Vector2(out_.x, out_.z).magnitude, Is.EqualTo(.5f).Within(1e-4f), "on the ring");
            Assert.That(Vector2.Dot(new Vector2(along.x, along.z).normalized, new Vector2(out_.x, out_.z)), Is.Zero.Within(1e-3f), "running round the tree");
            Assert.That(along.y, Is.EqualTo(.25f * along.x).Within(1e-3f), "and up and down the slope");
            Assert.That(along.w, Is.EqualTo(i % 2 == 0 ? -1 : 1), "one point for each side of the line");
        }
    }

    // The owner's rule: a big tree must not carry a thicker line than a small one.
    [Test]
    public void ALineIsAsThinRoundABigTreeAsRoundASmallOne()
    {
        foreach (RingKind kind in System.Enum.GetValues(typeof(RingKind)))
        {
            var widths = new[] { (.3f, 6f), (1.1f, 14f), (2.45f, 24f), (6f, 80f) }
                .Select(t => Drawn(kind, RackRings.Footprint(t.Item1, t.Item2)).Patterns.Select(p => 2 * p.z).Distinct().OrderBy(w => w).ToArray()).ToArray();
            foreach (var width in widths) Assert.That(width, Is.EqualTo(widths[0]), $"{kind}: the same at every crown and trunk size");
            Assert.That(widths[0].Max(), Is.LessThanOrEqualTo(.08f), $"{kind} is thin");
        }
        Assert.That(Drawn(RingKind.Competitor, 2).Patterns.Max(p => 2 * p.z), Is.LessThanOrEqualTo(.04f), "the lines are under 4 cm");
        // Told apart without colour, but not by heavy dashes: at least half of each kind's line is drawn.
        foreach (var kind in new[] { RingKind.Crop, RingKind.CropCandidate, RingKind.Habitat, RingKind.Competitor, RingKind.Pending })
            Assert.That(RackRings.Shape(kind).Fill, Is.GreaterThanOrEqualTo(.5f));
    }

    // What made the rings flicker: a line thinner than a pixel is hit in one frame and missed in the next,
    // and there is no multisampling to hide it. The shader must widen such a line and blend its edges.
    // This suite cannot draw (-nographics), so it works out the shader's own width rule in numbers and checks
    // that the drawn line uses it. RackRingPicture draws a far line and measures it, in a run of its own.
    [Test]
    public void AFarRingIsNeverThinnerThanAPixel()
    {
        var shader = Resources.Load<Shader>("RackRing");
        Assert.That(shader, Is.Not.Null);
        Assert.That(shader.isSupported, Is.True);
        Assert.That(UnityEditor.ShaderUtil.GetShaderMessages(shader).Where(m => m.severity == UnityEditor.Rendering.ShaderCompilerMessageSeverity.Error).Select(m => m.message),
            Is.Empty, "a shader that does not compile draws no rings at all");
        var cover = Resources.Load<Shader>("RackRingCover");
        Assert.That(cover && cover.isSupported, Is.True);
        Assert.That(UnityEditor.ShaderUtil.ShaderHasError(cover), Is.False);
        Assert.That(cover.renderQueue, Is.LessThan(shader.renderQueue));
        var mask = Resources.Load<Material>("RackRingCoverInk");
        Assert.That(mask.shader, Is.EqualTo(cover));
        Assert.That(mask.enableInstancing, Is.True, "Keep the instanced plant variant in the player.");
        Assert.That(shader.FindPropertyIndex("_CoverTest"), Is.GreaterThanOrEqualTo(0));
        float least = shader.GetPropertyDefaultFloatValue(shader.FindPropertyIndex("_LeastPixels"));
        Assert.That(least, Is.InRange(1f, 2f), "thin, but more than one pixel");
        var text = System.IO.File.ReadAllText(UnityEditor.AssetDatabase.GetAssetPath(shader));
        var rule = System.Text.RegularExpressions.Regex.Match(text, @"float drawn = max\(own, (.+)\);");
        Assert.That(rule.Success, Is.True, "a line thinner than the minimum must be widened to it");
        foreach (float lines in new[] { 720f, 1080f, 2160f })
        {
            string sum = rule.Groups[1].Value.Replace("_LeastPixels", least.ToString("F3", System.Globalization.CultureInfo.InvariantCulture)).Replace("_ScreenParams.y", $"{lines:F0}.0");
            Assert.That(ExpressionEvaluator.Evaluate(sum, out float half), Is.True, sum);
            Assert.That(2 * half, Is.EqualTo(least * lines / 720).Within(.01f), $"pixels at {lines} lines");
        }
        Assert.That(text, Does.Contain("o.position = edge").And.Contain("drawn - own + .5").And.Contain("o.across = float2(input.along.w * (drawn + .5), drawn)"),
            "both the shape and its soft edge use the widened line");
        Assert.That(text, Does.Contain("ZWrite Off").And.Contain("ZTest [_DepthTest]").And.Contain("Comp [_CoverTest]"));
        Assert.That(shader.GetPropertyDefaultFloatValue(shader.FindPropertyIndex("_DepthTest")),
            Is.EqualTo((float)UnityEngine.Rendering.CompareFunction.LessEqual), "ordinary rings respect solid foreground depth");
        Assert.That(text, Does.Not.Contain("_Time"), "nothing in it moves by itself");
    }

    [TestCase(0, 1)]
    [TestCase(1, 0)]
    [TestCase(-1, 0)]
    [TestCase(0, -1)]
    public void TabletNorthIsIncreasingStandZAtEveryBearing(int x, int z)
    {
        var bounds = new Rect(0, 0, 20, 40);
        var area = new Rect(0, 0, 222, 222);
        var view = new RackTabletView(2, new Vector2(8, 24));
        Vector2 At(Vector2 p) => view.Project(p, area, bounds);
        var here = new Vector2(10, 20);
        var facing = new Vector2(x, z);
        Assert.That(RackTabletView.North, Is.EqualTo(Vector2.down), "up on the panel");
        Assert.That((At(here + Vector2.up) - At(here)).normalized, Is.EqualTo(RackTabletView.North));
        Assert.That((At(here + facing) - At(here)).normalized, Is.EqualTo(RackTabletView.Direction(facing)));
        Assert.That(At(new Vector2(10, 10)).y, Is.GreaterThan(At(here).y), "the second half lies to the south");
    }

    // The ring mesh takes vertex colours as they are; this project renders in linear space, so the
    // sRGB tints must be converted or the 2D reds and oranges wash out to tan.
    [Test]
    public void RingColoursAreConvertedForALinearColourSpace()
    {
        var red = RackStand.RingTint(RingKind.Competitor, 3, false);
        var linear = RackStand.VertexColour(red, ColorSpace.Linear);
        Assert.That(linear, Is.EqualTo(red.linear));
        Assert.That(linear.g, Is.LessThan(red.g * .5f), "rank 3 green is 0.38 in sRGB, 0.12 in linear");
        Assert.That(linear.a, Is.EqualTo(red.a), "transparency is not a colour");
        Assert.That(RackStand.VertexColour(red, ColorSpace.Gamma), Is.EqualTo(red));
    }

    static RingTree Tree(string id, float z, string mark = "", bool habitat = false, float crown = 2, float dbh = 20,
        bool buffer = false, bool markable = true, float middle = 20) =>
        new(id, mark, new Vector3(10, 0, z), crown, dbh, buffer, markable, z < middle, habitat);

    static List<PlannedRing> Plan(IEnumerable<RingTree> trees, RackStep step, IReadOnlyList<RackRank> focus = null,
        string inspected = null, bool marking = true, params string[] suggested) =>
        RackRingPlan.Rings(trees, step, suggested, focus, _ => 0, inspected, marking);

    static RackRank[] Ranked(params string[] ids) => ids.Select((id, i) => new RackRank(id, i + 1)).ToArray();

    // Deliberate change (2026-12-24, crown rings): the caps this test used to pin (five ranked
    // competitors, three suggestions) are gone. All five competitors still get rings, and now so does
    // every candidate; see EveryCandidateDownTheWholeHalfHasARing.
    [Test]
    public void ARivalStepRingsAllFiveRankedCompetitors()
    {
        var trees = Enumerable.Range(1, 9).Select(i => Tree("T" + i, i * 2)).Append(Tree("C", 9, "CropTree")).ToList();
        foreach (var step in new[] { RackStep.HalfRival, RackStep.Competitors })
        {
            var rings = Plan(trees, step, Ranked("T9", "T1", "T4", "T7", "T2"));
            var rivals = rings.Where(r => r.Kind == RingKind.Competitor).OrderBy(r => r.Rank).Select(r => r.Tree.Id);
            Assert.That(rivals, Is.EqualTo(new[] { "T9", "T1", "T4", "T7", "T2" }), $"{step}: all five, by the engine's rank");
        }
    }

    // The old rings stopped 8 m from the player and at three suggestions (eight rings in all). The
    // plan takes no player position at all, so nothing can drop out as the player walks.
    [Test]
    public void EveryCandidateDownTheWholeHalfHasARing()
    {
        var trees = new List<RingTree>();
        for (int i = 0; i < 17; i++) trees.Add(Tree("S" + i, i * 1.17f, habitat: i % 4 == 0));
        for (int i = 0; i < 11; i++) trees.Add(Tree("F" + i, 21 + i, habitat: true));
        for (int i = 0; i < 12; i++) trees.Add(Tree("M" + i, 5 + 2.5f * i, "PendingFell"));
        trees.Add(Tree("buffer", 6, buffer: true));
        trees.Add(Tree("dead", 7, markable: false));
        // The half's list, with two that a ring must refuse whatever the list says.
        var half = Enumerable.Range(0, 17).Select(i => "S" + i).Concat(new[] { "buffer", "dead" }).ToArray();
        var crop = Plan(trees, RackStep.HalfCrop, suggested: half);
        Assert.That(crop.Where(r => r.Kind == RingKind.CropCandidate).Select(r => r.Tree.Id),
            Is.EquivalentTo(Enumerable.Range(0, 17).Select(i => "S" + i)), "every candidate of the half, near and far, and no other");
        Assert.That(crop.Count(r => r.Kind == RingKind.Pending), Is.EqualTo(12), "and no mark is crowded out by them");
        var habitat = Plan(trees, RackStep.HalfHabitat, suggested: half);
        Assert.That(habitat.Count(r => r.Kind == RingKind.HabitatCandidate), Is.EqualTo(5));
        Assert.That(habitat.Any(r => r.Kind == RingKind.CropCandidate), Is.False, "only this step's candidates");
        // A walk without a half to finish rings the candidates of the whole rack.
        var whole = trees.Select(t => new RingTree(t.Id, t.Mark, t.Base, t.CrownRadius, t.Dbh, t.Buffer, t.Markable, true, t.Habitat));
        Assert.That(Plan(whole, RackStep.Crop, suggested: trees.Select(t => t.Id).ToArray()).Count(r => r.Kind == RingKind.CropCandidate), Is.EqualTo(28));
    }

    [Test]
    public void ARingIsTheSizeOfItsOwnTreesCrown()
    {
        var rings = Plan(new[] { Tree("wide", 3, crown: 2.45f), Tree("slim", 6, crown: 1.07f),
            Tree("none", 9, "CropTree", crown: 0, dbh: 24), Tree("thick", 12, "HabitatTree", crown: .3f, dbh: 60) }, RackStep.HalfCrop, suggested: new[] { "wide", "slim" })
            .ToDictionary(r => r.Tree.Id);
        Assert.That(rings["wide"].Radius, Is.EqualTo(2.45f), "the bridge's crown radius, as it is");
        Assert.That(rings["slim"].Radius, Is.EqualTo(1.07f));
        // A standing dead tree arrives with a crown radius of 0: a ring just clear of the trunk.
        Assert.That(rings["none"].Radius, Is.EqualTo(.32f + .12f).Within(1e-5f));
        Assert.That(rings["thick"].Radius, Is.EqualTo(.32f + .3f).Within(1e-5f), "and never inside the trunk");
        Assert.That(RackRings.Footprint(float.NaN, 20), Is.EqualTo(.42f).Within(1e-5f));

        // The line lies on that radius and follows a rise in short pieces.
        var mesh = Drawn(RingKind.Competitor, 2.45f, (x, z) => .3f * x);
        for (int i = 2; i < mesh.Points.Count; i++)
        {
            Assert.That(new Vector2(mesh.Points[i].x, mesh.Points[i].z).magnitude, Is.EqualTo(2.45f).Within(1e-3f));
            Assert.That(Vector3.Distance(mesh.Points[i - 2], mesh.Points[i]), Is.LessThan(.25f), "shorter than the floor's 33 cm triangles");
        }
    }

    // Standing still, turning or marking elsewhere must not change a ring's strength: it used to fade in
    // steps as the counts filled up. RingTint takes no counts, position or time any more.
    [Test]
    public void ARingsStrengthDependsOnlyOnWhetherItIsAskedAbout()
    {
        foreach (var kind in new[] { RingKind.CropCandidate, RingKind.HabitatCandidate })
            Assert.That(RackStand.RingTint(kind, 0, false).a, Is.EqualTo(RackStand.RingTint(RingKind.Competitor, 1, false).a));
        for (int rank = 1; rank <= 5; rank++)
            Assert.That(RackStand.RingTint(RingKind.Competitor, rank, false).a, Is.GreaterThan(.85f), "every competitor is clearly visible");
        Assert.That(RackStand.RingTint(RingKind.Crop, 0, true).a, Is.LessThan(RackStand.RingTint(RingKind.CropCandidate, 0, false).a));
    }

    [Test]
    public void AnOpenCompetitorListRingsItsTreesAndDimsTheRest()
    {
        var trees = new[] { Tree("C", 9, "CropTree"), Tree("D", 30, "CropTree"), Tree("R1", 8), Tree("R2", 10, "PendingFell"),
            Tree("R3", 11, markable: false, crown: 0), Tree("R4", 12, buffer: true), Tree("R5", 13, "HabitatTree"), Tree("X", 5), Tree("P", 6, "PendingFell") };
        var ranks = new[] { new RackRank("R1", 1), new RackRank("R2", 2), new RackRank("R3", 3), new RackRank("R4", 4), new RackRank("R5", 5) };
        foreach (bool marking in new[] { true, false })
        {
            var rings = Plan(trees, marking ? RackStep.HalfCrop : RackStep.Inspect, ranks, "C", marking, "X").ToDictionary(r => r.Tree.Id);
            Assert.That(rings["C"].Kind, Is.EqualTo(RingKind.Crop));
            Assert.That((rings["R1"].Kind, rings["R1"].Rank), Is.EqualTo((RingKind.Competitor, 1)));
            Assert.That((rings["R2"].Kind, rings["R2"].Rank), Is.EqualTo((RingKind.Pending, 2)), "already marked: its own ring, its own rank");
            Assert.That((rings["R3"].Kind, rings["R3"].Rank), Is.EqualTo((RingKind.Competitor, 3)), "a dead competitor is still shown");
            Assert.That(rings["R4"].Kind, Is.EqualTo(RingKind.Competitor), "and one outside the rack");
            Assert.That(rings["R5"].Kind, Is.EqualTo(RingKind.Habitat));
            Assert.That(new[] { "C", "R1", "R2", "R3", "R4", "R5" }.All(id => !rings[id].Dim), Is.True);
            Assert.That(rings.ContainsKey("X"), Is.False, "no suggestions while the list is open");
            // Looking only: the open list and nothing else. Marking: the other marks step back.
            if (marking) Assert.That(rings["D"].Dim && rings["P"].Dim, Is.True);
            else Assert.That(rings.Keys, Is.EquivalentTo(new[] { "C", "R1", "R2", "R3", "R4", "R5" }));
        }
        Assert.That(Plan(trees, RackStep.Inspect, null, null, false, "X"), Is.Empty, "a look-only walk shows no rings by itself");
    }
}
