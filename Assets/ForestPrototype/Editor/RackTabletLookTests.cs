using System.Collections;
using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
using UnityEngine.TextCore.LowLevel;
using UnityEngine.UIElements;

// The 2D look of the Field Tablet and Tree Inspector: badge icons by the 2D game's rules, the Stand Map
// renderer and the two bundled fonts.
public sealed class RackTabletLookTests
{
    // map-key.js fieldTagData: Class A is straight and Class B sweep whatever the note says; Class C takes
    // its shape from the note, with a general defect for any other note; no class means not recorded.
    [TestCase("ClassA", "Straight bole", "Straight")]
    [TestCase("ClassA", "Coarse branching", "Straight")]
    [TestCase("ClassB", "Minor sweep", "Sweep")]
    [TestCase("ClassB", "Forked stem", "Sweep")]
    [TestCase("ClassC", "Coarse branching", "Coarse")]
    [TestCase("ClassC", "Forked stem", "Forked")]
    [TestCase("ClassC", "Trunk cavity", "Cavity")]
    [TestCase("ClassC", "Minor sweep", "Defect")]
    [TestCase("ClassC", null, "Defect")]
    [TestCase(null, "Forked stem", "Unrecorded")]
    [TestCase("Unknown", "Trunk cavity", "Unrecorded")]
    public void BadgeStemIconFollowsTheTwoDimensionalRules(string quality, string defect, string expected)
    {
        Assert.That(RackMapInk.StemOf(quality, defect).ToString(), Is.EqualTo(expected));
    }

    // Level within 1 m either side, exactly 1 m included; taller or shorter only beyond it.
    [TestCase(19.4f, 18.4f, "Level")]
    [TestCase(17.4f, 18.4f, "Level")]
    [TestCase(18.4f, 18.4f, "Level")]
    [TestCase(19.5f, 18.4f, "Taller")]
    [TestCase(17.3f, 18.4f, "Shorter")]
    [TestCase(16f, 15f, "Level")]
    [TestCase(16.01f, 15f, "Taller")]
    [TestCase(14f, 15f, "Level")]
    [TestCase(13.99f, 15f, "Shorter")]
    [TestCase(0f, 15f, "None")]
    [TestCase(15f, 0f, "None")]
    public void BadgeHeightIconIsLevelWithinOneMetre(float tree, float crop, string expected)
    {
        Assert.That(RackMapInk.HeightOf(tree, crop).ToString(), Is.EqualTo(expected));
    }

    [Test]
    public void ABadgeWithoutAHeightIconIsNarrower()
    {
        Assert.That(new FieldTag(1, StemIcon.Straight, HeightIcon.None).Width, Is.EqualTo(42));
        Assert.That(new FieldTag(1, StemIcon.Straight, HeightIcon.Level).Width, Is.EqualTo(58));
        var tag = new RackFieldTag();
        tag.Set(new FieldTag(4, StemIcon.Cavity, HeightIcon.Shorter), 26);
        Assert.That(tag.Q<Label>().text, Is.EqualTo("4"));
        Assert.That(tag.Width, Is.EqualTo(58));
        Assert.That(RackMapInk.CompetitorColour(1), Is.EqualTo(new Color32(0xd9, 0x48, 0x48, 255)));
        Assert.That(RackMapInk.CompetitorColour(5), Is.EqualTo(new Color32(0xee, 0xd2, 0x68, 255)));
    }

    [TestCase("sitka-spruce", "Habitat")]
    [TestCase("sessile-oak", "habitat_cavity")]
    [TestCase("beech", "habitat_rot_fungi")]
    [TestCase("scots-pine", "mature")]
    [TestCase("downy-birch", "cluster")]
    [TestCase("common-alder", "cluster")]
    public void StandMapResolvesTheSpeciesOwnModelWithMissingDimensions(string species, string form)
    {
        using var assets = new StandMapAssets();
        var crown = new RackCrown("sample2", species, "HabitatTree", Vector2.zero, 0);
        var tree = new StandMapTree(assets, crown, null, null);
        Assert.That(tree.Form, Is.EqualTo(form));
        Assert.That(tree.Model.Parts.Count, Is.GreaterThanOrEqualTo(2));
        foreach (var part in tree.Model.Parts)
        {
            Assert.That(part.mesh.name, Is.EqualTo(species + "/" + form));
            Assert.That(part.mesh.GetIndexCount(0), Is.GreaterThan(0));
            Assert.That(part.material.shader.name, Is.EqualTo("Hidden/CCF/StandOverhead"));
        }
        Assert.That(tree.Crown.determinant, Is.GreaterThan(0));
        Assert.That(tree.Trunk.determinant, Is.GreaterThan(0));
    }

