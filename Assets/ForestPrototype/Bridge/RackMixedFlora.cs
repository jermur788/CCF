using System.Collections.Generic;
using UnityEngine;
using Cut = RackUndergrowthSites.Cut;
using Dice = RackUndergrowthSites.Dice;
using Kind = RackUndergrowthSites.Kind;
using Site = RackUndergrowthSites.Site;
using Trunk = RackUndergrowthSites.Trunk;

// Decides where hazel, holly, rowan and small woodland flowers stand in a mixed wood. Scenery only.
// None of it is in the engine: these plants are not trees of the stand, not natural regeneration and
// not counted anywhere. They have no colliders, so they are never aimed at or marked.
//
// The rules are artistic, not ecological data. They read only the snapshot's trunks, crowns and stumps.
// Every plant needs a tree of another species than Sitka close by, so a pure Sitka stand has none.
internal static class RackMixedFlora
{
    // How far a neighbour counts towards what a place is like, and how many of those trees set it.
    internal const float NeighbourM = 7;
    // The least share of trees of another species round a place before anything here grows in it.
    internal const float LeastMixed = .2f;
    const float TreeCellM = 5.5f, FlowerCellM = 1.15f;
    // Gameplay calibration that guards the frame time and keeps the forest floor from becoming a garden.
    internal const int MostTrees = 9, MostFlowers = 220;
    internal const float TreeLight = .16f, FlowerLight = .12f;

    // What stands round a place: the shares of broadleaves and of pine or birch among the living trees near it.
    internal static (float broadleaf, float upland, float mixed) Round(float x, float z, List<Trunk> trunks)
    {
        int all = 0, broadleaf = 0, upland = 0, other = 0;
        foreach (var trunk in trunks)
        {
            if (!trunk.living || RackUndergrowthSites.Flat(trunk.position, x, z) > NeighbourM) continue;
            all++;
            if (trunk.sitka) continue;
            other++;
            if (RackUndergrowthSites.Broadleaf(trunk.species)) broadleaf++;
            if (trunk.species is "scots-pine" or "downy-birch") upland++;
        }
        return all == 0 ? default : ((float)broadleaf / all, (float)upland / all, (float)other / all);
    }

    // `track` is the distance to the edge of the strip that must stay open (RackSightline).
    public static List<Site> Trees(string stand, Rect area, RackRelief relief, RackSightline line, RackCanopy canopy, List<Trunk> trunks, List<Cut> cuts)
    {
        var sites = new List<Site>();
        foreach (var (cell, x0, z0) in RackUndergrowthSites.Cells(area, TreeCellM))
        {
            if (sites.Count >= MostTrees) break;
            var dice = new Dice($"{stand}/understorey/{cell}");
            if (dice.Next() > .62f) continue;
            for (int attempt = 0; attempt < 12; attempt++)
            {
                float x = x0 + dice.Next() * TreeCellM, z = z0 + dice.Next() * TreeCellM, yaw = dice.Next() * 360;
                float pick = dice.Next(), size = dice.Next(), tone = dice.Next();
                float light = canopy.Light(x, z);
                if (light < TreeLight) continue;
                var (broadleaf, upland, mixed) = Round(x, z, trunks);
                if (mixed < LeastMixed) continue;
                // Some holly anywhere. Rowan stands with pine and birch, hazel with the other broadleaves.
                var kind = pick < .28f ? Kind.Holly : upland > .3f && pick < .75f || broadleaf < .15f ? Kind.Rowan : Kind.Hazel;
                float scale = Mathf.Lerp(.62f, .95f, size), reach = RackUndergrowthSites.Reach(kind) * scale;
                // No branch reaches over the open strip. The bush stands in a gap, so that the trunks beside it and
                // the paint on them stay in view.
                if (line.Distance(x, z) < reach || !RackUndergrowthSites.Inside(area, x, z, RackUndergrowthSites.BankClear + .5f * reach) ||
                    !RackUndergrowthSites.Clear(x, z, .25f, .55f * reach, trunks, cuts, relief)) continue;
                bool crowded = false;
                foreach (var other in sites) crowded |= RackUndergrowthSites.Flat(other.position, x, z) < 6.5f;
                if (crowded) continue;
                sites.Add(RackUndergrowthSites.Seat(relief, kind, x, z, yaw, scale, 0, new Vector4(1, Mathf.Lerp(.92f, 1.06f, tone), 0, 0)));
                break;
            }
        }
        return sites;
    }

