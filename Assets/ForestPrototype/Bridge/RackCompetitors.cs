using System;
using System.Collections.Generic;
using System.Linq;

// Click a Crop Tree to see its ranked competitors.
//
// The rule: left-clicking a trunk that is marked as a Crop Tree, from any distance you can aim at
// it, always opens its competitor list, whatever can is in hand. It never sprays. To change a
// Crop Tree's mark, right-click it clear first. So a click on a Crop Tree has one meaning, and no
// spray can land on it by accident.
//
// The order and the ranks are the engine's, as the bridge sent them. Nothing here ranks a tree.
internal enum CompetitorList { Waiting, None, Ranked }

internal readonly struct CompetitorRow
{
    public readonly int Rank;
    public readonly string Id, Name, Facts, Status;
    // Whether the player can still mark this tree to fell on this walk.
    public readonly bool Open;
    public CompetitorRow(int rank, string id, string name, string facts, string status, bool open) =>
        (Rank, Id, Name, Facts, Status, Open) = (rank, id, name, facts, status, open);
}

internal sealed class CompetitorCard
{
    public readonly string CropId, Title, Lead;
    public readonly CompetitorList State;
    public readonly IReadOnlyList<CompetitorRow> Rows;
    public CompetitorCard(string cropId, string title, string lead, CompetitorList state, IReadOnlyList<CompetitorRow> rows) =>
        (CropId, Title, Lead, State, Rows) = (cropId, title, lead, state, rows);

    // Changes only when something the card shows changes.
    public string Key => CropId + "|" + Title + "|" + Lead + "|" + string.Join("|", Rows.Select(r => r.Rank + r.Id + r.Status));
}

// What the walk knows about one tree, for a row.
internal readonly struct CompetitorTree
{
    public readonly string Name, Facts, Mark;
    public readonly bool Living, Buffer, Markable;
    public CompetitorTree(string name, string facts, string mark, bool living, bool buffer, bool markable) =>
        (Name, Facts, Mark, Living, Buffer, Markable) = (name, facts, mark ?? "", living, buffer, markable);
}

internal static class RackCompetitors
{
    // Furthest trunk a click can inspect. Spraying keeps its own 4 m reach.
    internal const float Reach = 25;

    // Whether a left click on this tree inspects it rather than spraying. intended is the mark the
    // player has already asked for, so a second click while the first travels means the same thing.
    internal static bool Inspects(string mark, string intended, bool buffer) =>
        !buffer && mark == "CropTree" && intended == "CropTree";

    // ranked: null while no list has arrived for this Crop Tree.
    internal static CompetitorCard Build(string cropId, CompetitorTree crop, IReadOnlyList<RackRank> ranked,
        Func<string, CompetitorTree?> find, bool canMark, bool comparisonOnly = false)
    {
        string title = "Competitors of " + crop.Name;
        if (!crop.Living)
            return new CompetitorCard(cropId, title, "This Crop Tree has died, so the Woodland Map no longer ranks competitors for it." +
                (canMark ? " Right-click it to clear its mark." : ""), CompetitorList.None, Array.Empty<CompetitorRow>());
        if (ranked == null)
            return new CompetitorCard(cropId, title, "The Woodland Map is still ranking the trees around it. The list appears here as soon as it arrives.",
                CompetitorList.Waiting, Array.Empty<CompetitorRow>());
        if (ranked.Count == 0)
            return new CompetitorCard(cropId, title, "The Woodland Map ranks no competitors for this tree, so its crown already has room.",
                CompetitorList.None, Array.Empty<CompetitorRow>());
        var rows = ranked.Select(r => Row(r, find(r.Id), canMark && !comparisonOnly)).ToList();
        string count = rows.Count == 1 ? "One tree crowds" : rows.Count + " trees crowd";
        string lead = comparisonOnly ? RackSession.NewCropNote : count + " its crown. Number 1 is the strongest competitor. The same numbers stand over the trees around you.";
        return new CompetitorCard(cropId, title, lead, CompetitorList.Ranked, rows);
    }

    static CompetitorRow Row(RackRank rival, CompetitorTree? found, bool canMark)
    {
        // Ranked, but not among the standing trees this walk was given: already felled, or outside it.
        if (found is not CompetitorTree t)
            return new CompetitorRow(rival.Rank, rival.Id, RackStand.Name(0, rival.Id).Replace("Rack 0 · ", ""), "", "Not standing on this walk", false);
        string status = !t.Living ? "Dead" : t.Mark switch {
            "PendingFell" => "Marked to fell",
            "ApprovedFell" => "Approved to fell",
            "CropTree" => "Crop Tree, kept",
            "HabitatTree" => "Habitat Tree, kept",
            _ => t.Buffer ? "Outside this rack" : !t.Markable ? "Too short to mark" : canMark ? "Not marked" : "No mark"
        };
        return new CompetitorRow(rival.Rank, rival.Id, t.Name, t.Facts, status,
            canMark && t.Living && !t.Buffer && t.Markable && t.Mark == "");
    }
}