    [Test]
    public void CompactSummariesKeepBufferedMeasurementsAndUseMapOnlyTreesAndCompletedLifts()
    {
        var data = RackSessionTests.Snapshot();
        var rows = (Newtonsoft.Json.Linq.JArray)data["trees"];
        rows[2]["sitkaVisualForm"] = "BrokenTop";
        var neighbour = Newtonsoft.Json.Linq.JObject.FromObject(new {
            index = 1, complete = true, bounds = new { minXM = 20, minZM = 0, maxXM = 40, maxZM = 40 },
            trees = new object[] {
                new { treeId = "buffer", speciesId = "sitka-spruce", isLiving = true, xM = 30, zM = 5, cropTree = true },
                new { treeId = "pine", speciesId = "scots-pine", isLiving = true, xM = 32, zM = 10 },
                new { treeId = "gone", speciesId = "beech", isLiving = false, xM = 34, zM = 10 }
            }
        });
        data["rackSummaries"] = new Newtonsoft.Json.Linq.JArray(neighbour);
        var maps = new RackMaps(data);
        maps.CompleteWalk(rows, new Newtonsoft.Json.Linq.JObject[0],
            new System.Collections.Generic.Dictionary<string, float> { ["pine"] = 4 });
        var crowns = maps.Get(1).Crowns;
        Assert.That(crowns.Count, Is.EqualTo(2));
        Assert.That(crowns[0].Height, Is.EqualTo(17));
        Assert.That(crowns[0].VisualForm, Is.EqualTo("BrokenTop"));
        Assert.That(crowns[0].Mark, Is.EqualTo("CropTree"));
        Assert.That(crowns[0].MapOnly, Is.False);
        Assert.That(crowns[1].MapOnly, Is.True);
        Assert.That(crowns[1].WithMark("PendingFell").CrownBase, Is.EqualTo(4));
    }

    [Test]
    public void TracksFollowBothSharedEdgesOfThreeEastWestRacks()
    {
        using var cache = new RackOverhead();
        var maps = Enumerable.Range(0, 3).Select(i => new RackMapSummary(i, new Rect(0, 16 * i, 48, 16),
            new RackCrown[0], partial: true)).ToArray();
        Assert.That(RackTablet.SharedEdges(maps).ToArray(), Is.EqualTo(new[] {
            (new Vector2(0, 16), new Vector2(48, 16)), (new Vector2(0, 32), new Vector2(48, 32))
        }));
        var bounds = new Rect(0, 0, 48, 48);
        cache.Update(new Rect(0, 0, 640, 640), RackTabletView.Fit(bounds), bounds, maps, maps, 1, 1);
        var target = Field<RenderTexture>(cache, "image");
        int Pixel(float metres) => Mathf.RoundToInt((metres + 3) / 54 * target.width);
        foreach (int z in new[] { 16, 32 })
            Assert.That(Read(target, Pixel(12), Pixel(z))[0].a, Is.GreaterThan(.9f));
        Assert.That(Read(target, Pixel(20), Pixel(24))[0].a, Is.Zero);
    }

    [Test]
    public void PlantedBroadleavesUseTheSharedBoundaryAsWoodlandAndTheOutsideAsOpen()
    {
        using var assets = new StandMapAssets();
        var a = new RackMapSummary(0, new Rect(0, 0, 16, 40), new RackCrown[0]);
        var b = new RackMapSummary(1, new Rect(16, 0, 16, 40), new RackCrown[0]);
        foreach (string species in new[] { "beech", "sessile-oak" })
        {
            StandMapTree At(float x) => new(assets, new RackCrown("PL-1", species, "", new Vector2(x, 10), 1),
                a, new[] { a, b });
            Assert.That(At(15).Form, Is.EqualTo("mature"));
            Assert.That(At(2).Form, Is.EqualTo("open"));
        }
    }

