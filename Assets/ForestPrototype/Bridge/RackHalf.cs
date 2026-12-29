using System.Collections.Generic;
using System.Linq;

// The Woodland Map's "second half of Rack 1" check, read from the walk's own data.
// It mirrors halfFigures in the 2D tutorial (checks.js, replicate mode) so the 3D guide
// never says "done" while the Woodland Map would still say "walk in 3D".
//
// What passes, as the Woodland Map counts it:
//  * at least Target NEW Crop Trees in the active half (z below the rack's middle), each
//    with at least one NEW Pending Fell that the engine ranks among its top-five rivals;
//  * every other Crop Tree in the rack still has some Pending Fell rival;
//  * at least Target Crop Trees in the first half (z at or above the middle);
//  * the lesson's first-half Habitat Tree (MA-A-0122) is still marked, and the plan is not approved.
// "New" means not marked that way when this step's walk began. Rivals come only from the
// engine's rivalsOf; this class makes no competition judgement of its own.
internal readonly struct RackHalfTree
{
    public readonly string Id, Mark;
    public readonly float Z;
    // Candidate: the engine suggests this tree as a Crop Tree at the latest reading.
    public readonly bool Living, Markable, Candidate;
    public RackHalfTree(string id, float z, bool living, string mark, bool markable = true, bool candidate = false) =>
        (Id, Z, Living, Mark, Markable, Candidate) = (id, z, living, mark ?? "", markable, candidate);
}

// The marks in the rack when this step's walk began.
internal sealed class RackHalfBaseline
{
    public readonly HashSet<string> Crop, Habitat, Fell;
    public RackHalfBaseline(IEnumerable<string> crop, IEnumerable<string> habitat, IEnumerable<string> fell)
    {
        Crop = new HashSet<string>(crop ?? Enumerable.Empty<string>());
        Habitat = new HashSet<string>(habitat ?? Enumerable.Empty<string>());
        Fell = new HashSet<string>(fell ?? Enumerable.Empty<string>());
    }

    public static RackHalfBaseline Of(IEnumerable<RackHalfTree> trees)
    {
        var list = trees.ToList();
        return new RackHalfBaseline(list.Where(t => t.Mark == "CropTree").Select(t => t.Id),
            list.Where(t => t.Mark == "HabitatTree").Select(t => t.Id),
            list.Where(t => t.Mark == "PendingFell").Select(t => t.Id));
    }
}

internal sealed class RackHalfReport
{
    public int Target, Marked, FirstCount, WithOneOrTwo;
    // Marks changed since the step began, anywhere in this rack: a Crop Tree, Habitat Tree or fell
    // that was not marked that way at the start, or a starting mark since cleared or changed.
    // The walk's tablet job leads the guide only while this is 0.
    public int Changed;
    public bool Approved;
    // New Crop Trees in the active half that still need a new marked rival: the one the player is
    // working on first, then the others in rack order.
    public readonly List<string> Unpaired = new();
    // Older Crop Trees (map marks) with no Pending Fell rival at all.
    public readonly List<string> OldUnpaired = new();
    // New Crop Trees whose engine rival list has not arrived yet.
    public readonly List<string> AwaitingRivals = new();
    // New Crop Trees placed in the first half: they do not count for this half.
    public readonly List<string> WrongHalf = new();
    // New Pending Fells that are no listed rival of any Crop Tree.
    public readonly List<string> StrayFells = new();
    // The lesson's first-half Habitat Tree, when it is no longer marked.
    public readonly List<string> ClearedHabitat = new();
    // The rack has no lesson Habitat Tree, so the Woodland Map's habitat condition can never be met.
    public bool HabitatUnknown;
    public bool DeadCrop;
    // Second-half Habitat Tree: never required by the Woodland Map, asked for by the owner.
    public bool HalfHabitat, HabitatAvailable;
    // Suggestions are optional. Any unmarked, paintable tree in the half can be chosen.
    public bool HabitatSuggested;
    // The Woodland Map's own check passes. Returning is worthwhile from here on.
    public bool Complete;

