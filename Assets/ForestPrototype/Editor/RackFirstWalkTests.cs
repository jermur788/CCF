using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
using UnityEngine.UIElements;
using Bridge = RackSessionTests.Bridge;
using Object = UnityEngine.Object;

// The first walk of Scenario 1: one guided Crop Tree with a rival, one guided Habitat Tree, two Crop Trees of the
// player's own with the Lens, and back to the Woodland Map.
public sealed class RackFirstWalkTests
{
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
        Assert.That(now.Taught, Is.EqualTo(new[] { Rival }), "before the paint, only the lesson's own rival: the engine has ranked nothing");
        rack.Guide.Inspect(Starter);
        now = rack.Now();
        Assert.That((now.Step, now.Spotlight, now.SpotlightMark), Is.EqualTo((RackStep.FirstCrop, Starter, "CropTree")));
        now = rack.Do(Starter, "CropTree");
        Assert.That((now.Step, now.Crop, now.Guided), Is.EqualTo((RackStep.FirstRival, Starter, true)));
        Assert.That((now.Spotlight, now.SpotlightMark), Is.EqualTo((Rival, "PendingFell")));
        Assert.That(now.Taught, Is.EqualTo(new[] { Rival, Second }), "the two strongest whose crowns the engine calls upper canopy");
        now = rack.Do(Rival, "PendingFell");
        Assert.That((now.Step, now.Part, now.Spotlight), Is.EqualTo((RackStep.HabitatInspect, 2, Kept)), "one rival is enough");
        Assert.That((now.Second, now.SecondIsHabitat, now.Offered), Is.EqualTo((Second, true, true)));
        Assert.That(Panel(now).Copy, Does.Contain("may also mark").And.Contain("suggested as a Habitat Tree too"));
        rack.Guide.Inspect(Kept);
        Assert.That(rack.Now().Step, Is.EqualTo(RackStep.HabitatMark));
        now = rack.Do(Kept, "HabitatTree");
        Assert.That((now.Step, now.Part, now.Own, now.Complete), Is.EqualTo((RackStep.OwnCrop, 3, 0, false)));
        now = rack.Do("P", "CropTree");
        Assert.That((now.Step, now.Crop, now.Own), Is.EqualTo((RackStep.OwnRival, "P", 0)), "a Crop Tree counts once a rival is marked");
        now = rack.Do("p2", "PendingFell");
        Assert.That((now.Step, now.Own), Is.EqualTo((RackStep.OwnCrop, 1)));
        rack.Do("Q", "CropTree");
        now = rack.Do("q1", "PendingFell");
        Assert.That((now.Step, now.Own, now.Complete), Is.EqualTo((RackStep.Review, 2, true)));
        Assert.That(Panel(now).Copy, Does.Contain(RackCoach.ReturnHow).And.Contain("first half of"));
        Assert.That(Panel(now).Done, Is.All.True);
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
        Assert.That((now.Step, now.Spotlight), Is.EqualTo((RackStep.OwnRival, (string)null)));
    }

    [Test]
    public void EachClosedWalkOpensAgainWhereItsMarksAre()
    {
        var rack = new Rack();
        var path = new[] {
            (Starter, "CropTree", RackStep.FirstRival), (Rival, "PendingFell", RackStep.HabitatInspect), (Kept, "HabitatTree", RackStep.OwnCrop),
            ("P", "CropTree", RackStep.OwnRival), ("p1", "PendingFell", RackStep.OwnCrop), ("Q", "CropTree", RackStep.OwnRival), ("q2", "PendingFell", RackStep.Review)
        };
        Assert.That(rack.Reopened().Step, Is.EqualTo(RackStep.FirstInspect));
        foreach (var (id, mark, step) in path)
        {
            Assert.That(rack.Do(id, mark).Step, Is.EqualTo(step), id);
            Assert.That(rack.Reopened().Step, Is.EqualTo(step), id + ", opened again");
        }
        // And back again as the marks are cleared.
        foreach (var (id, step) in new[] { ("q2", RackStep.OwnRival), ("Q", RackStep.OwnCrop), ("p1", RackStep.OwnRival), ("P", RackStep.OwnCrop),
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
        Assert.That(Panel(now).Copy, Does.Contain("that works too"));
        now = rack.Do("p1", "PendingFell");
        Assert.That((now.Step, now.Own), Is.EqualTo((RackStep.HabitatInspect, 0)), "it stands for the first one, not for a choice of step 3");
        // A tree the engine never suggested is allowed, and the panel says so.
        rack = new Rack();
        rack.Now();
        now = rack.Do("low", "CropTree");
        Assert.That(now.Unsuggested, Is.True);
        Assert.That(Panel(now).Copy, Does.Contain("did not suggest").And.Contain("right-click"));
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
        Assert.That(Panel(now).Warning, Does.Contain("Tree " + Starter + " is marked to fell").And.Contain("right-click"));
        Assert.That(Panel(now).How, Does.Contain("Right-click"));
        rack.Do(Starter, "");
        rack.Do(Starter, "CropTree");
        rack.Do(Rival, "PendingFell");
        now = rack.Do(Kept, "PendingFell");
        Assert.That((now.Step, now.WrongMark), Is.EqualTo((RackStep.HabitatMark, "PendingFell")));

        // Another Habitat Tree is fine, and the panel says why the lesson's own is still asked for.
        rack.Do(Kept, "");
        now = rack.Do(Second, "HabitatTree");
        Assert.That((now.HabitatKept, now.OtherHabitat, now.Spotlight), Is.EqualTo((false, Second, Kept)));
        Assert.That(Panel(now).Copy, Does.Contain("already keep Tree " + Second));
        Assert.That(now.Taught, Does.Not.Contain(Second), "nobody is asked to fell the tree they keep");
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
        Assert.That(Panel(now).How, Does.Contain("Right-click"));
    }

    // Any marks in any order: there is always a step, it always follows from the marks, and it is only ever the last
    // one with three released Crop Trees and the Habitat Tree.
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
                Assert.That(now.Complete, Is.EqualTo(released >= 3 && rack.Mark(Kept) == "HabitatTree"));
                if (now.Complete) finished++;
                var panel = Panel(now);
                Assert.That(panel.Title, Is.Not.Empty);
                Assert.That(panel.How, Is.Not.Empty);
                if (now.Spotlight != null) Assert.That(new[] { Starter, Kept }.Concat(rack.Ranked[Starter]), Does.Contain(now.Spotlight));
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
        Assert.That(now.Taught, Is.Empty, "the engine has ranked nothing yet, and nothing is made up");
        rack.Crop.Remove("x2");
        Assert.That(rack.Now().Starter, Is.EqualTo("x2"), "the marker does not jump to another tree");
        now = rack.Do("x2", "CropTree");
        Assert.That((now.Spotlight, now.Taught.Count), Is.EqualTo(("x1", 2)));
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
        Assert.That(new RackFirstWalk().Follow(Array.Empty<RackFirstTree>(), null).Step, Is.EqualTo(RackStep.Crop), "nor does an empty rack stop the walk");
    }

    [Test]
    public void BothWalksDistinguishFirstThinningFromMaturity()
    {
        var own = Panel(new RackFirstReport { Step = RackStep.OwnCrop });
        static void CheckSpacing(string text)
        {
            Assert.That(text, Does.Match("first thinning.*5 to 7 metres.*maturity.*10 to 12 metres"));
            Assert.That(text, Does.Contain("Look up to compare neighbouring crowns"));
        }
        CheckSpacing(own.Copy);
        foreach (int left in new[] { 0, 3 })
        {
            var half = new RackHalfReport { Target = 1 };
            half.Remaining.AddRange(new[] { "S1", "S2", "S3" }.Take(left));
            string copy = RackCoach.Text(RackStep.HalfCrop, half, true, Name, _ => "").copy;
            CheckSpacing(copy);
            Assert.That(copy, Does.Contain("one or two competitors to fell"));
            Assert.That(copy.Contains("Press L"), Is.EqualTo(left > 0), "the Lens is worth opening only while something is suggested");
        }
    }

    [Test]
    public void TheInspectorExplainsOnlyWhatTheEngineSent()
    {
        var first = new RackFirstReport { Step = RackStep.FirstCrop, Starter = Starter, HabitatTree = Kept };
        string note = RackCoach.InspectNote(first, Starter, "Straight bole", "ClassA", "Dominant");
        Assert.That(note, Does.Contain("stem is straight").And.Contain("Class A").And.Contain("Dominant").And.Contain("Overlapping rings mean crowded crowns"));
        note = RackCoach.InspectNote(first, Starter, "Coarse branching", null, null);
        Assert.That(note, Does.Not.Contain("straight").And.Not.Contain("Class A").And.Not.Contain("Dominant"));
        Assert.That(RackCoach.InspectNote(first, Rival, "Straight bole", "ClassA", "Dominant"), Is.Null);
        first.Step = RackStep.HabitatMark;
        Assert.That(RackCoach.InspectNote(first, Kept, "Coarse branching", "ClassC", "CoDominant"),
            Does.Contain("wildlife").And.Contain("does not need releasing here"));
    }

    // The Lens.

    [Test]
    public void TheLensGoesFromCropToHabitatToOff()
    {
        var display = new RackDisplay();
        var seen = new List<RackLens> { display.Lens(RackStep.OwnCrop) };
        for (int i = 0; i < 4; i++)
        {
            Assert.That(display.CycleLens(RackStep.OwnCrop), Is.True);
            seen.Add(display.Lens(RackStep.OwnCrop));
        }
        Assert.That(seen, Is.EqualTo(new[] { RackLens.Off, RackLens.Crop, RackLens.Habitat, RackLens.Off, RackLens.Crop }));
        display.FollowStep(RackStep.OwnRival);
        Assert.That(display.Lens(RackStep.OwnRival), Is.EqualTo(RackLens.Crop), "it stays as it was set, so the dimmed rings show after a mark");
    }

    [Test]
    public void TheLensIsShutWhileTheGuidePointsAndUnderTheTablet()
    {
        var display = new RackDisplay();
        foreach (var step in new[] { RackStep.FirstInspect, RackStep.FirstCrop, RackStep.FirstRival, RackStep.HabitatInspect, RackStep.HabitatMark })
        {
            Assert.That(display.CycleLens(step), Is.False, $"{step}");
            Assert.That(display.Lens(step), Is.EqualTo(RackLens.Off));
        }
        display.CycleLens(RackStep.OwnCrop);
        Assert.That(display.Lens(RackStep.HabitatInspect), Is.EqualTo(RackLens.Off), "off again if a cleared mark leads back");
        Assert.That(display.Lens(RackStep.OwnCrop), Is.EqualTo(RackLens.Crop));
        display.Toggle();
        Assert.That(display.CycleLens(RackStep.OwnCrop), Is.False, "the tablet is up");
        display.Toggle();
        Assert.That(display.Lens(RackStep.OwnCrop), Is.EqualTo(RackLens.Crop));
    }

    // Walks other than the first one: the steps about suggested trees still show them unasked, and the rest open without.
    [Test]
    public void OtherWalksLoseNothing()
    {
        var display = new RackDisplay();
        Assert.That(display.Lens(RackStep.Crop), Is.EqualTo(RackLens.Crop));
        Assert.That(display.Lens(RackStep.Habitat), Is.EqualTo(RackLens.Habitat));
        foreach (var step in new[] { RackStep.Free, RackStep.HalfCrop, RackStep.HalfRival, RackStep.Tablet, RackStep.Review })
            Assert.That(display.Lens(step), Is.EqualTo(RackLens.Off), $"{step}");
        display.FollowStep(RackStep.Crop);
        display.CycleLens(RackStep.Crop);
        display.CycleLens(RackStep.Crop);
        display.FollowStep(RackStep.Habitat);
        Assert.That(display.Lens(RackStep.Habitat), Is.EqualTo(RackLens.Habitat), "the next such step shows its trees again");
    }

    // The rings.

    static List<PlannedRing> Rings(RackLens lens, string spotlight = null, IReadOnlyCollection<string> spaced = null, string crop = null, params RackRank[] focus)
    {
        var trees = new[] { Starter, Rival, Kept, Second, "P", "Q", "gone" }.Select((id, i) =>
            new RingTree(id, id == crop ? "CropTree" : "", new Vector3(i * 4, 0, 5), 2, 30, false, true, true, id == Kept || id == Second));
        return RackRingPlan.Rings(trees, RackStand.Suggesting(lens), new[] { Starter, "P", "Q" }, focus, _ => 0, null, true, spaced, spotlight,
            spotlight == Kept ? RingKind.HabitatCandidate : RingKind.CropCandidate);
    }

    [Test]
    public void HabitatSpotlightUsesTheWhiteMarkColour()
    {
        var outer = Rings(RackLens.Off, Kept).Single(r => r.Kind != RingKind.HabitatCandidate);
        Assert.That(RackRings.Colour(outer.Kind), Is.EqualTo(RackRings.Colour(RingKind.Habitat)));
        Assert.That(RackRings.Colour(outer.Kind), Is.Not.EqualTo(RackRings.Colour(RingKind.Focus)));
    }

    [Test]
    public void TheSpotlightLeavesEveryOtherSuggestionOut()
    {
        var rings = Rings(RackLens.Off, Starter, null, null, new RackRank(Rival, 1));
        Assert.That(rings.Select(r => (r.Tree.Id, r.Kind)), Is.EquivalentTo(new[] {
            (Starter, RingKind.Focus), (Starter, RingKind.CropCandidate), (Rival, RingKind.Competitor) }));
        Assert.That(rings.Single(r => r.Kind == RingKind.Focus).Radius, Is.GreaterThan(rings.Single(r => r.Kind == RingKind.CropCandidate).Radius));
        Assert.That(Rings(RackLens.Off, Kept).Select(r => (r.Tree.Id, r.Kind)), Is.EquivalentTo(new[] { (Kept, RingKind.HabitatFocus), (Kept, RingKind.HabitatCandidate) }));
    }

    [Test]
    public void TheLensRingsItsOwnKindOnly()
    {
        Assert.That(Rings(RackLens.Crop).Select(r => (r.Tree.Id, r.Kind)), Is.EquivalentTo(new[] { Starter, "P", "Q" }.Select(id => (id, RingKind.CropCandidate))));
        Assert.That(Rings(RackLens.Habitat).Select(r => (r.Tree.Id, r.Kind)), Is.EquivalentTo(new[] { Kept, Second }.Select(id => (id, RingKind.HabitatCandidate))));
        // Off hides suggestions, never a mark or a competitor.
        Assert.That(Rings(RackLens.Off, null, null, "P", new RackRank(Rival, 2)).Select(r => (r.Tree.Id, r.Kind)),
            Is.EquivalentTo(new[] { ("P", RingKind.Crop), (Rival, RingKind.Competitor) }));
    }

    [Test]
    public void AWithdrawnSuggestionIsDrawnFaint()
    {
        var rings = Rings(RackLens.Crop, null, new[] { "gone", "P" }, "P");
        Assert.That(rings.Where(r => r.Spaced).Select(r => r.Tree.Id), Is.EqualTo(new[] { "gone" }), "a marked tree has its own ring");
        Assert.That(rings.Count(r => r.Kind == RingKind.CropCandidate && !r.Spaced), Is.EqualTo(2));
        Assert.That(RackRingPlan.SpacedDim, Is.LessThan(.5f));
    }

    // What the engine withdraws.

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

    // The marker.

    static readonly Rect Free = Rect.MinMaxRect(.3f, .1f, .85f, .92f);
    static (CueSide Side, Vector2 Centre) Place(float x, float y, float depth, float turn, CueSide before = CueSide.Over) =>
        RackCues.Place(new RackCue("Tree 99", 12, new Vector3(x, y, depth), turn), before, new Vector2(.1f, .06f), Free);

    [Test]
    public void TheMarkerStandsOverTheTrunkOrAtTheSideToTurnTo()
    {
        var seen = Place(.6f, .7f, 12, 5);
        Assert.That(seen, Is.EqualTo((CueSide.Over, new Vector2(.6f, .7f))));
        Assert.That(Place(.6f, .2f, 12, 5).Centre.y, Is.EqualTo(RackCues.LowestOver), "never over the bark at the aim point");
        Assert.That(Place(.6f, 1.6f, 2, 5).Centre.y, Is.LessThan(Free.yMax));
        Assert.That(Place(-.4f, .5f, 9, -50).Side, Is.EqualTo(CueSide.Left));
        Assert.That(Place(1.4f, .5f, 9, 50).Side, Is.EqualTo(CueSide.Right));
        Assert.That(Place(.1f, .5f, 9, -30).Side, Is.EqualTo(CueSide.Left), "in view, but under the guide panel");
        // Behind the player the projected point is mirrored and must not be used.
        Assert.That(Place(.6f, .5f, -9, 130).Side, Is.EqualTo(CueSide.Right));
        Assert.That(Place(.6f, .5f, -9, -130).Side, Is.EqualTo(CueSide.Left));
        // Straight behind, it does not hop between the sides.
        Assert.That(Place(.5f, .5f, -9, -179, CueSide.Right).Side, Is.EqualTo(CueSide.Right));
        Assert.That(Place(.5f, .5f, -9, 179, CueSide.Left).Side, Is.EqualTo(CueSide.Left));
        for (float turn = -180; turn <= 180; turn += 7)
            foreach (float x in new[] { -3f, 0, .29f, .31f, .5f, .84f, .99f, 4 })
            {
                var at = Place(x, .5f, Mathf.Abs(turn) < 90 ? 5 : -5, turn).Centre;
                Assert.That(at.x, Is.InRange(Free.xMin + .049f, Free.xMax - .049f));
                Assert.That(at.y, Is.InRange(Free.yMin, Free.yMax));
            }
        Assert.That(RackCues.Words(new RackCue("Tree 99", 11.6f, Vector3.zero, 170)), Is.EqualTo("Tree 99   ·   12 m\nBehind you"));
        Assert.That(default(RackCue).Shown, Is.False);
    }

    // The Tree Inspector.

    [Test]
    public void ThePaintGoesOnWithTheInspectorOpenButNotUnderATabletOrMenu()
    {
        Assert.That(RackGestures.CanSpray(true, true, true, false), Is.True, "an open inspector is not asked about at all");
        Assert.That(RackGestures.CanSpray(true, true, true, false, tabletRaised: true), Is.False);
        Assert.That(RackGestures.CanSpray(true, true, true, menuKey: true), Is.False);
        Assert.That(RackGestures.CanSpray(true, false, true, false), Is.False, "a free cursor clicks buttons");
        Assert.That(RackGestures.CanSpray(true, true, false, false), Is.False, "the first frame back from the menu");
        Assert.That(RackGestures.Inspected("A", "B", "CropTree", false), Is.EqualTo("B"), "with a can in hand the readout is of the aimed tree");
        Assert.That(RackGestures.Inspected("A", "B", null, true), Is.EqualTo("B"), "so is a click that clears a mark");
        Assert.That(RackGestures.Inspected("A", "B", null, false), Is.EqualTo("A"));
        Assert.That(RackGestures.Inspected("A", null, "CropTree", true), Is.EqualTo("A"), "looking up into the crown");
        Assert.That(RackGestures.Inspected(null, "B", "CropTree", true), Is.Null, "nothing opens by itself");
    }

    [Test]
    public void TheKeybarNamesTheLensAndTheInspectorItsCan()
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var map = new RackMapSummary(0, Rect.MinMaxRect(0, 0, 20, 40), Array.Empty<RackCrown>());
        string Drawn(RackLens? lens, RackPage page, string spray, string note = null, string badge = null, RackStep step = RackStep.OwnCrop)
        {
            hud.Render(new RackHudState(0, 1, 2, true, true, false, false, true, false, null, null, null, null, badge, null, spray, null, null,
                page, default, default, default, Vector2.up, new RackDisplay(), new[] { map }, step, false, null, null, null, 0, Vector3.zero,
                Panel(new RackFirstReport { Step = RackStep.OwnCrop }), lens: lens, inspectNote: note));
            return string.Join("\n", root.Query<Label>().ToList().Select(l => l.text));
        }
        Assert.That(Drawn(RackLens.Crop, RackPage.Hidden, null), Does.Contain("L Lens: Crop Candidates"));
        Assert.That(Drawn(RackLens.Habitat, RackPage.Hidden, null), Does.Contain("L Lens: Habitat Candidates"));
        Assert.That(Drawn(RackLens.Off, RackPage.Hidden, null), Does.Contain("L Lens: Off"));
        Assert.That(Drawn(null, RackPage.Hidden, null), Does.Not.Contain("Lens: "));
        Assert.That(Drawn(null, RackPage.Hidden, null), Does.Contain("STEP 3 OF 3"));
        // The Inspector shows its keys as pills, one per action, as the 2D panel does.
        string[] Pills() => root.Query<Label>(className: "inspection-paint").ToList().Select(l => l.text).ToArray();
        Assert.That(Drawn(RackLens.Off, RackPage.Inspect, "CropTree", "Why"), Does.Contain("Why"));
        Assert.That(Pills(), Is.EqualTo(new[] { "Blue can in hand", "Left-click · Spray" }));
        Drawn(RackLens.Off, RackPage.Inspect, null);
        Assert.That(Pills(), Is.EqualTo(new[] { "C · Blue can", "Left-click · Spray" }));
        Drawn(null, RackPage.Inspect, "PendingFell", "Why", step: RackStep.HabitatMark);
        Assert.That(Pills(), Is.EqualTo(new[] { "Orange can in hand", "H · White can for this tree" }), "the wrong can is not offered on a guided tree");
        Drawn(RackLens.Off, RackPage.Inspect, "PendingFell");
        Assert.That(Pills(), Is.EqualTo(new[] { "Orange can in hand", "Left-click · Spray" }), "any other tree is the player's choice");
        Drawn(null, RackPage.Inspect, "PendingFell", "Why", "Crop Tree", RackStep.FirstRival);
        Assert.That(Pills(), Is.EqualTo(new[] { "Left-click · Its competitors", "Right-click · Clear" }), "a click on a Crop Tree opens its list");
        Assert.That(root.Query<Button>(className: "inspection-close").ToList().Select(b => b.text), Is.EqualTo(new[] { "E · Close" }));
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

    void Note(string text, string trace, LogType type)
    {
        if (type != LogType.Log && type != LogType.Warning && !text.StartsWith("Destroy may not be called from edit mode") &&
            !text.StartsWith("Instantiating material due to calling renderer.material")) errors.Add(text);
    }

    [SetUp] public void Open()
    {
        before = new HashSet<GameObject>(Object.FindObjectsByType<GameObject>(FindObjectsInactive.Include));
        errors.Clear();
        kept = PlayerPrefs.GetString(RackSpacing.Key, "");
        half = PlayerPrefs.GetString(RackHalfMemory.Key, "");
        PlayerPrefs.DeleteKey(RackSpacing.Key);
        PlayerPrefs.DeleteKey(RackHalfMemory.Key);
        Application.logMessageReceived += Note;
    }

    [TearDown] public void Close()
    {
        Application.logMessageReceived -= Note;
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

    void Run(Bridge bridge, Func<Walk, Task> play, string stage = "pocket")
    {
        LogAssert.ignoreFailingMessages = true;     // Note decides which errors matter.
        Clear();
        var walk = new Walk();
        if (!Camera.main) new GameObject("Eye", typeof(Camera)) { tag = "MainCamera" };
        var player = new GameObject("Walker", typeof(CharacterController), typeof(ForestPlayer)).GetComponent<ForestPlayer>();
        var art = new GameObject("Art", typeof(ForestTreeSpawner)).GetComponent<ForestTreeSpawner>();
        RackSessionTests.Run(bridge, session => play(walk), stage, plant: session =>
        {
            walk.Session = session;
            walk.Stand = new RackStand(session, art, Array.Empty<ResourceRequest>());
            return snapshot => walk.Stand.PlantRack(player, snapshot);
        }, here: true);
    }

    [Test]
    public void PreviewFollowsOnlyConfirmedFellsAndRestoresEveryRenderer()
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
            Assert.That(rival.All(r => r.forceRenderingOff), Is.True);
            Assert.That(other.Any(r => r.forceRenderingOff), Is.False);
            Assert.That(walk.Ringed(RingKind.Pending, rank: 1), Does.Contain(Rival));
            Assert.That(bridge.Proposals.Count, Is.EqualTo(sent));
            await walk.Mark(Second, "PendingFell");
            Assert.That(other.All(r => r.forceRenderingOff), Is.True);
            await walk.Mark(Rival, "");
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
            Assert.That(Model("q2").All(r => r.forceRenderingOff), Is.True);
            await walk.Mark("q2", "");
            Assert.That(walk.Stand.Previewing, Is.False);
            Assert.That(other.Any(r => r.forceRenderingOff), Is.False);
        });
    }

    [Test]
    public void NotebookShowsTheInspectedTreeAndEngineRanks()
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
            foreach (string fact in new[] { "Rack 1 · Tree 99", "SITKA SPRUCE · LIVING", "· Straight bole",
                "Class A", "Co-dominant", "Crop Tree", "C" })
                Assert.That(words, Does.Contain(fact));
            // The three size boxes, in the 2D panel's order: each name, then its figure and unit.
            var stats = sheet.Query(className: "inspection-stat").ToList()
                .Select(b => string.Join(" ", b.Query<Label>().ToList().Select(l => l.text))).ToArray();
            Assert.That(stats, Is.EqualTo(new[] { "DIAMETER 24.7 cm", "HEIGHT 18.4 m", "CROWN RADIUS 1.5 m" }));
            // Then the stem form and crown class, then the defect note, each separator starting the words after it.
            Assert.That(sheet.Q(className: "inspection-form").Query<Label>().ToList().Select(l => l.text),
                Is.EqualTo(new[] { "Stem form", "Class A", "· Crown", "Co-dominant", "· Straight bole" }));
            var rows = sheet.Query(className: "inspection-row").ToList();
            Assert.That(rows, Has.Count.EqualTo(2));
            string[] Cells(int index) => rows[index].Query<Label>().ToList().Select(l => l.text).ToArray();
            Assert.That(Cells(0), Is.EqualTo(new[] { "2", RackStand.Name(1, Second), "14.0 cm", "5.0 m" }));
            Assert.That(Cells(1), Is.EqualTo(new[] { "5", RackStand.Name(1, Rival), "32.0 cm", "3.0 m" }));
            Assert.That(state.Ranks[Starter].Select(r => r.Rank), Is.EqualTo(new[] { 2, 5 }));
            Assert.That(sheet.Q(className: "inspection-portrait").style.backgroundImage.value.texture.name,
                Is.EqualTo("sitka-spruce-crop"));
            return Task.CompletedTask;
        });
    }

    [Test]
    public void InspectorBadgesShowForACompetitorMarkedToFellAndOneMarkedAsACropTree()
    {
        var bridge = Woodland("s1-pocket", (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "CropTree"));
        JToken Tree(string id) => bridge.Data["trees"].Single(t => (string)t["treeId"] == id);
        Tree(Starter)["heightM"] = 18.4f;
        // Exactly 1 m shorter is still level; anything more than 1 m taller is taller.
        Tree(Second)["heightM"] = 17.4f;
        Tree(Rival)["heightM"] = 19.5f;
        Tree(Rival)["form"]["timberQualityClass"] = "ClassC";
        Tree(Rival)["form"]["defectNote"] = "Forked stem";
        Tree(Kept)["form"]["timberQualityClass"] = "ClassB";
        Tree(Kept)["heightM"] = 14f;
        bridge.Ranking[Starter] = new JArray(
            new JObject { ["treeId"] = Rival, ["rank"] = 1 },
            new JObject { ["treeId"] = Second, ["rank"] = 2 },
            new JObject { ["treeId"] = Kept, ["rank"] = 3 });
        Run(bridge, walk =>
        {
            walk.Stand.InspectAimed(Starter);
            var state = walk.Frame();
            var root = new VisualElement();
            new RackWalkHud(root).Render(state);
            var sheet = root.Q(className: "inspector");
            var tags = sheet.Query<RackFieldTag>().ToList();
            Assert.That(tags.Select(t => t.Value.Rank), Is.EqualTo(new[] { 1, 2, 3 }), "every ranked competitor keeps its number");
            Assert.That(tags.Select(t => t.Value.Stem), Is.EqualTo(new[] { StemIcon.Forked, StemIcon.Straight, StemIcon.Sweep }));
            Assert.That(tags.Select(t => t.Value.Height), Is.EqualTo(new[] { HeightIcon.Taller, HeightIcon.Level, HeightIcon.Shorter }));
            Assert.That(tags.Select(t => t.Q<Label>().text), Is.EqualTo(new[] { "1", "2", "3" }));
            // The symbol key names every icon these badges use.
            var key = sheet.Q(className: "inspection-symbols").Query<Label>().ToList().Select(l => l.text).ToArray();
            Assert.That(key, Is.EqualTo(new[] { "Straight", "Sweep", "Forked", "Taller", "Level", "Shorter" }));
            return Task.CompletedTask;
        });
    }

    [TestCase(true)]
    [TestCase(false)]
    public void NotebookDistinguishesMissingAndEmptyRankLists(bool waiting)
    {
        var bridge = Woodland("s1-pocket", (Starter, "CropTree"));
        if (waiting) bridge.Ranking.Remove(Starter);
        else bridge.Ranking[Starter] = new JArray();
        Run(bridge, walk =>
        {
            var root = new VisualElement();
            var hud = new RackWalkHud(root);
            walk.Stand.InspectAimed(Starter);
            hud.Render(walk.Frame());
            var sheet = root.Q(className: "inspector");
            Assert.That(sheet.Query<Label>().ToList().Select(l => l.text), Does.Contain(
                waiting ? "Competitors are still being ranked." : "No ranked competitors."));
            walk.Stand.InspectAimed(Rival);
            hud.Render(walk.Frame());
            Assert.That(sheet.Q(className: "inspection-competitors"), Is.Null);
            Assert.That(sheet.Query<Label>().ToList().Select(l => l.text), Does.Contain("No mark"));
            return Task.CompletedTask;
        });
    }

    [TestCase("sitka-spruce")]
    [TestCase("sessile-oak")]
    [TestCase("beech")]
    [TestCase("scots-pine")]
    [TestCase("downy-birch")]
    [TestCase("common-alder")]
    public void NotebookPortraitRespectsRecordedState(string species)
    {
        void Check(string state, bool habitat, bool crop, int lifts)
        {
            string path = RackInspection.PortraitPath(species, true, habitat, crop, lifts);
            Assert.That(path, Is.EqualTo($"TreePortraits/{species}-{state}"));
            Assert.That(Resources.Load<Texture2D>(path), Is.Not.Null);
            Assert.That(RackInspection.PortraitPath(species, false, habitat, crop, lifts), Is.Null);
            Assert.That(RackInspection.PortraitPath("unknown", true, habitat, crop, lifts), Is.Null);
        }
        Check("woodland", false, false, 0);
        Check("pruned", false, false, 2);
        Check("crop", false, true, 1);
        Check("habitat", true, true, 1);
        Check("habitat", true, false, 0);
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

    [Test]
    public void TheWholeFirstWalkAgainstTheBridge()
    {
        var bridge = Woodland();
        Run(bridge, async walk =>
        {
            var now = walk.Frame();
            Assert.That((now.Step, now.Cue.Tree, now.Lens), Is.EqualTo((RackStep.FirstInspect, "Tree 99", (RackLens?)null)));
            Assert.That(walk.Ringed(RingKind.Focus), Is.EqualTo(new[] { Starter }));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EqualTo(new[] { Starter }), "all other suggestions are off");
            Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.Empty);
            Assert.That(walk.Ringed(RingKind.Competitor, rank: 1), Is.EqualTo(new[] { Rival }));
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Notice, Does.Contain("step 3"));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EqualTo(new[] { Starter }), "L changes nothing yet");

            walk.Stand.Look(Starter);
            now = walk.Frame();
            Assert.That((now.Step, now.Page, now.Cue.Shown), Is.EqualTo((RackStep.FirstCrop, RackPage.Inspect, false)));
            Assert.That(now.InspectNote, Does.Contain("strong Crop Tree"));
            Assert.That(walk.Ringed(RingKind.Focus), Is.EqualTo(new[] { Starter }), "the rings stay while the inspector explains them");
            now = await walk.Mark(Starter, "CropTree");
            Assert.That(RackInspection.Status(now.Inspection.Mark), Is.EqualTo("Crop Tree"), "the open readout shows the new mark");
            Assert.That((now.Step, now.Cue.Tree), Is.EqualTo((RackStep.FirstRival, "Tree 93")));
            Assert.That(walk.Ringed(RingKind.Focus), Is.EqualTo(new[] { Rival }));

            now = await walk.Mark(Rival, "PendingFell");
            Assert.That((now.Step, now.Cue.Tree), Is.EqualTo((RackStep.HabitatInspect, "Tree 122")));
            Assert.That(walk.Ringed(RingKind.HabitatCandidate), Is.EqualTo(new[] { Kept }), "and not the other suggested one");
            Assert.That(walk.Ringed(RingKind.HabitatFocus), Is.EqualTo(new[] { Kept }));
            Assert.That(walk.Ringed(RingKind.Focus), Is.Empty);
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.Empty);

            now = await walk.Mark(Kept, "HabitatTree");
            Assert.That(walk.Session.Complete, Is.True, "the Woodland Map's own targets are met");
            Assert.That((now.Step, now.Complete, now.Cue.Shown, now.Lens), Is.EqualTo((RackStep.OwnCrop, false, false, (RackLens?)RackLens.Off)));
            Assert.That(now.Guide.Ready, Is.False);
            Assert.That(RackWalkHud.ObjectiveLine(true, now.Step, false, now.Guide.Ready), Does.Not.Contain(RackCoach.ReturnLabel));
            Assert.That(walk.Ringed(RingKind.Focus), Is.Empty);

            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Lens, Is.EqualTo(RackLens.Crop));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(new[] { "P", "Q", "n2" }));
            Assert.That(walk.Ringed(RingKind.CropCandidate, faint: true), Is.EqualTo(new[] { "n1" }), "the engine withdrew it when Tree 99 was marked");
            now = await walk.Mark("Q", "CropTree");
            Assert.That((now.Step, now.Guide.Part), Is.EqualTo((RackStep.OwnRival, 3)));
            Assert.That(walk.Ringed(RingKind.CropCandidate, faint: true), Is.EquivalentTo(new[] { "n1", "n2" }));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EqualTo(new[] { "P" }));
            await walk.Mark("Q", "");
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(new[] { "P", "Q", "n2" }), "cleared, they are suggested again");
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Lens, Is.EqualTo(RackLens.Habitat));
            Assert.That(walk.Ringed(RingKind.HabitatCandidate, apart: RackRings.Apart), Is.EqualTo(new[] { Second }), "outside its ring as a rival");
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Frame().Lens, Is.EqualTo(RackLens.Off));
            Assert.That(walk.Ringed(RingKind.Crop), Is.EqualTo(new[] { Starter }), "Off leaves the marks");

            await walk.Mark("Q", "CropTree");
            now = await walk.Mark("q1", "PendingFell");
            Assert.That((now.Step, now.Guide.Checks[2]), Is.EqualTo((RackStep.OwnCrop, "Crop Trees you choose, with competitors  1/2")));
        });
        // Closed half-way and opened again.
        Run(bridge, async walk =>
        {
            var now = walk.Frame();
            Assert.That((now.Step, now.Guide.Checks[2]), Is.EqualTo((RackStep.OwnCrop, "Crop Trees you choose, with competitors  1/2")));
            await walk.Mark("P", "CropTree");
            now = await walk.Mark("p2", "PendingFell");
            Assert.That((now.Step, now.Complete, now.Guide.Ready), Is.EqualTo((RackStep.Review, true, true)));
            Assert.That(now.Guide.Copy, Does.Contain("first half of Rack 1"));
            Assert.That((await walk.Mark("p2", "")).Step, Is.EqualTo(RackStep.OwnRival), "a cleared mark leads back");
        });
    }

    // Act 3: the first half is marked, the Lens waits to be asked, and the way back opens when the second half is done.
    [Test]
    public void TheReturnWalkFinishesTheSecondHalf()
    {
        var bridge = Woodland("s1-pocket", (Starter, "CropTree"), (Rival, "PendingFell"), (Kept, "HabitatTree"));
        Run(bridge, walk => { walk.Frame(); return Task.CompletedTask; });
        bridge.Data["objective"] = JObject.Parse("{id:'s1-replicate',targets:{CropTree:1,PendingFell:1},completeAt:{CropTree:1,PendingFell:1}}");
        // One more Crop Tree on the Woodland Map in between.
        bridge.Apply("P", "CropTree");
        bridge.Apply("p1", "PendingFell");
        Run(bridge, async walk =>
        {
            var now = walk.Frame();
            Assert.That((now.Step, now.Lens, now.Cue.Shown), Is.EqualTo((RackStep.Tablet, (RackLens?)RackLens.Off, false)));
            Assert.That(walk.Ringed(RingKind.Crop), Is.EquivalentTo(new[] { Starter, "P" }));
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.Empty);
            walk.Stand.CycleLens(walk.Display);
            walk.Frame();
            Assert.That(walk.Ringed(RingKind.CropCandidate), Is.EquivalentTo(new[] { "Q", "n2" }), "the half still to mark");
            now = await walk.Mark("Q", "CropTree");
            Assert.That(now.Step, Is.EqualTo(RackStep.HalfRival));
            Assert.That(walk.Ringed(RingKind.CropCandidate, faint: true), Is.EqualTo(new[] { "n2" }));
            now = await walk.Mark("q1", "PendingFell");
            Assert.That((now.Complete, now.Step), Is.EqualTo((true, RackStep.HalfHabitat)));
            walk.Display.Toggle();
            walk.Frame();
            walk.Stand.CycleLens(walk.Display);
            Assert.That(walk.Display.Lens(RackStep.HalfCrop), Is.EqualTo(RackLens.Crop), "L does nothing under the tablet");
            walk.Stand.TabletPicked(true, walk.Display);
            walk.Display.Toggle();
            now = walk.Frame();
            Assert.That(now.Step, Is.EqualTo(RackStep.Review));
            Assert.That(now.Guide.Copy, Does.Contain(RackCoach.ReturnHow));
        }, "replicate");
    }

    // What the first walk and the Woodland Map's marks withdrew is still dimmed on the return walk.
    [Test]
    public void TheReturnWalkDimsWhatEarlierMarksWithdrew()
    {
        var bridge = Woodland();
        Run(bridge, async walk => { walk.Frame(); await walk.Mark(Starter, "CropTree"); await walk.Mark(Rival, "PendingFell"); await walk.Mark(Kept, "HabitatTree"); });
        bridge.Data["objective"]["id"] = "s1-replicate";
        bridge.Apply("Q", "CropTree");
        Run(bridge, walk =>
        {
            walk.Frame();
            walk.Stand.CycleLens(walk.Display);
            walk.Frame();
            Assert.That(walk.Ringed(RingKind.CropCandidate, faint: true), Is.EquivalentTo(new[] { "n1", "n2" }));
            return Task.CompletedTask;
        }, "replicate");
    }

    [Test]
    public void AClickOnACropTreeOpensItsListAndShutsTheInspector() => Run(Woodland(), async walk =>
    {
        walk.Frame();
        await walk.Mark(Starter, "CropTree");
        walk.Stand.Look(Rival);
        Assert.That(walk.Frame().Page, Is.EqualTo(RackPage.Inspect));
        Assert.That(walk.Stand.ClickedCrop(Rival), Is.False, "any other tree is for the can");
        Assert.That(walk.Frame().Page, Is.EqualTo(RackPage.Inspect));
        Assert.That(walk.Stand.ClickedCrop(Starter), Is.True);
        var now = walk.Frame();
        Assert.That((now.Page == RackPage.Inspect, now.Competitors?.CropId, walk.Session.Sending), Is.EqualTo((false, Starter, false)));
        Assert.That(now.Cue.Shown, Is.False);
        walk.Display.FollowStep(RackStep.OwnCrop);
        walk.Stand.CycleLens(walk.Display);
        Assert.That(walk.Display.Lens(RackStep.OwnCrop), Is.EqualTo(RackLens.Off), "the open list hides the Lens, so L waits");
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
                Assert.That(now.Step, Is.EqualTo(any ? RackStep.FirstInspect : RackStep.Crop));
                Assert.That(now.Cue.Shown, Is.EqualTo(any));
                return Task.CompletedTask;
            });
        }
    }
}