    static T Field<T>(object target, string name) =>
        (T)target.GetType().GetField(name, System.Reflection.BindingFlags.Instance |
            System.Reflection.BindingFlags.NonPublic).GetValue(target);

    static Color[] Read(RenderTexture target, int x, int y, int size = 1)
    {
        var before = RenderTexture.active;
        var pixels = new Texture2D(size, size, TextureFormat.RGBA32, false);
        try
        {
            RenderTexture.active = target;
            pixels.ReadPixels(new Rect(x, y, size, size), 0, 0);
            return pixels.GetPixels();
        }
        finally
        {
            RenderTexture.active = before;
            Object.DestroyImmediate(pixels);
        }
    }

    [Test]
    public void EveryLivingTreeDrawsInPartialRacksIncludingMapOnlyTrees()
    {
        using var cache = new RackOverhead();
        string[] species = { "sitka-spruce", "sessile-oak", "beech", "scots-pine", "downy-birch", "common-alder" };
        var crowns = species.Select((sp, i) => new RackCrown("tree-" + i, sp, "",
            new Vector2(4 + i * 6, 12), 0, mapOnly: i >= 3)).ToArray();
        // Partial racks keep the floor transparent for the warning stripes. Only
        // actual geometry can contribute opaque pixels around each missing-dimension stem.
        var maps = new[] {
            new RackMapSummary(0, new Rect(0, 0, 18, 36), crowns.Take(3), partial: true),
            new RackMapSummary(1, new Rect(18, 0, 18, 36), crowns.Skip(3), partial: true)
        };
        var bounds = new Rect(0, 0, 36, 36);
        cache.Update(new Rect(0, 0, 600, 600), RackTabletView.Fit(bounds), bounds, maps, maps, 0, 1);
        var target = Field<RenderTexture>(cache, "image");
        var frame = Field<Rect>(cache, "frame");
        int Pixel(float metres) => Mathf.RoundToInt((metres - frame.x) / frame.width * target.width);
        foreach (var tree in crowns)
        {
            var patch = Read(target, Pixel(tree.Point.x) - 48, Pixel(tree.Point.y) - 48, 96);
            Assert.That(patch.Count(c => c.a > .99f && c.g > c.r && c.g > c.b), Is.GreaterThan(350), tree.Species);
        }
        Assert.That(Read(target, Pixel(18), Pixel(30))[0].a, Is.GreaterThan(.9f), "rack at 18 m");
        Assert.That(Read(target, Pixel(23), Pixel(30))[0].a, Is.Zero, "no invented floor in a partial rack");
    }

