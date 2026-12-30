using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using UnityEngine.UIElements;

// The field record shares the map's recorded stem and rival symbols. Only a
// completed lift changes the portrait. A planned operation has no effect.
internal sealed partial class RackNotebook
{
    (string Id, object Maps, object Ranks, RackInspection Inspection, RackCandidates Candidates, bool Pruned) infoFor;

    internal static string Portrait(bool habitat, bool crop, StemIcon stem, bool pruned = false)
    {
        if (habitat) return "habitat";
        if (crop) return "crop";
        return stem switch {
            StemIcon.Coarse => "coarse", StemIcon.Cavity => "cavity",
            StemIcon.Forked => "forked", StemIcon.Sweep => "sweep", _ => pruned ? "pruned" : "woodland"
        };
    }

    internal static Texture2D PortraitFor(RackInspection facts, bool pruned)
    {
        if (!facts.Living || facts.Mark is "Felled" or "Removed" or "Retired" || !RackMapInk.HasPortrait(facts.SpeciesId))
            return null;
        var stem = RackMapInk.StemOf(facts.Quality, facts.Defect);
        var variant = Portrait(facts.Mark == "HabitatTree", facts.Mark == "CropTree", stem, pruned);
        return Resources.Load<Texture2D>($"TreePortraits/{facts.SpeciesId}-{variant}");
    }

    internal void TreeInfo(string id, IReadOnlyList<RackMapSummary> maps,
        IReadOnlyDictionary<string, IReadOnlyList<RackRank>> ranks, RackInspection inspection = null,
        Func<int, RackCandidates> candidatesFor = null, bool pruned = false)
    {
        (int Rack, RackCrown Tree)? Find(string target)
        {
            if (target != null && maps != null)
                foreach (var map in maps)
                    foreach (var tree in map.Crowns)
                        if (tree.Id == target) return (map.Rack, tree);
            return null;
        }
        var found = Find(id);
        var candidates = found.HasValue ? candidatesFor?.Invoke(found.Value.Rack) : null;
        var key = (id, (object)maps, (object)ranks, inspection, candidates, pruned);
        if (info.childCount > 0 && infoFor.Equals(key)) return;
        infoFor = key;
        info.Clear();
        var record = Box(info, "record", "book-grow");
        // A missing rack reading can leave a real trunk off the map. Only the matching
        // inspection is passed here. An explicit removal still overrides that inspection.
        var facts = inspection;
        if (found is { } entry)
        {
            var tree = entry.Tree;
            facts = new RackInspection(RackStand.Name(entry.Rack + 1, id), tree.Species, tree.Mark, true,
                tree.Dbh, tree.Height, tree.Defect, tree.Quality, tree.Vigour, tree.Radius);
        }
        if (id == null || facts == null || facts.Mark is "Felled" or "Removed" or "Retired")
        {
            Text(record, "Field record", "book-title");
            Text(record, id == null ? "Choose a tree" : "Tree no longer available", "book-gold");
            Text(record, "On the Stand Map, pick a tree and open Tree Info.", "tree-copy", "plan-card");
            Text(record, "On foot, aim at a trunk within 4 m and press E.", "tree-copy", "plan-card");
            Text(record, "Choose a Crop Tree to compare its ranked competitors.", "tree-copy", "plan-card");
            return;
        }
        if (!facts.Living)
        {
            Text(record, facts.Name, "book-kicker");
            Text(record, facts.Species, "book-title");
            Text(record, "Standing dead", "book-gold");
            Measures(record, facts, StemIcon.Unrecorded, false);
            return;
        }
        bool crop = facts.Mark == "CropTree";
        var stem = RackMapInk.StemOf(facts.Quality, facts.Defect);
        record.EnableInClassList("crop-record", crop);
        Identity(record, id, facts, stem, candidates, pruned);
        Measures(record, facts, stem, crop);
        if (!crop) return;

        var list = Box(info, "competitors", "book-grow");
        Text(list, "Ranked competitors", "tree-heading", "book-title");
        if (ranks == null || !ranks.TryGetValue(id, out var group) || group == null || group.Count == 0)
        {
            Text(list, ranks != null && ranks.ContainsKey(id) ? "No ranked competitors." : "Rankings unavailable.", "tree-copy");
            return;
        }
        var header = Box(list, "book-line", "tree-header");
        Text(header, "Rank", "tree-icon");
        Text(header, "Tree", "book-grow");
        Text(header, "Distance", "tree-distance");
        Text(header, "DBH", "tree-dbh");
        var stems = new List<StemIcon>();
        foreach (var rank in group.Take(5))
        {
            var rival = Find(rank.Id);
            var row = Box(list, "book-line", "tree-row");
            var tag = new RackFieldTag();
            Box(row, "tree-icon").Add(tag);
            var other = rival?.Tree;
            tag.Set(RackMapInk.TagOf(rank.Rank, other?.Quality, other?.Defect, other?.Height ?? 0, facts.HeightMetres), 37);
            if (!stems.Contains(tag.Value.Stem)) stems.Add(tag.Value.Stem);
            Text(row, rival.HasValue ? Short(rival.Value.Rack, rival.Value.Tree) : "Unavailable", "book-grow");
            Text(row, found.HasValue && other.HasValue
                ? FormattableString.Invariant($"{Vector2.Distance(found.Value.Tree.Point, other.Value.Point):0.0} m")
                : "—", "tree-distance");
            Text(row, other?.Dbh > 0 ? FormattableString.Invariant($"{other.Value.Dbh:0.0} cm") : "—", "tree-dbh");
        }
        list.EnableInClassList("many-forms", stems.Count >= 4);
        var forms = Box(list, "book-line", "record-key");
        Text(forms, "Stem", "book-bold", "key-title");
        foreach (var form in stems)
        {
            StemSymbol(forms, form);
            Text(forms, form == StemIcon.Unrecorded ? "Unknown" : form.ToString(), "key-word");
        }
        var heights = Box(list, "book-line", "record-key");
        Text(heights, "Height", "book-bold", "key-title");
        foreach (var value in new[] { HeightIcon.Taller, HeightIcon.Level, HeightIcon.Shorter })
        {
            var symbol = Box(heights, "record-symbol");
            symbol.generateVisualContent += ctx => RackMapInk.DrawHeight(ctx.painter2D, Vector2.zero, 1.35f, value, RackMapInk.TagText);
            Text(heights, value.ToString(), "key-word");
        }
    }

