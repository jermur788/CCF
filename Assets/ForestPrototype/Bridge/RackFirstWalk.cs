using System;
using System.Collections.Generic;
using System.Linq;

// The first walk of Rack 1, read from the walk's own marks and the engine's ranked lists:
//   1. one guided Crop Tree and at least one of its rivals,
//   2. one guided Habitat Tree,
//   3. two Crop Trees the player chooses, each with a rival,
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
    // The rivals to point out for the guided Crop Tree, strongest first: at most two.
    public readonly List<string> Taught = new();
    // A second rival the player may still mark once the first is marked, or null. Never required.
    public string Second;
    public bool SecondIsHabitat;
    // Whether the guide mentions that second rival now: on the way to the Habitat Tree.
    public bool Offered => Second != null && Part == 2;
    // The tree the marker points to, or null, and the kind of mark it should get.
    public string Spotlight, SpotlightMark;
    // The mark the spotlighted tree carries by mistake, or null.
    public string WrongMark;
    // Another tree the player already keeps for wildlife.
    public string OtherHabitat;
    // Crop Trees with a marked rival. Own: how many of them are the player's own choices, up to Asked.
    public int Released, Own;
    public bool HabitatKept;
    public bool Complete => Step == RackStep.Review;
    // 1 to 3, for the panel's heading.
    public int Part => Step is RackStep.FirstInspect or RackStep.FirstCrop or RackStep.FirstRival or RackStep.Crop ? 1 :
        Step is RackStep.HabitatInspect or RackStep.HabitatMark or RackStep.Habitat ? 2 : 3;
}

internal sealed class RackFirstWalk
{
    // The lesson's trees on the Scenario 1 starter woodland. The Woodland Map's own steps name the same three.
    internal const string StarterCropTree = "MA-A-0099", StarterRival = "MA-A-0093", StarterHabitatTree = RackHalf.LessonHabitatTree;
    // How many Crop Trees the player chooses alone, and how many rivals are pointed out for the guided one.
    internal const int Asked = 2, RivalsShown = 2;

    string starter, habitat;
    bool cropSuggested, habitatSuggested;
    // passedOver: seen free on this walk while the engine did not suggest it.
    readonly HashSet<string> inspected = new(), suggested = new(), passedOver = new();

    public void Inspect(string id) => inspected.Add(id);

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
        report.Own = Math.Clamp(report.Released - 1, 0, Asked);
        // The Woodland Map asks for its lesson Habitat Tree by name. Anywhere else any Habitat Tree will do.
        var kept = trees.Where(t => t.Mark == "HabitatTree").Select(t => t.Id).ToList();
        report.HabitatKept = habitat == StarterHabitatTree ? kept.Contains(habitat) : kept.Count > 0;
        report.OtherHabitat = report.HabitatKept ? null : kept.FirstOrDefault();

        // A list left over from before the mark was cleared is not this tree's any more.
        if (starter != null) Teach(report, byId[starter].Mark == "CropTree" ? Ranked(starter) : null, byId);
        report.Step = Next(report, open, byId);
        if (report.Step is RackStep.FirstRival or RackStep.OwnRival)
        {
            report.Crop = open[0];
            report.Guided = report.Crop == starter;
            report.Unsuggested = passedOver.Contains(report.Crop) && !suggested.Contains(report.Crop);
            var ranked = Ranked(report.Crop);
            report.Awaiting = ranked == null;
            report.NoRival = ranked != null && !ranked.Any(id => byId.TryGetValue(id, out var t) && t.Fellable);
        }
        Point(report, byId);
        return report;
    }

    // The guided tree's rivals. Before it is painted the engine has ranked nothing, so only the lesson's own rival can be
    // named. Afterwards they are the engine's highest ranked ones whose crowns it calls Dominant or CoDominant.
    static void Teach(RackFirstReport report, IReadOnlyList<string> ranked, Dictionary<string, RackFirstTree> byId)
    {
        bool Usable(string id) => byId.TryGetValue(id, out var t) && t.Fellable;
        if (ranked == null)
        {
            if (report.Starter == StarterCropTree && Usable(StarterRival)) report.Taught.Add(StarterRival);
            return;
        }
        var usable = ranked.Where(Usable).ToList();
        var upper = usable.Where(id => byId[id].Upper).ToList();
        report.Taught.AddRange((upper.Count > 0 ? upper : usable).Take(RivalsShown));
        if (!ranked.Any(id => byId.TryGetValue(id, out var t) && t.Mark == "PendingFell")) return;
        report.Second = report.Taught.FirstOrDefault(id => byId[id].Mark == "");
        report.SecondIsHabitat = report.Second != null && byId[report.Second].Habitat;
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
        return open.Count > 0 ? RackStep.OwnRival : RackStep.OwnCrop;
    }

    // What the marker points to. Never a tree the player should choose alone.
    static void Point(RackFirstReport report, Dictionary<string, RackFirstTree> byId)
    {
        (report.Spotlight, report.SpotlightMark) = report.Step switch {
            RackStep.FirstInspect or RackStep.FirstCrop => (report.Starter, "CropTree"),
            RackStep.FirstRival when report.Guided => (report.Taught.FirstOrDefault(), "PendingFell"),
            RackStep.HabitatInspect or RackStep.HabitatMark => (report.HabitatTree, "HabitatTree"),
            _ => (null, null)
        };
        if (report.Spotlight != null && byId[report.Spotlight].Mark is not "" and var mark) report.WrongMark = mark;
    }
}
