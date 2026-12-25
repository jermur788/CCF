using System;
using System.Collections.Generic;
using System.Linq;

// The Crop Trees the player is giving room to now. Their ranked competitors stay ringed on the floor until
// the player has finished: each is marked, or the player starts on another Crop Tree, or clears this one.
// It also knows which Crop Tree's competitor list is open. The list, the numbers over the trunks and the
// rings all ask here, so they cannot disagree.
//
// This follows the walk's own marks and nothing else. It never ranks a tree: which trees compete, and in
// what order, is always the engine's list as the bridge sent it.
internal sealed class RackRelease
{
    // Usually one. The guide can name an older Crop Tree while the player still works on a newer one, and
    // then both keep their rings.
    readonly List<string> crops = new();
    // What the player was on before each Start, to go back to if that Crop Tree is cleared or undone.
    readonly Stack<string[]> before = new();
    public IReadOnlyList<string> Crops => crops;
    // The Crop Tree the player chose last, or null.
    public string Active => crops.Count > 0 ? crops[0] : null;
    // The Crop Tree whose competitor list is open, or null. While it is open, only its competitors are ringed.
    public string Listed { get; private set; }
    // Changes only when the list of Crop Trees does, so the ring mesh is not built again for nothing.
    public int Version { get; private set; }

    // A mark the Woodland Map has confirmed. sprayed: the player's own new mark, not one that Undo or a
    // refresh brings.
    public void Marked(string id, string mark, bool sprayed, Func<string, bool> livingCrop)
    {
        bool crop = mark == "CropTree";
        // A list closes when its own tree is no longer a Crop Tree. It also closes when another tree becomes
        // one: left open, it would hide the competitors of the Crop Tree the player has just turned to.
        if (crop ? id != Listed : id == Listed) CloseList();
        Keep(livingCrop);
        // A new Crop Tree is the next one to give room to. Any other only joins in.
        if (crop && sprayed) Start(id);
        else if (crop) Add(id);
    }

    // A click on a Crop Tree opens its list, or closes it again. On a walk that can mark, opening one turns
    // to that Crop Tree, and closing it leaves its competitors ringed.
    public void ClickList(string crop, bool marking)
    {
        Listed = Listed == crop ? null : crop;
        if (Listed != null && marking) Start(crop);
    }

    public void CloseList() => Listed = null;

    // A new Crop Tree is marked, or an existing one's list is opened: the work moves there.
    void Start(string crop)
    {
        if (crops.Count == 1 && crops[0] == crop) return;
        before.Push(crops.ToArray());
        crops.Clear();
        crops.Add(crop);
        Version++;
    }

    // The guide asks for this one, or Undo brought it back. Work already begun keeps its rings.
    public void Add(string crop)
    {
        if (crop == null || crops.Contains(crop)) return;
        crops.Add(crop);
        Version++;
    }

    // A tree that is no longer a living Crop Tree has nothing to release.
    void Keep(Func<string, bool> livingCrop)
    {
        if (crops.RemoveAll(id => !livingCrop(id)) == 0) return;
        while (crops.Count == 0 && before.Count > 0) crops.AddRange(before.Pop().Where(livingCrop));
        Version++;
    }

    // The Crop Tree the second-half guide is asking the player to release at this step, or null.
    internal static string Named(RackStep step, RackHalfReport half)
    {
        if (half == null) return null;
        if (step == RackStep.HalfRival && half.Unpaired.Count > 0) return half.Unpaired[0];
        return step == RackStep.HalfFix && RackCoach.Kind(step, half) == "PendingFell" ? half.OldUnpaired[0] : null;
    }

    // The bridge's ranked competitors to ring: those of the open list's tree, or else of all these Crop Trees.
    // A tree that competes with two of them keeps the rank it has for the first. A Crop Tree whose list has
    // not arrived yet adds nothing.
    public IReadOnlyList<RackRank> Competitors(IReadOnlyDictionary<string, IReadOnlyList<RackRank>> ranks)
    {
        var shown = Listed == null ? crops : new List<string> { Listed };
        var seen = new HashSet<string>();
        return shown.Where(ranks.ContainsKey).SelectMany(crop => ranks[crop]).Where(rival => seen.Add(rival.Id)).ToList();
    }
}
