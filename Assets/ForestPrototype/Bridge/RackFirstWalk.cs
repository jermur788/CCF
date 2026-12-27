using System;
using System.Collections.Generic;
using System.Linq;

// The first walk of Rack 1, read from the walk's own marks and the engine's ranked lists:
//   1. one guided Crop Tree and at least one of its rivals,
//   2. one guided Habitat Tree,
//   3. two Crop Trees the player chooses, with optional rivals,
// and then back to the Woodland Map.
//
// Every step follows from the marks as they are now, so a cleared mark, Undo, marks made in another order and
// a walk that is opened again all land on the right step. Nothing here ranks or measures a tree. The server's
// own "complete" flag is not used: it is already true before the two Crop Trees of step 3.
internal readonly struct RackFirstTree
{
    public readonly string Id, Mark;
    // Markable: living, in this rack and tall enough for paint. Crop and Habitat: suggested by the engine now.
    // Upper: the engine calls its crown Dominant or CoDominant.
    public readonly bool Markable, Crop, Habitat, Upper;
    public RackFirstTree(string id, string mark, bool markable, bool crop, bool habitat, bool upper) =>
        (Id, Mark, Markable, Crop, Habitat, Upper) = (id, mark ?? "", markable, crop, habitat, upper);
    // Still to be decided, or already marked to fell.
    public bool Fellable => Markable && Mark is "" or "PendingFell";
}

internal sealed class RackFirstReport
{
    public RackStep Step;
    // The guided trees, or null when the engine suggests none.
    public string Starter, HabitatTree;
    // "Rack 1", for the way back.
    public string Rack;
    // The Crop Tree the guide is talking about: the first one while it has no rival, or one of the player's own.
    public string Crop;
    // Whether Crop is the guided tree rather than one the player chose.
    public bool Guided;
    // The player's first Crop Tree is one the engine never suggested on this walk.
    public bool Unsuggested;
    // Crop's ranked list has not arrived, or it holds no tree that can be marked to fell.
    public bool Awaiting, NoRival;
    // The tree the marker points to, or null, and the kind of mark it should get.
    public string Spotlight, SpotlightMark;
    // The mark the spotlighted tree carries by mistake, or null.
    public string WrongMark;
    // One linked release demonstrates the technique. Further choices need no removal.
    public int Released, Own;
    public bool HabitatKept, CoarseBranches;
    public bool Complete => Step == RackStep.Review;
    // 1 to 3, for the panel's heading.
    public int Part => Step is RackStep.FirstInspect or RackStep.FirstCrop or RackStep.FirstRival or RackStep.Crop ? 1 :
        Step is RackStep.HabitatInspect or RackStep.HabitatMark or RackStep.Habitat ? 2 : 3;
}

internal sealed class RackFirstWalk
{
    internal const string StarterCropTree = "MA-A-0099", StarterHabitatTree = RackHalf.LessonHabitatTree;
    internal const int Asked = 2;

    string starter, habitat;
    bool cropSuggested, habitatSuggested;
    // passedOver: seen free on this walk while the engine did not suggest it.
    readonly HashSet<string> inspected = new(), suggested = new(), passedOver = new();

    public void Inspect(string id) => inspected.Add(id);

    // Reopening a draft restores choices, never a tablet action. A change to
    // the marks invalidates the review even when the totals stay the same.
    bool raisedLastFrame, reviewed;
    int reviewedVersion = -1;
    public void Review(RackFirstReport report, bool raised, int version)
    {
        if (report.Step is RackStep.Review or RackStep.Tablet or RackStep.TabletInspect)
        {
            if (version != reviewedVersion) reviewed = false;
            if (raised && !raisedLastFrame)
            {
                reviewed = true;
                reviewedVersion = version;
            }
            report.Step = !reviewed ? RackStep.Tablet : raised ? RackStep.TabletInspect : RackStep.Review;
        }
        else reviewed = false;
        raisedLastFrame = raised;
    }

    // The lesson's own tree wherever the engine suggests it. On any other stand it is the first tree the engine lists
    // that is still free. The choice then stays, so the marker does not jump about while the lists are read again.
    static string Choose(string now, string named, ref bool wasSuggested, Dictionary<string, RackFirstTree> byId,
        IEnumerable<RackFirstTree> trees, Func<RackFirstTree, bool> candidate)
    {
        if (byId.TryGetValue(named, out var lesson) && lesson.Markable)
        {
            wasSuggested |= candidate(lesson) || lesson.Mark != "";
            if (wasSuggested) return named;
        }
        if (now != null && byId.TryGetValue(now, out var kept) && kept.Markable) return now;
        return trees.Where(t => t.Markable && t.Mark == "" && candidate(t)).Select(t => t.Id).FirstOrDefault();
    }