    [Test]
    public void CacheKeepsSmallPansAndRefreshesDetailMarksLostTargetsAndReplacementStands()
    {
        using var cache = new RackOverhead();
        var area = new Rect(0, 0, 800, 800);
        var bounds = new Rect(0, 0, 40, 40);
        var crown = new RackCrown("A", "sitka-spruce", "", bounds.center, 2, visualForm: "Wolf");
        var maps = new[] { new RackMapSummary(0, bounds, new[] { crown }) };
        bool Update(float zoom, float x = 20) =>
            cache.Update(area, new RackTabletView(zoom, new Vector2(x, 20)), bounds, maps, maps, 0, 1);
        Update(1);
        var image = Field<RenderTexture>(cache, "image");
        var shadows = Field<RenderTexture>(cache, "shadows");
        var assets = Field<StandMapAssets>(cache, "assets");
        var part = assets.Get("sitka-spruce", "Wolf").Parts[0];
        var texture = part.material.GetTexture("_Bump");
        Assert.That(texture, Is.Not.Null);
        // A sentinel pixel distinguishes an actual GPU redraw from moving the UI quad.
        void Clear()
        {
            var old = RenderTexture.active;
            RenderTexture.active = image;
            GL.Clear(true, true, Color.magenta);
            RenderTexture.active = old;
        }
        Color Centre() => Read(image, image.width / 2, image.height / 2)[0];
        Clear();
        Update(5);
        Assert.That(Centre().b, Is.LessThan(.95f), "sharper zoom");
        Clear();
        Update(5, 21);
        Assert.That(Centre().b, Is.GreaterThan(.99f), "within cached ground");
        Assert.That(Update(5, 21), Is.False);
        long start = System.GC.GetAllocatedBytesForCurrentThread();
        for (int i = 0; i < 50; i++) Update(5, 21);
        long allocated = System.GC.GetAllocatedBytesForCurrentThread() - start;
        Assert.That(allocated, Is.Zero, "stationary map cache");
        Update(5, 34);
        Assert.That(Centre().b, Is.LessThan(.95f), "outside cached ground");
        Update(5);
        var before = Read(image, 960, 960, 128);
        maps = new[] { maps[0].WithMark("A", "PendingFell") };
        Update(5);
        var marked = Read(image, 960, 960, 128);
        Assert.That(marked.Average(c => c.r), Is.GreaterThan(before.Average(c => c.r)));
        Assert.That(marked.Average(c => c.b), Is.LessThan(before.Average(c => c.b)));
        Assert.That(Field<StandMapAssets>(cache, "assets"), Is.SameAs(assets));
        image.Release();
        Assert.That(Update(5) && image.IsCreated(), Is.True);
        Assert.That(Centre().g, Is.GreaterThan(.01f));
        shadows.Release();
        Assert.That(Update(5) && shadows.IsCreated(), Is.True);
        maps = new[] { new RackMapSummary(0, bounds, new RackCrown[0], partial: true) };
        Update(5);
        Assert.That(Read(Field<RenderTexture>(cache, "image"), 1024, 1024)[0].a, Is.Zero);
        Assert.That(!image && !shadows && !part.mesh && !texture && !part.material, Is.True);
        var final = Field<RenderTexture>(cache, "image");
        cache.Dispose();
        Assert.That(!final, Is.True);
    }

    static RackMapSummary[] MixedStand() => new[] {
        new RackMapSummary(0, new Rect(0, 0, 20, 40), new[] {
            new RackCrown("A", "sitka-spruce", "", new Vector2(5, 10), 1),
            new RackCrown("B", "sessile-oak", "", new Vector2(12, 20), 1),
            new RackCrown("C", "beech", "", new Vector2(7, 32), 1)
        }),
        new RackMapSummary(1, new Rect(20, 0, 20, 40), new[] {
            new RackCrown("D", "beech", "", new Vector2(30, 20), 1)
        })
    };

    [UnityTest]
    public IEnumerator PreparedCrownsMatchTheSameCrownsLoadedOnDemand()
    {
        using var prepared = new StandMapAssets();
        using var direct = new StandMapAssets();
        string[] ids = { "sitka-spruce", "sessile-oak", "beech" };
        var steps = prepared.Prepare(ids.Concat(ids));
        while (steps.MoveNext()) yield return null;
        foreach (string id in ids)
        {
            var a = Field<Dictionary<string, Dictionary<string, StandMapAssets.Model>>>(prepared, "species")[id];
            direct.Get(id, a.Keys.First());
            var b = Field<Dictionary<string, Dictionary<string, StandMapAssets.Model>>>(direct, "species")[id];
            Assert.That(a.Keys, Is.EqualTo(b.Keys));
            foreach (string form in a.Keys)
            {
                Assert.That(a[form].Height, Is.EqualTo(b[form].Height));
                Assert.That(a[form].Profile, Is.EqualTo(b[form].Profile));
                Assert.That(a[form].Parts.Select(part => (part.crown, part.mesh.vertexCount, part.mesh.GetIndexCount(0), part.mesh.bounds)),
                    Is.EqualTo(b[form].Parts.Select(part => (part.crown, part.mesh.vertexCount, part.mesh.GetIndexCount(0), part.mesh.bounds))), id + " " + form);
                Assert.That(a[form].Parts.Select(part => part.material.GetTexture("_Albedo").width),
                    Is.EqualTo(b[form].Parts.Select(part => part.material.GetTexture("_Albedo").width)));
            }
        }
        // Everything asked for is already here.
        Assert.That(prepared.Prepare(ids).MoveNext(), Is.False);
    }

