using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.TestTools;
using UnityEngine.UIElements;
using Bridge = RackSessionTests.Bridge;
using MouseButton = UnityEngine.InputSystem.LowLevel.MouseButton;
using Object = UnityEngine.Object;

// The first walk of Scenario 1: one guided Crop Tree with a rival, one guided Habitat Tree, two Crop Trees of the
// player's own with the Lens, and back to the Woodland Map.
public sealed class RackFirstWalkTests
{
    [TestCase("0.1.0", "v0.1")]
    [TestCase("12.34.56", "v12.34")]
    [TestCase("1.2", "v1.2")]
    [TestCase("UNSTAMPED DEVELOPMENT BUILD", "")]
    public void PlayerVersionShowsOnlyMajorAndMinor(string version, string label) =>
        Assert.That(StandaloneSessionMenu.ShortVersion(version), Is.EqualTo(label));

    [Test]
    public void NativeAndWalkTitlesUseTheBrowserOpeningTheWoodlandIn3DPicture()
    {
        var title = Resources.Load<Texture2D>("CcfOpeningTitle");
        Assert.That(title, Is.Not.Null);
        Assert.That((title.width, title.height), Is.EqualTo((2560, 1440)));
        var path = UnityEditor.AssetDatabase.GetAssetPath(title);
        var splash = UnityEditor.PlayerSettings.SplashScreen.background;
        Assert.That(UnityEditor.PlayerSettings.SplashScreen.overlayOpacity, Is.Zero);
        Assert.That(UnityEditor.PlayerSettings.SplashScreen.blurBackgroundImage, Is.False);
        Assert.That(UnityEditor.AssetDatabase.GetAssetPath(splash), Is.EqualTo(path));
        // Chromium capture of “Opening the woodland in 3D…” without the quote or progress bar.
        using var sha = System.Security.Cryptography.SHA256.Create();
        var digest = sha.ComputeHash(System.IO.File.ReadAllBytes(path));
        Assert.That(BitConverter.ToString(digest).Replace("-", "").ToLowerInvariant(),
            Is.EqualTo("bfef31f47d57f46e7f593b8ed70f447409dc60f077c3df150ae55a568d4c0ddc"));
    }

