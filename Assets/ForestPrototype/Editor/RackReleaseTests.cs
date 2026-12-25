using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;

// The competitors of the Crop Tree the player is releasing stay ringed until the player has finished with
// it. Before, the rings followed the guide's step and vanished as soon as one competitor was marked.
public sealed class RackReleaseTests
{
    const float Middle = 20;
    const int Target = 4;

    // The second half of Rack 1 as the walk sees it: two Crop Trees to be, with the bridge's ranked lists.
    sealed class Walk
    {
        public readonly Dictionary<string, string> Marks = new();
        public readonly Dictionary<string, IReadOnlyList<RackRank>> Ranks = new();
        public readonly RackRelease Release = new();
        readonly Dictionary<string, IReadOnlyList<RackRank>> known = new();
        readonly RackTutorial tutorial = new();
        readonly RackHalfBaseline start;
        // Trees the engine suggests as Crop Trees.
        public string[] Candidates = { "A", "B", "C" };

        public Walk()
        {
            foreach (var id in new[] { "A", "B", "C", "a1", "a2", "a3", "a4", "a5", "b1", "b2", "both" }) Marks[id] = "";
            for (int i = 0; i < Target; i++)
            {
                Marks["F" + i] = "CropTree";
                Marks["f" + i] = "PendingFell";
                Ranks["F" + i] = Ranked("f" + i, "g" + i);
                Marks["g" + i] = "";
            }
            Marks[RackHalf.LessonHabitatTree] = "HabitatTree";
            known["A"] = Ranked("a1", "a2", "both", "a4", "a5");
            known["B"] = Ranked("b1", "both", "b2");
            start = RackHalfBaseline.Of(Trees());
            tutorial.ObserveTabletPick(raised: true, insideSection: true);
        }

        static IReadOnlyList<RackRank> Ranked(params string[] ids) => ids.Select((id, i) => new RackRank(id, i + 1)).ToList();
        float Z(string id) => id[0] is 'F' or 'f' or 'g' or 'M' ? 30 : 10;
        List<RackHalfTree> Trees() => Marks.Select(p => new RackHalfTree(p.Key, Z(p.Key), true, p.Value, true, Candidates.Contains(p.Key))).ToList();

        // A mark the Woodland Map has confirmed. The ranked lists arrive later, with Refresh.
        public void Confirm(string id, string mark, bool undo = false)
        {
            Marks[id] = mark;
            Release.Marked(id, mark, !undo, crop => Marks[crop] == "CropTree");
        }

        public void Refresh()
        {
            foreach (var id in known.Keys)
                if (Marks[id] == "CropTree") Ranks[id] = known[id];
                else Ranks.Remove(id);
        }

        public RackHalfReport Report() => RackHalf.Evaluate(Trees(), start,
            Ranks.ToDictionary(p => p.Key, p => (IReadOnlyList<string>)p.Value.Select(r => r.Id).ToList()), Middle, Target, false, null, Release.Active);

        public RackStep Step() => tutorial.Step(Report(), false);

        // What stands on the floor now, as RackStand draws it (RackStandTests runs RackStand itself).
        public List<PlannedRing> Rings(bool marking = true)
        {
            var half = Report();
            var step = tutorial.Step(half, false);
            if (marking) Release.Add(RackRelease.Named(step, half));
            var trees = Marks.Select(p => new RingTree(p.Key, p.Value, new Vector3(5, 0, Z(p.Key)), 2, 20, false, true, Z(p.Key) < Middle, false));
            return RackRingPlan.Rings(trees, step, half.Remaining, Release.Competitors(Ranks), _ => 0, Release.Listed, marking);
        }

        public string[] Competitors() => Rings().Where(r => r.Kind == RingKind.Competitor)
            .OrderBy(r => r.Rank).ThenBy(r => r.Tree.Id).Select(r => r.Tree.Id).ToArray();
    }

    static Walk Releasing(string crop)
    {
        var walk = new Walk();
        walk.Confirm(crop, "CropTree");
        walk.Refresh();
        return walk;
    }