    static void Identity(VisualElement record, string id, RackInspection facts, StemIcon stem, RackCandidates candidates, bool pruned)
    {
        var head = Box(record, "book-line", "record-head");
        bool crop = facts.Mark == "CropTree", habitat = facts.Mark == "HabitatTree";
        var picture = PortraitFor(facts, pruned);
        if (picture) Box(head, "tree-portrait").style.backgroundImage = picture;
        var name = Box(head, "book-grow");
        Text(name, facts.Name.ToUpperInvariant(), "book-kicker");
        var species = Text(name, facts.Species, "book-title");
        if (facts.Species.Length > 13) species.AddToClassList("long-species");
        var status = Box(name, "book-line", "record-status");
        if (!crop && !habitat) Text(status, RackInspection.Status(facts.Mark), "book-muted");
        void Shield(bool isCrop, bool marked)
        {
            var role = Box(status, "book-line", "record-role", isCrop ? "crop-role" : "habitat-role");
            var badge = Box(role, "role-shield");
            badge.generateVisualContent += ctx =>
            {
                var p = ctx.painter2D;
                var colour = isCrop ? RackMapInk.CandidateAmber : RackMapInk.HabitatGreen;
                RackInk.Stroke(p, colour, 2.5f, new(14, 3), new(25, 7), new(25, 19), new(21, 25),
                    new(14, 30), new(7, 25), new(3, 19), new(3, 7), new(14, 3));
            };
            Text(badge, isCrop ? "C" : "H", "book-bold");
            Text(role, (isCrop ? "Crop" : "Habitat") + (marked ? " Tree" : " Candidate"), "book-bold");
        }
        if (crop || candidates?.Crop(id) == true) Shield(true, crop);
        if (habitat || candidates?.Habitat(id) == true) Shield(false, habitat);
    }

    static void StemSymbol(VisualElement parent, StemIcon stem)
    {
        var symbol = Box(parent, "record-symbol");
        symbol.generateVisualContent += ctx => RackMapInk.DrawStem(ctx.painter2D, Vector2.zero, symbol.contentRect.width / 16, stem, RackMapInk.TagText);
    }

    static void Measures(VisualElement record, RackInspection facts, StemIcon stem, bool compact)
    {
        var block = Box(record, "record-facts", "book-grow");
        string form = stem switch {
            StemIcon.Straight => "Straight bole", StemIcon.Sweep => "Minor sweep", StemIcon.Coarse => "Coarse branching",
            StemIcon.Forked => "Forked stem", StemIcon.Cavity => "Trunk cavity", StemIcon.Defect => "Defect", _ => "Unrecorded"
        };
        var labels = new[] { "DBH", "Height", "Crown radius", "Crown class", "Stem quality", "Stem form" };
        var values = new[] { facts.Dbh, facts.Height, facts.Radius, facts.Crown, facts.Stem, form };
        // Full screen puts the list beside the record. Only the upright
        // Crop Tree pairs the six measurements in three lines.
        for (int i = 0; i < 6; i++)
        {
            var line = Box(block, "book-line", "record-row");
            if (i == 5) StemSymbol(line, stem);
            else MeasureIcon(line, i);
            Text(line, labels[i], "record-label");
            Text(line, values[i], i < 3 ? "record-value" : "book-bold");
            if (compact && i < 3)
            {
                var pair = Box(line, "book-line", "paired", "book-grow");
                if (i == 2) StemSymbol(pair, stem);
                Text(pair, values[i + 3], "book-bold");
            }
            if (compact && i >= 3) line.AddToClassList("expanded-fact");
        }
    }

    static void MeasureIcon(VisualElement line, int index)
    {
        var icon = Box(line, "measure-icon");
        icon.generateVisualContent += ctx =>
        {
            var p = ctx.painter2D;
            Color colour = index < 3 ? RackMapInk.CropGold : new Color32(185, 210, 198, 255);
            void Draw(params Vector2[] path) => RackInk.Stroke(p, colour, 2, path);
            switch (index)
            {
                case 0:
                    Draw(new(2,7), new(28,7), new(28,25), new(2,25), new(2,7));
                    for (int x = 7; x < 27; x += 5) Draw(new(x,7), new(x, x == 12 ? 16 : 12));
                    break;
                case 1:
                    Draw(new(15,3), new(15,28)); Draw(new(9,9), new(15,3), new(21,9));
                    Draw(new(9,22), new(15,28), new(21,22)); break;
                case 2:
                    RackInk.Disc(p, new(15,16), 12, colour, 2);
                    Draw(new(14,17), new(27,4), new(27,12)); break;
                case 3:
                    Draw(new(2,23), new(15,4), new(28,23), new(2,23)); Draw(new(15,23), new(15,30)); break;
                default:
                    Draw(new(15,2), new(27,9), new(27,23), new(15,30), new(3,23), new(3,9), new(15,2));
                    Draw(new(9,16), new(13,20), new(22,11)); break;
            }
        };
    }
}