    // The FULL half, for guidance only: the trees the walk suggests as Crop Trees (RackHalf.Suggested)
    // in the active half, in the payload's order. The checklist, the floor rings and the tablet map
    // all show exactly these. The engine takes a tree off this list as marks are
    // confirmed near it, so the list shrinks to nothing as the half fills up. There is no Unity rule
    // about how many trees make a half: this is the Woodland Map's own list and nothing else.
    public readonly List<string> Remaining = new();
    // New Crop Trees in the active half, paired or not.
    public int New;
    // New Crop Trees whose ranked list holds no tree that could still be marked to fell.
    public readonly List<string> NoRival = new();
    // How many Crop Trees the half holds if every remaining candidate is marked.
    public int Full => System.Math.Max(Target, New + Remaining.Count);
    // The half is finished: the map's check passes and the engine suggests no further Crop Tree here.
    public bool Finished => Complete && Remaining.Count == 0;
}

internal static class RackHalf
{
    // The Woodland Map's lesson Habitat Tree (checks.js rack1Habitat names it).
    internal const string LessonHabitatTree = "MA-A-0122";

    // Whether a tree the engine ranks beside this one is, or could still be, a new Pending Fell.
    // Trees outside the rack are not in byId. True until a list has arrived: the guide never writes a
    // tree off on missing data.
    static bool Pairable(string crop, Dictionary<string, RackHalfTree> byId, ICollection<string> oldFells,
        IReadOnlyDictionary<string, IReadOnlyList<string>> known) =>
        known == null || !known.TryGetValue(crop, out var list) || list == null ||
        list.Any(id => byId.TryGetValue(id, out var t) && t.Living && t.Markable &&
            (t.Mark == "" || t.Mark == "PendingFell" && !oldFells.Contains(id)));

    // The one list of trees to suggest as Crop Trees: the engine's Crop Candidates below middle that
    // are still free, without those whose ranked competitors can none of them be marked to fell. One
    // comes back as soon as a competitor is free again. known: every ranked list the engine has sent.
    internal static List<string> Suggested(IReadOnlyList<RackHalfTree> trees, ICollection<string> oldFells,
        IReadOnlyDictionary<string, IReadOnlyList<string>> known, float middle)
    {
        var byId = trees.ToDictionary(t => t.Id);
        return trees.Where(t => t.Candidate && t.Living && t.Markable && t.Mark == "" && t.Z < middle && Pairable(t.Id, byId, oldFells, known))
            .Select(t => t.Id).ToList();
    }