    public static List<Site> Flowers(string stand, Rect area, RackRelief relief, RackSightline line, RackCanopy canopy,
        List<Trunk> trunks, List<Cut> cuts, List<Site> taken, bool engineReportsBracken)
    {
        var sites = new List<Site>();
        var claims = new List<float>();
        foreach (var (cell, x0, z0) in RackUndergrowthSites.Cells(area, FlowerCellM))
        {
            var dice = new Dice($"{stand}/flora/{cell}");
            float x = x0 + dice.Next() * FlowerCellM, z = z0 + dice.Next() * FlowerCellM;
            float roll = dice.Next(), pick = dice.Next(), size = dice.Next(), yaw = dice.Next() * 360, tone = dice.Next();
            // Drifts, so that a flower stands among its own kind with bare litter between the groups.
            float drift = Mathf.PerlinNoise(307 + x * .23f, 59 + z * .23f);
            if (roll > .85f * Mathf.InverseLerp(.38f, .62f, drift)) continue;
            float light = canopy.Light(x, z);
            if (light < FlowerLight) continue;
            var (broadleaf, upland, mixed) = Round(x, z, trunks);
            if (mixed < LeastMixed || dice.Next() > .35f + mixed) continue;

            Kind kind;
            // Heather and bilberry belong with pine and birch, in the brighter places.
            if (upland > .35f && light > .2f && pick < .6f) kind = pick < .36f ? Kind.Bilberry : Kind.Heather;
            else if (broadleaf < .2f) kind = pick < .5f ? Kind.HardFern : Kind.Bilberry;
            else if (light < .22f) kind = pick < .45f ? Kind.Sorrel : pick < .75f ? Kind.HardFern : Kind.BucklerFern;
            else kind = pick < .45f ? Kind.Bluebell : pick < .75f ? Kind.Sorrel : pick < .88f ? Kind.HardFern : Kind.BucklerFern;
            // From a few steps away a buckler fern reads as bracken. Where the engine reports bracken, only that shows.
            if (kind == Kind.BucklerFern && engineReportsBracken) kind = Kind.Sorrel;

            float scale = Mathf.Lerp(.8f, 1.15f, size), reach = RackUndergrowthSites.Reach(kind) * scale;
            if (line.Distance(x, z) < reach || !RackUndergrowthSites.Inside(area, x, z, RackUndergrowthSites.BankClear + reach) ||
                !RackUndergrowthSites.Clear(x, z, .6f * reach, .15f, trunks, cuts, relief)) continue;
            bool covered = false;
            foreach (var other in taken) covered |= RackUndergrowthSites.Flat(other.position, x, z) < .55f * Mathf.Min(other.Reach, .8f) + .5f * reach;
            if (covered) continue;
            var style = kind is Kind.Bluebell or Kind.Sorrel ? RackUndergrowthSites.LeafStyle(tone, .5f) :
                new Vector4(1, Mathf.Lerp(.9f, 1.06f, tone), 0, 0);
            var site = RackUndergrowthSites.Seat(relief, kind, x, z, yaw, scale, .8f, style);
            if (!site.Fits(relief) || line.Distance(x, z) < site.TrackReach) continue;
            sites.Add(site);
            claims.Add(drift + .2f * dice.Next());
        }
        return RackUndergrowthSites.Thin(sites, claims, MostFlowers);
    }
}
