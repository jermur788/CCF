using System.Reflection;
using SitkaP1.Core.Corridors;
using SitkaP1.Core.Establishment;
using SitkaP1.Core.SpeciesWave2;
using static SitkaP1.Core.Tests.Scenario3EstablishmentSupport;

namespace SitkaP1.Core.Tests;

/// <summary>Scenario 3: bare ground, unplanted racks, site fit and planting layouts.</summary>
internal static class Scenario3PlantingTests
{
    private static void Add(string name, Action body) => T.Add("Scenario 3 establishment: " + name, body);

    internal static void Register()
    {
        Add("Year 0 is bare ground with permanent 4 m racks", () =>
        {
            EstablishmentState bare = Bare(regrowthChance: 500);
            T.Eq(0, bare.Year, "year");
            T.Eq(0, bare.Stems.Count, "no trees");
            var racks = bare.Site.RackLayout.Records;
            T.Eq(3, racks.Count, "rack count");
            for (int i = 0; i < 3; i++)
            {
                T.Eq(CorridorStatus.ActiveUnplanted, racks[i].Status, "rack status");
                T.Eq(FieldRackCentresX[i], (int)Math.Round(racks[i].Geometry.Centreline[0].X * 1000), "rack centre");
                T.Eq(2.0, racks[i].Geometry.HalfWidthM, "half width");
            }
            T.True(Math.Abs(bare.Site.RackLayout.ExcludedGroundM2 - 480.0) < 1e-6, "three 4 m x 40 m strips are left unplanted");
        });

        Add("rack edge: a centre on the edge is in the rack, 1 mm outside is not", () =>
        {
            BareGroundSite site = Bare().Site;
            foreach (int centre in FieldRackCentresX)
                foreach (int side in new[] { -1, 1 })
                {
                    T.True(site.IsInRack(centre + side * 2000, 0), "edge counts as rack");
                    T.True(!site.IsInRack(centre + side * 2001, 0), "1 mm outside is plantable");
                }
            T.True(site.Contains(-30_000, 20_000), "a corner is inside");
            T.True(!site.Contains(-30_001, 0) && !site.Contains(0, 20_001), "1 mm outside the boundary is outside");
        });

        Add("rows: exact places, ids, species by row and honest counts", () =>
        {
            PlantingResult result = PlantingLayout.Plant(Bare(), Rows(Sitka, Sitka, OakId));
            T.Eq(600, result.GridPlacesInsideBoundary, "30 rows x 20");
            T.Eq(180, result.PlacesLostToRacks, "3 rows in each rack, counting both edges");
            T.Eq(420, result.TotalPlaced, "placed");
            T.Eq(0, result.PlacesLeftEmpty, "left empty");
            T.True(Math.Abs(result.StemsPerHectareOfWholeSite - 1750.0) < 1e-9, "420 on 0.24 ha");
            var stems = result.State.Stems;
            T.Eq("S3-P-000001", stems[0].StemId, "first id");
            T.Eq((-29_000, -19_000), (stems[0].XMm, stems[0].ZMm), "first place");
            T.Eq((-29_000, -17_000), (stems[1].XMm, stems[1].ZMm), "along the row first");
            for (int i = 0; i < stems.Count; i++)
            {
                T.Eq($"S3-P-{i + 1:D6}", stems[i].StemId, "id order is layout order");
                T.True(!InFieldRack(stems[i]) && !stems[i].InRack, "never in a rack");
                int row = (stems[i].XMm + 29_000) / 2000;
                T.Eq(row % 3 == 2 ? OakId : Sitka, stems[i].SpeciesId, "species by row");
                T.Eq(StemOrigin.Planted, stems[i].Origin, "origin");
            }
        });

        Add("groups: two species make a chequerboard of whole blocks", () =>
        {
            PlantingPlan plan = Rows(Sitka, OakId) with { Group = new GroupSize(3, 4) };
            foreach (EstablishmentStem s in PlantingLayout.Plant(Bare(), plan).State.Stems)
            {
                int row = (s.XMm + 29_000) / 2000, place = (s.ZMm + 19_000) / 2000;
                T.Eq((row / 3 + place / 4) % 2 == 0 ? Sitka : OakId, s.SpeciesId, "block species");
            }
        });

        Add("all six species can be planted together in rows and in groups", () =>
        {
            string[] six = SpeciesMoistureTable.SpeciesIds.ToArray();
            foreach (GroupSize? group in new GroupSize?[] { null, new GroupSize(3, 3) })
            {
                PlantingResult result = PlantingLayout.Plant(Bare(), Rows(six) with { Group = group });
                T.Eq(6, result.Species.Count, "six reports");
                foreach (SpeciesPlantingReport r in result.Species)
                {
                    T.True(r.Placed > 0, r.SpeciesId + " placed");
                    T.Eq(r.Placed, result.State.Stems.Count(s => s.SpeciesId == r.SpeciesId), "report matches the state");
                    T.Eq(r.SpeciesId, r.SiteFit.SpeciesId, "the site report belongs to the species");
                }
            }
        });

        Add("requested against placed: shortfall and empty places are reported", () =>
        {
            PlantingPlan plan = Rows(Sitka, Sitka, OakId) with { Orders = new SpeciesOrder[] { new(Sitka, 100), new(OakId, 400) } };
            PlantingResult result = PlantingLayout.Plant(Bare(), plan);
            SpeciesPlantingReport sitka = result.Species.Single(s => s.SpeciesId == Sitka), oak = result.Species.Single(s => s.SpeciesId == OakId);
            T.Eq((100, 100, 0), (sitka.Requested, sitka.Placed, sitka.Shortfall), "Sitka filled");
            T.Eq(oak.PlacesAvailable, oak.Placed, "oak used every oak place");
            T.Eq(400 - oak.Placed, oak.Shortfall, "oak shortfall");
            T.True(oak.Shortfall > 0, "the test needs a shortfall");
            T.Eq(sitka.PlacesAvailable - 100, result.PlacesLeftEmpty, "empty places");
            T.Eq(result.GridPlacesInsideBoundary, result.PlacesLostToRacks + result.TotalPlaced + result.PlacesLeftEmpty, "every place is counted once");
        });

        Add("awkward shapes and angles: inside the boundary, clear of racks, spacing kept", () =>
        {
            // An L-shaped field: 80 x 80 m with the north-east 40 x 40 m missing.
            var ell = new GroundPointMm[] { new(0, 0), new(80_000, 0), new(80_000, 40_000), new(40_000, 40_000), new(40_000, 80_000), new(0, 80_000) };
            foreach (int bearing in new[] { 0, 37, 90, 135, 270, 359 })
            {
                BareGroundSite site = BareGroundSite.Create(FieldRequest(900) with { Boundary = ell, RackBearingDegrees = bearing });
                EstablishmentState state = PlantingLayout.Plant(EstablishmentState.Begin(site), Rows(Sitka, OakId)).State;
                T.True(state.Stems.Count > 500, $"bearing {bearing} plants a real stand");
                state = Run(state, 2, seed: 5);
                foreach (EstablishmentStem s in state.Stems)
                {
                    bool inside = s.XMm >= 0 && s.ZMm >= 0 && s.XMm <= 80_000 && s.ZMm <= 80_000 && (s.XMm <= 40_000 || s.ZMm <= 40_000);
                    T.True(inside, $"bearing {bearing}: {s.StemId} is inside the field");
                    bool near = site.RackLayout.Records.Any(r => DistanceToRackMm(r, s) <= 2000.0 - 0.001);
                    if (s.Origin == StemOrigin.Planted) T.True(!near, $"bearing {bearing}: {s.StemId} is clear of racks");
                    else if (near) T.True(s.InRack, $"bearing {bearing}: rack regrowth is labelled");
                }
                EstablishmentStem[] planted = state.Stems.Where(s => s.Origin == StemOrigin.Planted).Take(200).ToArray();
                for (int i = 0; i < planted.Length; i++)
                    for (int j = i + 1; j < planted.Length; j++)
                        T.True(Distance(planted[i], planted[j]) > 1998, "2 m spacing kept to rounding");
            }
        });

        Add("a field edge at a very sharp angle never leaves planted trees across a rack mouth", () =>
        {
            // The long sides run about 8 degrees off north, so north-south racks meet them at a very sharp angle.
            var slanted = new GroundPointMm[] { new(0, 0), new(40_000, 0), new(56_000, 114_000), new(16_000, 114_000) };
            BareGroundSite site = BareGroundSite.Create(FieldRequest() with { Boundary = slanted });
            EstablishmentState state = PlantingLayout.Plant(EstablishmentState.Begin(site),
                Rows(Sitka) with { RowSpacingMm = 1000, StemSpacingMm = 1000 }).State;
            int missedBySharedCheck = 0;
            foreach (CorridorRecord rack in site.RackLayout.Records)
            {
                int centre = (int)Math.Round(rack.Geometry.Centreline[0].X * 1000);
                T.True(state.Stems.All(s => Math.Abs(s.XMm - centre) > 2000), "the whole strip is clear");
                for (int z = 0; z <= 114_000; z += 500)
                    if (site.Contains(centre + 1900, z) && !site.RackLayout.IsInsideUnplantedRack((centre + 1900) / 1000.0, z / 1000.0, 0.0)) missedBySharedCheck++;
            }
            T.True(missedBySharedCheck > 0, "this field really has the sharp-angle gap");
        });

        Add("the same site and plan give the same result however the lists are ordered", () =>
        {
            string expected = Print(Planted(300));
            BareGroundSiteRequest turned = FieldRequest(300) with
            {
                Boundary = new[] { Field[2], Field[1], Field[0], Field[3] }, // another start corner, other direction
                RegrowthSpeciesIds = new[] { Alder, Birch },
            };
            PlantingPlan plan = Rows(Sitka, Sitka, OakId);
            plan = plan with { Orders = plan.Orders.Reverse().ToArray() };
            T.Eq(expected, Print(PlantingLayout.Plant(EstablishmentState.Begin(BareGroundSite.Create(turned)), plan).State), "fingerprint");

            GroundPointMm[] mine = Field.ToArray();
            BareGroundSite site = BareGroundSite.Create(FieldRequest() with { Boundary = mine });
            mine[0] = new GroundPointMm(0, 0);
            T.Eq(-30_000, site.Boundary.Min(p => p.XMm), "changing the caller's list later has no effect");
        });

        Add("fingerprint: half a millimetre of rack position is not lost", () =>
        {
            BareGroundSiteRequest Request(int spacing, int regrowth) => FieldRequest(regrowth) with
            {
                Boundary = new GroundPointMm[] { new(0, 0), new(18_000, 0), new(18_000, 40_000), new(0, 40_000) },
                RackSpacingMm = spacing,
            };
            foreach (int regrowth in new[] { 0, 1000 })
            {
                EstablishmentState a = EstablishmentState.Begin(BareGroundSite.Create(Request(17_999, regrowth)));
                EstablishmentState b = EstablishmentState.Begin(BareGroundSite.Create(Request(18_000, regrowth)));
                T.Eq((false, true), (a.Site.IsInRack(11_000, 1000), b.Site.IsInRack(11_000, 1000)), "the two sites really differ");
                T.True(Print(a) != Print(b), $"bare prints differ, regrowth {regrowth}");
                T.True(Print(Run(a, 1, 113)) != Print(Run(b, 1, 113)), $"prints differ after a year, regrowth {regrowth}");
                if (regrowth == 0) T.Eq((140, 120), (PlantingLayout.Plant(a, Rows(Sitka)).TotalPlaced, PlantingLayout.Plant(b, Rows(Sitka)).TotalPlaced), "planting differs");
            }
            // The same spacing with the first rack at 8999.5 mm (the default) and at 9000 mm: only the exact offset tells them apart.
            T.True(Print(EstablishmentState.Begin(BareGroundSite.Create(Request(17_999, 0))))
                != Print(EstablishmentState.Begin(BareGroundSite.Create(Request(17_999, 0) with { FirstRackOffsetMm = 9000 }))), "half a millimetre of offset");
            // Leaving the first offset out means half the spacing, so stating that half is the same site.
            T.Eq(Print(EstablishmentState.Begin(BareGroundSite.Create(Request(18_000, 0)))),
                Print(EstablishmentState.Begin(BareGroundSite.Create(Request(18_000, 0) with { FirstRackOffsetMm = 9000 }))), "same layout, same print");
        });

        Add("fingerprint: every input and every stem field counts", () =>
        {
            string Of(BareGroundSiteRequest r) => Print(EstablishmentState.Begin(BareGroundSite.Create(r)));
            BareGroundSiteRequest ok = FieldRequest(300);
            GroundPointMm[] moved = Field.ToArray();
            moved[2] = new GroundPointMm(30_001, 20_000);
            var sites = new[]
            {
                ok, ok with { Boundary = moved }, ok with { Soil = SiteSoilClass.Podzol }, ok with { Moisture = SiteMoistureClass.DryFreeDraining },
                ok with { Exposure = SiteExposureClass.Exposed }, ok with { RackBearingDegrees = 1 }, ok with { RackSpacingMm = 18_001, FirstRackOffsetMm = 9000 },
                ok with { FirstRackOffsetMm = 9001 }, ok with { RegrowthChancePermille = 301 }, ok with { RegrowthSpeciesIds = new[] { Birch } },
            };
            T.Eq(sites.Length, sites.Select(Of).Distinct().Count(), "each site input changes the print");

            EstablishmentState state = Planted();
            EstablishmentStem s = state.Stems[0];
            var changed = new Dictionary<string, EstablishmentStem>
            {
                [nameof(s.StemId)] = s with { StemId = "S3-P-000000" }, [nameof(s.SpeciesId)] = s with { SpeciesId = Alder },
                [nameof(s.Origin)] = s with { Origin = StemOrigin.NaturalRegrowth }, [nameof(s.XMm)] = s with { XMm = s.XMm + 1 },
                [nameof(s.ZMm)] = s with { ZMm = s.ZMm + 1 }, [nameof(s.InRack)] = s with { InRack = true },
                [nameof(s.StartYear)] = s with { StartYear = 1 }, [nameof(s.HeightMm)] = s with { HeightMm = s.HeightMm + 1 },
                [nameof(s.GrassPermille)] = s with { GrassPermille = s.GrassPermille + 1 }, [nameof(s.BramblePermille)] = s with { BramblePermille = 1 },
                [nameof(s.Fate)] = s with { Fate = StemFate.DiedFromSite }, [nameof(s.EndYear)] = s with { EndYear = 1 },
            };
            string[] fields = typeof(EstablishmentStem).GetProperties().Where(p => p.CanWrite).Select(p => p.Name).ToArray();
            T.Eq(fields.Length, changed.Count, "every stored field is tried");
            string[] prints = changed.Values.Select(c => Print(new EstablishmentState(state.Site, 0, state.Stems.Skip(1).Append(c)))).Append(Print(state)).ToArray();
            T.Eq(fields.Length + 1, prints.Distinct().Count(), "each stem field changes the print");
            T.True(Print(new EstablishmentState(state.Site, 1, state.Stems)) != Print(state), "the year changes the print");
        });

        Add("bad site requests are refused", () =>
        {
            void Refused(string code, BareGroundSiteRequest r) => T.Refuses(code, () => BareGroundSite.Create(r));
            BareGroundSiteRequest ok = FieldRequest();
            Refused(EstablishmentRefusals.BoundaryInvalid, ok with { Boundary = null });
            Refused(EstablishmentRefusals.BoundaryInvalid, ok with { Boundary = Field[..2] });
            Refused(EstablishmentRefusals.BoundaryInvalid, ok with { Boundary = new[] { Field[0], Field[2], Field[1], Field[3] } });
            Refused(EstablishmentRefusals.BoundaryInvalid, ok with { Boundary = new GroundPointMm[] { new(0, 0), new(1_000_001, 0), new(0, 9000) } });
            Refused(EstablishmentRefusals.SiteClassInvalid, ok with { Moisture = SiteMoistureClass.NeutralLegacy });
            Refused(EstablishmentRefusals.SiteClassInvalid, ok with { Soil = (SiteSoilClass)99 });
            Refused(EstablishmentRefusals.SiteClassInvalid, ok with { Exposure = (SiteExposureClass)99 });
            Refused(EstablishmentRefusals.RackLayoutInvalid, ok with { RackBearingDegrees = 360 });
            Refused(EstablishmentRefusals.RackLayoutInvalid, ok with { RackSpacingMm = 3999 });
            Refused(EstablishmentRefusals.RackLayoutInvalid, ok with { FirstRackOffsetMm = -1 });
            Refused(EstablishmentRefusals.NoRackFits, ok with { FirstRackOffsetMm = 60_000 });
            Refused(EstablishmentRefusals.RegrowthSettingInvalid, ok with { RegrowthChancePermille = 1001, RegrowthSpeciesIds = new[] { Birch } });
            Refused(EstablishmentRefusals.RegrowthSettingInvalid, ok with { RegrowthChancePermille = 10 });
            Refused(EstablishmentRefusals.RegrowthSettingInvalid, ok with { RegrowthSpeciesIds = new[] { Birch } });
            Refused(EstablishmentRefusals.DuplicateSpecies, ok with { RegrowthChancePermille = 10, RegrowthSpeciesIds = new[] { Birch, Birch } });
            Refused(EstablishmentRefusals.UnknownSpecies, ok with { RegrowthChancePermille = 10, RegrowthSpeciesIds = new[] { "gorse" } });
        });

        Add("bad planting plans are refused and leave the site bare", () =>
        {
            EstablishmentState bare = Bare();
            string before = Print(bare);
            void Refused(string code, PlantingPlan p) => T.Refuses(code, () => PlantingLayout.Plant(bare, p));
            PlantingPlan ok = Rows(Sitka, OakId);
            Refused(EstablishmentRefusals.PlantingLayoutInvalid, ok with { RowSpacingMm = 0 }); // no hidden default density
            Refused(EstablishmentRefusals.PlantingLayoutInvalid, ok with { StemSpacingMm = 999 });
            Refused(EstablishmentRefusals.PlantingLayoutInvalid, ok with { FirstRowOffsetMm = -1 });
            Refused(EstablishmentRefusals.PlantingLayoutInvalid, ok with { Group = new GroupSize(1, 5) });
            Refused(EstablishmentRefusals.PlantingLayoutInvalid, ok with { SpeciesPattern = Array.Empty<string>() });
            Refused(EstablishmentRefusals.PlantingLayoutInvalid, ok with { SpeciesPattern = new[] { Sitka } });
            Refused(EstablishmentRefusals.PlantingLayoutInvalid, ok with { Orders = new SpeciesOrder[] { new(Sitka, 5), new(OakId, 0) } });
            Refused(EstablishmentRefusals.DuplicateSpecies, ok with { Orders = new SpeciesOrder[] { new(Sitka, 5), new(OakId, 5), new(Sitka, 5) } });
            Refused(EstablishmentRefusals.UnknownSpecies, ok with { SpeciesPattern = new[] { "ash" } });
            var big = BareGroundSite.Create(FieldRequest() with
            {
                Boundary = new GroundPointMm[] { new(0, 0), new(1_000_000, 0), new(1_000_000, 1_000_000), new(0, 1_000_000) },
            });
            T.Refuses(EstablishmentRefusals.PlantingTooLarge, () => PlantingLayout.Plant(EstablishmentState.Begin(big), ok));
            T.Eq(before, Print(bare), "unchanged");

            EstablishmentState planted = PlantingLayout.Plant(bare, ok).State;
            T.Refuses(EstablishmentRefusals.AlreadyPlanted, () => PlantingLayout.Plant(planted, ok));
            T.Refuses(EstablishmentRefusals.PlantingNotAtYearZero, () => PlantingLayout.Plant(Run(bare, 1, 1), ok));
        });

        Add("site fit: all six species on every soil, moisture and exposure class", () =>
        {
            int cases = 0;
            foreach (string id in SpeciesMoistureTable.SpeciesIds)
                foreach (SiteSoilClass soil in Enum.GetValues<SiteSoilClass>())
                    foreach (SiteMoistureClass moisture in Enum.GetValues<SiteMoistureClass>().Where(m => m != SiteMoistureClass.NeutralLegacy))
                        foreach (SiteExposureClass exposure in Enum.GetValues<SiteExposureClass>())
                        {
                            cases++;
                            SpeciesSiteReport r = SiteCompatibility.Evaluate(id, soil, moisture, exposure);
                            MoistureCell cell = SpeciesMoistureTable.Cell(id, moisture);
                            T.Eq((cell.EstablishmentTier, cell.GrowthTier), (r.Moisture.EstablishmentTier, r.Moisture.GrowthTier), "moisture table reused");
                            var all = new[] { r.Soil, r.Moisture, r.Exposure };
                            CheckLimiting(all, r.LimitingEstablishment, f => f.EstablishmentTier, r.WorstEstablishmentTier);
                            CheckLimiting(all, r.LimitingGrowth, f => f.GrowthTier, r.WorstGrowthTier);
                            string name = SiteCompatibility.SpeciesName(id);
                            foreach (SiteFactorResult f in all)
                            {
                                T.True(f.Reason.StartsWith(name + ": ", StringComparison.Ordinal) && f.Reason.EndsWith('.'), "plain reason");
                                T.True(f.Evidence.Includes(EvidenceClass.Calibration), "tiers are labelled calibration");
                            }
                            T.Eq(3, all.Select(f => f.Reason).Distinct().Count(), "one reason per factor");
                            bool peat = soil == SiteSoilClass.DeepPeat || moisture == SiteMoistureClass.StagnantPoorBog;
                            T.Eq(peat, r.HabitatCaution, "peatland caution");
                            int worst = Math.Max((int)r.WorstEstablishmentTier, (int)r.WorstGrowthTier);
                            T.Eq(peat ? PlantingAdvice.NotRecommended : (PlantingAdvice)worst, r.Advice, "advice follows the worst tier");
                            T.True(r.AdviceReason.Contains(name, StringComparison.Ordinal), "advice names the species");
                            if (r.Advice == PlantingAdvice.NotRecommended) T.True(r.AdviceReason.Contains("unplanted", StringComparison.Ordinal), "leaving it unplanted is offered");
                        }
            T.Eq(6 * 6 * 5 * 4, cases, "cases");
        });

        Add("site fit: the authored soil and exposure tiers are pinned", () =>
        {
            string Tiers(Func<int, SiteFactorResult> at, int count) => string.Join(" ", Enumerable.Range(0, count).Select(i => Letter(at(i).EstablishmentTier) + Letter(at(i).GrowthTier)));
            var expected = new (string Id, string Soil, string Exposure)[]
            {
                (Sitka, "GG GG GG GM MM LL", "GG GG GM ML"),
                (OakId, "GG GG MM ML LL XX", "GG GM ML LX"),
                (BeechId, "GG GG LL MM XX XX", "GG GM ML LX"),
                (Pine, "GG GG ML GG ML LL", "GG GG MM LL"),
                (Birch, "GG GG GM GM MM ML", "GG GG MM ML"),
                (Alder, "MM GG GG LL ML LX", "GG GG MM LL"),
            };
            foreach (var (id, soil, exposure) in expected)
            {
                T.Eq(soil, Tiers(i => SiteCompatibility.Evaluate(id, (SiteSoilClass)i, SiteMoistureClass.FreshMoistMineral, default).Soil, 6), id + " soil");
                T.Eq(exposure, Tiers(i => SiteCompatibility.Evaluate(id, default, SiteMoistureClass.FreshMoistMineral, (SiteExposureClass)i).Exposure, 4), id + " exposure");
            }
        });

        Add("site fit: limiting factors, unsuitable ground and no single score", () =>
        {
            SpeciesSiteReport alder = SiteCompatibility.Evaluate(Alder, SiteSoilClass.MoistMineral, SiteMoistureClass.FreshMoistMineral, SiteExposureClass.Exposed);
            T.Eq("Exposure", string.Join(",", alder.LimitingEstablishment), "only exposure limits alder here");
            SpeciesSiteReport beech = SiteCompatibility.Evaluate(BeechId, SiteSoilClass.PeatyGley, SiteMoistureClass.WetMovingAlluvial, SiteExposureClass.Sheltered);
            T.Eq("Soil,Moisture", string.Join(",", beech.LimitingEstablishment), "ties are all listed");
            T.Eq(PlantingAdvice.NotRecommended, beech.Advice, "beech on wet peaty ground");
            SpeciesSiteReport good = SiteCompatibility.Evaluate(OakId, SiteSoilClass.MoistMineral, SiteMoistureClass.FreshMoistMineral, SiteExposureClass.Sheltered);
            T.Eq(0, good.LimitingEstablishment.Count + good.LimitingGrowth.Count, "nothing limits oak on good ground");
            foreach (string id in SpeciesMoistureTable.SpeciesIds)
                T.Eq(PlantingAdvice.NotRecommended,
                    SiteCompatibility.Evaluate(id, SiteSoilClass.DeepPeat, SiteMoistureClass.StagnantPoorBog, SiteExposureClass.Exposed).Advice, id + " on bog");
            foreach (Type type in typeof(SpeciesSiteReport).Assembly.GetTypes().Where(t => t.Namespace == typeof(SpeciesSiteReport).Namespace))
                foreach (MemberInfo m in type.GetMembers(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static))
                    T.True(!m.Name.Contains("score", StringComparison.OrdinalIgnoreCase) && !m.Name.Contains("biodiversity", StringComparison.OrdinalIgnoreCase), "no score: " + m.Name);
            foreach (PropertyInfo p in typeof(SpeciesSiteReport).GetProperties())
                T.True(p.PropertyType != typeof(int) && p.PropertyType != typeof(double), "the report has no overall number: " + p.Name);
        });
    }