    [Test]
    public void FirstHudWaitsForItsStateAndStillReportsAPartialRack()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        hud.Show(true);
        var layer = root.Q(className: "rack-hud");
        Assert.That(layer.style.visibility.value, Is.EqualTo(Visibility.Hidden));
        var display = new RackDisplay();
        var map = new RackMapSummary(0, new Rect(0, 0, 20, 40), Array.Empty<RackCrown>(), partial: true);
        hud.Render(new RackHudState(0, 1, 2, false, false, false, false, false, false,
            null, null, null, null, null, null, null, null, null, RackPage.Hidden, default, default,
            Vector2.zero, Vector2.up, display, new[] { map }, RackStep.Free, false, null, null, null, 0, default));
        Assert.That(layer.style.visibility.value, Is.EqualTo(Visibility.Visible));
        var warning = root.Q<Label>("journal-loading");
        Assert.That(warning.text, Is.EqualTo("Marks unavailable · Rack not fully loaded"));
        Assert.That(warning.style.display.value, Is.EqualTo(DisplayStyle.Flex));
        hud.Render(RackGuidePanelTests.State(RackStep.Free, display, teaching: false, marking: false));
        Assert.That(warning.style.display.value, Is.EqualTo(DisplayStyle.None));
        Assert.That(root.Q("journal-money").style.display.value, Is.EqualTo(DisplayStyle.None));
        hud.Show(false);
        Assert.That(layer.style.display.value, Is.EqualTo(DisplayStyle.None));
    }

    // Left edge of the loading label and the track below it, including a 16:10 crop.
    [TestCase(1920, 1080, 378.24f, 830.4f, 556.8f, 7.68f)]
    [TestCase(1280, 720, 252.16f, 553.6f, 371.2f, 5.12f)]
    [TestCase(1440, 900, 235.2f, 692f, 464f, 6.4f)]
    public void OpeningBarStaysWithTheTitlePicture(int width, int height, float left, float top, float span, float thickness)
    {
        Rect bar = StandaloneSessionMenu.OpeningBar(new Vector2(width, height));
        Assert.That(bar.x, Is.EqualTo(left).Within(.01f));
        Assert.That(bar.y, Is.EqualTo(top).Within(.01f));
        Assert.That(bar.width, Is.EqualTo(span).Within(.01f));
        Assert.That(bar.height, Is.EqualTo(thickness).Within(.01f));
    }

    const string Starter = "MA-A-0099", Rival = "MA-A-0093", Second = "MA-A-0096", Kept = "MA-A-0122";

    // A small rack with a stand-in for the engine's suggestions. Own choices are P and Q, with rivals p1, p2, q1 and q2.
    sealed class Rack
    {
        public readonly Dictionary<string, string> Marks = new();
        public readonly HashSet<string> Crop = new() { Starter, "P", "Q", "near" }, Habitat = new() { Kept, Second }, Short = new();
        public readonly Dictionary<string, IReadOnlyList<string>> Ranked = new() {
            [Starter] = new[] { Rival, Second, "MA-A-0095", "low" }, ["P"] = new[] { "p1", "p2" }, ["Q"] = new[] { "q1", "q2" },
            ["low"] = new[] { Rival }, [Kept] = new[] { "p2" }, ["near"] = new[] { Rival }
        };
        public RackFirstWalk Guide = new();
        public string Active;
        readonly string[] order;
        public bool Late;
        public Rack(params string[] ids) => order = ids.Length > 0 ? ids :
            new[] { "near", Rival, "MA-A-0095", Second, Starter, "low", Kept, "P", "p1", "p2", "Q", "q1", "q2" };

        public string Mark(string id) => Marks.TryGetValue(id, out var mark) ? mark : "";

        public RackFirstReport Now()
        {
            var trees = order.Select(id => new RackFirstTree(id, Mark(id), !Short.Contains(id), Crop.Contains(id) && Mark(id) == "",
                Habitat.Contains(id) && Mark(id) == "", id != "low")).ToList();
            var ranked = Late ? new Dictionary<string, IReadOnlyList<string>>() :
                Ranked.Where(p => Mark(p.Key) == "CropTree").ToDictionary(p => p.Key, p => p.Value);
            return Guide.Follow(trees, ranked, Active);
        }

        public RackFirstReport Do(string id, string mark)
        {
            Marks[id] = mark;
            if (mark == "CropTree") Active = id;
            return Now();
        }

        // Closed and opened again: only the marks are left.
        public RackFirstReport Reopened()
        {
            Guide = new RackFirstWalk();
            Active = null;
            return Now();
        }
    }

    static string Name(string id) => "Rack 1 · Tree " + id;
    static RackGuide Panel(RackFirstReport report, string spray = null) =>
        RackCoach.Build(report.Step, new RackCounts(1, 1, 1), new RackCounts(1, 1, 1), null, false, Name, _ => "", default, spray, report);

    [Test]
    public void OneCropTreeThenOneHabitatTreeThenTwoOfTheirOwnThenBack()
    {
        var rack = new Rack();
        var now = rack.Now();
        Assert.That((now.Step, now.Part, now.Spotlight), Is.EqualTo((RackStep.FirstInspect, 1, Starter)));
        rack.Guide.Inspect(Starter);
        Assert.That(rack.Now().Step, Is.EqualTo(RackStep.FirstCrop));
        now = rack.Do(Starter, "CropTree");
        Assert.That(now.Step, Is.EqualTo(RackStep.FirstRival));
        Assert.That(now.Spotlight, Is.Null, "no prescribed rival");
        Assert.That(Panel(now).How, Does.Contain("Crop Lens").And.Contain("X"));
        now = rack.Do(Second, "PendingFell");
        Assert.That((now.Step, now.Spotlight), Is.EqualTo((RackStep.HabitatInspect, Kept)));
        rack.Guide.Inspect(Kept);
        Assert.That(rack.Now().Step, Is.EqualTo(RackStep.HabitatMark));
        now = rack.Do(Kept, "HabitatTree");
        Assert.That((now.Step, now.Own), Is.EqualTo((RackStep.OwnCrop, 0)));
        now = rack.Do("P", "CropTree");
        Assert.That((now.Step, now.Own), Is.EqualTo((RackStep.OwnCrop, 1)));
        now = rack.Do("Q", "CropTree");
        Assert.That((now.Step, now.Own, now.Complete), Is.EqualTo((RackStep.Review, 2, true)));
        Assert.That(Panel(now).How, Does.Contain(RackCoach.ReturnHow));
    }

    // The player chooses these alone: nothing may point at or name a tree, whatever the engine suggests.
    [Test]
    public void TheirOwnChoicesAreNeverPointedOut()
    {
        var rack = new Rack();
        foreach (var (id, mark) in new[] { (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "HabitatTree") }) rack.Do(id, mark);
        var now = rack.Now();
        Assert.That((now.Step, now.Spotlight), Is.EqualTo((RackStep.OwnCrop, (string)null)));
        Assert.That(Panel(now).Copy, Does.Not.Contain("Tree P").And.Not.Contain("Tree Q").And.Not.Contain("Tree near"));
        now = rack.Do("P", "CropTree");
        Assert.That((now.Step, now.Spotlight), Is.EqualTo((RackStep.OwnCrop, (string)null)));
    }

    [Test]
    public void EachClosedWalkOpensAgainWhereItsMarksAre()
    {
        var rack = new Rack();
        var path = new[] {
            (Starter, "CropTree", RackStep.FirstRival), (Rival, "PendingFell", RackStep.HabitatInspect), (Kept, "HabitatTree", RackStep.OwnCrop),
            ("P", "CropTree", RackStep.OwnCrop), ("p1", "PendingFell", RackStep.OwnCrop), ("Q", "CropTree", RackStep.Review), ("q2", "PendingFell", RackStep.Review)
        };
        Assert.That(rack.Reopened().Step, Is.EqualTo(RackStep.FirstInspect));
        foreach (var (id, mark, step) in path)
        {
            Assert.That(rack.Do(id, mark).Step, Is.EqualTo(step), id);
            Assert.That(rack.Reopened().Step, Is.EqualTo(step), id + ", opened again");
        }
        // And back again as the marks are cleared.
        foreach (var (id, step) in new[] { ("q2", RackStep.Review), ("Q", RackStep.OwnCrop), ("p1", RackStep.OwnCrop), ("P", RackStep.OwnCrop),
            (Kept, RackStep.HabitatInspect), (Rival, RackStep.FirstRival), (Starter, RackStep.FirstInspect) })
            Assert.That(rack.Do(id, "").Step, Is.EqualTo(step), id + " cleared");
    }

    [Test]
    public void AnotherFirstCropTreeIsTakenUp()
    {
        var rack = new Rack();
        var now = rack.Do("P", "CropTree");
        Assert.That((now.Step, now.Crop, now.Guided, now.Unsuggested, now.Spotlight), Is.EqualTo((RackStep.FirstRival, "P", false, false, (string)null)), "marked before this walk opened, nothing is known against it");
        rack = new Rack();
        rack.Now();
        now = rack.Do("P", "CropTree");
        Assert.That(now.Unsuggested, Is.False);
        Assert.That(Panel(now).Copy, Does.Contain("one rival"));
        now = rack.Do("p1", "PendingFell");
        Assert.That((now.Step, now.Own), Is.EqualTo((RackStep.HabitatInspect, 0)), "it stands for the first one, not for a choice of step 3");
        // A tree the engine never suggested is allowed, and the panel says so.
        rack = new Rack();
        rack.Now();
        now = rack.Do("low", "CropTree");
        Assert.That(now.Unsuggested, Is.True);
        Assert.That(Panel(now).Copy, Does.Contain("optional"));
    }

    [Test]
    public void HabitatFirstAndTheWrongPaintBothHaveAWayOn()
    {
        var rack = new Rack();
        Assert.That(rack.Do(Kept, "HabitatTree").Step, Is.EqualTo(RackStep.FirstInspect));
        rack.Do(Starter, "CropTree");
        Assert.That(rack.Do(Rival, "PendingFell").Step, Is.EqualTo(RackStep.OwnCrop), "the Habitat Tree already counts");

        rack = new Rack();
        var now = rack.Do(Starter, "PendingFell");
        Assert.That((now.Step, now.Spotlight, now.WrongMark), Is.EqualTo((RackStep.FirstCrop, Starter, "PendingFell")));
        Assert.That(Panel(now).Warning, Does.Contain("R1-" + Starter + " is marked to fell").And.Contain("right-click"));
        Assert.That(Panel(now).How, Does.Contain("Right-click"));
        rack.Do(Starter, "");
        rack.Do(Starter, "CropTree");
        rack.Do(Rival, "PendingFell");
        now = rack.Do(Kept, "PendingFell");
        Assert.That((now.Step, now.WrongMark), Is.EqualTo((RackStep.HabitatMark, "PendingFell")));

        // A valid earlier choice counts even if the starter tree is still available.
        rack.Do(Kept, "");
        now = rack.Do(Second, "HabitatTree");
        Assert.That(now.HabitatKept, Is.True);
        Assert.That(now.Spotlight, Is.Null);
    }

    [Test]
    public void ACropTreeWithNoRivalToMarkSaysHowToGoOn()
    {
        var rack = new Rack { Late = true };
        Assert.That(rack.Do(Starter, "CropTree").Awaiting, Is.True);
        Assert.That(Panel(rack.Now()).Copy, Does.Contain("still ranking"));
        rack.Late = false;
        foreach (string id in rack.Ranked[Starter]) rack.Marks[id] = "HabitatTree";
        var now = rack.Now();
        Assert.That((now.Step, now.NoRival, now.Spotlight), Is.EqualTo((RackStep.FirstRival, true, (string)null)));
        Assert.That(Panel(now).How, Does.Not.Contain("Right-click"));
        Assert.That(Panel(now).Copy, Does.Contain("Keep this tree"));
    }

    // Any marks in any order: there is always a step, it always follows from the marks, and it is only ever the last
    // one with three Crop Trees, a linked release and habitat protection.
    [Test]
    public void NoOrderOfMarksIsADeadEnd()
    {
        var random = new System.Random(20261225);
        var ids = new[] { Starter, Rival, Second, Kept, "MA-A-0095", "low", "P", "p1", "p2", "Q", "q1", "q2", "near" };
        var kinds = new[] { "", "CropTree", "HabitatTree", "PendingFell" };
        var asked = new[] { (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "HabitatTree"), ("P", "CropTree"), ("p1", "PendingFell"), ("Q", "CropTree"), ("q1", "PendingFell") };
        int finished = 0;
        for (int walk = 0; walk < 60; walk++)
        {
            var rack = new Rack();
            for (int i = 0; i < 60; i++)
            {
                if (random.Next(4) == 0) rack.Guide.Inspect(ids[random.Next(ids.Length)]);
                // Every other mark is one the guide asks for, so that some of these walks also reach the end.
                var (id, kind) = i % 2 == 0 ? asked[random.Next(asked.Length)] : (ids[random.Next(ids.Length)], kinds[random.Next(4)]);
                var now = rack.Do(id, kind);
                int released = ids.Count(c => rack.Mark(c) == "CropTree" && rack.Ranked.TryGetValue(c, out var r) && r.Any(id => rack.Mark(id) == "PendingFell"));
                Assert.That(now.Complete, Is.EqualTo(released > 0 && ids.Count(c => rack.Mark(c) == "CropTree") >= 3 && ids.Any(c => rack.Mark(c) == "HabitatTree")));
                if (now.Complete) finished++;
                var panel = Panel(now);
                Assert.That(panel.Title, Is.Not.Empty);
                Assert.That(panel.How, Is.Not.Empty);
                if (now.Spotlight != null) Assert.That(rack.Mark(now.Spotlight), Is.EqualTo("").Or.EqualTo("PendingFell"));
                var again = new Rack { Active = rack.Active };
                foreach (var pair in rack.Marks) again.Marks[pair.Key] = pair.Value;
                Assert.That(again.Now().Part, Is.EqualTo(now.Part), "the marks alone decide the part");
            }
        }
        Assert.That(finished, Is.GreaterThan(5), "the end was reached too");
    }

    [Test]
    public void AnotherStandUsesTheEnginesFirstFreeSuggestionAndStaysWithIt()
    {
        var rack = new Rack("x1", "x2", "x3", "x4", "h1", "h2");
        rack.Crop.UnionWith(new[] { "x2", "x3" });
        rack.Habitat.UnionWith(new[] { "h1", "h2" });
        rack.Ranked["x2"] = new[] { "x1", "x4" };
        var now = rack.Now();
        Assert.That((now.Starter, now.HabitatTree, now.Spotlight), Is.EqualTo(("x2", "h1", "x2")));
        Assert.That(now.Spotlight, Is.EqualTo("x2"));
        rack.Crop.Remove("x2");
        Assert.That(rack.Now().Starter, Is.EqualTo("x2"), "the marker does not jump to another tree");
        now = rack.Do("x2", "CropTree");
        Assert.That(now.Spotlight, Is.Null);
        rack.Do("x1", "PendingFell");
        Assert.That(rack.Do("h2", "HabitatTree").Step, Is.EqualTo(RackStep.OwnCrop), "any Habitat Tree will do on another stand");
    }

    [Test]
    public void WithoutAnySuggestionTheOrdinaryWordsAreUsed()
    {
        var rack = new Rack("x1", "x2", "x3");
        rack.Ranked["x1"] = new[] { "x2" };
        var now = rack.Now();
        Assert.That((now.Step, now.Spotlight, now.Starter), Is.EqualTo((RackStep.Crop, (string)null, (string)null)));
        Assert.That(Panel(now).Title, Is.EqualTo("Keep a Crop Tree"));
        rack.Do("x1", "CropTree");
        now = rack.Do("x2", "PendingFell");
        Assert.That((now.Step, now.Spotlight), Is.EqualTo((RackStep.Habitat, (string)null)));
        Assert.That(Panel(now).Title, Is.EqualTo("Keep a Habitat Tree"));
        Assert.That(Panel(now).How, Does.Contain("Press H for the white can. Left-click"));
        Assert.That(RackCoach.FirstGuide(now, id => id, "HabitatTree").How,
            Does.Contain("Your can is ready. Left-click").And.Not.Contain("Press H"));
        Assert.That(new RackFirstWalk().Follow(Array.Empty<RackFirstTree>(), null).Step, Is.EqualTo(RackStep.Crop), "nor does an empty rack stop the walk");
    }

    [Test]
    public void IntroductionExplainsTheThreeKindsOfTreeAndKeepsTheStartingDirections()
    {
        var opening = RackCoach.Introduction("R1-99");
        Assert.That(opening.Title, Is.EqualTo("Welcome to the 3D view"));
        Assert.That(opening.Copy, Is.EqualTo(
            "Here you're going to learn how to identify Crop Trees and their competitors (a Crop Tree is one you keep to grow high quality timber) " +
            "as well as Habitat Trees which support biodiversity. Once identified you will mark the trees using the system developed by ProSilva."));
        Assert.That(opening.How, Is.EqualTo("Press Enter to start. Find R1-99 at the gold marker. Walk with WASD and look around with the mouse."));
    }

    [Test]
    public void BothWalksDistinguishFirstThinningFromMaturity()
    {
        var own = Panel(new RackFirstReport { Step = RackStep.OwnCrop });
        Assert.That(own.Copy, Does.Contain("5–7 m at first thinning").And.Contain("10–12 m at maturity"));
        Assert.That(own.How, Is.EqualTo("Press F for Crop Lens. Use E to inspect. Press C for the blue can. Left-click to keep it. " +
            "Use X only if a rival needs removing. Scrolling the middle mouse button cycles through paint canisters."));
        Assert.That(own.Why, Is.EqualTo("Amber rings are suggestions. You can choose another tree."));
    }

    [Test]
    public void TheInspectorExplainsOnlyWhatTheEngineSent()
    {
        var first = new RackFirstReport { Step = RackStep.FirstCrop, Starter = Starter, HabitatTree = Kept };
        string note = RackCoach.InspectNote(first, Starter, "Straight bole", "ClassA", "Dominant");
        Assert.That(note, Does.Contain("trunk is straight").And.Contain("Class A").And.Contain("Dominant").And.Not.Contain("Overlapping rings"));
        note = RackCoach.InspectNote(first, Starter, "Coarse branching", null, null);
        Assert.That(note, Does.Not.Contain("straight").And.Not.Contain("Class A").And.Not.Contain("Dominant"));
        Assert.That(RackCoach.InspectNote(first, Rival, "Straight bole", "ClassA", "Dominant"), Is.Null);
        first.Step = RackStep.HabitatMark;
        Assert.That(RackCoach.InspectNote(first, Kept, "Coarse branching", "ClassC", "CoDominant"),
            Does.Contain("wildlife").And.Contain("does not need releasing here"));
    }

    [TestCase(RackStep.FirstInspect)]
    [TestCase(RackStep.FirstRival)]
    [TestCase(RackStep.HabitatMark)]
    [TestCase(RackStep.OwnCrop)]
    [TestCase(RackStep.FollowUp)]
    public void LensTogglesOnDemandEvenDuringTheWorkedExample(object value)
    {
        var step = (RackStep)value;
        var display = new RackDisplay();
        Assert.That(display.Lens(step), Is.EqualTo(RackLens.Off));
        Assert.That(display.CycleLens(step), Is.True);
        Assert.That(display.Lens(step), Is.EqualTo(RackLens.On));
        display.Toggle();
        Assert.That(display.CycleLens(step), Is.True);
        display.Toggle();
        Assert.That(display.Lens(step), Is.EqualTo(RackLens.Habitat));
        display.CycleLens(step);
        Assert.That(display.Lens(step), Is.EqualTo(RackLens.Off));
    }

    [Test]
    public void HabitatSpotlightUsesTheWhiteMarkColour()
    {
        Assert.That(RackRings.Colour(RingKind.HabitatFocus), Is.EqualTo(RackRings.Colour(RingKind.Habitat)));
    }

    static RackCandidates Reading(string crops, string cropTrees = "", string marked = "")
    {
        HashSet<string> Set(string ids) => new(ids.Split(' ', StringSplitOptions.RemoveEmptyEntries));
        return new RackCandidates(Set(crops), new HashSet<string>(), Set(cropTrees), Set(marked));
    }

    [Test]
    public void TreesWithdrawnAfterACropTreeAreDimmedAndComeBackWithIt()
    {
        var spacing = new RackSpacing();
        spacing.Read(Reading("A b c d"));
        Assert.That(spacing.Dimmed, Is.Empty);
        spacing.Read(Reading("d e", "A"));
        Assert.That(spacing.Dimmed, Is.EquivalentTo(new[] { "b", "c" }), "not A itself, which is marked");
        spacing.Read(Reading("d e", "A", "c"));
        Assert.That(spacing.Dimmed, Does.Contain("b"));
        // Withdrawn for another reason, with no new Crop Tree: not about spacing, so it is not dimmed.
        spacing.Read(Reading("d", "A"));
        Assert.That(spacing.Dimmed, Does.Not.Contain("e"));
        spacing.Read(Reading("A b c d"));
        Assert.That(spacing.Dimmed, Is.Empty, "the mark is cleared and the engine suggests them again");
    }

    [Test]
    public void ADimmedTreeOutlivesOneOfTwoCropTrees()
    {
        var spacing = new RackSpacing();
        spacing.Read(Reading("A b C d"));
        spacing.Read(Reading("C d", "A"));
        spacing.Read(Reading("d", "A C"));
        spacing.Read(Reading("d", "C"));
        Assert.That(spacing.Dimmed, Is.EquivalentTo(new[] { "b" }), "the engine still withholds it beside the other one");
        spacing.Read(Reading("d", ""));
        Assert.That(spacing.Dimmed, Is.Empty);
    }

    [Test]
    public void ALaterWalkOfTheSameWoodlandRemembersThem()
    {
        var spacing = new RackSpacing();
        spacing.Read(Reading("A b C d"));
        spacing.Read(Reading("C d", "A"));
        string kept = spacing.Encode("one");
        var later = RackSpacing.Decode("one", kept, _ => true);
        // C was marked on the Woodland Map in between, which took d away as well.
        later.Read(Reading("", "A C"));
        Assert.That(later.Dimmed, Is.EquivalentTo(new[] { "b", "d" }));
        foreach (var (identity, text) in new[] { ("two", kept), ("one", ""), ("one", "{"), ("one", "{\"identity\":\"one\"}"), (null, kept) })
        {
            var none = RackSpacing.Decode(identity, text, _ => true);
            none.Read(Reading("", "A C"));
            Assert.That(none.Dimmed, Is.Empty, "without a record nothing is guessed");
        }
        var gone = RackSpacing.Decode("one", kept, id => id != "b");
        gone.Read(Reading("d", "A C"));
        Assert.That(gone.Dimmed, Is.Empty, "a tree that no longer stands");
    }

    [TestCase(0, 1, 0, .5f, false)]
    [TestCase(1, 1, 45, .875f, false)]
    [TestCase(-1, 0, -90, 0, true)]
    [TestCase(1, -1, 135, 1, true)]
    [TestCase(0, -1, 180, 1, true)]
    public void CompassTurnAgreesWithTheNorthUpMap(float x, float z, float degrees, float position, bool edge)
    {
        var point = new Vector2(x, z).normalized * 14.7f;
        var cue = new RackCue("R1-99", Starter, point, Vector2.zero, Vector2.up);
        Assert.That(cue.Turn, Is.EqualTo(degrees).Within(.01));
        Assert.That(cue.Fraction, Is.EqualTo(position).Within(.001));
        Assert.That(cue.AtEdge, Is.EqualTo(edge));
        Assert.That(cue.Metres, Is.EqualTo("15 m"));
        var facing = new RackCue("R1-99", Starter, point, point * .8f, point);
        Assert.That(facing.Turn, Is.EqualTo(0).Within(.01));
        Assert.That(facing.Metres, Is.EqualTo("3 m"));
    }

    // Keep the historical test name. Hidden now suppresses only the world marker.
    [Test]
    public void OneCompassForThePinAndTheLessonAndNoneWithHudHidden() => Run(Woodland(), walk =>
    {
        walk.Stand.DismissIntroduction();
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        walk.Display.Waypoint.Set(0, new RackCrown(Rival, "sitka-spruce", null, Places[Rival], 1));
        hud.Render(walk.Frame());
        Assert.That(root.Query(className: "walk-compass").ToList().Count, Is.EqualTo(1));
        Assert.That(root.Q<Label>(className: "compass-name").text, Is.EqualTo("R1-93"));
        walk.Display.CycleHud();
        walk.Display.CycleHud();
        walk.Display.Waypoint.Clear();
        hud.Render(walk.Frame());
        Assert.That(root.Q<Label>(className: "compass-name").text, Is.EqualTo("R1-99"));
        var marker = GameObject.Find("Tutorial base rings").transform.Find("Waypoint");
        Assert.That(marker.GetComponent<MeshRenderer>().enabled, Is.False);
        return Task.CompletedTask;
    });

    [Test]
    public void OneCompassForThePinAndTheLessonInEveryHudMode()
    {
        var lesson = new RackCue("R1-99", Starter, Vector2.up, Vector2.zero, Vector2.up);
        var pin = new RackCue("R1-93", Rival, Vector2.left, Vector2.zero, Vector2.up);
        Assert.That(RackCue.Choose(lesson, default).Tree, Is.EqualTo("R1-99"));
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var display = new RackDisplay();
        foreach (FootHud mode in Enum.GetValues(typeof(FootHud)))
        {
            Assert.That(display.Hud, Is.EqualTo(mode));
            hud.Render(RackGuidePanelTests.State(RackStep.FirstInspect, display, cue: RackCue.Choose(lesson, pin)));
            Assert.That(root.Q<Label>(className: "compass-name").text, Is.EqualTo("R1-93"));
            display.CycleHud();
        }
        Assert.That(root.Q(className: "tree-cue"), Is.Null);
    }

    [Test]
    public void HiddenHudTurnsOffTheWorldMarkerButKeepsTheCompassTarget() => Run(Woodland(), walk =>
    {
        walk.Stand.DismissIntroduction();
        foreach (var mode in new[] { FootHud.FieldFrame, FootHud.MinimalSight, FootHud.Hidden, FootHud.FieldFrame })
        {
            Assert.That(walk.Display.Hud, Is.EqualTo(mode));
            Assert.That(walk.Frame().Cue.Id, Is.EqualTo(Starter));
            var marker = GameObject.Find("Tutorial base rings").transform.Find("Waypoint");
            Assert.That(marker.GetComponent<MeshRenderer>().enabled, Is.EqualTo(mode != FootHud.Hidden));
            walk.Display.CycleHud();
        }
        return Task.CompletedTask;
    });

    [TestCase("s1-pocket", 0, "E")]
    [TestCase("s1-follow-up", 4, "Esc")]
    public void InspectionButtonNamesTheKeyThatClosesTheCard(string objective, int year, string key)
    {
        var bridge = Woodland(objective);
        bridge.Data["stand"]["year"] = bridge.Data["fence"]["source"]["ecologicalYear"] = year;
        Run(bridge, walk =>
        {
            walk.Stand.DismissIntroduction();
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            string CloseKey()
            {
                hud.Render(walk.Frame());
                return root.Q<Button>(className: "inspection-close").Q<Label>(className: "keycap").text;
            }
            walk.Stand.ClickedCrop(Starter);
            Assert.That(CloseKey(), Is.EqualTo("Esc"));
            if (year == 0) walk.Stand.InspectAimed(Starter);
            Assert.That(CloseKey(), Is.EqualTo(key));
            if (year == 0) walk.Stand.InspectAimed(Starter);
            else Assert.That(walk.Stand.Escape(walk.Display), Is.True);
            Assert.That(walk.Stand.Inspecting, Is.False);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void InspectionOffersEscWhileAimingAtAnotherTrunk() => Run(Woodland(), walk =>
    {
        walk.Stand.DismissIntroduction();
        walk.Frame();
        walk.Stand.InspectAimed(Starter);
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        hud.Render(walk.Frame());
        string CloseKey() => root.Q<Button>(className: "inspection-close").Q<Label>(className: "keycap").text;
        Assert.That(CloseKey(), Is.EqualTo("E"));

        // The free cursor in this fixture skips the raycast. Supply its result before the card follows the aim.
        const System.Reflection.BindingFlags flags = System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic;
        var trees = (System.Collections.IDictionary)typeof(RackStand).GetField("byId", flags).GetValue(walk.Stand);
        void Aim(string id) => typeof(RackStand).GetField("target", flags).SetValue(walk.Stand, trees[id]);
        Aim(Starter);
        var own = walk.Frame();
        Assert.That((own.InspectedId, own.Sighted), Is.EqualTo((Starter, Starter)));
        hud.Render(own);
        Assert.That(CloseKey(), Is.EqualTo("E"), "E closes the inspected trunk after the first inspection");

        Aim(Rival);
        var frame = walk.Frame();
        Assert.That((frame.InspectedId, frame.Sighted), Is.EqualTo((Starter, Rival)));
        hud.Render(frame);
        Assert.That(CloseKey(), Is.EqualTo("Esc"), "E would inspect the other trunk");
        walk.Stand.InspectAimed(Rival);
        Assert.That(walk.Frame().InspectedId, Is.EqualTo(Rival));

        // Dispatch the button callback directly because this fixture has no pointer or panel.
        hud.Render(walk.Frame());
        hud.Command += walk.Stand.Command;
        var close = root.Q<Button>(className: "inspection-close");
        typeof(Clickable).GetMethod("Invoke", flags).Invoke(close.clickable, new object[] { null });
        Assert.That(walk.Stand.Inspecting, Is.False, "Clicking Close must dismiss the record");
        return Task.CompletedTask;
    });

    [Test]
    public void ClickThenInspectCountsOnlyTheFirstEAndKeepsTheRecordOpen() => Run(Woodland(), walk =>
    {
        walk.Stand.DismissIntroduction();
        Assert.That(walk.Frame().Step, Is.EqualTo(RackStep.FirstInspect));
        walk.Stand.ClickedCrop(Rival);
        walk.Stand.InspectAimed(Rival);
        Assert.That(walk.Frame().Inspection, Is.Null, "a different tree still toggles");

        walk.Stand.ClickedCrop(Starter);
        var clicked = walk.Frame();
        Assert.That((clicked.Step, clicked.InspectedId), Is.EqualTo((RackStep.FirstInspect, Starter)));
        walk.Stand.InspectAimed(Starter);
        var inspected = walk.Frame();
        Assert.That((inspected.Step, inspected.InspectedId), Is.EqualTo((RackStep.FirstCrop, Starter)));
        walk.Stand.InspectAimed(Starter);
        Assert.That(walk.Frame().Inspection, Is.Null);
        walk.Stand.ClickedCrop(Starter);
        walk.Stand.InspectAimed(Starter);
        Assert.That(walk.Frame().Inspection, Is.Null, "after the inspection a click opens and E closes");
        return Task.CompletedTask;
    });

    // The Tree Inspector.

    [Test]
    public void ThePaintGoesOnWithTheInspectorOpenButNotUnderATabletOrMenu()
    {
        Assert.That(RackGestures.CanSpray(true, true, true, false), Is.True, "an open inspector is not asked about at all");
        Assert.That(RackGestures.CanSpray(true, true, true, false, tabletRaised: true), Is.False);
        Assert.That(RackGestures.CanSpray(true, true, true, menuKey: true), Is.False);
        Assert.That(RackGestures.CanSpray(true, false, true, false), Is.False, "a free cursor clicks buttons");
        Assert.That(RackGestures.CanSpray(true, true, false, false), Is.False, "the first frame back from the menu");
    }

    [Test]
    public void InspectorTracksSettledAimOrAClickOnlyWhileOpen() => Run(Woodland(), walk =>
    {
        walk.Stand.FollowInspection(Rival, true, .1f);
        Assert.That(walk.Frame().Inspection, Is.Null);
        walk.Stand.InspectAimed(Starter);
        walk.Stand.FollowInspection(Rival, false, .09f);
        walk.Stand.FollowInspection(null, false, .1f);
        Assert.That(walk.Frame().Inspection.Name, Does.Contain("Tree 99"));
        for (int i = 0; i < 3; i++) walk.Stand.FollowInspection(Rival, false, .08f);
        Assert.That(walk.Frame().Inspection.Name, Does.Contain("Tree 93"));
        walk.Stand.Command(RackCommand.Crop);
        walk.Stand.FollowInspection(Starter, true, .01f);
        Assert.That(walk.Frame().Inspection.Name, Does.Contain("Tree 99"));
        return Task.CompletedTask;
    });

    [Test]
    public void FocusReturnRecapturesOnlyMouseLook()
    {
        var display = new RackDisplay();
        Assert.That(RackKeys.MapKey(true, true), Is.False, "Alt+Tab belongs to the window manager");
        Assert.That(RackKeys.MapKey(true, false), Is.True);
        Assert.That(RackKeys.FreePointer(display, false, false), Is.True);
        Assert.That(RackKeys.FreePointer(display, true, false), Is.False);
        Assert.That(RackKeys.FreePointer(display, true, true), Is.True);
        display.Open(TabletPage.Map);
        Assert.That(RackKeys.FreePointer(display, true, false), Is.True);
        Assert.That(RackGestures.CanSpray(true, true, false, false), Is.False);
    }

    [TestCase(false)]
    [TestCase(true)]
    public void TabletAndTreeKeysLowerTheirOwnPagesWithoutAnotherTarget(bool expanded)
    {
        Run(Woodland(), walk =>
        {
            foreach (var page in new[] { TabletPage.Map, TabletPage.Plan, TabletPage.Tree })
            {
                walk.Display.Open(page);
                if (expanded) walk.Display.ToggleSize();
                Assert.That(walk.Stand.TabletKey(walk.Display, TabletPage.Map), Is.True);
                Assert.That(walk.Display.Raised || walk.Display.Expanded, Is.False);
            }
            walk.Stand.OpenTree(walk.Display, Starter);
            if (expanded) walk.Display.ToggleSize();
            Assert.That(walk.Stand.TabletKey(walk.Display, TabletPage.Tree), Is.True);
            Assert.That(walk.Display.Raised || walk.Display.Expanded || walk.Stand.Inspecting, Is.False);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void FirstLessonInspectsOnFootAndTabStillOpensTheMap()
    {
        Run(Woodland(), walk =>
        {
            walk.Stand.DismissIntroduction();
            Camera.main.transform.SetPositionAndRotation(new Vector3(5, 1.6f, 26), Quaternion.identity);
            Physics.SyncTransforms();
            Assert.That(walk.Stand.TabletKey(walk.Display, TabletPage.Tree), Is.True);
            Assert.That(walk.Frame().InspectedId, Is.EqualTo(Rival));
            Assert.That(walk.Display.Raised, Is.False);
            Assert.That(walk.Stand.TabletKey(walk.Display, TabletPage.Tree), Is.True);
            Assert.That(walk.Stand.Inspecting, Is.False);
            walk.Stand.TabletKey(walk.Display, TabletPage.Map);
            Assert.That(walk.Display.Raised, Is.True);
            Assert.That(walk.Display.Page, Is.EqualTo(TabletPage.Map));
            return Task.CompletedTask;
        });
    }

    [Test]
    public void TreeKeyOpensInfoAndMapTabReturnsToMapWithoutSpraying()
    {
        var bridge = Woodland();
        Run(bridge, walk =>
        {
            Assert.That(walk.Stand.OpenTree(walk.Display, null), Is.False);
            Assert.That(walk.Display.Raised, Is.False);
            Assert.That(walk.Stand.OpenTree(walk.Display, Starter), Is.True);
            Assert.That(walk.Frame().InspectedId, Is.EqualTo(Starter));
            Assert.That(walk.Display.Raised, Is.True);
            Assert.That(walk.Display.Page, Is.EqualTo(TabletPage.Tree));
            walk.Display.Open(TabletPage.Map);
            Assert.That(walk.Display.Page, Is.EqualTo(TabletPage.Map));
            Assert.That(walk.Display.Raised, Is.True);
            walk.Stand.Lower(walk.Display);
            Assert.That(walk.Display.Raised, Is.False);
            Assert.That(walk.Frame().Inspection, Is.Null);
            Assert.That(bridge.Proposals, Is.Empty);
            return Task.CompletedTask;
        });
    }

    [TestCase(true)]
    [TestCase(false)]
    public void ConfirmedCropRespectsAutoShowAndKeepsRingsOnTablet(bool automatic)
    {
        PlayerPrefs.DeleteKey(RackPreferences.AutoKey);
        Assert.That(RackPreferences.AutoShow, Is.True);
        if (!automatic) RackPreferences.Toggle(RackPreferences.AutoKey);
        Run(Woodland(), async walk =>
        {
            walk.Stand.DismissIntroduction();
            var state = await walk.Mark(Starter, "CropTree");
            Assert.That(state.Lens, Is.EqualTo(RackLens.Off));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.Empty);
            Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.Empty);
            Assert.That(walk.Ringed(RingKind.Competitor, rank: 1), Is.EqualTo(automatic ? new[] { Rival } : Array.Empty<string>()));
            Assert.That(state.Guide.How, Does.Contain("Press F for Crop Lens"));
            Assert.That(state.LensCrop, Is.EqualTo(automatic ? Starter : null));
            walk.Stand.CycleLens(walk.Display);
            walk.Stand.OpenTree(walk.Display, Starter);
            walk.Display.Open(TabletPage.Map);
            state = walk.Frame();
            Assert.That(state.LensCrop, Is.EqualTo(Starter));
            Assert.That(state.Ranks[Starter].Select(r => r.Id), Does.Contain(Rival));
            Assert.That(walk.Ringed(RingKind.Crop), Does.Contain(Starter));
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Lens, Is.EqualTo(RackLens.Habitat));
            Assert.That(walk.Ringed(RingKind.Crop), Is.Empty);
        });
    }

    [TestCase(0)]
    [TestCase(1)]
    [TestCase(2)]
    public void LateRanksJoinJustTheSprayedGroupWithoutChangingLens(int cycles)
    {
        PlayerPrefs.DeleteKey(RackPreferences.AutoKey);
        var bridge = Woodland();
        var reading = bridge.Hold("rack-snapshot", 2);
        Run(bridge, async walk =>
        {
            walk.Stand.DismissIntroduction();
            for (int i = 0; i < cycles; i++) walk.Stand.CycleLens(walk.Display);
            try
            {
                walk.Session.Propose(Starter, "CropTree");
                await RackSessionTests.WaitFor(() => !walk.Session.Sending);
                Assert.That(walk.Frame().Lens, Is.EqualTo((RackLens)cycles));
                Assert.That(walk.Ringed(RingKind.Competitor, rank: 1), Is.Empty);
            }
            finally { reading.TrySetResult(true); }
            await RackSessionTests.WaitFor(() => !walk.Session.ReadingOwed);
            Assert.That(walk.Frame().Lens, Is.EqualTo((RackLens)cycles));
            Assert.That(walk.Ringed(RingKind.Competitor, rank: 1), Is.EqualTo(new[] { Rival }));
            Assert.That(walk.Ringed(RingKind.CropCandidate).Any(), Is.EqualTo(cycles == 1));
        });
    }

    [Test]
    public void CornerMapOptInShowsOneOrTwoRacksAndHidesAgain()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        PlayerPrefs.DeleteKey(RackPreferences.MiniKey);
        Run(Woodland(), walk =>
        {
            var mini = root.Q(className: "corner-map");
            foreach (bool on in new[] { false, true, false })
            {
                hud.Render(walk.Frame());
                Assert.That(mini.style.display.value, Is.EqualTo(on ? DisplayStyle.Flex : DisplayStyle.None));
                if (on) Assert.That(RackTablet.VisibleMaps(walk.Frame().Summaries, 0, false).Length, Is.InRange(1, 2));
                RackPreferences.Toggle(RackPreferences.MiniKey);
            }
            return Task.CompletedTask;
        });
    }

    [TestCase(-1, .01f)]
    [TestCase(1, .03f)]
    [TestCase(-1, 1f / 6)]
    [TestCase(1, 1f / 6)]
    public void WheelWholeStepSwipeStopsAtCropEvenWhenFramesCombineEvents(int direction, float frame)
    {
        RackCanWheel wheel = default;
        string can = direction < 0 ? "HabitatTree" : "PendingFell";
        float now = 0;
        foreach (float amount in new[] { 1f, 1, 1, 3, 2, 1, .7f, .4f })
        {
            can = wheel.Scroll(can, direction * amount, now);
            Assert.That(can, Is.EqualTo("CropTree"));
            now += frame;
        }
        // A sparse final tick can arrive after an empty frame at 6 fps.
        Assert.That(wheel.Scroll(can, direction, now + frame), Is.EqualTo("CropTree"));
        Assert.That(wheel.Scroll(can, 0, now + 5), Is.EqualTo("CropTree"));
    }

    [Test]
    public void WheelCountsSeparateNotchesBothWaysAndDiscardsExcessMotion()
    {
        RackCanWheel wheel = default;
        string can = null;
        float now = 0;
        string Turn(float delta) => can = wheel.Scroll(can, delta, now += .4f);
        Assert.That(Turn(1), Is.EqualTo("CropTree"));
        Assert.That(Turn(1), Is.EqualTo("HabitatTree"));
        Assert.That(Turn(1), Is.EqualTo("PendingFell"));
        Assert.That(Turn(-1), Is.EqualTo("HabitatTree"));
        Assert.That(Turn(-1), Is.EqualTo("CropTree"));
        Assert.That(Turn(-8), Is.EqualTo("PendingFell"));
        Assert.That(Turn(.4f), Is.EqualTo("PendingFell"));
        Assert.That(Turn(.6f), Is.EqualTo("PendingFell"));
    }

    [Test]
    public void WheelFractionalSwipeAndTailMoveOnce()
    {
        RackCanWheel wheel = default;
        string can = null;
        float now = 0;
        string Turn(float delta) => can = wheel.Scroll(can, delta, now += .03f);
        Assert.That(Turn(.4f), Is.Null);
        Assert.That(Turn(.6f), Is.EqualTo("CropTree"));
        foreach (float tail in new[] { 1f, 4f, .8f, .4f, .2f, .1f, .1f })
            Assert.That(Turn(tail), Is.EqualTo("CropTree"));
        now += .4f;
        for (int i = 0; i < 50; i++) Turn(-.1f);
        Assert.That(can, Is.EqualTo("PendingFell"));
    }

    [Test]
    public void WheelReversesOnceWithoutBouncingBackOnOldTail()
    {
        RackCanWheel wheel = default;
        string can = wheel.Scroll("HabitatTree", -2, 0);
        Assert.That(can, Is.EqualTo("CropTree"));
        Assert.That(wheel.Scroll(can, .9f, .01f), Is.EqualTo("CropTree"));
        Assert.That(wheel.Scroll(can, -1, .02f), Is.EqualTo("CropTree"));
        Assert.That(wheel.Scroll(can, .2f, .04f), Is.EqualTo("CropTree"));
        can = wheel.Scroll(can, .8f, .08f);
        Assert.That(can, Is.EqualTo("HabitatTree"));
        Assert.That(wheel.Scroll(can, -1, .12f), Is.EqualTo("HabitatTree"));
        Assert.That(wheel.Scroll(can, -3, .23f), Is.EqualTo("HabitatTree"));
        Assert.That(wheel.Scroll(can, -1, .63f), Is.EqualTo("CropTree"));
    }

    [Test]
    public void WheelSustainedSlowMotionCanRepeatButCannotBankSteps()
    {
        RackCanWheel wheel = default;
        string can = "HabitatTree";
        for (int i = 0; i < 8; i++)
        {
            can = wheel.Scroll(can, -1, i * .2f);
            Assert.That(can, Is.EqualTo("CropTree"));
        }
        Assert.That(wheel.Scroll(can, 0, 1.61f), Is.EqualTo("CropTree"));
        Assert.That(wheel.Scroll(can, -.2f, 1.65f), Is.EqualTo("CropTree"));
        can = wheel.Scroll(can, -.8f, 1.85f);
        Assert.That(can, Is.EqualTo("PendingFell"));
        Assert.That(wheel.Scroll(can, 0, 5), Is.EqualTo("PendingFell"));
    }

    [Test]
    public void ResumedRivalGuideUsesTheCurrentLensAndNeverAsksToTurnOffCrop()
    {
        Run(Woodland("s1-pocket", (Starter, "CropTree")), walk =>
        {
            foreach (string hint in new[] { "Press F for Crop Lens", "Crop Lens is on", "Press F twice", "Press F for Crop Lens" })
            {
                var state = walk.Frame();
                Assert.That(state.Step, Is.EqualTo(RackStep.FirstRival));
                Assert.That(state.Guide.How, Does.Contain(hint));
                if (state.Lens == RackLens.On) Assert.That(state.Guide.How, Does.Not.Contain("Press F"));
                walk.Stand.CycleLens(walk.Display);
            }
            return Task.CompletedTask;
        });
    }

    [Test]
    public void TheKeybarNamesTheLensAndTheInspectorHasACloseButton()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var map = new RackMapSummary(0, Rect.MinMaxRect(0, 0, 20, 40), Array.Empty<RackCrown>());
        string Drawn(RackLens? lens, RackPage page, string spray, string note = null, string badge = null, RackStep step = RackStep.OwnCrop)
        {
            hud.Render(new RackHudState(0, 1, 2, true, true, false, false, true, false, null, null, null, null, badge, null, spray, null, null,
                page, default, default, default, Vector2.up, new RackDisplay(), new[] { map }, step, false, null, null,
                new RackInspection("A", "sitka-spruce", "", true, 20, 12, null, null, null, 2, false), 0, Vector3.zero,
                Panel(new RackFirstReport { Step = RackStep.OwnCrop }), lens: lens, inspectNote: note, eClosesInspection: true));
            return string.Join("\n", root.Query<Label>().ToList().Select(l => l.text));
        }
        Assert.That(Drawn(RackLens.On, RackPage.Hidden, null), Does.Contain("Cycle cans").And.Contain("Crop Lens").And.Not.Contain("Habitat Lens"));
        var badges = root.Query<Button>(className: "lens-button").ToList();
        Assert.That(badges.Select(b => b.Q<Label>(className: "keycap").text), Is.EqualTo(new[] { "F" }));
        Assert.That(badges.Select(b => b.Q<Label>(className: "lens-name").text), Is.EqualTo(new[] { "Crop Lens" }));
        Drawn(RackLens.Off, RackPage.Hidden, null);
        Assert.That(badges.All(b => !b.ClassListContains("lit")), Is.True);
        Drawn(null, RackPage.Hidden, null);
        Assert.That(badges.All(b => b.style.display.value == DisplayStyle.None), Is.True);
        Assert.That(Drawn(null, RackPage.Hidden, null), Does.Contain("FIRST THINNING"));
        Drawn(RackLens.Off, RackPage.Inspect, "CropTree", "Why");
        var inspector = root.Q(className: "inspector");
        Assert.That(inspector.Q(className: "inspection-portrait").style.backgroundImage.value.texture,
            Is.SameAs(Resources.Load<Texture2D>("TreePortraits/sitka-spruce-woodland")));
        Assert.That(inspector.Q(className: "inspection-paint"), Is.Null);
        var close = root.Query<Button>(className: "inspection-close").ToList().Single();
        Assert.That(close.Q<Label>(className: "keycap").text, Is.EqualTo("E"));
        Assert.That(close.Q<Label>(className: "prompt-text").text, Is.EqualTo("Close"));
    }

    // A planted walk, from the bridge to the rings on the floor. The stand-in for the engine withdraws
    // the suggestions round a Crop Tree, as the real one does.
    static readonly Dictionary<string, Vector2> Places = new() {
        [Starter] = new(5, 32), [Rival] = new(5, 29), [Second] = new(8, 32), ["n1"] = new(5, 35), [Kept] = new(16, 37),
        ["P"] = new(16, 26), ["p1"] = new(16, 23), ["p2"] = new(18, 28), ["Q"] = new(5, 8), ["q1"] = new(5, 5), ["q2"] = new(8, 8), ["n2"] = new(4, 11)
    };
    static readonly string[] Suggested = { Starter, "n1", "P", "Q", "n2" };

    static Bridge Woodland(string id = "s1-pocket", params (string Tree, string Mark)[] marks)
    {
        var bridge = new Bridge { Live = true, Ranking = new JObject() };
        bridge.Data["trees"] = new JArray(Places.Select(p => JObject.FromObject(new {
            treeId = p.Key, areaId = "MA-A", rackIndex = 0, inBuffer = false, speciesId = "sitka-spruce", sitkaVisualForm = "CropInterior",
            xM = p.Value.x, yM = 0, zM = p.Value.y, heightM = 17, dbhCm = 20, crownRadiusM = 1.5f, isLiving = true,
            cropTree = false, habitatTree = false, pendingFell = false, approvedFell = false,
            form = new { defectNote = p.Key == Kept ? "Coarse branching" : "Straight bole", timberQualityClass = "ClassA", crownVigor = "Dominant" }
        })));
        bridge.Data["stand"]["year"] = 0;
        bridge.Data["rack"]["areaId"] = "MA-A";
        bridge.Data["plantedSaplings"] = new JArray();
        bridge.Data["stumps"] = new JArray();
        // The Woodland Map's own targets are met long before the walk's steps are done.
        bridge.Data["objective"] = JObject.Parse($"{{id:'{id}',targets:{{CropTree:1,HabitatTree:1,PendingFell:1}},completeAt:{{CropTree:1,HabitatTree:1,PendingFell:1}}}}");
        foreach (var (crop, rivals) in new[] { (Starter, new[] { Rival, Second }), ("P", new[] { "p1", "p2" }), ("Q", new[] { "q1", "q2" }) })
            bridge.Ranking[crop] = new JArray(rivals.Select((r, i) => JObject.FromObject(new { treeId = r, rank = i + 1 })));
        bridge.Suggest = () =>
        {
            var crops = Places.Keys.Where(t => bridge.MarkOf(t) == "CropTree").ToList();
            foreach (var tree in bridge.Data["trees"])
            {
                string t = (string)tree["treeId"];
                bool free = bridge.MarkOf(t) == "";
                tree["candidate"] = JObject.FromObject(new {
                    crop = free && Suggested.Contains(t) && crops.All(c => Vector2.Distance(Places[c], Places[t]) > 5.5f), habitat = free && t is Kept or Second });
            }
            int Of(string mark) => Places.Keys.Count(t => bridge.MarkOf(t) == mark);
            bridge.Data["progress"] = JObject.FromObject(new { CropTree = Of("CropTree"), HabitatTree = Of("HabitatTree"), PendingFell = Of("PendingFell"),
                complete = Of("CropTree") >= 1 && Of("HabitatTree") >= 1 && Of("PendingFell") >= 1 });
        };
        bridge.Suggest();
        foreach (var (tree, mark) in marks) bridge.Apply(tree, mark);
        return bridge;
    }

    sealed class Walk
    {
        public RackSession Session;
        public RackStand Stand;
        public readonly RackDisplay Display = new();
        readonly RackStandTests.Screen screen = new();

        public async Task<RackHudState> Mark(string id, string mark)
        {
            Session.Propose(id, mark);
            await RackSessionTests.WaitFor(() => !Session.Sending && !Session.ReadingOwed);
            return Frame();
        }

        public RackHudState Frame()
        {
            // The marks can open a new step, and that step's trees join the rings on the frame after.
            Stand.UpdateHud(screen, true, Display);
            Stand.UpdateHud(screen, true, Display);
            return screen.State;
        }

        public string[] Ringed(RingKind kind, bool faint = false, int rank = 0, float apart = 0)
        {
            var rings = GameObject.Find("Tutorial base rings");
            if (!rings.GetComponent<MeshRenderer>().enabled) return Array.Empty<string>();
            var mesh = rings.GetComponent<MeshFilter>().sharedMesh;
            var points = mesh.vertices;
            var colours = mesh.colors;
            var tint = RackStand.RingTint(kind, rank, kind is RingKind.Crop or RingKind.Habitat or RingKind.Pending);
            if (kind == RingKind.Competitor) tint.a *= .79f;
            if (faint) tint.a *= RackRingPlan.SpacedDim;
            var ink = RackStand.VertexColour(tint, QualitySettings.activeColorSpace);
            float radius = 1.5f + apart + (kind is RingKind.Focus or RingKind.HabitatFocus ? RackRingPlan.FocusApart : 0);
            return Places.Where(place => points.Where((p, i) => Mathf.Abs(Vector2.Distance(new Vector2(p.x, p.z), place.Value) - radius) < .01f &&
                ((Vector4)(colours[i] - ink)).magnitude < .02f).Count() > 40).Select(p => p.Key).ToArray();
        }
    }

    HashSet<GameObject> before;
    readonly List<string> errors = new();
    string kept, half;
    int automatic, minimap;

    static void RestoreSetting(string key, int value)
    {
        if (value == -1) PlayerPrefs.DeleteKey(key);
        else PlayerPrefs.SetInt(key, value);
    }

    void Note(string text, string trace, LogType type)
    {
        if (type != LogType.Log && type != LogType.Warning && !text.StartsWith("Destroy may not be called from edit mode") &&
            !text.StartsWith("Instantiating material due to calling renderer.material")) errors.Add(text);
    }

    [SetUp] public void Open()
    {
        before = new HashSet<GameObject>(Object.FindObjectsByType<GameObject>(FindObjectsInactive.Include));
        errors.Clear();
        automatic = PlayerPrefs.GetInt(RackPreferences.AutoKey, -1);
        minimap = PlayerPrefs.GetInt(RackPreferences.MiniKey, -1);
        PlayerPrefs.SetInt(RackPreferences.AutoKey, 0);
        PlayerPrefs.SetInt(RackPreferences.MiniKey, 0);
        kept = PlayerPrefs.GetString(RackSpacing.Key, "");
        half = PlayerPrefs.GetString(RackHalfMemory.Key, "");
        PlayerPrefs.DeleteKey(RackSpacing.Key);
        PlayerPrefs.DeleteKey(RackHalfMemory.Key);
        Application.logMessageReceived += Note;
    }

    [TearDown] public void Close()
    {
        Application.logMessageReceived -= Note;
        RestoreSetting(RackPreferences.AutoKey, automatic);
        RestoreSetting(RackPreferences.MiniKey, minimap);
        PlayerPrefs.SetString(RackSpacing.Key, kept);
        PlayerPrefs.SetString(RackHalfMemory.Key, half);
        Clear();
        Assert.That(errors, Is.Empty);
    }

    void Clear()
    {
        // The can hangs from the scene's own camera and may be hidden, so look there too: a later test would find it.
        foreach (var made in Object.FindObjectsByType<GameObject>(FindObjectsInactive.Include))
            if (made && !before.Contains(made) && (!made.transform.parent || before.Contains(made.transform.parent.gameObject))) Object.DestroyImmediate(made);
    }

    void Run(Bridge bridge, Func<Walk, Task> play, string stage = "pocket", bool problem = false)
    {
        LogAssert.ignoreFailingMessages = true;     // Note decides which errors matter.
        Clear();
        var walk = new Walk();
        if (!Camera.main) new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        // The test eye is separate from the walker. Start each launch inside the registered rack.
        Camera.main.transform.position = new Vector3(8, 2, 28);
        var player = new GameObject("Walker", typeof(CharacterController), typeof(ForestPlayer)).GetComponent<ForestPlayer>();
        var art = new GameObject("Art", typeof(ForestTreeSpawner)).GetComponent<ForestTreeSpawner>();
        RackSessionTests.Run(bridge, session => play(walk), stage, plant: session =>
        {
            walk.Session = session;
            walk.Stand = new RackStand(session, art, Array.Empty<ResourceRequest>());
            return snapshot => walk.Stand.PlantRack(player, snapshot);
        }, problem: problem, here: true, rack: (int)bridge.Data["rack"]["index"]);
    }

    [Test]
    public void JournalShowsLateFiguresWithoutWaitingForAnotherWalkChange()
    {
        var bridge = Woodland();
        bridge.MapReply = RackSessionTests.MapReply(bridge);
        var held = bridge.Hold("rack-map-summary", 1);
        Run(bridge, async walk =>
        {
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            var first = walk.Frame();
            hud.Render(first);
            var budget = root.Q("journal-money");
            var wood = root.Q("journal-logs");
            Assert.That(budget.style.display.value, Is.EqualTo(DisplayStyle.None));
            Assert.That(wood.style.display.value, Is.EqualTo(DisplayStyle.None));
            held.SetResult(true);
            await RackSessionTests.WaitFor(() => walk.Session.Journal != null);
            var next = walk.Frame();
            Assert.That(next.CurrentMap, Is.SameAs(first.CurrentMap));
            hud.Render(next);
            Assert.That(budget.style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(wood.style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(root.Q<Label>("journal-wood").text, Is.EqualTo("1"));
            Assert.That(root.Q<Label>("journal-cash").text, Is.EqualTo("€11,991.00"));
            Assert.That(root.Q<Label>("journal-hours").text, Is.EqualTo("39.8 h"));
        });
    }

    [Test]
    public void JournalDoesNotInventProgressWhenTheSnapshotOmitsIt()
    {
        var bridge = Woodland("s1-pocket", (Kept, "HabitatTree"));
        bridge.Data.Remove("progress");
        Run(bridge, async walk =>
        {
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            var state = walk.Frame();
            Assert.That(state.Marking, Is.True);
            Assert.That(state.HasProgress, Is.False);
            hud.Render(state);
            Assert.That(root.Q("journal-kept").style.display.value, Is.EqualTo(DisplayStyle.None));
            Assert.That(root.Q("journal-marks").style.display.value, Is.EqualTo(DisplayStyle.None));
            bridge.Suggest = () => bridge.Data["progress"] =
                JObject.Parse("{CropTree:1,HabitatTree:0,PendingFell:0,complete:false}");
            hud.Render(await walk.Mark(Starter, "CropTree"));
            Assert.That(root.Q("journal-kept").style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(root.Q<Label>("journal-habitat").text, Is.EqualTo("1"));
            Assert.That(root.Q("journal-marks").style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(root.Q<Label>("count-CropTree").text, Is.EqualTo("1 Crop"));
        });
    }

    [Test]
    public void JournalFollowsTheWalkIntoAnotherRackWithoutSubtractingItsMarks()
    {
        var bridge = TwoRacks();
        // The extra beech has no trunk in the walk, only a map crown.
        bridge.Data["rackSummaries"] = JArray.Parse(@"[{index:1,complete:true,
            bounds:{minXM:20,minZM:0,maxXM:40,maxZM:40},trees:[
            {treeId:'Far',xM:30,zM:32,speciesId:'sitka-spruce',isLiving:true,habitatTree:true},
            {treeId:'Other',xM:33,zM:34,speciesId:'beech',isLiving:true}]}]");
        bridge.Data["trees"].Last["habitatTree"] = true;
        bridge.MapReply = RackSessionTests.MapReply(bridge);
        Run(bridge, async walk =>
        {
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            string Text(string name) => root.Q<Label>("journal-" + name).text;
            void Check(string rack, string mix, string habitat, string wood)
            {
                hud.Render(walk.Frame());
                Assert.That(new[] { Text("year"), Text("rack"), Text("mix"), Text("habitat"), Text("wood"),
                    Text("cash"), Text("hours"), root.Q<Label>("count-HabitatTree").text },
                    Is.EqualTo(new[] { "Year 4", rack, mix, habitat, wood, "€11,991.00", "39.8 h", "1 Habitat" }));
            }
            await walk.Mark(Kept, "HabitatTree");
            Check("Rack 1", "100% Sitka", "0", "1");
            Camera.main.transform.position = new Vector3(30, 2, 20);
            Check("Rack 2", "50% Beech · 50% Sitka", "1", "18.5 m³/ha");
            Camera.main.transform.position = new Vector3(8, 2, 28);
            Check("Rack 1", "100% Sitka", "0", "1");
            Assert.That(bridge.Count("rack-map-summary"), Is.EqualTo(1));
        }, "");
    }

    [Test]
    public void JournalSeparatesRetainedTreesFromNetMarksAcrossClearConversionUndoAndRefusal()
    {
        var bridge = Woodland("s1-pocket", (Kept, "HabitatTree"), ("P", "CropTree"));
        // LiveProgress counts only resulting marks that differ from entry, even past the target.
        var start = Places.Keys.ToDictionary(id => id, bridge.MarkOf);
        bridge.Suggest = () =>
        {
            int Added(string mark) => start.Count(p => p.Value != mark && bridge.MarkOf(p.Key) == mark);
            bridge.Data["progress"] = JObject.FromObject(new { CropTree = Added("CropTree"), HabitatTree = Added("HabitatTree"),
                PendingFell = Added("PendingFell"), complete = false });
        };
        bridge.Suggest();
        Run(bridge, async walk =>
        {
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            void Check(int kept, int crop, int habitat, int fell)
            {
                var state = walk.Frame();
                hud.Render(state);
                Assert.That(state.Draft.Crop, Is.EqualTo(1 + crop), "tablet retains earlier marks");
                Assert.That(root.Q<Label>("journal-habitat").text, Is.EqualTo(kept.ToString()));
                Assert.That(root.Q("journal-marks").style.display.value, Is.EqualTo(
                    crop + habitat + fell > 0 ? DisplayStyle.Flex : DisplayStyle.None));
                Assert.That(new[] { "CropTree", "HabitatTree", "PendingFell" }.Select(k => root.Q<Label>("count-" + k).text),
                    Is.EqualTo(new[] { $"{crop} Crop", $"{habitat} Habitat", $"{fell} Fell" }));
            }
            async Task Undo()
            {
                walk.Session.Undo();
                await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            }
            Check(1, 0, 0, 0);
            await walk.Mark(Kept, "");
            Check(0, 0, 0, 0);
            await Undo();
            Check(1, 0, 0, 0);
            await walk.Mark(Kept, "CropTree");
            Check(0, 1, 0, 0);
            await Undo();
            Check(1, 0, 0, 0);
            await walk.Mark(Second, "HabitatTree");
            Check(1, 0, 1, 0);
            bridge.RefuseTree = Rival;
            await walk.Mark(Rival, "PendingFell");
            Check(1, 0, 1, 0);
            bridge.RefuseTree = null;
            await walk.Mark(Rival, "PendingFell");
            Check(1, 0, 1, 1);
            await walk.Mark(Second, "CropTree");
            Check(1, 1, 0, 1);
            await Undo();
            Check(1, 0, 1, 1);
        });
    }

    static Bridge TwoRacks()
    {
        var bridge = Woodland("s1-follow-up");
        var data = bridge.Data;
        data["stand"]["year"] = data["fence"]["source"]["ecologicalYear"] = 4;
        data["regeneration"] = JObject.Parse("{gridCellM:2.5,cells:[{column:0,row:0,centreXM:1.25,centreZM:1.25,light:0.1}]}");
        var tree = (JObject)data["trees"][0].DeepClone();
        tree["treeId"] = "Far";
        tree["areaId"] = "MA-B";
        tree["rackIndex"] = 1;
        tree["inBuffer"] = true;
        tree["xM"] = 30;
        tree["candidate"] = null;
        ((JArray)data["trees"]).Add(tree);
        var other = (JObject)data.DeepClone();
        other["rack"] = JObject.Parse("{index:1,areaId:'MA-B',bounds:{minXM:20,minZM:0,maxXM:40,maxZM:40}}");
        other["objective"] = null;
        other["observeOnly"] = true;
        other["trees"] = new JArray(tree.DeepClone());
        other["trees"][0]["inBuffer"] = false;
        other["trees"][0]["candidate"] = JObject.Parse("{crop:true,habitat:true}");
        other["regeneration"] = JObject.Parse("{gridCellM:2.5,cells:[{column:10,row:3,centreXM:26.25,centreZM:8.75,light:0.9," +
            "bands:[{speciesId:'sitka-spruce',heightM:0.8,originYear:1,establishYear:1,abundance:0.1,represented:true}]}]}");
        bridge.Neighbour = _ => other;
        return bridge;
    }

    static Bridge WiderWoodland(int count, int width)
    {
        var bridge = TwoRacks();
        var data = bridge.Data;
        int edge = (count - 1) * width;
        data["stand"]["rackCount"] = count;
        data["stand"]["bounds"]["maxXM"] = width * count;
        data["rack"]["bounds"]["maxXM"] = width;
        foreach (var corner in data["rack"]["polygon"])
            if ((int)corner["xM"] > 0) corner["xM"] = width;
        foreach (var tree in data["trees"])
        {
            if ((string)tree["treeId"] != "Far") { tree["xM"] = (float)tree["xM"] * width / 20; continue; }
            tree["rackIndex"] = count - 1;
            tree["xM"] = edge + 3;
            tree["areaId"] = "Area" + (count - 1);
        }
        bridge.ByRack = index =>
        {
            var other = (JObject)bridge.Neighbour(1).DeepClone();
            other["rack"] = JObject.FromObject(new { index, areaId = "Area" + index,
                bounds = new { minXM = index * width, maxXM = (index + 1) * width, minZM = 0, maxZM = 40 } });
            if (index != count - 1) other["trees"] = new JArray();
            else
            {
                other["trees"][0]["rackIndex"] = index;
                other["trees"][0]["xM"] = edge + 3;
            }
            var cell = other["regeneration"]["cells"][0];
            cell["column"] = index * width * 2 / 5;
            cell["centreXM"] = index * width + 1.25;
            return other;
        };
        return bridge;
    }

    [TestCase(3, 20)]
    [TestCase(6, 15)]
    public void FarRackWithMarksOutsideTheWalkNeverReadsAsEmpty(int count, int width)
    {
        var bridge = WiderWoodland(count, width);
        int edge = (count - 1) * width;
        var buffered = bridge.Data["trees"].Single(t => (string)t["treeId"] == "Far");
        if (edge > width + 25) buffered.Remove();
        var read = bridge.ByRack;
        bridge.ByRack = index =>
        {
            var other = read(index);
            if (index != count - 1) return other;
            var trees = (JArray)other["trees"];
            var crop = trees[0].DeepClone();
            crop["treeId"] = "Distant crop";
            crop["xM"] = edge + width - 2;
            crop["cropTree"] = true;
            ((JArray)other["trees"]).Add(crop);
            return other;
        };
        Assert.That(RackSession.Mark(bridge.ByRack(count - 1)["trees"].Last), Is.EqualTo("CropTree"));
        Run(bridge, walk =>
        {
            Camera.main.transform.position = new Vector3(edge + 3, 2, 20);
            walk.Stand.CycleLens(walk.Display);
            var state = walk.Frame();
            Assert.That(state.Occupied, Is.EqualTo(count - 1));
            var root = new VisualElement();
            new RackWalkHud(root).Render(state);
            var tablet = new RackTablet();
            const System.Reflection.BindingFlags flags = System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic;
            string Read(string field) => ((Label)typeof(RackNotebook).GetField(field, flags).GetValue(tablet.Book)).text;
            walk.Display.Toggle();
            state = walk.Frame();
            tablet.Render(state);
            string wider = Read("coverage"), counts = Read("countsTitle");
            typeof(RackTablet).GetMethod("Frame", flags).Invoke(tablet, new object[] { TabletScope.Rack });
            tablet.Render(state);
            string coverage = Read("coverage");
            tablet.Book.Plan(state.Summaries, state.RackCount, default);
            string entries = Read("impact");
            string hud = string.Join(" ", root.Query<Label>().ToList().Select(l => l.text));
            Assert.That(new[] { coverage.Contains("not fully loaded"), wider.Contains("not fully loaded") && !wider.Contains("All racks"), counts.Contains("unavailable") && !counts.Contains("Crop 0"),
                entries.Contains("not fully loaded") && !entries.Contains("No marks"), hud.Contains("Marks unavailable"),
                state.Notice?.Contains("not fully loaded") == true }, Is.All.EqualTo(true),
                $"{coverage} / {wider} / {counts} / {entries} / {state.Notice} / {hud}");
            return Task.CompletedTask;
        }, "");
    }

    [TestCase(true, true, 12f, true)]
    [TestCase(false, false, 12f, true)]
    [TestCase(false, true, .5f, true)]
    [TestCase(false, true, 12f, false)]
    [TestCase(false, true, 12f, true)]
    public void PaintHintsMatchTheAimedAndInspectedTrunk(bool neighbour, bool living, float height, bool marking)
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var display = new RackDisplay();
        var tree = new RackInspection("A", "sitka-spruce", "", living, 20, height, null, null, null, 2, neighbour);
        bool inReach = !neighbour && living && height >= RackPaintMarks.MinimumMarkableStem;
        bool allowed = marking && inReach;
        for (int i = 0; i < 2; i++, display.CycleHud())
        {
            var state = new RackHudState(0, 1, 1, marking, false, false, false, inReach, false, "A", "Spruce", null, null,
                null, null, marking ? "CropTree" : null, null, null, RackPage.Inspect, default, default, default, Vector2.up,
                display, Array.Empty<RackMapSummary>(), RackStep.Free, false, null, null, tree, 0, Vector3.zero);
            hud.Render(state);
            string words = string.Join(" ", root.Query<Label>().ToList().Select(l => l.text));
            Assert.That(new[] { words.Contains("Blue can in hand"), words.Contains("Left-click  Spray"),
                words.Contains("Left Spray"), words.Contains("Right Clear"), RackWalkHud.InspectKeys(state) != null },
                Is.All.EqualTo(allowed), words);
        }
    }

    [TestCase(3, 20)]
    [TestCase(4, 10)]
    public void PartialRackHasItsOwnBannerMapSuggestionsAndFloor(int count, int width)
    {
        var bridge = WiderWoodland(count, width);
        int edge = (count - 1) * width;
        string floor = null;
        void Observe(string message, string trace, LogType type)
        {
            if (message.StartsWith("CCF_RACK_REGENERATION ")) floor = message;
        }
        Application.logMessageReceived += Observe;
        try
        {
            Run(bridge, walk =>
            {
                Camera.main.transform.position = new Vector3(edge - 2, 2, 20);
                Assert.That(walk.Frame().Occupied, Is.EqualTo(count - 2));
                Camera.main.transform.position = new Vector3(edge + 2, 2, 20);
                walk.Stand.CycleLens(walk.Display);
                var state = walk.Frame();
                Assert.That(state.Occupied, Is.EqualTo(count - 1), floor);
                Assert.That(state.Summaries.Single(m => m.Rack == count - 1).Bounds, Is.EqualTo(new Rect(edge, 0, width, 40)));
                Assert.That(floor, Does.Contain($"cells={count}").And.Contain($"bands={count - 1}"));
                Assert.That(walk.Session.CandidatesFor(count - 1).Crop("Far"), Is.True);
                Assert.That(walk.Session.Propose("Far", "CropTree"), Is.False);
                return Task.CompletedTask;
            }, "");
        }
        finally { Application.logMessageReceived -= Observe; }
    }

    [Test]
    public void IrregularRackFollowsTheSlopingEdgeEvenWhereTheBoundsOverlap()
    {
        var bridge = TwoRacks();
        var home = bridge.Data["rack"];
        home["bounds"]["maxXM"] = 25;
        home["polygon"][1]["xM"] = 15;
        home["polygon"][2]["xM"] = 25;
        var other = bridge.Neighbour(1)["rack"];
        other["bounds"]["minXM"] = 15;
        other["polygon"] = JArray.Parse("[{xM:15,zM:0},{xM:40,zM:0},{xM:40,zM:40},{xM:25,zM:40}]");
        Run(bridge, walk =>
        {
            Camera.main.transform.position = new Vector3(19, 2, 4);
            var state = walk.Frame();
            Assert.That(state.Occupied, Is.EqualTo(1));
            Assert.That(state.Summaries[1].Bounds.xMin, Is.EqualTo(15));
            Assert.That(state.Summaries[1].Contains(new Vector2(21, 36)), Is.False);
            Camera.main.transform.position = new Vector3(19.9f, 2, 20);
            Assert.That(walk.Frame().Occupied, Is.EqualTo(1));
            Camera.main.transform.position = new Vector3(21, 2, 36);
            Assert.That(walk.Frame().Occupied, Is.Zero);
            return Task.CompletedTask;
        }, "");
    }

    [Test]
    public void NeighbouringGroundReachesTheRendererOnTheSameFence()
    {
        var bridge = TwoRacks();
        string floor = null;
        void Observe(string message, string trace, LogType type)
        {
            if (message.StartsWith("CCF_RACK_REGENERATION ")) floor = message;
        }
        Application.logMessageReceived += Observe;
        try
        {
            Run(bridge, walk =>
            {
                Assert.That(floor, Does.Contain("cells=2").And.Contain("bands=1").And.Not.Contain("seedlings=0"));
                Assert.That(walk.Session.Visit, Is.EqualTo(RackVisit.FollowUp));
                Assert.That(walk.Session.CanMark, Is.True);
                Assert.That(walk.Session.StartMarks.ContainsKey("Far"), Is.False);
                return Task.CompletedTask;
            }, "");
        }
        finally { Application.logMessageReceived -= Observe; }
    }

    [Test]
    public void CrossingReplacesBothSetsOfCandidateRingsWithoutMovingTheLease()
    {
        var bridge = TwoRacks();
        Run(bridge, walk =>
        {
            walk.Stand.CycleLens(walk.Display);
            walk.Frame();
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(Suggested));
            Camera.main.transform.position = new Vector3(26, 2, 20);
            var state = walk.Frame();
            Assert.That(state.Occupied, Is.EqualTo(1));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.Empty);
            var mesh = GameObject.Find("Tutorial base rings").GetComponent<MeshFilter>().sharedMesh;
            Assert.That(mesh.vertexCount, Is.GreaterThan(100));
            Assert.That(mesh.vertices.All(p => p.x > 20), Is.True);
            Assert.That(walk.Session.Rack, Is.Zero);
            Assert.That(walk.Session.Propose("Far", "CropTree"), Is.False);
            return Task.CompletedTask;
        }, "");
    }

    [TestCase("retry", 2, true)]
    [TestCase("wrong", 2, false)]
    [TestCase("missing", 1, false)]
    [TestCase("offline", 1, false)]
    public void ExtraReadingCannotTakeOverTheWalk(string mode, int reads, bool available)
    {
        var bridge = TwoRacks();
        var other = bridge.Neighbour(1);
        bridge.Neighbour = attempt =>
        {
            if (mode == "offline") return null;
            if (mode == "missing") return new JObject();
            other["fence"]["planStateRevision"] = mode == "retry" && attempt == 2 ? 1 : 2;
            return other;
        };
        Run(bridge, walk =>
        {
            Assert.That(bridge.ExtraReads, Is.EqualTo(reads));
            Assert.That(walk.Session.CandidatesFor(1).Crop("Far"), Is.EqualTo(available));
            Assert.That(walk.Session.CanMark, Is.True);
            Assert.That(walk.Session.Visit, Is.EqualTo(RackVisit.FollowUp));
            Assert.That(walk.Session.Progress.Crop, Is.Zero);
            Assert.That(walk.Session.Candidates.Crop(Starter), Is.True);
            return Task.CompletedTask;
        }, "");
    }

    [Test]
    public void UnavailableSuggestionsExplainBothLensesAndTheInspectorOffersNoPaint()
    {
        var bridge = TwoRacks();
        bridge.Neighbour = _ => null;
        Run(bridge, walk =>
        {
            Camera.main.transform.position = new Vector3(28, 2, 32);
            Assert.That(walk.Frame().Notice, Is.Null);
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Notice, Does.Contain("unavailable for Rack 2"));
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Notice, Does.Contain("unavailable for Rack 2"));
            walk.Stand.Look("Far");
            var state = walk.Frame();
            Assert.That(state.InspectNote, Does.Contain("Rack 1, where you started"));
            Assert.That(RackWalkHud.InspectKeys(state), Is.Null);
            Camera.main.transform.position = new Vector3(10, 2, 20);
            Assert.That(walk.Frame().Notice, Is.Null);
            return Task.CompletedTask;
        }, "");
    }

    [Test]
    public void ExtraReadingDropsStaleSuggestionsWhenAMarkChangesTheDraft()
    {
        var bridge = TwoRacks();
        bridge.Data["objective"] = null;
        bridge.Suggest = null;
        Run(bridge, async walk =>
        {
            Assert.That(walk.Session.CandidatesFor(1).Habitat("Far"), Is.True);
            await walk.Mark(Starter, "CropTree");
            Assert.That(walk.Session.CandidatesFor(1).Habitat("Far"), Is.False);
            Assert.That(bridge.ExtraReads, Is.EqualTo(3));
        }, "");
    }

    [Test]
    public void HabitatAndCropAreExclusiveAndIndependentOfTheCan()
    {
        Run(Woodland(), async walk =>
        {
            walk.Stand.Command(RackCommand.Habitat);
            Assert.That(walk.Frame().HabitatLens, Is.False);
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Lens, Is.EqualTo(RackLens.On));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(Suggested));
            Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.Empty);
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().HabitatLens, Is.True);
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.Empty);
            Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.EquivalentTo(new[] { Kept, Second }));
            await walk.Mark(Kept, "HabitatTree");
            Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.EquivalentTo(new[] { Second }));
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Lens, Is.EqualTo(RackLens.Off));
            Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.Empty);
        });
    }

    [Test]
    public void CandidateRingsSpanBothHalvesAndTrackUnansweredMarks()
    {
        var bridge = Woodland();
        bridge.RefuseTree = "Q";
        var reply = bridge.Hold("proposals", 1);
        Run(bridge, async walk =>
        {
            foreach (var can in new[] { RackCommand.Crop, RackCommand.Fell, RackCommand.Habitat })
            {
                walk.Stand.Command(can);
                Assert.That(walk.Frame().Lens, Is.EqualTo(RackLens.Off));
                Assert.That(walk.Ringed(RingKind.CropCandidate), Is.Empty);
                Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.Empty);
            }
            walk.Stand.CycleLens(walk.Display);
            walk.Frame();
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(Suggested));
            try
            {
                Assert.That(walk.Session.Propose("Q", "CropTree"), Is.True);
                walk.Frame();
                Assert.That(walk.Session.Sending, Is.True);
                Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(Suggested.Except(new[] { "Q" })));
            }
            finally { reply.TrySetResult(true); }
            await RackSessionTests.WaitFor(() => !walk.Session.Sending);
            walk.Frame();
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(Suggested));
            await walk.Mark("P", "CropTree");
            Assert.That(walk.Ringed(RingKind.CropCandidate), Does.Not.Contain("P"));
            walk.Session.Undo();
            await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            walk.Frame();
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(Suggested));
        });
    }

    [Test]
    public void RackBannerFollowsFeetAcrossTheBoundaryAndResetsOnRelaunch()
    {
        for (int launch = 0; launch < 2; launch++)
        {
            var bridge = Woodland("s1-follow-up", (Starter, "CropTree"));
            bridge.Data["fence"]["source"]["ecologicalYear"] = 4;
            bridge.Data["stand"]["year"] = 4;
            Run(bridge, walk =>
            {
                var root = new VisualElement();
                var hud = new RackWalkHud(root);
                void At(float x, int number)
                {
                    Camera.main.transform.position = new Vector3(x, 2, 20);
                    var state = walk.Frame();
                    hud.Render(state);
                    Assert.That(root.Q<Label>("journal-rack").text, Is.EqualTo($"Rack {number}"));
                    Assert.That(state.Occupied, Is.EqualTo(number - 1));
                    Assert.That(state.Step, Is.EqualTo(RackStep.FollowUp));
                    Assert.That(root.Q("walk-guide").style.display.value, Is.EqualTo(DisplayStyle.Flex));
                    Assert.That(walk.Session.Rack, Is.Zero, "walking cannot move the write lease");
                }
                At(12, 1);
                At(20.05f, 1);
                At(22, 2);
                At(19.95f, 2);
                At(18, 1);
                At(24, 2);
                return Task.CompletedTask;
            }, "");
        }
    }

    [Test]
    public void YearFourCardHasADirectWayBackEvenWithTheInspectorOpen()
    {
        var bridge = Woodland("s1-follow-up", (Starter, "CropTree"));
        bridge.Data["fence"]["source"]["ecologicalYear"] = 4;
        bridge.Data["stand"]["year"] = 4;
        Run(bridge, walk =>
        {
            walk.Stand.InspectAimed(Starter);
            var root = new VisualElement();
            new RackWalkHud(root).Render(walk.Frame());
            var card = root.Q("walk-guide");
            Assert.That(card.style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(string.Join(" ", card.Query<Label>().ToList().Select(l => l.text)), Does.Contain("Esc").And.Contain("Return to Stand Map").And.Not.Contain("F10"));
            return Task.CompletedTask;
        }, "");
    }

    [Test]
    public void TabletPicksTheNearestTrunkBeyondPaintReachAndReplacesTheOpenRecord()
    {
        Run(Woodland(), walk =>
        {
            var eye = Camera.main;
            eye.transform.SetPositionAndRotation(new Vector3(5, 1.6f, 22), Quaternion.identity);
            Physics.SyncTransforms();
            var pointer = eye.WorldToScreenPoint(new Vector3(5, 1.6f, 29));
            walk.Stand.OpenTree(walk.Display, Kept);
            Assert.That(walk.Stand.OpenTree(walk.Display, walk.Stand.TrunkUnder(pointer)), Is.True);
            Assert.That(walk.Display.Page, Is.EqualTo(TabletPage.Tree));
            Assert.That(walk.Display.TakeInspection(), Is.EqualTo(Rival));
            Assert.That(walk.Display.TakeInspection(), Is.Null);
            Assert.That(walk.Frame().InspectedId, Is.EqualTo(Rival));
            Assert.That(walk.Frame().Strokes, Is.Zero);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void RootRingKeepsDepthTestingAndStaysVisibleRightUpToTheTrunk()
    {
        Run(Woodland("s1-pocket", (Rival, "PendingFell")), walk =>
        {
            walk.Display.Waypoint.Set(0, new RackCrown(Rival, "sitka-spruce", "PendingFell", Places[Rival], 1.5f));
            walk.Stand.TogglePreview(walk.Display);
            foreach (float metres in new[] { 13f, 6f, 5.5f, 4.5f, 4f, 1.5f, .7f, 4.5f, 5.5f })
            {
                Camera.main.transform.position = new Vector3(5, 1.6f, 29 - metres);
                Assert.That(walk.Frame().Cue.Id, Is.EqualTo(Rival));
                var renderer = GameObject.Find("Waypoint").GetComponent<MeshRenderer>();
                var material = renderer.sharedMaterial;
                Assert.That(material.shader, Is.EqualTo(Resources.Load<Shader>("RackWaypoint")));
                Assert.That(material.GetInt("_ZTest"), Is.EqualTo((int)UnityEngine.Rendering.CompareFunction.LessEqual));
                Assert.That(renderer.enabled, Is.True);
                if (renderer.enabled)
                {
                    Assert.That(material.GetFloat("_Opacity"), Is.EqualTo(1f).Within(.001));
                    Assert.That(material.GetFloat("_Width"), Is.EqualTo(metres == 13 ? 3.2f : 2f).Within(.001));
                    Assert.That(renderer.bounds.center.x, Is.EqualTo(5).Within(.01));
                    Assert.That(renderer.bounds.center.z, Is.EqualTo(29).Within(.01));
                }
                walk.Display.Toggle();
            }
            return Task.CompletedTask;
        });
    }

    [Test]
    public void OnlyTheConfirmedTargetMarkRetiresThePin()
    {
        Run(Woodland(), async walk =>
        {
            var pin = walk.Display.Waypoint;
            pin.Set(0, new RackCrown(Kept, "sitka-spruce", "", Places[Kept], 1.5f));
            Assert.That((await walk.Mark(Starter, "CropTree")).Cue.Id, Is.EqualTo(Kept));
            var renderer = GameObject.Find("Waypoint").GetComponent<MeshRenderer>();
            await walk.Mark(Kept, "HabitatTree");
            Assert.That(pin.Id, Is.Null);
            Assert.That(renderer.enabled, Is.False);
        });
    }

    [Test]
    public void GroundDestinationFollowsReliefAndHasNoCollarOrNearFade()
    {
        var mesh = new Mesh();
        try
        {
            float Slope(float x, float z) => .15f * x - .2f * z;
            RackRings.RootRing(mesh, Vector2.zero, null, Slope, null);
            Assert.That(mesh.vertexCount, Is.GreaterThan(120));
            foreach (var p in mesh.vertices)
                Assert.That(p.y, Is.EqualTo(Slope(p.x, p.z) + RackRings.Lift).Within(.001));
            Assert.That(RackRings.WaypointWidth(9), Is.InRange(2.1f, 3.1f));
            RackRings.RootRing(mesh, Vector2.zero, .1f, Slope, null);
            Assert.That(mesh.vertices.Count(p => p.y > 1), Is.EqualTo(4));
        }
        finally { UnityEngine.Object.DestroyImmediate(mesh); }
    }

    [Test]
    public void GapOutlinesKeepEveryMarkedModelSolidEvenOnRefresh()
    {
        var bridge = Woodland();
        Run(bridge, async walk =>
        {
            Renderer[] Model(string id) => Object.FindObjectsByType<WoodlandSpruce>(FindObjectsInactive.Include)
                .Single(t => t.transform.parent && t.transform.parent.name == "Rack stem" &&
                    new Vector2(t.transform.position.x, t.transform.position.z) == Places[id]).GetComponentsInChildren<Renderer>(true);
            var rival = Model(Rival);
            var other = Model(Second);
            Assert.That(rival, Is.Not.Empty);
            walk.Stand.TogglePreview(walk.Display);
            Assert.That(walk.Frame().PreviewKey, Is.Null);
            await walk.Mark(Rival, "PendingFell");
            Assert.That(walk.Frame().PreviewKey, Does.Contain("off"));
            var original = rival.Select(r => (r.enabled, r.forceRenderingOff, r.shadowCastingMode)).ToArray();
            int sent = bridge.Proposals.Count;
            walk.Stand.TogglePreview(walk.Display);
            Assert.That(walk.Frame().PreviewKey, Does.Contain("on"));
            Assert.That(rival.Any(r => r.forceRenderingOff), Is.False);
            Assert.That(other.Any(r => r.forceRenderingOff), Is.False);
            Assert.That(walk.Ringed(RingKind.Pending), Does.Contain(Rival));
            Assert.That(bridge.Proposals.Count, Is.EqualTo(sent));
            await walk.Mark(Second, "PendingFell");
            Assert.That(other.Any(r => r.forceRenderingOff), Is.False);
            Assert.That(walk.Ringed(RingKind.Pending), Does.Contain(Second));
            await walk.Mark(Rival, "");
            Assert.That(walk.Ringed(RingKind.Pending), Does.Not.Contain(Rival));
            Assert.That(rival.Select(r => (r.enabled, r.forceRenderingOff, r.shadowCastingMode)), Is.EqualTo(original));
            Assert.That(walk.Stand.Previewing, Is.True);
            walk.Stand.TogglePreview(walk.Display);
            Assert.That(other.Any(r => r.forceRenderingOff), Is.False);
            walk.Display.Toggle();
            walk.Stand.TogglePreview(walk.Display);
            Assert.That(walk.Stand.Previewing, Is.False);
            walk.Display.Toggle();
            walk.Stand.TogglePreview(walk.Display);
            bridge.Apply(Second, "ClearMark");
            bridge.Apply("q2", "PendingFell");
            await walk.Mark("P", "CropTree"); // the stale revision forces a snapshot refresh
            Assert.That(walk.Stand.Previewing, Is.True);
            Assert.That(Model("q2").Any(r => r.forceRenderingOff), Is.False);
            await walk.Mark("q2", "");
            Assert.That(walk.Stand.Previewing, Is.False);
            Assert.That(other.Any(r => r.forceRenderingOff), Is.False);
        });
    }

    [TestCase(true, null, "Form not assessed")]
    [TestCase(false, "Straight bole", "Standing dead")]
    [TestCase(true, "Minor sweep", "Minor sweep")]
    [TestCase(true, "Forked stem", "Forked trunk")]
    [TestCase(true, "Trunk cavity", "Trunk cavity")]
    [TestCase(true, "Coarse branching", "Coarse branching")]
    [TestCase(true, "Coarse branching and forked stem", "Coarse branching\nForked trunk")]
    [TestCase(true, "Coarse branching and forked trunk", "Coarse branching\nForked trunk")]
    public void InspectorShowsTraitsOrOneAssessment(bool living, string defect, string expected)
    {
        var root = new VisualElement();
        var tree = new RackInspection("Rack 1 · Tree 37", "sitka-spruce", "", living, 20, 12, defect,
            defect == null ? null : "ClassC", defect == null ? null : "CoDominant");
        new RackWalkHud(root).Render(new RackHudState(0, 1, 1, true, false, false, true, true, false,
            null, null, null, null, null, null, null, null, null, RackPage.Inspect, default, default,
            default, Vector2.up, new RackDisplay(), Array.Empty<RackMapSummary>(), default, false, null, null,
            tree, 0, Vector3.zero));
        var row = root.Q(className: "inspection-form");
        Assert.That(row.childCount, Is.EqualTo(tree.Assessed ? 3 : 1));
        var tile = row.ElementAt(row.childCount - 1);
        Assert.That(tile.Query<Label>().ToList().Select(l => l.text),
            Is.EqualTo(new[] { tree.Assessed ? "TRAITS" : "ASSESSMENT", expected }));
        Assert.That(root.Q(className: "inspection-competitors"), Is.Null);
    }

    [Test]
    public void InspectorShowsOnlyTheTreeEvenWhenTheEngineHasRankedItsRivals()
    {
        var bridge = Woodland("s1-pocket", (Starter, "CropTree"));
        JToken Tree(string id) => bridge.Data["trees"].Single(t => (string)t["treeId"] == id);
        Tree(Starter)["dbhCm"] = 24.7f;
        Tree(Starter)["heightM"] = 18.4f;
        Tree(Starter)["form"]["crownVigor"] = "CoDominant";
        // The smaller, more distant competitor is stronger. Gaps expose any local renumbering.
        Tree(Rival)["dbhCm"] = 32;
        Tree(Second)["dbhCm"] = 14;
        Tree(Second)["xM"] = 10;
        bridge.Ranking[Starter] = new JArray(
            new JObject { ["treeId"] = Rival, ["rank"] = 5 },
            new JObject { ["treeId"] = Second, ["rank"] = 2 });
        Run(bridge, walk =>
        {
            walk.Stand.InspectAimed(Starter);
            var state = walk.Frame();
            var root = new VisualElement();
            new RackWalkHud(root).Render(state);
            var sheet = root.Q(className: "inspector");
            var words = sheet.Query<Label>().ToList().Select(l => l.text).ToArray();
            foreach (string fact in new[] { "Rack 1 · Tree 99", "SITKA SPRUCE · LIVING", "Clean",
                "Class A", "Co-dominant", "Crop Tree", "C" })
                Assert.That(words, Does.Contain(fact));
            // The three size boxes, in the 2D panel's order: each name, then its figure and unit.
            var stats = sheet.Q(className: "inspection-stats").Query(className: "inspection-stat").ToList()
                .Select(b => string.Join(" ", b.Query<Label>().ToList().Select(l => l.text))).ToArray();
            Assert.That(stats, Is.EqualTo(new[] { "DBH 24.7 cm", "HEIGHT 18.4 m", "CROWN RADIUS 1.5 m" }));
            var form = sheet.Q(className: "inspection-form");
            Assert.That(form.childCount, Is.EqualTo(3));
            Assert.That(form.Query<Label>().ToList().Select(l => l.text),
                Is.EqualTo(new[] { "TRUNK FORM", "Class A", "CROWN", "Co-dominant", "TRAITS", "Clean" }));
            Assert.That(state.Ranks[Starter].Select(r => r.Rank), Is.EqualTo(new[] { 2, 5 }));
            Assert.That(sheet.Q(className: "inspection-portrait").style.backgroundImage.value.texture,
                Is.SameAs(Resources.Load<Texture2D>("TreePortraits/sitka-spruce-crop")));
            Assert.That(sheet.Q(className: "inspection-competitors"), Is.Null);
            Assert.That(sheet.Q<RackFieldTag>(), Is.Null);
            Assert.That(string.Join(" ", words), Does.Not.Contain("Competitors").And.Not.Contain("Tree 93"));
            return Task.CompletedTask;
        });
    }

    [Test]
    public void NotebookEscapeClosesTheSwitchedSheet() => Run(Woodland(), walk =>
    {
        walk.Stand.InspectAimed(Starter);
        walk.Stand.InspectAimed(Rival);
        Assert.That(walk.Frame().Inspection.Name, Is.EqualTo("Rack 1 · Tree 93"));
        Assert.That(walk.Stand.Escape(walk.Display), Is.True);
        Assert.That(walk.Frame().Inspection, Is.Null);
        Assert.That(walk.Stand.Escape(walk.Display), Is.False);
        return Task.CompletedTask;
    });

    [Test]
    public void InspectAnotherTrunkWithOnePress() => Run(Woodland(), walk =>
    {
        walk.Stand.DismissIntroduction();
        walk.Stand.InspectAimed(Rival);
        Assert.That(walk.Frame().Inspection.Name, Does.Contain("Tree 93"));
        walk.Stand.InspectAimed(Starter);
        var switched = walk.Frame();
        Assert.That(switched.Inspection.Name, Does.Contain("Tree 99"));
        Assert.That(switched.Step, Is.EqualTo(RackStep.FirstCrop));
        walk.Stand.InspectAimed(Starter);
        Assert.That(walk.Frame().Inspection, Is.Null);
        walk.Stand.InspectAimed(Starter);
        walk.Stand.InspectAimed(null);
        Assert.That(walk.Frame().Inspection, Is.Null);
        return Task.CompletedTask;
    });

    [TestCase("FirstInspect")]
    [TestCase("FirstCrop")]
    [TestCase("Review")]
    public void InspectionNotesDisappearWithTheInspection(string stepName)
    {
        var step = Enum.Parse<RackStep>(stepName);
        var bridge = step == RackStep.Review
            ? Woodland("s1-pocket", (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "HabitatTree"), ("P", "CropTree"), ("Q", "CropTree"))
            : Woodland();
        var far = TwoRacks().Data["trees"].Last.DeepClone();
        far["xM"] = 21;
        ((JArray)bridge.Data["trees"]).Add(far);
        Run(bridge, walk =>
        {
            walk.Stand.DismissIntroduction();
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            var card = root.Q("walk-guide");
            var why = card.Q<Label>(className: "guide-why");

            void Inspect(string id, string note)
            {
                walk.Stand.Look(id, deliberate: step == RackStep.FirstCrop);
                var state = walk.Frame();
                Assert.That(state.Step, Is.EqualTo(step));
                Assert.That(state.InspectNote, Does.Contain(note));
                hud.Render(state);
                Assert.That(card.Q<Button>().style.display.value, Is.EqualTo(DisplayStyle.Flex));
                Assert.That(RackKeys.TogglePanel(walk.Display, true), Is.True);
                hud.Render(walk.Frame());
                Assert.That(why.style.display.value, Is.EqualTo(DisplayStyle.Flex));
                Assert.That(why.text, Is.EqualTo(state.InspectNote));

                walk.Stand.Look(null);
                hud.Render(walk.Frame());
                Assert.That(why.text, Is.Empty);
                Assert.That(why.style.display.value, Is.EqualTo(DisplayStyle.None));
                Assert.That(card.Q<Button>().style.display.value, Is.EqualTo(DisplayStyle.None));
                Assert.That(walk.Display.WhyOpen, Is.False);
                Assert.That(RackKeys.TogglePanel(walk.Display, true), Is.False);
            }

            if (step != RackStep.Review) Inspect(Starter, "Why it is a strong Crop Tree");
            Camera.main.transform.position = new Vector3(19, 2, 32);
            Inspect("Far", "You can only mark trees in Rack 1, where you started.");
            return Task.CompletedTask;
        });
    }

    [TestCase(Key.Enter, Key.None)]
    [TestCase(Key.NumpadEnter, Key.H)]
    public void WelcomeIgnoresPaintUntilTheFrameAfterEnter(Key enter, Key extra)
    {
        var bridge = Woodland();
        Run(bridge, async walk =>
        {
            var keyboard = InputSystem.AddDevice<Keyboard>();
            var mouse = InputSystem.AddDevice<Mouse>();
            // Batch EditMode has no focused game window. Process the events as player updates
            // so wasPressedThisFrame sees the same transitions as it does on a walk.
            const string playerUpdates = "RUN_PLAYER_UPDATES_IN_EDIT_MODE";
            InputSystem.settings.SetInternalFeatureFlag(playerUpdates, true);
            var screen = new RackStandTests.Screen();
            RackHudState Frame(Key key = Key.None, MouseButton? button = null, float scroll = 0)
            {
                var state = new MouseState { scroll = Vector2.up * scroll };
                var keys = key == Key.None ? default : new KeyboardState(key);
                if (key == enter && extra != Key.None) keys.Set(extra, true);
                InputSystem.QueueStateEvent(keyboard, keys);
                InputSystem.QueueStateEvent(mouse, button.HasValue ? state.WithButton(button.Value) : state);
                InputSystem.Update();
                walk.Stand.UpdateHud(screen, false, walk.Display, true, CursorLockMode.Locked);
                return screen.State;
            }

            try
            {
                var eye = Camera.main.transform;
                eye.position = new Vector3(7, 1.5f, Places[Starter].y);
                eye.rotation = Quaternion.LookRotation(Vector3.left);
                Assert.That(Frame().Step, Is.EqualTo(RackStep.LookAround));
                Assert.That(walk.Stand.SightedTree, Is.EqualTo(Starter));
                foreach (var key in new[] { Key.C, Key.H, Key.X, Key.None })
                {
                    Frame(key, scroll: key == Key.None ? 1 : 0);
                    Frame(button: MouseButton.Left);
                    await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
                    Assert.That(Places.Keys.Select(bridge.MarkOf), Is.All.Empty, key.ToString());
                    Assert.That(walk.Stand.Spray, Is.EqualTo("none"));
                    Assert.That(Frame(button: MouseButton.Right).Notice, Is.Null);
                    Assert.That(Frame().Step, Is.EqualTo(RackStep.LookAround));
                }
                foreach (var command in new[] { RackCommand.Crop, RackCommand.Habitat, RackCommand.Fell })
                {
                    walk.Stand.Command(command);
                    Assert.That(walk.Stand.Spray, Is.EqualTo("none"));
                }
                var first = Frame(enter, MouseButton.Left, 1);
                Assert.That((first.Step, first.Cue.Id), Is.EqualTo((RackStep.FirstInspect, Starter)));
                Assert.That(walk.Stand.Spray, Is.EqualTo("none"));
                Assert.That(bridge.Proposals, Is.Empty);

                Assert.That(Frame(Key.C).Spray, Is.EqualTo("CropTree"));
                Frame(button: MouseButton.Left);
                await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
                Assert.That(bridge.MarkOf(Starter), Is.EqualTo("CropTree"));
                string beforeScroll = walk.Stand.Spray;
                Frame(scroll: 1);
                Assert.That(walk.Stand.Spray, Is.Not.EqualTo(beforeScroll));
            }
            finally
            {
                InputSystem.settings.SetInternalFeatureFlag(playerUpdates, false);
                InputSystem.RemoveDevice(mouse);
                InputSystem.RemoveDevice(keyboard);
            }
        });
    }

    [Test]
    public void OpeningReturnFollowsConfirmedMarksAndUndo()
    {
        var bridge = Woodland();
        Run(bridge, async walk =>
        {
            Assert.That(walk.Stand.ReturnLocked, Is.True, "before the introduction");
            walk.Stand.DismissIntroduction();
            await walk.Mark(Starter, "CropTree");
            await walk.Mark(Second, "PendingFell");
            await walk.Mark(Kept, "HabitatTree");
            Assert.That(walk.Session.Complete, Is.True);
            Assert.That(walk.Stand.ReturnLocked, Is.True, "the guide still needs two choices");
            await walk.Mark("Q", "CropTree");
            Assert.That(walk.Stand.ReturnLocked, Is.True);
            await walk.Mark("P", "CropTree");
            Assert.That(walk.Stand.ReturnLocked, Is.False);
            walk.Session.Undo();
            await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            Assert.That(walk.Stand.ReturnLocked, Is.True, "also refresh while paused");
            walk.Session.BeginClose(fromWindow: true);
            Assert.That(walk.Stand.ReturnLocked, Is.False);
        });
    }

    [TestCase("repeat")]
    [TestCase("free")]
    [TestCase("approved")]
    [TestCase("observe")]
    [TestCase("short")]
    [TestCase("s1-replicate")]
    [TestCase("s1-follow-up")]
    [TestCase("s1-gap")]
    [TestCase("s1-closing")]
    public void OtherWalksAndImpossibleOpeningsCanReturn(string kind)
    {
        var bridge = Woodland(kind.StartsWith("s1-") ? kind : "s1-pocket");
        if (kind == "repeat") bridge.Apply(Starter, "CropTree");
        if (kind == "free") bridge.Data.Remove("objective");
        if (kind == "approved") bridge.Data["workPlanApproved"] = true;
        if (kind == "short")
        {
            bridge.Ranking = null;
            bridge.Data["trees"] = new JArray(bridge.Data["trees"].Take(4));
        }
        int year = kind == "s1-follow-up" ? 4 : kind is "s1-gap" or "s1-closing" ? 8 : 0;
        bridge.Data["stand"]["year"] = bridge.Data["fence"]["source"]["ecologicalYear"] = year;
        bridge.Data["observeOnly"] = kind == "observe" || year == 8;
        Run(bridge, walk =>
        {
            Assert.That(walk.Stand.ReturnLocked, Is.False);
            return Task.CompletedTask;
        }, "");
    }

    [Test]
    public void LostWalkReleasesOpeningReturn()
    {
        var bridge = Woodland();
        bridge.FailProposals = "WalkChanged";
        Run(bridge, async walk =>
        {
            Assert.That(walk.Stand.ReturnLocked, Is.True);
            walk.Session.Propose(Starter, "CropTree");
            await RackSessionTests.WaitFor(() => walk.Session.Problem != null);
            Assert.That(walk.Stand.ReturnLocked, Is.False);
        }, problem: true);
    }

    [TestCase(true)]
    [TestCase(false)]
    public void MissingOrEmptyRivalListDoesNotTrapThePlayer(bool missing)
    {
        var bridge = Woodland();
        if (missing) bridge.Ranking.Remove(Starter);
        else bridge.Ranking[Starter] = new JArray();
        Run(bridge, async walk =>
        {
            var hold = bridge.Hold("rack-snapshot", 2);
            walk.Session.Propose(Starter, "CropTree");
            await RackSessionTests.WaitFor(() => bridge.Count("rack-snapshot") == 2);
            Assert.That(walk.Stand.ReturnLocked, Is.True, "ranking in flight");
            hold.SetResult(true);
            await RackSessionTests.WaitFor(() => !walk.Session.ReadingRivals);
            Assert.That(walk.Stand.ReturnLocked, Is.False);
        });
    }

    [Test]
    public void TheWholeFirstWalkAgainstTheBridge()
    {
        var bridge = Woodland();
        Run(bridge, async walk =>
        {
            var now = walk.Frame();
            Assert.That((now.Step, now.Lens), Is.EqualTo((RackStep.LookAround, (RackLens?)RackLens.Off)));
            Assert.That(now.Cue.Shown, Is.False);
            Assert.That(now.Guide.Copy, Is.EqualTo(RackCoach.Introduction("R1-99").Copy));
            Assert.That(now.Guide.How, Does.Contain("Enter").And.Contain("R1-99"));
            walk.Stand.DismissIntroduction();
            walk.Stand.Look(Starter);
            now = walk.Frame();
            Assert.That((now.Step, now.Page), Is.EqualTo((RackStep.FirstCrop, RackPage.Inspect)));
            Assert.That(now.InspectNote, Does.Contain("strong Crop Tree"));
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            hud.Render(now);
            var card = root.Q("walk-guide");
            var why = card.Q<Label>(className: "guide-why");
            Assert.That(card.Q<Button>().style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(RackKeys.TogglePanel(walk.Display, true), Is.True);
            hud.Render(walk.Frame());
            Assert.That(why.style.display.value, Is.EqualTo(DisplayStyle.Flex));
            Assert.That(why.text, Is.EqualTo(now.InspectNote));
            now = await walk.Mark(Starter, "CropTree");
            hud.Render(now);
            Assert.That(why.style.display.value, Is.EqualTo(DisplayStyle.None));
            walk.Stand.Look(null);
            hud.Render(walk.Frame());
            Assert.That(why.text, Is.EqualTo(now.Guide.Why));
            Assert.That(now.Inspection.Mark, Is.EqualTo("CropTree"));
            Assert.That(now.Step, Is.EqualTo(RackStep.FirstRival));
            Assert.That(now.Cue.Shown, Is.False);
            Assert.That(walk.Ringed(RingKind.Crop), Is.Empty);
            now = await walk.Mark(Second, "PendingFell");
            Assert.That((now.Step, now.Cue.Tree), Is.EqualTo((RackStep.HabitatInspect, "R1-122")));
            Assert.That(now.Guide.Copy, Does.Contain("coarse branching").And.Contain("wildlife"));
            now = await walk.Mark(Kept, "HabitatTree");
            Assert.That(walk.Session.Complete, Is.True);
            Assert.That(now.Complete, Is.False, "two choices still to make");
            now = await walk.Mark("Q", "CropTree");
            Assert.That(now.Step, Is.EqualTo(RackStep.OwnCrop));
        });
        Run(bridge, async walk =>
        {
            Assert.That(walk.Frame().Guide.Title, Does.Contain("one more"));
            var now = await walk.Mark("P", "CropTree");
            Assert.That(now.Step, Is.EqualTo(RackStep.Review));
            walk.Display.Toggle();
            Assert.That(walk.Frame().Step, Is.EqualTo(RackStep.Review));
            walk.Display.Toggle();
            now = walk.Frame();
            Assert.That((now.Step, now.Complete, now.Guide.Ready), Is.EqualTo((RackStep.Review, true, true)));
            Assert.That((await walk.Mark(Second, "")).Step, Is.EqualTo(RackStep.FirstRival));
        });
    }

    [TestCase(Second)]
    [TestCase("q2")]
    [TestCase(null)]
    public void HabitatChecklistMatchesTheRingsAcrossBothHalves(string suggestion)
    {
        var bridge = Woodland("s1-replicate", (Kept, "HabitatTree"));
        foreach (var tree in bridge.Data["trees"])
            tree["candidate"]["habitat"] = (string)tree["treeId"] == suggestion;
        Run(bridge, walk =>
        {
            string item = walk.Frame().Guide.Checks[2];
            walk.Stand.CycleLens(walk.Display);
            walk.Stand.CycleLens(walk.Display);
            var state = walk.Frame();
            Assert.That(state.HabitatLens, Is.True);
            Assert.That(state.Guide.Checks[2], Is.EqualTo(item));
            Assert.That(state.Guide.Done[2], Is.False, "a first-half mark never ticks this item");
            var rings = walk.Ringed(RingKind.HabitatCandidate);
            bool inside = suggestion != null && Places[suggestion].y < 20;
            Assert.That(rings, Is.EquivalentTo(inside ? new[] { suggestion } : Array.Empty<string>()));
            Assert.That(state.Suggested, Is.EquivalentTo(rings));
            Assert.That(item, Does.Contain(inside ? "Habitat Lens" : "No green ring needed"));
            Assert.That(item, Does.Contain("any unmarked living trunk").And.Contain("Press H"));
            return Task.CompletedTask;
        }, "replicate");
    }

    [TestCase(19.999f, true)]
    [TestCase(20f, false)]
    [TestCase(20.001f, false)]
    public void HabitatSprayAndChecklistUseTheSameSideOfTheLine(float z, bool inside)
    {
        var bridge = Woodland("s1-replicate", (Kept, "HabitatTree"));
        bridge.Data["trees"].Single(t => (string)t["treeId"] == "q2")["zM"] = z;
        Run(bridge, async walk =>
        {
            Assert.That(walk.Frame().Guide.Done[2], Is.False);
            walk.Stand.SprayTree("q2", "HabitatTree");
            await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            var state = walk.Frame();
            Assert.That(bridge.Proposals.Count, Is.EqualTo(inside ? 1 : 0));
            Assert.That(state.Draft.Habitat, Is.EqualTo(inside ? 2 : 1));
            Assert.That(state.Guide.Done[2], Is.EqualTo(inside));
            if (!inside) return;
            walk.Session.Undo();
            await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            Assert.That(walk.Frame().Guide.Done[2], Is.False);
        }, "replicate");
    }

    [Test]
    public void ReturningToAProtectedTreeKeepsTheHabitatTick()
    {
        var bridge = Woodland("s1-replicate", (Kept, "HabitatTree"), ("q2", "HabitatTree"));
        Run(bridge, walk =>
        {
            Assert.That(walk.Frame().Guide.Done[2], Is.True);
            Assert.That(walk.Session.Propose(Kept, ""), Is.False);
            return Task.CompletedTask;
        }, "replicate");
    }

    [Test]
    public void ChecklistFollowsRemainingSuggestionsGroupsAndUndo()
    {
        var bridge = Woodland("s1-replicate", (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "HabitatTree"));
        bridge.Data["objective"] = JObject.Parse("{id:'s1-replicate',title:'Second half'}");
        Run(bridge, async walk =>
        {
            var start = walk.Frame().Guide;
            Assert.That(start.ShortCheck(0).Label, Is.EqualTo("2 suggested left"));
            Assert.That(start.ShortCheck(1).Label, Is.EqualTo("Rivals"));
            Assert.That(start.ShortCheck(1).Count, Is.EqualTo("0/0"));
            Assert.That(start.ShortCheck(2).Label, Is.EqualTo("Habitat"));
            Assert.That(walk.Display.ShortObjectives, Is.True);
            var crop = await walk.Mark("Q", "CropTree");
            Assert.That(crop.ShortObjectives, Is.True);
            Assert.That(crop.Guide.ShortCheck(0).Label, Is.EqualTo("0 suggested left"));
            Assert.That(crop.Guide.ShortCheck(1).Count, Is.EqualTo("0/1"));
            var pair = await walk.Mark("q1", "PendingFell");
            Assert.That(pair.Guide.ShortCheck(1).Count, Is.EqualTo("1/1"));
            Assert.That(pair.Guide.Done, Is.EqualTo(new[] { true, true, false }));
            walk.Session.Undo();
            await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            var undo = walk.Frame();
            Assert.That(undo.Guide.ShortCheck(1).Count, Is.EqualTo("0/1"));
            Assert.That(undo.Guide.Done, Is.EqualTo(new[] { true, false, false }));
            Assert.That(undo.ShortObjectives, Is.True);
        }, "replicate");
    }

    [Test]
    public void SecondHalfRequiresCurrentCoverageEvenAfterTheFirstGroup()
    {
        var bridge = Woodland("s1-replicate");
        var suggest = bridge.Suggest;
        bridge.Suggest = () =>
        {
            suggest();
            var next = bridge.Data["trees"].Single(t => (string)t["treeId"] == "n2");
            next["candidate"]["crop"] = bridge.MarkOf("n2") == "";
        };
        bridge.Ranking["n2"] = new JArray();
        Run(bridge, async walk =>
        {
            await walk.Mark("Q", "CropTree");
            await walk.Mark("q1", "PendingFell");
            var early = await walk.Mark("q2", "HabitatTree");
            Assert.That(early.Guide.Done[0], Is.False);
            Assert.That(early.Guide.Ready, Is.False);
            Assert.That(early.Guide.How, Does.Not.Contain("Return"));
            var full = await walk.Mark("n2", "CropTree");
            Assert.That(full.Guide.Ready, Is.True);
            Assert.That(full.Guide.Done, Is.All.True);
            Assert.That(full.Guide.How, Is.EqualTo("Keep marking competitors to fell here in 3D, or press Esc to return to the Stand Map to finish marking from above—it's faster."));
            var hud = new RackWalkHud(new VisualElement());
            hud.Render(full);
            Assert.That(walk.Display.ReturnRequested, Is.True);
            await walk.Mark("p1", "PendingFell");
            Assert.That(bridge.MarkOf("p1"), Is.EqualTo("PendingFell"));
            var cleared = await walk.Mark("n2", "");
            Assert.That(cleared.Guide.Ready, Is.False);
        }, "replicate");
    }

    [Test]
    public void TheReturnWalkNeedsNoExtraMarkOrTabletPick()
    {
        var bridge = Woodland("s1-replicate", (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "HabitatTree"));
        bridge.Data["objective"] = JObject.Parse("{id:'s1-replicate',title:'Second half'}");
        Run(bridge, async walk =>
        {
            var now = walk.Frame();
            Assert.That(now.Guide.HasSection, Is.True);
            Assert.That(now.Guide.How, Does.Contain("Press Tab"));
            Assert.That(now.Raised, Is.False);
            Assert.That(walk.Ringed(RingKind.Crop), Is.Empty);
            Assert.That(now.Suggested, Is.EquivalentTo(new[] { "Q", "n2" }));
            await walk.Mark(Kept, "");
            Assert.That(bridge.MarkOf(Kept), Is.EqualTo("HabitatTree"));
            now = await walk.Mark("Q", "CropTree");
            Assert.That(now.Step, Is.Not.EqualTo(RackStep.HalfRival));
            Assert.That(now.Suggested, Is.Empty);
            walk.Display.Toggle();
            walk.Frame();
            walk.Display.Toggle();
            now = walk.Frame();
            Assert.That(now.Guide.Done, Is.EqualTo(new[] { true, false, false }));
            Assert.That(now.Guide.Checks[2], Does.Contain("No green ring needed"));
            now = await walk.Mark("q1", "PendingFell");
            Assert.That(now.Guide.Done[1], Is.True);
            now = await walk.Mark("q2", "HabitatTree");
            Assert.That(now.Guide.Done, Is.All.EqualTo(true));
            now = await walk.Mark("q2", "");
            Assert.That(now.Guide.Done[2], Is.False);
            now = await walk.Mark("q1", "");
            Assert.That(now.Guide.Done[1], Is.False);
            now = await walk.Mark("Q", "");
            Assert.That(now.Guide.Done, Is.All.EqualTo(false));
            Assert.That(now.Step, Is.EqualTo(RackStep.HalfCrop));
        }, "replicate");
    }

    [Test]
    public void NewFollowUpGroupIsForComparisonAndSharedRivalsStillCountForEarlierCrowns()
    {
        var bridge = Woodland("s1-follow-up", (Starter, "CropTree"));
        bridge.Data["fence"]["source"]["ecologicalYear"] = 4;
        bridge.Data["stand"]["year"] = 4;
        bridge.Ranking["P"] = new JArray(
            new JObject { ["treeId"] = "p1", ["rank"] = 1 },
            new JObject { ["treeId"] = Rival, ["rank"] = 2 });
        Run(bridge, async walk =>
        {
            await walk.Mark("P", "CropTree");
            walk.Stand.InspectAimed("P");
            var state = walk.Frame();
            Assert.That(state.InspectNote, Is.EqualTo(RackSession.NewCropNote));
            Assert.That(state.Guide.How, Does.Contain("earlier Crop Trees only").And.Contain("mark one or two rivals here").And.Contain("without marking them"));
            walk.Stand.ClickedCrop("P");
            Assert.That(walk.Frame().Ranks["P"].Count, Is.EqualTo(2));
            Assert.That(walk.Session.MarkHint("p1", "PendingFell"), Is.EqualTo(RackSession.NewRivalNote));
            state = await walk.Mark("p1", "PendingFell");
            Assert.That(state.Notice, Is.EqualTo(RackSession.NewRivalNote));
            Assert.That(bridge.MarkOf("p1"), Is.Empty);
            walk.Stand.ClickedCrop(Starter);
            Assert.That(walk.Frame().Ranks[Starter].Select(row => row.Id), Does.Contain(Rival));
            Assert.That(walk.Session.ComparisonNote(Rival), Is.Null);
            await walk.Mark(Rival, "PendingFell");
            Assert.That(bridge.MarkOf(Rival), Is.EqualTo("PendingFell"));
        }, "");
    }

    [Test]
    public void FollowUpTicksReadConfirmedMarksAfterUndoClearAndReentry()
    {
        var bridge = Woodland("s1-follow-up", (Starter, "CropTree"));
        bridge.Data["fence"]["source"]["ecologicalYear"] = 4;
        bridge.Data["stand"]["year"] = 4;
        bool Tick(RackHudState state, string label)
        {
            int index = Array.IndexOf(state.Guide.Checks, label);
            Assert.That(index, Is.GreaterThanOrEqualTo(0), label);
            return state.Guide.Done[index];
        }
        const string rival = "Rival marked if crowded", crop = "New Crop Tree (optional)";
        Run(bridge, async walk =>
        {
            Assert.That(Tick(walk.Frame(), rival), Is.False);
            Assert.That(Tick(await walk.Mark("p1", "PendingFell"), rival), Is.False);
            Assert.That(Tick(await walk.Mark(Rival, "PendingFell"), rival), Is.True);
            walk.Session.Undo();
            await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            Assert.That(Tick(walk.Frame(), rival), Is.False);
            Assert.That(Tick(await walk.Mark(Rival, "PendingFell"), rival), Is.True);
            Assert.That(Tick(await walk.Mark("P", "CropTree"), crop), Is.True);
        }, "");
        Run(bridge, async walk =>
        {
            var state = walk.Frame();
            Assert.That(Tick(state, rival), Is.True);
            Assert.That(Tick(state, crop), Is.True);
            Assert.That(Tick(await walk.Mark(Rival, ""), rival), Is.False);
            Assert.That(Tick(await walk.Mark("P", ""), crop), Is.False);
        }, "");
    }

    [Test]
    public void FollowUpAllowsEarlierEditsAndOnlyOneAdditionalCropAcrossVisits()
    {
        var bridge = Woodland("s1-follow-up", (Starter, "CropTree"), (Kept, "HabitatTree"));
        bridge.Data["fence"]["source"]["ecologicalYear"] = 4;
        bridge.Data["stand"]["year"] = 4;
        bridge.Data["objective"] = JObject.Parse("{id:'s1-follow-up',title:'Review'}");
        Run(bridge, async walk =>
        {
            var now = walk.Frame();
            Assert.That(now.Step, Is.EqualTo(RackStep.FollowUp));
            Assert.That(now.Guide.HasSection, Is.False);
            walk.Stand.ClickedCrop(Starter);
            walk.Stand.Look(Starter);
            now = await walk.Mark(Starter, "HabitatTree");
            Assert.That(now.Inspection.Mark, Is.EqualTo("HabitatTree"));
            Assert.That(walk.Ringed(RingKind.Crop), Does.Not.Contain(Starter));
            Assert.That(walk.Session.MarkHint(Rival, "PendingFell"), Is.Not.Null);
            now = await walk.Mark(Kept, "CropTree");
            Assert.That((now.Draft.Crop, now.Draft.Habitat), Is.EqualTo((1, 1)));
            Assert.That(walk.Session.NewCrop(Kept), Is.True);
            Assert.That(walk.Session.MarkHint(Kept, "PendingFell"), Is.Null);
            await walk.Mark(Kept, "");
            Assert.That(bridge.MarkOf(Kept), Is.Empty);
            for (int i = 0; i < 3; i++)
            {
                walk.Session.Undo();
                await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
                if (i == 0) Assert.That(bridge.MarkOf(Kept), Is.EqualTo("CropTree"));
            }
            Assert.That(bridge.MarkOf(Starter), Is.EqualTo("CropTree"));
            Assert.That(bridge.MarkOf(Kept), Is.EqualTo("HabitatTree"));
            Assert.That(walk.Session.AddedCrop, Is.False);
            int edits = bridge.Proposals.Count;
            await walk.Mark("n1", "CropTree");
            await walk.Mark("q1", "PendingFell");
            Assert.That(bridge.Proposals.Count, Is.EqualTo(edits));
            await walk.Mark(Rival, "PendingFell");
            await walk.Mark(Second, "PendingFell");
            Assert.That(bridge.Proposals.Count, Is.EqualTo(edits + 2));
            await walk.Mark("P", "CropTree");
            Assert.That(walk.Session.AddedCrop, Is.True);
            await walk.Mark("Q", "CropTree");
            Assert.That(bridge.Proposals.Count, Is.EqualTo(edits + 3));
        }, "");
        Run(bridge, async walk =>
        {
            Assert.That(walk.Session.AddedCrop, Is.True);
            await walk.Mark("Q", "CropTree");
            Assert.That(bridge.MarkOf("Q"), Is.Empty);
            await walk.Mark("P", "");
            await walk.Mark("Q", "CropTree");
            Assert.That(bridge.MarkOf("Q"), Is.EqualTo("CropTree"));
        }, "");
    }

    [Test]
    public void AClickOnACropTreeSelectsRingsAndShutsTheInspector() => Run(Woodland(), async walk =>
    {
        walk.Frame();
        await walk.Mark(Starter, "CropTree");
        walk.Stand.Look(Rival);
        Assert.That(walk.Frame().Page, Is.EqualTo(RackPage.Inspect));
        Assert.That(walk.Stand.ClickedCrop(Rival), Is.False, "any other tree is for the can");
        Assert.That(walk.Frame().Page, Is.EqualTo(RackPage.Inspect));
        Assert.That(walk.Stand.ClickedCrop(Starter), Is.True);
        var now = walk.Frame();
        Assert.That((now.Page == RackPage.Inspect, now.LensCrop, walk.Session.Sending), Is.EqualTo((false, Starter, false)));
        Assert.That(now.Cue.Shown, Is.False);
        walk.Display.FollowStep(RackStep.OwnCrop);
        walk.Stand.CycleLens(walk.Display);
        Assert.That(walk.Display.Lens(RackStep.OwnCrop), Is.EqualTo(RackLens.On), "F still works after clicking");
    });

    [Test]
    public void AnotherStandOrNoSuggestionStillOpens()
    {
        foreach (bool any in new[] { true, false })
        {
            var bridge = Woodland();
            foreach (var tree in bridge.Data["trees"])
            {
                tree["treeId"] = "X" + (string)tree["treeId"];
                if (!any) ((JObject)tree).Remove("candidate");
            }
            bridge.Ranking = new JObject();
            Run(bridge, walk =>
            {
                var now = walk.Frame();
                Assert.That(now.Step, Is.EqualTo(RackStep.LookAround));
                Camera.main.transform.Rotate(0, 40, 0);
                Camera.main.transform.position += Vector3.right * 3;
                Assert.That(walk.Frame().Step, Is.EqualTo(RackStep.LookAround));
                walk.Stand.DismissIntroduction();
                now = walk.Frame();
                Assert.That(now.Step, Is.EqualTo(any ? RackStep.FirstInspect : RackStep.Crop));
                Assert.That(now.Cue.Shown, Is.EqualTo(any));
                return Task.CompletedTask;
            });
        }
    }

    [TestCase(0, false)]
    [TestCase(1, false)]
    [TestCase(1, true)]
    public void YearFourMissingObjectiveUsesOnlyTheStarter(int rack, bool replica)
    {
        var bridge = TwoRacks();
        var data = bridge.Data;
        data["objective"] = null;
        bridge.WoodlandView = JObject.FromObject(new {
            view = data["fence"], economyEnabled = false,
            experimentBadge = replica ? "Scenario 1 Replica · Forest maker" : "Forest maker",
            recipe = new { widthM = 40, lengthM = 40, laneCount = 2, startAgeYears = 25, stemsPerHa = 1800,
                seed = 20261130, speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0, presetId = (string)null }
        });
        if (rack == 1)
        {
            var west = (JObject)data.DeepClone();
            data["rack"] = bridge.Neighbour(1)["rack"].DeepClone();
            foreach (var t in data["trees"]) t["inBuffer"] = (int)t["rackIndex"] == 0;
            bridge.Neighbour = _ => west;
            bridge.Suggest = null;
        }
        Run(bridge, walk =>
        {
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            foreach (int side in new[] { rack, 1 - rack, rack })
            {
                Camera.main.transform.position = new Vector3(10 + 20 * side, 2, 20);
                var state = walk.Frame();
                hud.Render(state);
                Assert.That(state.Step, Is.EqualTo(replica ? RackStep.Free : RackStep.FollowUp));
                Assert.That(root.Q<Label>("journal-rack").text, Is.EqualTo($"Rack {side + 1}"));
                Assert.That(walk.Session.Rack, Is.EqualTo(rack));
                Assert.That(walk.Session.ObjectiveId, Is.Null);
                if (!replica)
                {
                    Assert.That(root.Q("walk-guide").style.display.value, Is.EqualTo(DisplayStyle.Flex));
                    Assert.That(state.Guide.Title, Does.Contain("Stage 2"));
                    if (rack == 1)
                    {
                        Assert.That(state.Guide.How, Does.Contain("Rack 1").And.Contain("Esc"));
                        if (side == 1) Assert.That(state.Guide.Copy, Does.Contain("starts in Rack 1").And.Contain("already checked"));
                    }
                    else if (side == 0)
                        Assert.That(state.Guide.How, Does.Contain("can mark trees in Rack 1").And.Not.Contain("Start a guided walk"));
                }
                walk.Display.Toggle();
            }
            return Task.CompletedTask;
        }, "");
    }

    [Test]
    public void FollowUpStaysInRackOneThroughAStaleDraftRefresh()
    {
        var bridge = TwoRacks();
        bridge.Apply(Starter, "CropTree");
        Run(bridge, async walk =>
        {
            Assert.That(walk.Frame().Step, Is.EqualTo(RackStep.FollowUp));
            bridge.Apply("q2", "PendingFell");
            var now = await walk.Mark(Rival, "PendingFell");
            Assert.That(bridge.Count("proposals"), Is.EqualTo(2), "stale proposal and retry");
            Assert.That(now.Occupied, Is.Zero);
            Assert.That(now.Step, Is.EqualTo(RackStep.FollowUp));
            Assert.That(now.Guide.Title, Does.Contain("Stage 2"));
        }, "");
    }

    [Test]
    public void RestoredFirstWalkGoesDirectlyToReviewEvenWithOptionalTablet()
    {
        var bridge = Woodland("s1-pocket", (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "HabitatTree"),
            ("Q", "CropTree"), ("P", "CropTree"));
        Run(bridge, walk =>
        {
            Assert.That(walk.Frame().Step, Is.EqualTo(RackStep.Review));
            Assert.That(walk.Frame().Guide.Diagram, Is.EqualTo(RackDiagram.None));
            Assert.That(walk.Frame().Complete, Is.True);
            Assert.That(walk.Stand.ReturnLocked, Is.False);
            walk.Display.Toggle();
            Assert.That(walk.Frame().Step, Is.EqualTo(RackStep.Review));
            walk.Display.Toggle();
            Assert.That(walk.Frame().Step, Is.EqualTo(RackStep.Review));
            return Task.CompletedTask;
        });
    }

    [Test]
    public void InspectorClosesBeyondTwelveMetres()
    {
        Run(Woodland(), walk =>
        {
            Camera.main.transform.position = new Vector3(5, 2, 21);
            walk.Stand.InspectAimed(Starter);
            Assert.That(walk.Frame().Inspection, Is.Not.Null);
            Camera.main.transform.position = new Vector3(5, 2, 19);
            Assert.That(walk.Frame().Inspection, Is.Null);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void RivalsStayClearAtFifteenMetres()
    {
        var lens = new RackLensFocus();
        lens.Begin(true, Vector2.zero, Vector2.up);
        lens.Consider("crop", Vector2.up * 15, true, true);
        lens.End();
        Assert.That(lens.Crop, Is.EqualTo("crop"));
        Assert.That(lens.Strength(15), Is.EqualTo(1));
        Assert.That(RackLensFocus.Reach, Is.GreaterThanOrEqualTo(15));
        Assert.That(RackLensFocus.Release, Is.GreaterThanOrEqualTo(16.8f));
    }

    [Test]
    public void DirectTrunkDismissalDoesNotJumpToTheNextFacingGroup()
    {
        var lens = new RackLensFocus();
        string Facing(Vector2 heading, bool explicitClick = false)
        {
            lens.Begin(true, Vector2.zero, heading);
            lens.Consider("71", new Vector2(-1, 7), true, false);
            lens.Consider("99", new Vector2(1, 15), true, explicitClick);
            lens.End();
            return lens.Crop;
        }
        Assert.That(Facing(Vector2.up), Is.EqualTo("71"));
        lens.Dismiss();
        Assert.That(Facing(Vector2.up), Is.Null);
        Assert.That(Facing(Vector2.up), Is.Null);
        Assert.That(Facing(Vector2.down), Is.Null);
        Assert.That(Facing(Vector2.up), Is.EqualTo("71"));
        lens.Dismiss();
        Assert.That(Facing(Vector2.up, true), Is.EqualTo("99"));
    }

    [TestCase(4, null, false, false)]
    [TestCase(4, "HabitatTree", false, false)]
    [TestCase(4, "HabitatTree", true, false)]
    [TestCase(4, "HabitatTree", true, true)]
    [TestCase(4, "CropTree", false, false)]
    [TestCase(4, "PendingFell", false, false)]
    [TestCase(0, null, false, false)]
    [TestCase(0, "HabitatTree", false, false)]
    public void DirectTrunkAfterClear(int year, string can, bool waiting, bool refuse)
    {
        var bridge = Woodland(year == 4 ? "s1-follow-up" : "s1-pocket", (Starter, "CropTree"), ("P", "CropTree"), ("Q", "CropTree"));
        bridge.Data["stand"]["year"] = bridge.Data["fence"]["source"]["ecologicalYear"] = year;
        Run(bridge, async walk =>
        {
            var stand = walk.Stand;
            Assert.That(walk.Frame().Step == RackStep.FollowUp, Is.EqualTo(year == 4));
            stand.CycleLens(walk.Display);
            Assert.That(stand.ClickedCrop(Starter), Is.True);
            Assert.That(walk.Frame().LensCrop, Is.EqualTo(Starter));
            if (refuse) bridge.RefuseTree = Starter;
            var hold = waiting ? bridge.Hold("proposals", 1) : null;
            if (waiting) walk.Session.Propose(Starter, "");
            else await walk.Mark(Starter, "");

            string aimed = can == "PendingFell" ? "p1" : "n1";
            var point = Places[aimed];
            var eye = Camera.main.transform;
            eye.position = new Vector3(point.x + 2, 1.5f, point.y);
            eye.rotation = Quaternion.LookRotation(Vector3.left);
            try
            {
                if (waiting)
                {
                    Assert.That(walk.Session.Sending, Is.True);
                    Assert.That(walk.Frame().LensCrop, Is.Null, "pending clear");
                }
                // Compare an unrelated group before turning onto the next trunk.
                string other = aimed == "p1" ? "Q" : "P";
                Assert.That(stand.ClickedCrop(other), Is.True);
                Assert.That(walk.Frame().LensCrop, Is.EqualTo(other));
                if (can != null) stand.Command(can == "HabitatTree" ? RackCommand.Habitat :
                    can == "CropTree" ? RackCommand.Crop : RackCommand.Fell);
                Assert.That(stand.SightedTree, Is.EqualTo(aimed));
                Assert.That(stand.ClickedCrop(stand.SightedTree), Is.False);
                var state = walk.Frame();
                if (can == null) Assert.That(state.InspectedId, Is.EqualTo(aimed));
                Assert.That(state.LensCrop, Is.Null);
                if (can != null) stand.SprayTree(aimed, can);
            }
            finally { hold?.SetResult(true); }
            await RackSessionTests.WaitFor(() => !walk.Session.Sending && !walk.Session.ReadingOwed);
            Assert.That(bridge.MarkOf(Starter), Is.EqualTo(refuse ? "CropTree" : ""));
            Assert.That(bridge.MarkOf("P"), Is.EqualTo("CropTree"));
            Assert.That(bridge.MarkOf(aimed), Is.EqualTo(can ?? ""));
            Assert.That(stand.ClickedCrop("P"), Is.True);
            Assert.That(stand.ClickedCrop("p2"), Is.False);
            await walk.Mark("p2", "PendingFell");
            Assert.That(walk.Frame().LensCrop, Is.EqualTo("P"), "spraying a ranked rival keeps the comparison");
        }, year == 4 ? "" : "pocket");
    }
}