    // active: the Crop Tree the player is releasing now (RackRelease), or null.
    internal static RackHalfReport Evaluate(IReadOnlyList<RackHalfTree> trees, RackHalfBaseline baseline,
        IReadOnlyDictionary<string, IReadOnlyList<string>> rivalsOf, float middle, int target, bool approved,
        IReadOnlyDictionary<string, IReadOnlyList<string>> known = null, string active = null)
    {
        known ??= rivalsOf;
        var report = new RackHalfReport { Target = target, Approved = approved };
        var byId = trees.ToDictionary(t => t.Id);
        var crops = trees.Where(t => t.Mark == "CropTree").ToList();
        var fells = new HashSet<string>(trees.Where(t => t.Mark == "PendingFell").Select(t => t.Id));
        bool Fresh(string id, string mark, HashSet<string> before) => byId[id].Mark == mark && !before.Contains(id);
        IEnumerable<string> RivalsOf(string crop) =>
            rivalsOf != null && rivalsOf.TryGetValue(crop, out var list) && list != null ? list : Enumerable.Empty<string>();

        report.DeadCrop = crops.Any(t => !t.Living);
        var living = crops.Where(t => t.Living).ToList();
        var first = living.Where(t => t.Z >= middle).ToList();
        var second = living.Where(t => t.Z < middle).ToList();
        report.FirstCount = first.Count;
        var group = second.Where(t => Fresh(t.Id, "CropTree", baseline.Crop)).ToList();
        report.New = group.Count;
        report.NoRival.AddRange(group.Select(t => t.Id).Where(id => !Pairable(id, byId, baseline.Fell, known)));
        report.Remaining.AddRange(Suggested(trees, baseline.Fell, known, middle));
        foreach (var crop in group)
        {
            var rivals = RivalsOf(crop.Id).ToList();
            bool linked = rivals.Any(r => fells.Contains(r) && Fresh(r, "PendingFell", baseline.Fell));
            if (rivals.Count(id => fells.Contains(id) && byId[id].Living && byId[id].Z < middle) is 1 or 2)
                report.WithOneOrTwo++;
            if (linked) report.Marked++;
            else
            {
                report.Unpaired.Add(crop.Id);
                if (rivalsOf == null || !rivalsOf.ContainsKey(crop.Id)) report.AwaitingRivals.Add(crop.Id);
            }
        }
        // The guide names the first of these, so the tree the player is working on comes first.
        if (active != null && report.Unpaired.Remove(active)) report.Unpaired.Insert(0, active);
        foreach (var crop in living.Where(t => !group.Contains(t)))
        {
            if (!RivalsOf(crop.Id).Any(fells.Contains)) report.OldUnpaired.Add(crop.Id);
            if (crop.Z >= middle && Fresh(crop.Id, "CropTree", baseline.Crop)) report.WrongHalf.Add(crop.Id);
        }
        var rivalling = new HashSet<string>(crops.SelectMany(c => RivalsOf(c.Id)));
        foreach (var id in fells)
            if (Fresh(id, "PendingFell", baseline.Fell) && !rivalling.Contains(id)) report.StrayFells.Add(id);

        // The Woodland Map asks for its lesson Habitat Tree by name and for no other. Following other
        // Habitat Trees here would make the guide stricter than the map, so it would disagree.
        var required = byId.ContainsKey(LessonHabitatTree) ? new[] { LessonHabitatTree } : new string[0];
        report.ClearedHabitat.AddRange(required.Where(id => byId[id].Mark != "HabitatTree"));
        report.HabitatUnknown = required.Length == 0;

        int Gone(HashSet<string> before, string mark) => before.Count(id => byId.TryGetValue(id, out var t) && t.Mark != mark);
        report.Changed = trees.Count(t => t.Mark == "CropTree" && !baseline.Crop.Contains(t.Id) ||
                t.Mark == "HabitatTree" && !baseline.Habitat.Contains(t.Id) || t.Mark == "PendingFell" && !baseline.Fell.Contains(t.Id)) +
            Gone(baseline.Crop, "CropTree") + Gone(baseline.Habitat, "HabitatTree") + Gone(baseline.Fell, "PendingFell");
        report.HalfHabitat = trees.Any(t => t.Living && t.Mark == "HabitatTree" && t.Z < middle);
        report.HabitatAvailable = trees.Any(t => t.Living && t.Markable && t.Mark == "" && t.Z < middle);
        report.Complete = !approved && !report.HabitatUnknown && report.ClearedHabitat.Count == 0 && !report.DeadCrop &&
            report.Unpaired.Count == 0 && report.OldUnpaired.Count == 0 &&
            report.FirstCount >= target && report.Marked >= target;
        return report;
    }
}

// A returning walk in the same step must count from where the step's first walk began, as the
// Woodland Map does. One small record in PlayerPrefs, replaced by the next step or woodland.
// It holds tree IDs only: no save data and nothing the engine reads.
internal static class RackHalfMemory
{
    internal const string Key = "CCF.RackWalk.HalfStart";

    internal static string Encode(string identity, RackHalfBaseline start) =>
        new Newtonsoft.Json.Linq.JObject {
            ["identity"] = identity,
            ["crop"] = new Newtonsoft.Json.Linq.JArray(start.Crop.OrderBy(id => id, System.StringComparer.Ordinal)),
            ["habitat"] = new Newtonsoft.Json.Linq.JArray(start.Habitat.OrderBy(id => id, System.StringComparer.Ordinal)),
            ["fell"] = new Newtonsoft.Json.Linq.JArray(start.Fell.OrderBy(id => id, System.StringComparer.Ordinal))
        }.ToString(Newtonsoft.Json.Formatting.None);

    // Null unless the record belongs to this identity and reads cleanly.
    internal static RackHalfBaseline Decode(string identity, string text)
    {
        if (string.IsNullOrEmpty(identity) || string.IsNullOrEmpty(text)) return null;
        try
        {
            var data = Newtonsoft.Json.Linq.JObject.Parse(text);
            if ((string)data["identity"] != identity) return null;
            IEnumerable<string> Ids(string key) => ((Newtonsoft.Json.Linq.JArray)data[key]).Select(id => (string)id);
            return new RackHalfBaseline(Ids("crop"), Ids("habitat"), Ids("fell"));
        }
        catch (System.Exception) { return null; }
    }

