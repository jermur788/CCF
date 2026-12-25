using System;
using System.Collections.Generic;
using System.Linq;

// The Crop Trees the player is giving room to now. Their ranked competitors stay ringed on the floor until
// the player has finished: each is marked, or the player starts on another Crop Tree, or clears this one.
//
// This follows the walk's own marks and nothing else. It never ranks a tree: which trees compete, and in
// what order, is always the engine's list as the bridge sent it.
internal sealed class RackRelease
{
    // Usually one. The guide can name an older Crop Tree while the player still works on a newer one, and
    // then both keep their rings.
    readonly List<string> crops = new();
    // What the player was on before the last Start, to go back to if that Crop Tree is cleared or undone.
    readonly List<string> before = new();
    public IReadOnlyList<string> Crops => crops;
    // The Crop Tree the player chose last, or null.
    public string Active => crops.Count > 0 ? crops[0] : null;
    // Changes only when the list does, so the ring mesh is not built again for nothing.
    public int Version { get; private set; }

    // A new Crop Tree is marked, or an existing one's list is opened: the work moves there.
    public void Start(string crop)
    {
        if (crops.Count == 1 && crops[0] == crop) return;
        before.Clear();
        before.AddRange(crops.Where(id => id != crop));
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
    public void Keep(Func<string, bool> livingCrop)
    {
        if (crops.RemoveAll(id => !livingCrop(id)) == 0) return;
        if (crops.Count == 0)
        {
            crops.AddRange(before.Where(livingCrop));
            before.Clear();
        }
        Version++;
    }

    // The Crop Tree the second-half guide is asking the player to release at this step, or null.
    internal static string Named(RackStep step, RackHalfReport half)
    {
        if (half == null) return null;
        if (step == RackStep.HalfRival && half.Unpaired.Count > 0) return half.Unpaired[0];
        return step == RackStep.HalfFix && RackCoach.Kind(step, half) == "PendingFell" ? half.OldUnpaired[0] : null;
    }

    // The bridge's ranked competitors of all these Crop Trees. A tree that competes with two of them keeps
    // the rank it has for the first. A Crop Tree whose list has not arrived yet adds nothing.
    public IReadOnlyList<RackRank> Competitors(IReadOnlyDictionary<string, IReadOnlyList<RackRank>> ranks)
    {
        var seen = new HashSet<string>();
        return crops.Where(ranks.ContainsKey).SelectMany(crop => ranks[crop]).Where(rival => seen.Add(rival.Id)).ToList();
    }
}
