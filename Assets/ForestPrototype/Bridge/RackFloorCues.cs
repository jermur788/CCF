using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using Dice = RackUndergrowthSites.Dice;
using Kind = RackUndergrowthSites.Kind;
using Site = RackUndergrowthSites.Site;

// Decides where the walk draws what the engine reports about its forest floor (RackRegeneration):
// natural young trees, bramble and bracken. Display only, like RackUndergrowthSites.
//
// From the engine: species, height, cell, cover, and the exact place of a pine, birch or alder.
// Display choices: where in its cell a band stands, how many plants stand for it, their small
// differences in height, and how many clumps show a cover. No count here is a number of real stems.
//
// Every place follows from the stand, the cell and the band's own years, so the same report always
// gives the same floor.
internal static class RackFloorCues
{
    internal readonly struct Seedling
    {
        public readonly string species;
        public readonly Vector2 position;
        public readonly float height, yaw;
        public readonly bool own;  // The engine gave this plant its own place.
        public Seedling(string species, Vector2 position, float height, float yaw, bool own) =>
            (this.species, this.position, this.height, this.yaw, this.own) = (species, position, height, yaw, own);
    }

    // Most plants that stand for one band, for all bands of one cell, and for a whole walk.
    internal const int MostPerBand = 5, MostPerCell = 9, MostSeedlings = 1000;
    // Abundance per square metre at which a band shows MostPerBand plants. Gameplay calibration.
    const float FullAbundance = .045f;
    // The tallest plant of a band has the engine's height. The others are up to this much shorter.
    const float ShortestShare = .78f;
    // Clumps for one cover value in one cell, and the cover that shows full-sized ones.
    internal const int MostClumps = 5;
    const float FullCover = .8f, SmallestClump = .6f, LargestClump = 1.12f;
    // The share of a clump's reach that reads as covered ground.
    const float Filled = .8f;

    // How many plants stand for a band. More abundance shows more plants, but never a stem count.
    internal static int Shown(float abundance, float cellM) =>
        1 + Mathf.RoundToInt((MostPerBand - 1) * Mathf.Sqrt(Mathf.Clamp01(abundance / (cellM * cellM) / FullAbundance)));

    public static List<Seedling> Seedlings(string stand, Rect area, RackRelief relief, List<RackUndergrowthSites.Trunk> trunks,
        List<RackUndergrowthSites.Cut> cuts, RackRegeneration report)
    {
        var shown = new List<Seedling>();
        foreach (var plant in report.Plants)
        {
            if (!area.Contains(new Vector2(plant.X, plant.Z))) continue;
            var dice = new Dice($"{stand}/natural/{plant.Id}");
            shown.Add(new Seedling(plant.Species, new Vector2(plant.X, plant.Z), plant.HeightM, 360 * dice.Next(), true));
        }

        bool audit = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";
        var statistics = new Dictionary<int, (int cells, int bands, int requested, int unplaced, int outside, int placed)>();
        int own = shown.Count;
        var order = new List<(int rack, int member, float claim)>();
        foreach (var cell in report.Cells)
        {
            statistics.TryGetValue(cell.Rack, out var counts);
            var bands = new List<(RackRegeneration.Band band, string key)>();
            var keys = new Dictionary<string, int>();
            foreach (var band in cell.Bands)
            {
                if (!band.Represented) continue;
                if (audit)
                {
                    counts.requested += Shown(band.Abundance, report.CellM);
                    if (!area.Contains(cell.Centre)) counts.outside++;
                }
                string key = FormattableString.Invariant($"{band.Species}/{band.OriginYear}/{band.EstablishYear}");
                keys[key] = keys.TryGetValue(key, out int twins) ? twins + 1 : 0;
                bands.Add((band, $"{cell.AreaId ?? stand}/band/{cell.Column}/{cell.Row}/{key}/{keys[key]}"));
            }
            // Every band shows its first plant before any band shows a second one.
            int left = Mathf.Max(MostPerCell, bands.Count), first = shown.Count;
            for (int member = 0; member < MostPerBand && left > 0; member++)
                foreach (var (band, key) in bands)
                {
                    if (left == 0 || member >= Shown(band.Abundance, report.CellM)) continue;
                    if (Place(band, key, member, cell, area, relief, trunks, cuts, shown, first, report) is not Seedling plant)
                    {
                        counts.unplaced++;
                        continue;
                    }
                    shown.Add(plant);
                    order.Add((cell.Rack, member, band.Abundance));
                    left--;
                }
            if (audit)
            {
                counts.cells++;
                counts.bands += bands.Count;
                counts.placed += shown.Count - first;
                statistics[cell.Rack] = counts;
            }
        }
        var kept = order.Count > MostSeedlings ? WithinLimit(order) : null;
        foreach (var (rack, c) in statistics)
        {
            int final = kept == null ? c.placed : kept.Count(i => order[i].rack == rack);
            Debug.Log($"CCF_SEEDLING_LAYOUT rack={rack + 1} cells={c.cells} bands={c.bands} requested={c.requested} " +
                $"outsideCentres={c.outside} unplaced={c.unplaced} cellCap={c.requested - c.unplaced - c.placed} " +
                $"walkCap={c.placed - final} placed={final}");
        }
        if (kept == null) return shown;
        var fewer = shown.GetRange(0, own);
        foreach (int i in kept) fewer.Add(shown[own + i]);
        return fewer;
    }

