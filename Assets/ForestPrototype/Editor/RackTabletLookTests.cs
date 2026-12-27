using System.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TextCore.LowLevel;
using UnityEngine.UIElements;

// The 2D look of the Field Tablet and Tree Inspector: badge icons by the 2D game's rules, the crown
// pictures and the two bundled fonts.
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

    [Test]
    public void TheSymbolKeyNamesEveryIconInUse()
    {
        var into = new VisualElement();
        string drawn = null;
        TabletCard.Symbols(into, new[] { StemIcon.Cavity, StemIcon.Straight, StemIcon.Unrecorded },
            new[] { HeightIcon.Shorter, HeightIcon.None, HeightIcon.Taller }, ref drawn);
        // Each icon in use once, in the key's fixed order, and no icon that is not in use.
        Assert.That(into.Query<Label>().ToList().Select(l => l.text),
            Is.EqualTo(new[] { "Straight", "Cavity", "Not recorded", "Taller", "Shorter" }));
        Assert.That(into.Query(className: "symbol-icon").ToList(), Has.Count.EqualTo(5), "an icon beside every name");
        TabletCard.Symbols(into, new[] { StemIcon.Sweep }, new[] { HeightIcon.Level }, ref drawn);
        Assert.That(into.Query<Label>().ToList().Select(l => l.text), Is.EqualTo(new[] { "Sweep", "Level" }), "redrawn for a new list");
        foreach (StemIcon stem in System.Enum.GetValues(typeof(StemIcon)))
            Assert.That(RackMapInk.Name(stem), Is.Not.Empty);
    }

    [TestCase("sitka-spruce")]
    [TestCase("sessile-oak")]
    [TestCase("beech")]
    [TestCase("scots-pine")]
    [TestCase("downy-birch")]
    [TestCase("common-alder")]
    public void EachSpeciesHasItsOwnCrownPictures(string species)
    {
        var seen = new System.Collections.Generic.HashSet<string>();
        for (int seed = 0; seed < 6; seed++)
        {
            string path = RackMapInk.CrownPath(species, seed);
            Assert.That(path, Is.EqualTo($"TabletCrowns/{species}-{seed % 3 + 1}"));
            var picture = RackMapInk.CrownPicture(species, seed);
            Assert.That(picture, Is.Not.Null, path);
            Assert.That(picture.name, Is.EqualTo($"{species}-{seed % 3 + 1}"));
            Assert.That(picture.mipmapCount, Is.GreaterThan(1), "mipmaps keep small crowns smooth");
            seen.Add(path);
        }
        Assert.That(seen, Has.Count.EqualTo(3));
    }

    [TestCase("norway-maple")]
    [TestCase("")]
    [TestCase(null)]
    public void AnUnknownSpeciesFallsBackToAPlainCrown(string species)
    {
        Assert.That(RackMapInk.CrownPath(species, 7), Is.Null);
        Assert.That(RackMapInk.CrownPicture(species, 7), Is.Null);
        var painter = new Painter2D();
        Assert.DoesNotThrow(() => RackMapInk.PlainCrown(painter, new Vector2(20, 20), 9));
        painter.Dispose();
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