    [UnityTest]
    public IEnumerator TheEarlySitkaStartSharesItsCrownsWithTheRealRacks()
    {
        using var cache = new RackOverhead();
        var maps = MixedStand();
        IEnumerator early = cache.Begin(), real = null;
        // The racks arrive while the first species is still loading, and both go on side by side.
        for (bool a = true, b = true; a || b;)
        {
            a = a && early.MoveNext();
            real ??= cache.Prepare(maps, 0, true);
            b = b && real.MoveNext();
            yield return null;
        }
        var assets = Field<StandMapAssets>(cache, "assets");
        var species = Field<Dictionary<string, Dictionary<string, StandMapAssets.Model>>>(assets, "species");
        Assert.That(species.Keys, Is.EquivalentTo(new[] { "sitka-spruce", "sessile-oak", "beech" }));
        int models = species.Values.Sum(forms => forms.Values.Sum(model => model.Parts.Count));
        Assert.That(Field<List<Object>>(assets, "owned").Count(item => item is Mesh), Is.EqualTo(models + 1), "each crown once, and the ground");
        Assert.That(Field<RackMapSummary[]>(cache, "visible"), Is.EqualTo(maps), "the real racks are on the picture");
    }

    [UnityTest]
    public IEnumerator APreparedStandNeedsNoNewCrownsWhenAMapFirstOpens()
    {
        using var cache = new RackOverhead();
        var maps = MixedStand();
        var steps = cache.Prepare(maps, 0, true);
        while (steps.MoveNext()) yield return null;
        var image = Field<RenderTexture>(cache, "image");
        Assert.That(image && image.IsCreated(), Is.True, "first picture drawn");
        var assets = Field<StandMapAssets>(cache, "assets");
        int loaded = Field<List<Object>>(assets, "owned").Count;
        var trees = Field<List<(StandMapTree, MaterialPropertyBlock)>>(cache, "trees").ToArray();
        var bounds = new Rect(0, 0, 40, 40);
        // A map makes its own list of the same racks.
        cache.Update(new Rect(0, 0, 700, 700), RackTabletView.Fit(bounds), bounds, maps.ToArray(), maps, 0, 1);
        Assert.That(Field<List<Object>>(assets, "owned").Count, Is.EqualTo(loaded));
        Assert.That(Field<List<(StandMapTree, MaterialPropertyBlock)>>(cache, "trees").Select(tree => tree.Item1),
            Is.EqualTo(trees.Select(tree => tree.Item1)));
    }

    [UnityTest]
    public IEnumerator AnUnknownSpeciesDoesNotStopTheWalkFromOpening()
    {
        using var cache = new RackOverhead();
        var maps = new[] { new RackMapSummary(0, new Rect(0, 0, 20, 40),
            new[] { new RackCrown("A", "norway-spruce", "", new Vector2(5, 10), 1) }) };
        var steps = cache.Prepare(maps, 0, true);
        while (steps.MoveNext()) yield return null;
        Assert.That(Field<RenderTexture>(cache, "image"), Is.Null);
    }

    [Test]
    public void OnlyRacksOfThreeQuartersSitkaKeepTheNeedleFloor()
    {
        RackMapSummary Rack(int sitka, int beech) => new(0, new Rect(0, 0, 20, 40),
            Enumerable.Range(0, sitka + beech).Select(i => new RackCrown("T" + i, i < sitka ? "sitka-spruce" : "beech", "",
                new Vector2(i, i), 1)));
        Assert.That(RackOverhead.SitkaFloor(Rack(3, 1)), Is.True);
        Assert.That(RackOverhead.SitkaFloor(Rack(2, 1)), Is.False);
        Assert.That(RackOverhead.SitkaFloor(Rack(0, 0)), Is.False);
        using var assets = new StandMapAssets();
        Assert.That(assets.Floor.GetFloat("_Tile"), Is.EqualTo(4));
        Assert.That(assets.Floor.GetVector("_Tone"), Is.EqualTo(Vector4.one));
        Assert.That(assets.MixedFloor.GetFloat("_Tile"), Is.EqualTo(8));
        Assert.That(assets.Floor.GetVector("_Track").w, Is.Zero, "the Sitka rack keeps its own ruts");
        Assert.That(assets.MixedFloor.GetVector("_Track").w, Is.EqualTo(1));
        Assert.That(assets.MixedFloor.GetTexture("_Albedo"), Is.Not.SameAs(assets.Floor.GetTexture("_Albedo")));
    }

