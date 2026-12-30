using System.Globalization;
using System.Reflection;
using SitkaP1.Core.Establishment;
using SitkaP1.Core.SpeciesWave2;
using static SitkaP1.Core.Tests.Scenario3EstablishmentSupport;

namespace SitkaP1.Core.Tests;

/// <summary>Scenario 3: weeds, losses, growth, cleaning, pre-commercial thinning, racks over time and determinism.</summary>
internal static class Scenario3YearlyTests
{
    private const int Seed = 20261230;

    /// <summary>The pinned managed run below. It may change only when an establishment rule is changed on purpose.</summary>
    private const string PinnedYear14 = "b29ee2ef562153e10cc5f61ea1be1f236272363de8ff776f239e2ae54f382dac";

    private static void Add(string name, Action body) => T.Add("Scenario 3 establishment: " + name, body);

    private static readonly CleaningRequest Clean = new(1500, 2500);
    private static readonly PreCommercialThinningRequest Thin = new() { MinimumSpacingMm = 2500 };

    /// <summary>Weeding in Years 1-3, cleaning in Year 4, racks cleared in Years 5 and 10, thinning in Year 9.</summary>
    private static EstablishmentActions Managed(int year) => new()
    {
        Weeding = year <= 3 ? new WeedingRequest() : null,
        Cleaning = year == 4 ? Clean : null,
        ClearRacks = year is 5 or 10,
        Thinning = year == 9 ? Thin : null,
    };

