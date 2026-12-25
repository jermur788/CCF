using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;

// Trees the engine stopped suggesting as Crop Trees once a Crop Tree was marked. The Lens draws them dimmed instead of
// letting them vanish, so the room round a new Crop Tree can be seen.
//
// Nothing here measures a distance. It only compares two readings of the engine's own list: a tree that was on it, carries
// no mark, and is off it after a Crop Tree was marked in between. When the engine suggests the tree again it is an ordinary
// candidate again, and when every Crop Tree marked since has been cleared the tree is simply forgotten.
internal sealed class RackSpacing
{
    // Each such tree, with the Crop Trees marked in the reading that dropped it or since.
    readonly Dictionary<string, HashSet<string>> dropped = new();
    RackCandidates last;
    public IReadOnlyCollection<string> Dimmed => dropped.Keys;

    // True when something changed that is worth keeping for the next walk.
    public bool Read(RackCandidates now)
    {
        if (ReferenceEquals(now, last)) return false;
        if (last != null)
        {
            var added = now.CropTrees.Where(id => !last.CropTrees.Contains(id)).ToList();
            foreach (string id in last.CropIds)
                if (added.Count > 0 && !now.Crop(id) && !now.Marked(id) && !dropped.ContainsKey(id)) dropped[id] = new HashSet<string>();
            foreach (var causes in dropped.Values) causes.UnionWith(added);
        }
        foreach (string id in dropped.Keys.ToList())
        {
            dropped[id].IntersectWith(now.CropTrees);
            if (now.Crop(id) || dropped[id].Count == 0) dropped.Remove(id);
        }
        last = now;
        return true;
    }

    // One small record in PlayerPrefs, so that a later walk of the same woodland can tell what earlier marks did, on this walk
    // or on the Woodland Map: the snapshot a walk opens with carries only the candidates that are left. Without a record for
    // exactly this woodland, or with anything odd in it, nothing is dimmed until a mark on this walk does it.
    internal const string Key = "CCF.RackWalk.Candidates";

    internal string Encode(string identity) => new JObject {
        ["identity"] = identity,
        ["candidates"] = new JArray(last.CropIds.OrderBy(id => id, StringComparer.Ordinal)),
        ["cropTrees"] = new JArray(last.CropTrees.OrderBy(id => id, StringComparer.Ordinal)),
        ["dropped"] = new JObject(dropped.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => new JProperty(p.Key, new JArray(p.Value))))
    }.ToString(Newtonsoft.Json.Formatting.None);

    // standing: whether this walk's snapshot has the tree.
    internal static RackSpacing Decode(string identity, string text, Func<string, bool> standing)
    {
        var spacing = new RackSpacing();
        if (string.IsNullOrEmpty(identity) || string.IsNullOrEmpty(text)) return spacing;
        try
        {
            var data = JObject.Parse(text);
            if ((string)data["identity"] != identity) return spacing;
            HashSet<string> Ids(JToken list) => new(((JArray)list).Select(id => (string)id).Where(standing));
            var read = new RackCandidates(Ids(data["candidates"]), new HashSet<string>(), Ids(data["cropTrees"]));
            foreach (var pair in ((JObject)data["dropped"]).Properties().Where(p => standing(p.Name)).ToList())
                spacing.dropped[pair.Name] = Ids(pair.Value);
            spacing.last = read;
            return spacing;
        }
        catch (Exception) { return new RackSpacing(); }
    }

    internal static RackSpacing Recall(RackSession session, Func<string, bool> standing) =>
        Decode(session.WoodlandIdentity, UnityEngine.PlayerPrefs.GetString(Key, ""), standing);

    internal void Keep(RackSession session)
    {
        if (string.IsNullOrEmpty(session.WoodlandIdentity)) return;
        UnityEngine.PlayerPrefs.SetString(Key, Encode(session.WoodlandIdentity));
        UnityEngine.PlayerPrefs.Save();
    }
}