    private static string Letter(SuitabilityTier tier) => tier switch
    {
        SuitabilityTier.Good => "G", SuitabilityTier.Moderate => "M", SuitabilityTier.Limited => "L", _ => "X",
    };

    private static void CheckLimiting(SiteFactorResult[] all, IReadOnlyList<SiteFactor> limiting, Func<SiteFactorResult, SuitabilityTier> tier, SuitabilityTier worst)
    {
        T.Eq(all.Max(tier), worst, "worst tier");
        foreach (SiteFactorResult f in all)
            T.Eq(tier(f) == worst && worst != SuitabilityTier.Good, limiting.Contains(f.Factor), "limiting " + f.Factor);
    }

    private static double DistanceToRackMm(CorridorRecord rack, EstablishmentStem s)
    {
        CorridorPoint2D a = rack.Geometry.Centreline[0], b = rack.Geometry.Centreline[^1];
        double ax = a.X * 1000, az = a.Z * 1000, dx = b.X * 1000 - ax, dz = b.Z * 1000 - az, length = Math.Sqrt(dx * dx + dz * dz);
        double along = ((s.XMm - ax) * dx + (s.ZMm - az) * dz) / length;
        return along < 0 || along > length ? double.PositiveInfinity : Math.Abs((s.XMm - ax) * dz - (s.ZMm - az) * dx) / length;
    }
}