    // The walk's own starting marks, unless an earlier walk of this same step recorded its start.
    internal static RackHalfBaseline Recall(string identity, IReadOnlyDictionary<string, string> marks)
    {
        var now = new RackHalfBaseline(marks.Where(p => p.Value == "CropTree").Select(p => p.Key),
            marks.Where(p => p.Value == "HabitatTree").Select(p => p.Key), marks.Where(p => p.Value == "PendingFell").Select(p => p.Key));
        var earlier = Decode(identity, UnityEngine.PlayerPrefs.GetString(Key, ""));
        if (earlier != null) return earlier;
        if (string.IsNullOrEmpty(identity)) return now;
        UnityEngine.PlayerPrefs.SetString(Key, Encode(identity, now));
        UnityEngine.PlayerPrefs.Save();
        return now;
    }
}

// The engine's ranked competitor lists for this step, kept for a returning walk. The opening snapshot
// ranks only the trees that are Crop Trees at that moment, so without this a walk would forget why a
// tree it has cleared was no use, and send the player back to it. Only what the engine sent is kept,
// in the engine's order; whether a competitor can be marked is always read from the current marks.
//
// A record counts only under exactly the same RackSession.RankIdentity: the same session, rack, step
// and engine source token. Anything else, or anything odd in it, is forgotten: at worst a tree is then
// suggested once more, never wrongly hidden.
internal static class RackRankMemory
{
    internal const string Key = "CCF.RackWalk.RankedLists";

    internal static string Encode(string identity, IReadOnlyDictionary<string, IReadOnlyList<string>> lists)
    {
        var ranked = new Newtonsoft.Json.Linq.JObject();
        foreach (var pair in lists.OrderBy(p => p.Key, System.StringComparer.Ordinal)) ranked[pair.Key] = new Newtonsoft.Json.Linq.JArray(pair.Value);
        return new Newtonsoft.Json.Linq.JObject { ["identity"] = identity, ["ranked"] = ranked }.ToString(Newtonsoft.Json.Formatting.None);
    }

    // standing: whether this walk's snapshot has the tree. The engine ranks standing trees only.
    internal static Dictionary<string, IReadOnlyList<string>> Decode(string identity, string text, System.Func<string, bool> standing)
    {
        var lists = new Dictionary<string, IReadOnlyList<string>>();
        if (string.IsNullOrEmpty(identity) || string.IsNullOrEmpty(text)) return lists;
        try
        {
            var data = Newtonsoft.Json.Linq.JObject.Parse(text);
            if (data["identity"]?.Type != Newtonsoft.Json.Linq.JTokenType.String || (string)data["identity"] != identity ||
                data["ranked"] is not Newtonsoft.Json.Linq.JObject ranked) return lists;
            foreach (var pair in ranked)
            {
                if (!standing(pair.Key) || pair.Value is not Newtonsoft.Json.Linq.JArray list ||
                    list.Any(id => id.Type != Newtonsoft.Json.Linq.JTokenType.String)) continue;
                var ids = list.Select(id => (string)id).ToList();
                if (ids.All(id => id != pair.Key && standing(id)) && ids.Distinct().Count() == ids.Count) lists[pair.Key] = ids;
            }
            return lists;
        }
        catch (System.Exception) { return new Dictionary<string, IReadOnlyList<string>>(); }
    }

    internal static void Recall(RackSession session, System.Func<string, bool> standing) =>
        session.Remember(Decode(session.RankIdentity, UnityEngine.PlayerPrefs.GetString(Key, ""), standing));

    // Writes only when something new was learned, so an ordinary frame or mark costs no disk access.
    internal static void Keep(RackSession session)
    {
        if (string.IsNullOrEmpty(session.RankIdentity) || session.KnownRivals.Count == 0) return;
        string text = Encode(session.RankIdentity, session.KnownRivals);
        if (UnityEngine.PlayerPrefs.GetString(Key, "") == text) return;
        UnityEngine.PlayerPrefs.SetString(Key, text);
        UnityEngine.PlayerPrefs.Save();
    }
}