    // Share the walk budget in turns. A sparse rack gives its unused places
    // to the others. Within each rack keep the first plant of each band first.
    internal static List<int> WithinLimit(List<(int rack, int member, float claim)> order)
    {
        var racks = Enumerable.Range(0, order.Count).GroupBy(i => order[i].rack).OrderBy(g => g.Key)
            .Select(g => new Queue<int>(g.OrderBy(i => order[i].member).ThenByDescending(i => order[i].claim))).ToList();
        var kept = new List<int>();
        while (kept.Count < Math.Min(MostSeedlings, order.Count))
            foreach (var rack in racks)
            {
                if (kept.Count == MostSeedlings) break;
                if (rack.Count > 0) kept.Add(rack.Dequeue());
            }
        kept.Sort();
        return kept;
    }

    // The plants of one band stand together in a loose group, as seedlings do.
    static Seedling? Place(RackRegeneration.Band band, string key, int member, RackRegeneration.Cell cell, Rect area, RackRelief relief,
        List<RackUndergrowthSites.Trunk> trunks, List<RackUndergrowthSites.Cut> cuts, List<Seedling> shown, int first, RackRegeneration report)
    {
        var group = new Dice(key);
        float size = report.CellM, half = size * .47f;
        var middle = new Vector2(group.Next() - .5f, group.Next() - .5f) * (size * .7f);
        var dice = new Dice($"{key}/{member}");
        float height = band.HeightM * (member == 0 ? 1 : Mathf.Lerp(ShortestShare, 1, dice.Next())), yaw = 360 * dice.Next();
        for (int attempt = 0; attempt < 24; attempt++)
        {
            // Look near the group first, then anywhere in the cell.
            var offset = attempt < 10 ? middle + new Vector2(dice.Next() - .5f, dice.Next() - .5f) * (size * .5f)
                : new Vector2(dice.Next() - .5f, dice.Next() - .5f) * (2 * half);
            if (Mathf.Abs(offset.x) > half || Mathf.Abs(offset.y) > half) continue;
            var p = cell.Centre + offset;
            if (cell.Footprint != null && !cell.Footprint.Contains(p)) continue;
            // The worn rack comes last, and never its two wheel marks.
            float track = relief.Distance(p.x, p.y);
            if (track < 0 && (attempt < 16 || track > -1.1f)) continue;
            if (!RackUndergrowthSites.Inside(area, p.x, p.y, 1.2f) ||
                !RackUndergrowthSites.Clear(p.x, p.y, .05f, .2f + .12f * height, trunks, cuts, relief)) continue;
            bool crowded = false;
            for (int i = first; i < shown.Count && !crowded; i++)
                crowded = (shown[i].position - p).magnitude < .16f + .16f * Mathf.Min(height, shown[i].height);
            if (crowded) continue;
            return new Seedling(band.Species, p, height, yaw, false);
        }
        return null;
    }

    // The sapling model of its species at the engine's height, upright and rooted in the drawn floor.
    internal static Site Stand(Seedling seedling, RackRelief relief)
    {
        var look = RackYoungForms.Sapling(seedling.species).Value;
        float scale = seedling.height / RackYoungForms.Prefab(look.model).sourceHeight;
        return RackUndergrowthSites.Seat(relief, look.kind, seedling.position.x, seedling.position.y, seedling.yaw, scale, 0,
            new Vector4(1, look.light, 0, look.warmth));
    }

    // Decoration must not contradict the engine. Where it reports bramble, only reported bramble
    // stands, and the same for bracken. A fern reads as bracken from a few steps away, so it goes too.
    internal static bool Contradicts(Site site, RackRegeneration report)
    {
        bool bramble = RackUndergrowthSites.IsBramble(site.kind);
        for (int i = 0; i < 9; i++)
        {
            float reach = i == 0 ? 0 : site.Reach, angle = i * Mathf.PI / 4;
            var cell = report.At(site.position.x + reach * Mathf.Cos(angle), site.position.z + reach * Mathf.Sin(angle));
            if ((bramble ? cell?.Bramble : cell?.Bracken) != null) return true;
        }
        return false;
    }