    // trees: this rack's trees in the order the bridge sent them. rivalsOf: the engine's ranked lists for the Crop Trees
    // of the latest reading. active: the Crop Tree the player is releasing now, or null.
    public RackFirstReport Follow(IReadOnlyList<RackFirstTree> trees, IReadOnlyDictionary<string, IReadOnlyList<string>> rivalsOf, string active = null)
    {
        var byId = trees.ToDictionary(t => t.Id);
        foreach (var tree in trees)
            if (tree.Crop) suggested.Add(tree.Id);
            else if (tree.Mark == "") passedOver.Add(tree.Id);
        starter = Choose(starter, StarterCropTree, ref cropSuggested, byId, trees, t => t.Crop);
        habitat = Choose(habitat, StarterHabitatTree, ref habitatSuggested, byId, trees, t => t.Habitat);

        IReadOnlyList<string> Ranked(string crop) => rivalsOf != null && rivalsOf.TryGetValue(crop, out var list) ? list : null;
        bool Has(string id, string mark) => byId.TryGetValue(id, out var t) && t.Mark == mark;
        bool Released(string crop) => Ranked(crop)?.Any(id => Has(id, "PendingFell")) == true;
        var crops = trees.Where(t => t.Markable && t.Mark == "CropTree").Select(t => t.Id).ToList();
        var open = crops.Where(id => !Released(id)).ToList();
        // The one the player is working on comes first.
        if (active != null && open.Remove(active)) open.Insert(0, active);

        var report = new RackFirstReport { Starter = starter, HabitatTree = habitat, Released = crops.Count - open.Count };
        report.Own = Math.Clamp(crops.Count - 1, 0, Asked);
        report.HabitatKept = trees.Any(t => t.Markable && t.Mark == "HabitatTree");
        report.Step = Next(report, open, byId);
        if (report.Step == RackStep.FirstRival)
        {
            // If one choice has no available rival, leave it in place. Prefer another
            // confirmed tree with a usable list over a dead end or a slow response.
            bool Usable(string id) => Ranked(id)?.Any(r => byId.TryGetValue(r, out var t) && t.Fellable) == true;
            report.Crop = open.FirstOrDefault(Usable) ?? open.FirstOrDefault(id => Ranked(id) == null) ?? open[0];
            report.Guided = report.Crop == starter;
            report.Unsuggested = passedOver.Contains(report.Crop) && !suggested.Contains(report.Crop);
            report.Awaiting = Ranked(report.Crop) == null;
            report.NoRival = !report.Awaiting && !Usable(report.Crop);
        }
        Point(report, byId);
        return report;
    }

    RackStep Next(RackFirstReport report, List<string> open, Dictionary<string, RackFirstTree> byId)
    {
        bool Looked(string id) => inspected.Contains(id) || byId[id].Mark != "";
        if (report.Released == 0)
            // Any Crop Tree the player has marked is followed, whether or not it is the guided one.
            return open.Count > 0 ? RackStep.FirstRival : starter == null ? RackStep.Crop :
                Looked(starter) ? RackStep.FirstCrop : RackStep.FirstInspect;
        if (!report.HabitatKept)
            return habitat == null ? RackStep.Habitat : Looked(habitat) ? RackStep.HabitatMark : RackStep.HabitatInspect;
        if (report.Own >= Asked) return RackStep.Review;
        return RackStep.OwnCrop;
    }

    // What the marker points to. Never a tree the player should choose alone.
    static void Point(RackFirstReport report, Dictionary<string, RackFirstTree> byId)
    {
        (report.Spotlight, report.SpotlightMark) = report.Step switch {
            RackStep.FirstInspect or RackStep.FirstCrop => (report.Starter, "CropTree"),
            RackStep.HabitatInspect or RackStep.HabitatMark => (report.HabitatTree, "HabitatTree"),
            _ => (null, null)
        };
        if (report.Spotlight == null || byId[report.Spotlight].Mark == "") return;
        // A retained alternative may be deliberate. Never ask to clear it.
        if (byId[report.Spotlight].Mark == "PendingFell") report.WrongMark = "PendingFell";
        else
        {
            bool crop = report.SpotlightMark == "CropTree";
            string other = byId.Values.FirstOrDefault(t => t.Markable && t.Mark == "" && (crop ? t.Crop : t.Habitat)).Id;
            report.Spotlight = other;
            if (crop) { report.Starter = other; report.Step = other == null ? RackStep.Crop : RackStep.FirstInspect; }
            else { report.HabitatTree = other; report.Step = other == null ? RackStep.Habitat : RackStep.HabitatInspect; }
        }
    }
}