    internal static void Register()
    {
        Add("weeding: more trees survive and they grow taller", () =>
        {
            foreach (int seed in new[] { 1, 2, 3 })
            {
                EstablishmentState start = Planted();
                EstablishmentState weeded = Run(start, 5, seed, _ => WeedAll), neglected = Run(start, 5, seed);
                T.True(weeded.LivingStems.Count() > neglected.LivingStems.Count() * 5 / 4, $"seed {seed}: survival");
                foreach (string id in new[] { Sitka, OakId })
                    T.True(weeded.LivingStems.Where(s => s.SpeciesId == id).Average(s => s.HeightMm)
                        > neglected.LivingStems.Where(s => s.SpeciesId == id).Average(s => s.HeightMm) + 100, $"seed {seed}: height of {id}");
                T.True(neglected.Stems.Any(s => s.Fate == StemFate.DiedFromWeeds), "weeds are named as a cause");
                T.True(weeded.Stems.All(s => s.Fate != StemFate.DiedFromWeeds) || weeded.Stems.Count(s => s.Fate == StemFate.DiedFromWeeds)
                    < neglected.Stems.Count(s => s.Fate == StemFate.DiedFromWeeds), "fewer weed deaths");
            }
        });

        Add("weeding: only the named trees are helped, in any order", () =>
        {
            EstablishmentState start = Planted();
            string[] chosen = start.Stems.Where((_, i) => i % 3 == 0).Select(s => s.StemId).ToArray();
            EstablishmentYearResult none = EstablishmentYear.Advance(start, EstablishmentActions.None, Seed);
            EstablishmentYearResult some = EstablishmentYear.Advance(start, new() { Weeding = new(chosen) }, Seed);
            EstablishmentYearResult reversed = EstablishmentYear.Advance(start, new() { Weeding = new(chosen.Reverse().ToArray()) }, Seed);
            T.Eq(Print(some.State), Print(reversed.State), "id order does not matter");
            T.Eq(chosen.Length, some.StemsWeeded, "weeded count");
            int better = 0;
            for (int i = 0; i < start.Stems.Count; i++)
            {
                EstablishmentStem a = none.State.Stems[i], b = some.State.Stems[i];
                if (i % 3 != 0) T.Eq(a, b, "an unweeded tree is unchanged");
                else if (a.IsLiving && b.IsLiving)
                {
                    T.True(b.GrassPermille < a.GrassPermille && b.HeightMm > a.HeightMm, "a weeded tree has less grass and grows more");
                    better++;
                }
            }
            T.True(better > 50, "enough trees compared");
        });

        Add("weeds: grass leads at first, then bramble takes over on neglected ground that suits it", () =>
        {
            EstablishmentState state = Planted();
            T.Eq((450, 0), (state.Stems[0].GrassPermille, state.Stems[0].BramblePermille), "at planting");
            EstablishmentStem one = Run(state, 1, Seed).LivingStems.First();
            T.Eq((720, 240), (one.GrassPermille, one.BramblePermille), "after one year: 450 + 60% of 450, and 30% of 800");

            // Every stem here comes from planting and yearly steps. The expected effect is worked out separately.
            int grassLeads = 0, brambleLeads = 0, escaped = 0;
            for (; state.Year < 8; state = Run(state, state.Year + 1, Seed))
                foreach (EstablishmentStem s in state.LivingStems)
                {
                    int grass = s.GrassPermille * Math.Clamp(1000 - s.HeightMm, 0, 700) / 700;
                    int bramble = s.BramblePermille * Math.Clamp(1500 - s.HeightMm, 0, 1200) / 1200;
                    T.Eq(Math.Max(grass, bramble), EstablishmentYear.WeedEffectPermille(s), $"Year {state.Year} {s.StemId}");
                    if (state.Year < 2) T.True(grass > bramble, "grass is the early pressure");
                    if (grass > bramble) grassLeads++;
                    else if (bramble > grass) brambleLeads++;
                    else escaped++;
                }
            T.True(grassLeads > 100 && brambleLeads > 100 && escaped > 100, $"all three stages happen: {grassLeads}, {brambleLeads}, {escaped}");
        });

        Add("weeds: taking the bramble away saves trees and helps them grow, but not on deep peat", () =>
        {
            EstablishmentState PlantedOn(SiteSoilClass soil, string species) => PlantingLayout.Plant(
                EstablishmentState.Begin(BareGroundSite.Create(FieldRequest() with { Soil = soil })), Rows(species)).State;
            EstablishmentState WithoutBramble(EstablishmentState state, int toYear, int seed)
            {
                while (state.Year < toYear)
                {
                    state = new EstablishmentState(state.Site, state.Year, state.Stems.Select(s => s with { BramblePermille = 0 }));
                    state = EstablishmentYear.Advance(state, EstablishmentActions.None, seed).State;
                }
                return state;
            }
            foreach (int seed in new[] { 1, 2, 3 })
                foreach (SiteSoilClass soil in new[] { SiteSoilClass.FreelyDrainingMineral, SiteSoilClass.MoistMineral })
                {
                    EstablishmentState start = PlantedOn(soil, OakId), with = Run(start, 6, seed), without = WithoutBramble(start, 6, seed);
                    T.True(with.LivingStems.Count() < without.LivingStems.Count(), $"{soil} seed {seed}: bramble kills some oak");
                    var free = without.LivingStems.ToDictionary(s => s.StemId, s => s.HeightMm);
                    int[] gain = with.LivingStems.Where(s => free.ContainsKey(s.StemId)).Select(s => free[s.StemId] - s.HeightMm).ToArray();
                    T.True(gain.Average() > 20, $"{soil} seed {seed}: survivors are held back");
                }
            string Outcome(EstablishmentState state) => string.Join(";", state.Stems.Select(s => $"{s.StemId}|{s.HeightMm}|{s.Fate}|{s.EndYear}"));
            foreach (string species in SpeciesMoistureTable.SpeciesIds)
            {
                foreach (SiteSoilClass soil in Enum.GetValues<SiteSoilClass>())
                {
                    EstablishmentState start = PlantedOn(soil, species), after = Run(start, 1, Seed);
                    T.True(Outcome(WithoutBramble(start, 1, Seed)) == Outcome(after), $"no bramble effect in Year 1: {species} on {soil}");
                    if (species == Alder) continue; // the fastest species can outgrow grass within a year on good soil
                    long grass = after.LivingStems.Sum(s => (long)EstablishmentYear.WeedEffectPermille(s with { BramblePermille = 0 }));
                    long bramble = after.LivingStems.Sum(s => (long)EstablishmentYear.WeedEffectPermille(s with { GrassPermille = 0 }));
                    T.True(grass > bramble, $"grass is still the main pressure in Year 2: {species} on {soil}");
                }
                EstablishmentState peat = PlantedOn(SiteSoilClass.DeepPeat, species);
                T.True(Outcome(WithoutBramble(peat, 14, Seed)) == Outcome(Run(peat, 14, Seed)), "deep peat stays grass only: " + species);
                T.True(peat.Stems[0].GrassPermille > 0, "deep peat still has grass");
            }
        });

        Add("site: poor ground kills more and slows growth, and is named as the cause", () =>
        {
            EstablishmentState On(SiteSoilClass soil, SiteMoistureClass moisture) => Run(PlantingLayout.Plant(EstablishmentState.Begin(
                BareGroundSite.Create(FieldRequest() with { Soil = soil, Moisture = moisture })), Rows(BeechId)).State, 3, Seed, _ => WeedAll);
            EstablishmentState good = On(SiteSoilClass.MoistMineral, SiteMoistureClass.FreshMoistMineral);
            EstablishmentState poor = On(SiteSoilClass.PeatyGley, SiteMoistureClass.WetMovingAlluvial);
            T.True(poor.LivingStems.Count() * 2 < good.LivingStems.Count(), "most beech fail on wet peaty ground");
            T.True(poor.LivingStems.Max(s => s.HeightMm) < good.LivingStems.Min(s => s.HeightMm), "survivors barely grow");
            T.True(poor.Stems.Where(s => !s.IsLiving).All(s => s.Fate == StemFate.DiedFromSite), "the site is the cause");
        });

        Add("site: only the worst factor counts; factors are not multiplied together", () =>
        {
            // Oak growth: exposure alone is moderate; adding a moderate soil and moisture must not lower it further.
            int Height(SiteSoilClass soil, SiteMoistureClass moisture, SiteExposureClass exposure) => EstablishmentYear.Advance(
                PlantingLayout.Plant(EstablishmentState.Begin(BareGroundSite.Create(FieldRequest() with { Soil = soil, Moisture = moisture, Exposure = exposure })),
                    Rows(OakId)).State, WeedAll, Seed).State.Stems.Single(s => s.StemId == "S3-P-000002").HeightMm;
            // Soils with the same grass target, so only the tiers differ.
            int one = Height(SiteSoilClass.FreelyDrainingMineral, SiteMoistureClass.FreshMoistMineral, SiteExposureClass.ModeratelyExposed);
            int three = Height(SiteSoilClass.WetMineralGley, SiteMoistureClass.SeasonallyWetAerated, SiteExposureClass.ModeratelyExposed);
            int best = Height(SiteSoilClass.FreelyDrainingMineral, SiteMoistureClass.FreshMoistMineral, SiteExposureClass.Sheltered);
            T.Eq(one, three, "one moderate factor or three");
            T.True(best > one, "good ground grows more");
        });

        Add("work windows: cleaning only in Years 4-5, thinning only in Years 8-12", () =>
        {
            T.True(EstablishmentRules.CleaningLastYear < EstablishmentRules.ThinningFirstYear
                && EstablishmentRules.ThinningLastYear < EstablishmentRules.FirstCommercialThinningEarliestYear, "the windows are in order");
            EstablishmentState state = Planted(400);
            for (int year = 1; year <= 14; year++)
            {
                EstablishmentState now = state;
                void Check(bool allowed, string code, EstablishmentActions actions)
                {
                    string before = Print(now);
                    if (allowed) T.Eq(year, EstablishmentYear.Advance(now, actions, Seed).State.Year, "allowed");
                    else T.Refuses(code, () => EstablishmentYear.Advance(now, actions, Seed));
                    T.Eq(before, Print(now), "the starting state never changes");
                }
                Check(year is 4 or 5, EstablishmentRefusals.OutsideCleaningWindow, new() { Cleaning = Clean, Weeding = new() });
                Check(year is >= 8 and <= 12, EstablishmentRefusals.OutsideThinningWindow, new() { Thinning = Thin, ClearRacks = true });
                state = Run(state, year, Seed, _ => WeedAll);
            }
            T.Refuses(EstablishmentRefusals.PeriodOver, () => EstablishmentYear.Advance(state, EstablishmentActions.None, Seed));
        });

        Add("cleaning: cuts only regrowth between racks, says why, and helps planted trees", () =>
        {
            EstablishmentState before = Run(Planted(900), 3, Seed, _ => WeedAll);
            EstablishmentYearResult year = EstablishmentYear.Advance(before, new() { Cleaning = Clean }, Seed);
            var byId = before.Stems.ToDictionary(s => s.StemId);
            T.True(year.Removals.Count(r => r.Reason == RemovalReason.RegrowthNearPlantedTree) > 5, "near planted trees");
            foreach (StemRemoval r in year.Removals)
            {
                EstablishmentStem cut = byId[r.StemId], kept = byId[r.KeptStemId!];
                T.True(cut.Origin == StemOrigin.NaturalRegrowth && !InFieldRack(cut), "only regrowth between racks");
                T.Eq(StemFate.RemovedCleaning, r.Job, "job");
                T.Eq((int)Distance(cut, kept), r.DistanceMm!.Value, "distance");
                bool nearPlanted = before.LivingStems.Any(p => p.Origin == StemOrigin.Planted && Distance(p, cut) <= 1500);
                T.Eq(nearPlanted ? RemovalReason.RegrowthNearPlantedTree : RemovalReason.RegrowthTooClose, r.Reason, "true reason");
                if (r.Reason == RemovalReason.RegrowthNearPlantedTree) T.True(kept.Origin == StemOrigin.Planted && Distance(cut, kept) <= 1500, "near a planted tree");
                else T.True(kept.Origin == StemOrigin.NaturalRegrowth && Distance(cut, kept) < 2500 && kept.HeightMm >= cut.HeightMm, "the taller is kept");
            }
            EstablishmentStem[] left = year.State.LivingStems.Where(s => s.Origin == StemOrigin.NaturalRegrowth && s.StartYear < 4 && !s.InRack).ToArray();
            foreach (EstablishmentStem s in left)
            {
                T.True(before.LivingStems.Where(p => p.Origin == StemOrigin.Planted).All(p => Distance(p, s) > 1500), "no old regrowth left near a planted tree");
                T.True(left.All(o => o == s || Distance(o, s) >= 2500), "the rest are spaced out");
            }
            T.True(before.RackRegrowth.All(s => year.State.Stems.Single(n => n.StemId == s.StemId).IsLiving), "cleaning leaves racks to rack clearance");

            EstablishmentState cleaned = Run(before, 7, Seed, y => y == 4 ? new() { Cleaning = Clean } : EstablishmentActions.None), left7 = Run(before, 7, Seed);
            var a = cleaned.LivingStems.Where(s => s.Origin == StemOrigin.Planted).ToDictionary(s => s.StemId, s => s.HeightMm);
            var pairs = left7.LivingStems.Where(s => a.ContainsKey(s.StemId)).Select(s => a[s.StemId] - s.HeightMm).ToArray();
            T.True(pairs.Sum() > 0, "planted trees are taller after cleaning");
        });

        Add("respacing regrowth removes close pairs", () =>
        {
            EstablishmentState wild = Run(Bare(900), 3, Seed);
            IReadOnlyList<StemRemoval> removals = EstablishmentOperations.SelectCleaning(wild, Clean);
            T.True(removals.Count > 5 && removals.All(r => r.Reason == RemovalReason.RegrowthTooClose), "respacing on ground with no planted trees");
            T.Eq(0, EstablishmentOperations.SelectCleaning(wild, new(1500)).Count, "no respacing unless asked");
        });

        Add("racks: never planted, regrowth in them is labelled, and clearing them empties them", () =>
        {
            EstablishmentState state = Planted(900);
            bool sawRegrowth = false;
            while (state.Year < 14)
            {
                bool clear = state.Year == 6;
                EstablishmentYearResult year = EstablishmentYear.Advance(state, new() { ClearRacks = clear }, Seed);
                T.True(year.State.Stems.All(s => s.InRack == InFieldRack(s)), "InRack is right for every stem");
                T.True(year.State.Stems.All(s => !InFieldRack(s) || s.Origin == StemOrigin.NaturalRegrowth), "no planted stem in a rack");
                if (clear)
                {
                    T.True(state.RackRegrowth.Any(), "something to clear");
                    T.Eq(string.Join(",", state.RackRegrowth.Select(s => s.StemId)), string.Join(",", year.Removals.Select(r => r.StemId)), "exactly the rack regrowth");
                    T.True(year.Removals.All(r => r.Reason == RemovalReason.RegrowthInRack && r.Job == StemFate.RemovedRackClearance && r.KeptStemId is null), "true reason");
                    T.True(year.State.RackRegrowth.All(s => s.StartYear == 7), "only this year's seedlings remain");
                }
                sawRegrowth |= year.State.RackRegrowth.Any();
                state = year.State;
            }
            T.True(sawRegrowth, "regrowth did reach the racks");
        });

        Add("natural regrowth: none unless the scenario states it, and only stated species", () =>
        {
            T.Eq(0, Run(Bare(), 14, Seed).Stems.Count, "bare ground stays bare without a stated seed source");
            EstablishmentState wild = Run(Bare(300), 5, Seed);
            T.True(wild.Stems.Count > 0 && wild.Stems.All(s => s.SpeciesId is Birch or Alder && s.GrassPermille == 0), "stated species only");
            for (int i = 0; i < wild.Stems.Count; i++)
                for (int j = i + 1; j < wild.Stems.Count; j++)
                    T.True(Distance(wild.Stems[i], wild.Stems[j]) > 1000, "a seedling needs 1 m of clear space");
        });

        Add("thinning: keeps the taller tree, respects protected species, and gives a reason", () =>
        {
            EstablishmentState before = Run(Planted(400), 8, Seed, _ => WeedAll);
            var request = new PreCommercialThinningRequest { MinimumSpacingMm = 2500, ProtectedSpeciesIds = new[] { OakId } };
            EstablishmentYearResult year = EstablishmentYear.Advance(before, new() { Thinning = request }, Seed);
            var byId = before.Stems.ToDictionary(s => s.StemId);
            var cutIds = year.Removals.Select(r => r.StemId).ToHashSet();
            T.True(cutIds.Count > 50, "a real thinning");
            foreach (StemRemoval r in year.Removals)
            {
                EstablishmentStem cut = byId[r.StemId], kept = byId[r.KeptStemId!];
                T.True(cut.SpeciesId != OakId && !cut.InRack, "oak is protected and racks are separate");
                T.True(!cutIds.Contains(kept.StemId) && Distance(cut, kept) < 2500, "the kept neighbour really is kept and close");
                T.Eq(TrueThinningReason(cut, kept, keptIsProtected: kept.SpeciesId == OakId), r.Reason, r.StemId);
                EstablishmentStem after = year.State.Stems.Single(s => s.StemId == r.StemId);
                T.Eq((StemFate.RemovedThinning, (int?)9, cut.HeightMm), (after.Fate, after.EndYear, after.HeightMm), "recorded once, with its height kept");
            }
            EstablishmentStem[] left = before.LivingStems.Where(s => !cutIds.Contains(s.StemId) && !s.InRack && s.SpeciesId != OakId).ToArray();
            for (int i = 0; i < left.Length; i++)
                for (int j = i + 1; j < left.Length; j++)
                    T.True(Distance(left[i], left[j]) >= 2500, "no close pair left");
            T.True(EstablishmentOperations.SelectThinning(before, request with { ProtectedSpeciesIds = Array.Empty<string>() })
                .Any(r => r.SpeciesId == OakId), "without protection some oak would be cut");

            EstablishmentState thinned = Run(year.State, 12, Seed), left12 = Run(before, 12, Seed);
            var a = thinned.LivingStems.ToDictionary(s => s.StemId, s => s.HeightMm);
            T.True(left12.LivingStems.Where(s => a.ContainsKey(s.StemId)).Sum(s => a[s.StemId] - s.HeightMm) > 0, "the kept trees grow better");
        });

        Add("thinning: each reason is true: shorter, making way for a protected tree, or same height", () =>
        {
            void Check(EstablishmentState state, PreCommercialThinningRequest request, params RemovalReason[] expected)
            {
                var byId = state.Stems.ToDictionary(s => s.StemId);
                IReadOnlyList<StemRemoval> removals = EstablishmentOperations.SelectThinning(state, request);
                foreach (StemRemoval r in removals)
                {
                    EstablishmentStem cut = byId[r.StemId], kept = byId[r.KeptStemId!];
                    T.Eq(TrueThinningReason(cut, kept, request.ProtectedSpeciesIds.Contains(kept.SpeciesId)), r.Reason, $"{cut.StemId} {cut.HeightMm} mm for {kept.StemId} {kept.HeightMm} mm");
                    T.Eq((int)Distance(cut, kept), r.DistanceMm!.Value, "distance");
                }
                T.Eq(string.Join(",", expected), string.Join(",", removals.Select(r => r.Reason).Distinct().OrderBy(r => r)), "reasons seen");
            }
            // The review's case: a protected oak is often shorter than the spruce cut to give it room.
            EstablishmentState mixed = Run(Planted(0, Sitka, OakId), 7, 7, _ => WeedAll);
            Check(mixed, Thin with { ProtectedSpeciesIds = new[] { OakId } }, RemovalReason.ShorterThanNearbyKeptTree, RemovalReason.MakesWayForProtectedTree);
            StemRemoval first = EstablishmentOperations.SelectThinning(mixed, Thin with { ProtectedSpeciesIds = new[] { OakId } })[0];
            T.Eq(("S3-P-000001", "S3-P-000021", RemovalReason.MakesWayForProtectedTree), (first.StemId, first.KeptStemId!, first.Reason), "the review's tree");
            // On deep peat beech grows only about 3 cm a year, so neighbours are often exactly the same height.
            EstablishmentState slow = Run(PlantingLayout.Plant(EstablishmentState.Begin(BareGroundSite.Create(FieldRequest() with { Soil = SiteSoilClass.DeepPeat })), Rows(BeechId)).State, 7, Seed, _ => WeedAll);
            Check(slow, Thin, RemovalReason.ShorterThanNearbyKeptTree, RemovalReason.SameHeightAsKeptTree);
        });

        Add("a stem can be removed only once; bad stem lists are refused and change nothing", () =>
        {
            EstablishmentState state = Run(Planted(900), 7, Seed, _ => WeedAll);
            string planted = state.LivingStems.First(s => s.Origin == StemOrigin.Planted).StemId;
            string natural = state.LivingStems.First(s => s.Origin == StemOrigin.NaturalRegrowth && !s.InRack).StemId;
            EstablishmentActions Cut(params string[] ids) => new() { Weeding = new(), Thinning = new() { NamedStemIds = ids } };
            EstablishmentYearResult year = EstablishmentYear.Advance(state, Cut(natural, planted), Seed);
            T.Eq($"{natural},{planted}", string.Join(",", year.Removals.Select(r => r.StemId)), "both cut");
            T.True(year.Removals.All(r => r.Reason == RemovalReason.NamedByForester), "reason");
            T.Eq(Print(year.State), Print(EstablishmentYear.Advance(state, Cut(planted, natural), Seed).State), "order of names does not matter");

            EstablishmentState now = year.State;
            string before = Print(now);
            void Refused(string code, EstablishmentActions a) => T.Refuses(code, () => EstablishmentYear.Advance(now, a, Seed));
            Refused(EstablishmentRefusals.StemNotLiving, Cut(planted));
            Refused(EstablishmentRefusals.StemNotLiving, new() { Weeding = new(new[] { planted }) });
            string living = now.LivingStems.First(s => s.Origin == StemOrigin.Planted).StemId;
            Refused(EstablishmentRefusals.DuplicateStem, Cut(living, living));
            Refused(EstablishmentRefusals.UnknownStem, Cut("S3-P-999999"));
            Refused(EstablishmentRefusals.StemInRack, Cut(now.RackRegrowth.First().StemId));
            Refused(EstablishmentRefusals.StemNotPlanted, new() { Weeding = new(new[] { now.LivingStems.First(s => s.Origin == StemOrigin.NaturalRegrowth).StemId }) });
            Refused(EstablishmentRefusals.OperationInvalid, new() { Thinning = new() });
            Refused(EstablishmentRefusals.OperationInvalid, new() { Thinning = new() { MinimumSpacingMm = 499 } });
            Refused(EstablishmentRefusals.UnknownSpecies, new() { Thinning = Thin with { ProtectedSpeciesIds = new[] { "ash" } } });
            T.Refuses(EstablishmentRefusals.OperationInvalid, () => EstablishmentOperations.SelectCleaning(Run(Planted(), 3, Seed), new(10_001)));
            T.Eq(before, Print(now), "unchanged after every refusal");
        });

        Add("over a managed run every stem ends at most once and ended stems never change", () =>
        {
            EstablishmentState state = Planted(400);
            var ended = new Dictionary<string, EstablishmentStem>();
            while (state.Year < 14)
            {
                EstablishmentYearResult year = EstablishmentYear.Advance(state, Managed(state.Year + 1), Seed);
                foreach (string id in year.Removals.Select(r => r.StemId).Concat(year.Deaths.Select(d => d.StemId)))
                    T.True(ended.TryAdd(id, year.State.Stems.Single(s => s.StemId == id)), "ended twice: " + id);
                T.Eq(ended.Count, year.State.Stems.Count(s => !s.IsLiving), "every ending was reported");
                foreach (EstablishmentStem s in year.State.Stems.Where(s => !s.IsLiving)) T.Eq(ended[s.StemId], s, "record is final");
                T.Eq(state.Stems.Count + year.Arrivals.Count, year.State.Stems.Count, "no stem is lost from the record");
                state = year.State;
            }
        });

        Add("repeatable: same result again, on other threads and under another culture; pinned 14-year run", () =>
        {
            string first = Print(Run(Planted(400), 14, Seed, Managed));
            T.Eq(first, Print(Run(Planted(400), 14, Seed, Managed)), "again");
            var odd = (CultureInfo)CultureInfo.InvariantCulture.Clone();
            odd.NumberFormat.NegativeSign = "~";
            odd.NumberFormat.NumberDecimalSeparator = ",";
            var prints = new string[4];
            Thread[] threads = Enumerable.Range(0, 4).Select(i => new Thread(() =>
            {
                CultureInfo.CurrentCulture = odd;
                prints[i] = Print(Run(Planted(400), 14, Seed, Managed));
            })).ToArray();
            foreach (Thread t in threads) t.Start();
            foreach (Thread t in threads) t.Join();
            T.True(prints.All(p => p == first), "threads and culture");
            T.Eq(PinnedYear14, first, "pinned fingerprint");
        });

        Add("a different seed gives a different result; Year 0 uses no seed", () =>
        {
            T.Eq(5, Enumerable.Range(1, 5).Select(seed => Print(Run(Planted(), 2, seed))).Distinct().Count(), "five seeds, five outcomes");
            T.Eq(Print(Planted(400)), Print(Planted(400)), "planting takes no seed at all");
        });

        Add("random draws: three new prefix-free salts, used by this module only", () =>
        {
            string[] salts = { "ESTAB-SURVIVAL-", "ESTAB-GROWTH-", "ESTAB-REGROWTH-" };
            T.Eq(string.Join(",", salts), string.Join(",", RngSalts.EstablishmentSurvival, RngSalts.EstablishmentGrowth, RngSalts.EstablishmentRegrowth), "literals");
            string[] families = RngSalts.Families.ToArray();
            T.Eq(string.Join(",", salts), string.Join(",", families[^9..^6]), "registered just before the six pinned natural-process streams");
            foreach (string salt in salts)
                foreach (string other in families.Where(f => f != salt))
                    T.True(!other.StartsWith(salt, StringComparison.OrdinalIgnoreCase) && !salt.StartsWith(other, StringComparison.OrdinalIgnoreCase), $"{salt} against {other}");

            // Existing woodlands cannot draw under these salts: no other Core or UI source mentions them or this module.
            string src = Path.Combine(Fx.FindP1Root(), "src");
            int scanned = 0;
            foreach (string file in Directory.EnumerateFiles(src, "*.cs", SearchOption.AllDirectories))
            {
                string path = Path.GetRelativePath(src, file).Replace('\\', '/');
                if (path.StartsWith("Core/Establishment/", StringComparison.Ordinal) || path.Contains("/obj/") || path.Contains("/bin/")) continue;
                scanned++;
                string text = File.ReadAllText(file);
                T.True(!text.Contains("Core.Establishment", StringComparison.Ordinal) && !text.Contains("RngSalts.Establishment", StringComparison.Ordinal), path + " uses the establishment module");
                if (path != "Core/RngSalts.cs") T.True(!text.Contains("ESTAB-", StringComparison.Ordinal), path + " names an establishment salt");
            }
            T.True(scanned > 100, "the scan found the source");
        });

        Add("every rule number is listed with an evidence label and source", () =>
        {
            FieldInfo[] numbers = typeof(EstablishmentRules).GetFields(BindingFlags.Public | BindingFlags.Static).Where(f => f.IsLiteral).ToArray();
            T.Eq(numbers.Length, EstablishmentRules.Values.Count, "one entry each");
            foreach (FieldInfo f in numbers)
            {
                EstablishmentRuleValue v = EstablishmentRules.Values.Single(x => x.Name == f.Name);
                T.Eq((int)f.GetRawConstantValue()!, v.Value, f.Name);
                T.True(v.Evidence.Includes(EvidenceClass.Calibration) && v.Source.Length > 10, f.Name + " is labelled");
            }
        });
    }

    /// <summary>The test's own statement of why the spacing rule cut one tree and kept the other.</summary>
    private static RemovalReason TrueThinningReason(EstablishmentStem cut, EstablishmentStem kept, bool keptIsProtected)
    {
        if (cut.HeightMm < kept.HeightMm) return RemovalReason.ShorterThanNearbyKeptTree;
        if (keptIsProtected) return RemovalReason.MakesWayForProtectedTree;
        T.Eq(cut.HeightMm, kept.HeightMm, "an unprotected kept tree is never the shorter one");
        T.True(cut.Origin == StemOrigin.NaturalRegrowth && kept.Origin == StemOrigin.Planted
            || (cut.Origin == kept.Origin && string.CompareOrdinal(kept.StemId, cut.StemId) < 0), "tie: planted first, then the lower id");
        return RemovalReason.SameHeightAsKeptTree;
    }
}