    // Bramble and bracken as the engine reports them: more and larger clumps for more cover, none for none.
    public static List<Site> Undergrowth(string stand, Rect area, RackRelief relief, List<RackUndergrowthSites.Trunk> trunks,
        List<RackUndergrowthSites.Cut> cuts, List<Seedling> seedlings, RackRegeneration report)
    {
        var sites = new List<Site>();
        var claims = new List<float>();
        if (report.CellM <= 0) return sites;
        foreach (var cell in report.Cells)
        {
            int first = sites.Count;
            foreach (bool bramble in new[] { true, false })
            {
                float cover = (bramble ? cell.Bramble : cell.Bracken) ?? 0;
                if (cover <= 0) continue;
                var dice = new Dice($"{stand}/{(bramble ? "bramble" : "bracken")}/{cell.Column}/{cell.Row}");
                float claim = dice.Next(), rounding = dice.Next();
                float full = Mathf.Lerp(SmallestClump, LargestClump, cover / FullCover);
                // Spend the reported square metres on the actual fitted clumps. Round
                // only the last partial clump, with the same repeatable cell roll.
                float remaining = cover * report.CellM * report.CellM;
                for (int clump = 0; clump < MostClumps && remaining > 0; clump++)
                {
                    var random = new Dice($"{cell.AreaId ?? stand}/{bramble}/{cell.Column}/{cell.Row}/{clump}");
                    if (Clump(bramble, full, cell, area, relief, trunks, cuts, seedlings, report, sites, first, random) is not Site site)
                        continue;
                    float radius = site.Reach * Filled;
                    float cost = Mathf.PI * radius * radius;
                    if (remaining < cost * (1 - rounding)) break;
                    remaining -= cost;
                    sites.Add(site);
                    claims.Add(-clump - claim);  // The first clumps of every cell are the last to go.
                }
            }
        }
        return RackUndergrowthSites.Thin(sites, claims, RackUndergrowthSites.MostPlants);
    }

    static Site? Clump(bool bramble, float full, RackRegeneration.Cell cell, Rect area, RackRelief relief,
        List<RackUndergrowthSites.Trunk> trunks, List<RackUndergrowthSites.Cut> cuts, List<Seedling> seedlings,
        RackRegeneration report, List<Site> sites, int first, Dice dice)
    {
        var kind = bramble ? (dice.Next() < .5f ? Kind.BrambleArch : Kind.BrambleEdge)
            : (dice.Next() < .5f ? Kind.BrackenRise : Kind.BrackenSpread);
        float scale = full * Mathf.Lerp(.88f, 1.08f, dice.Next()), yaw = 360 * dice.Next(), tone = dice.Next(), warmth = dice.Next();
        scale = RackUndergrowthSites.Limit(kind, scale);
        float reach = RackUndergrowthSites.Reach(kind) * scale;
        Vector2? best = null;
        float room = float.NegativeInfinity;
        // Of a few free places in the cell, take the one with the most room round it.
        for (int attempt = 0; attempt < 14; attempt++)
        {
            var p = cell.Centre + new Vector2(dice.Next() - .5f, dice.Next() - .5f) * (report.CellM * .96f);
            if (relief.Distance(p.x, p.y) < reach || !RackUndergrowthSites.Inside(area, p.x, p.y, RackUndergrowthSites.BankClear + reach) ||
                !RackUndergrowthSites.Clear(p.x, p.y, .75f * reach, .4f, trunks, cuts, relief)) continue;
            float nearest = 2;
            for (int i = first; i < sites.Count; i++)
                nearest = Mathf.Min(nearest, RackUndergrowthSites.Flat(sites[i].position, p.x, p.y) - .5f * (sites[i].Reach + reach));
            // Never over a seedling that would vanish under it. A taller one can stand among the fronds.
            bool hides = false;
            foreach (var seedling in seedlings)
            {
                float gap = (seedling.position - p).magnitude;
                if (gap < (seedling.height > .9f ? .15f : .15f + .6f * reach)) { hides = true; break; }
            }
            if (hides || nearest <= room) continue;
            (best, room) = (p, nearest);
        }
        if (best is not Vector2 place) return null;
        var site = RackUndergrowthSites.Seat(relief, kind, place.x, place.y, yaw, scale, 1,
            RackUndergrowthSites.LeafStyle(tone, warmth));
        return site.Fits(relief) && relief.Distance(place.x, place.y) >= site.TrackReach ? site : null;
    }
}