    [Test]
    public void SprayingOneCompetitorLeavesTheOthersRinged()
    {
        var walk = Releasing("A");
        Assert.That(walk.Step(), Is.EqualTo(RackStep.HalfRival));
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "a1", "a2", "both", "a4", "a5" }));

        walk.Confirm("a1", "PendingFell");
        Assert.That(walk.Step(), Is.EqualTo(RackStep.HalfCrop), "the guide moves on to the next Crop Tree");
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "a2", "both", "a4", "a5" }), "the other four still crowd it");
        Assert.That(walk.Rings().Where(r => r.Kind == RingKind.Competitor).Select(r => r.Rank), Is.EquivalentTo(new[] { 2, 3, 4, 5 }), "with the engine's own ranks");
        Assert.That(walk.Rings().Single(r => r.Tree.Id == "a1").Kind, Is.EqualTo(RingKind.Pending));
        Assert.That(walk.Rings().Where(r => r.Kind == RingKind.CropCandidate).Select(r => r.Tree.Id), Is.EquivalentTo(new[] { "B", "C" }), "beside the next candidates");

        // A refresh arriving late brings the same lists as new objects, and changes nothing.
        walk.Refresh();
        walk.Confirm("a2", "PendingFell");
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "both", "a4", "a5" }));
        // Undo, or a right-click, brings that competitor's ring back.
        walk.Confirm("a2", "", undo: true);
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "a2", "both", "a4", "a5" }));
        foreach (var id in new[] { "a2", "both", "a4", "a5" }) walk.Confirm(id, "PendingFell");
        Assert.That(walk.Competitors(), Is.Empty, "all marked: finished");
    }

    // No step of the guide may take the rings away, on any kind of walk.
    [Test]
    public void ACompetitorKeepsItsRingAtEveryStep()
    {
        foreach (RackStep step in System.Enum.GetValues(typeof(RackStep)))
            Assert.That(RackStand.RingFor(step, "", false, false, 3, 3), Is.EqualTo((RingKind.Competitor, 3)), $"{step}");
    }

    // The guide used to name the first unreleased Crop Tree in rack order, so a second Crop Tree showed no
    // competitors at all while the first still had none marked.
    [Test]
    public void TheCropTreeJustMarkedIsTheOneShownAndNamed()
    {
        var walk = Releasing("A");
        walk.Confirm("B", "CropTree");
        walk.Refresh();
        Assert.That(walk.Report().Unpaired, Is.EqualTo(new[] { "B", "A" }));
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "b1", "both", "b2" }));
        walk.Confirm("b1", "PendingFell");
        Assert.That(walk.Report().Unpaired[0], Is.EqualTo("A"), "now the guide goes back to the first");
        Assert.That(walk.Competitors(), Is.EquivalentTo(new[] { "both", "b2", "a1", "a2", "a4", "a5" }), "and B, not finished, keeps its rings");
        Assert.That(walk.Rings().Single(r => r.Tree.Id == "both").Rank, Is.EqualTo(2), "a shared competitor keeps its rank for the tree chosen last");
        walk.Confirm("a1", "PendingFell");
        Assert.That(walk.Step(), Is.EqualTo(RackStep.HalfCrop));
        Assert.That(walk.Competitors(), Is.EquivalentTo(new[] { "both", "b2", "a2", "a4", "a5" }));
    }

    [Test]
    public void ClearingOrUndoingTheCropTreeGoesBackToTheOneBefore()
    {
        var walk = Releasing("A");
        walk.Confirm("a1", "PendingFell");
        walk.Confirm("B", "CropTree");
        walk.Refresh();
        Assert.That(walk.Release.Crops, Is.EqualTo(new[] { "B" }), "starting on another Crop Tree finishes with this one");
        walk.Confirm("B", "", undo: true);
        Assert.That(walk.Release.Crops, Is.EqualTo(new[] { "A" }));
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "a2", "both", "a4", "a5" }));
        walk.Confirm("A", "");
        Assert.That(walk.Release.Crops, Is.Empty);
        Assert.That(walk.Competitors(), Is.Empty, "no Crop Tree, no competitors");
    }

    [Test]
    public void OpeningAnotherCropTreesListTurnsToThatTree()
    {
        var walk = Releasing("A");
        walk.Confirm("a1", "PendingFell");
        walk.Release.ClickList("F1", true);
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "g1" }));
        walk.Release.ClickList("F1", true);
        Assert.That(walk.Competitors(), Is.EqualTo(new[] { "g1" }), "and closing the list leaves them ringed");
        // Looking only: an open list shows its trees, and nothing stays afterwards.
        var looking = new Walk();
        looking.Release.ClickList("F1", false);
        Assert.That(looking.Rings(marking: false).Any(r => r.Tree.Id == "g1"), Is.True);
        looking.Release.CloseList();
        Assert.That(looking.Rings(marking: false), Is.Empty);
    }

    [Test]
    public void AReturningWalkShowsTheCropTreeTheGuideNames()
    {
        // Marked on an earlier walk of this step, with no competitor marked yet.
        var walk = Releasing("A");
        var back = new Walk();
        foreach (var pair in walk.Marks) back.Marks[pair.Key] = pair.Value;
        Assert.That(back.Competitors(), Is.Empty, "its list has not arrived");
        back.Refresh();
        Assert.That(back.Competitors(), Is.EqualTo(new[] { "a1", "a2", "both", "a4", "a5" }));
        back.Confirm("a1", "PendingFell");
        Assert.That(back.Competitors(), Is.EqualTo(new[] { "a2", "both", "a4", "a5" }));
        // The guide says "mark one of the red-ringed trees beside it" when an old release is undone.
        var fix = new Walk();
        fix.Marks["f2"] = "";
        for (int i = 0; i < Target; i++)
        {
            fix.Marks["N" + i] = "CropTree";
            fix.Marks["n" + i] = "PendingFell";
            fix.Ranks["N" + i] = new[] { new RackRank("n" + i, 1) };
        }
        Assert.That(fix.Step(), Is.EqualTo(RackStep.HalfFix));
        Assert.That(fix.Competitors(), Is.EqualTo(new[] { "f2", "g2" }));
    }

    [Test]
    public void ACompetitorThatIsAlsoACandidateShowsBoth()
    {
        var walk = Releasing("A");
        walk.Candidates = new[] { "B", "a4" };
        walk.Confirm("a1", "PendingFell");
        var both = walk.Rings().Where(r => r.Tree.Id == "a4").ToList();
        Assert.That(both.Select(r => r.Kind), Is.EqualTo(new[] { RingKind.Competitor, RingKind.CropCandidate }));
        Assert.That(both[0].Radius, Is.EqualTo(2), "the competitor's ring is the crown's own size");
        Assert.That(both[1].Radius, Is.EqualTo(2 + RackRings.Apart));
    }

    [Test]
    public void TheRingsAreRebuiltOnlyWhenTheListChanges()
    {
        var release = new RackRelease();
        release.Marked("A", "CropTree", true, _ => true);
        int version = release.Version;
        release.ClickList("A", true);
        release.Add("A");
        release.Add(null);
        release.Marked("a1", "PendingFell", true, _ => true);
        Assert.That(release.Version, Is.EqualTo(version));
        release.Add("B");
        Assert.That(release.Version, Is.GreaterThan(version));
        Assert.That(release.Active, Is.EqualTo("A"), "the guide's tree joins the player's, it does not replace it");
    }
}