    [Test]
    public void CutoutNeedlesIgnoreReceivedShadowsWhileWoodAndSoilDarken()
    {
        using var commands = new UnityEngine.Rendering.CommandBuffer();
        var mat = new Material(Resources.Load<Shader>("StandOverhead"));
        var plane = new Mesh {
            vertices = new[] { Vector3.zero, Vector3.right, Vector3.right + Vector3.back, Vector3.back },
            normals = Enumerable.Repeat(Vector3.up, 4).ToArray(),
            colors = Enumerable.Repeat(Color.gray, 4).ToArray(), triangles = new[] { 0, 1, 2, 0, 2, 3 }
        };
        var target = RenderTexture.GetTemporary(32, 32, 24);
        try
        {
            mat.SetVector("_Stem", new Vector4(1, 0, 0, 0));
            mat.SetVector("_Tint", Vector4.one);
            mat.SetVector("_Strip", new Vector4(0, 0, 1, 1));
            mat.SetTexture("_Albedo", Texture2D.grayTexture);
            float Sample(bool shade, float threshold, int pass)
            {
                mat.SetFloat("_Threshold", threshold);
                mat.SetFloat("_Foliage", threshold > 0 ? 1 : 0);
                mat.SetTexture("_StandShadow", shade ? Texture2D.whiteTexture : Texture2D.blackTexture);
                commands.Clear();
                commands.SetGlobalVector("_StandBounds", new Vector4(0, 0, 1, 1));
                commands.SetGlobalVector("_StandFrame", new Vector4(0, 0, 1, 1));
                commands.SetRenderTarget(target);
                commands.ClearRenderTarget(true, true, Color.clear);
                commands.DrawMesh(plane, Matrix4x4.identity, mat, 0, pass);
                Graphics.ExecuteCommandBuffer(commands);
                return Read(target, 16, 16)[0].g;
            }
            float needles = Sample(false, .45f, 1);
            Assert.That(needles, Is.GreaterThan(.05f));
            Assert.That(Sample(true, .45f, 1), Is.EqualTo(needles).Within(.01f));
            Assert.That(Sample(true, 0, 1), Is.LessThan(Sample(false, 0, 1) - .05f));
            plane.vertices = new[] { Vector3.zero, Vector3.right, Vector3.one, Vector3.up };
            Assert.That(Sample(true, 0, 2), Is.LessThan(Sample(false, 0, 2) - .05f));
        }
        finally
        {
            RenderTexture.ReleaseTemporary(target);
            Object.DestroyImmediate(mat);
            Object.DestroyImmediate(plane);
        }
    }

    // Every character the two screens print, in both fonts.
    const string Printed = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;()'-/%+·—°’×–";

    [TestCase("Figtree-Medium")]
    [TestCase("Figtree-SemiBold")]
    [TestCase("Figtree-Bold")]
    [TestCase("Figtree-ExtraBold")]
    [TestCase("Newsreader-Medium")]
    [TestCase("Newsreader-SemiBold")]
    public void BothFontsLoadAndCoverEveryCharacter(string name)
    {
        var font = Resources.Load<Font>("TabletFonts/" + name);
        Assert.That(font, Is.Not.Null, name);
        FontEngine.InitializeFontEngine();
        Assert.That(FontEngine.LoadFontFace(font, 32), Is.EqualTo(FontEngineError.Success));
        try
        {
            foreach (char c in Printed)
                Assert.That(FontEngine.TryGetGlyphIndex(c, out uint glyph) && (glyph != 0 || c == ' '), Is.True, $"{name} lacks '{c}'");
            // The fonts have no arrows or triangles, so the screens draw those as shapes.
            Assert.That(FontEngine.TryGetGlyphIndex('▲', out uint none) && none != 0, Is.False);
        }
        finally
        {
            FontEngine.UnloadFontFace();
        }
    }

    [Test]
    public void TheLicencesSitBesideTheFonts()
    {
        foreach (string name in new[] { "OFL-Figtree", "OFL-Newsreader" })
        {
            var licence = Resources.Load<TextAsset>("TabletFonts/" + name);
            Assert.That(licence, Is.Not.Null, name);
            Assert.That(licence.text, Does.Contain("SIL OPEN FONT LICENSE Version 1.1"));
        }
    }
}
