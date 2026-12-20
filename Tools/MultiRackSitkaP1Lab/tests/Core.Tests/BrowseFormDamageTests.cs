using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2.ScotsPine;
using static SitkaP1.Core.Tests.Phase2Support;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Deer stem-form damage (pure engine, part 1): the yearly juvenile browse-history rule, sheltering, inheritance on promotion,
/// the BrowseFormDamage grading hook with a counterfactual quote, determinism, the additive Version 3 save block, and zero
/// drift against digests computed on the base commit. Author tests, not independent review.
/// </summary>
internal static class BrowseFormDamageTests
{
    // Frozen on the base commit 66d0efe3 by running BrowseFormDamageDriftProbe.cs unchanged against that engine (see the
    // build handoff for the exact commands). They must never be edited to make this branch pass.
    private const string BaseZeroBrowseSave = "3:1edad257befc458b5ceb35e325a9bfc9efa8b4a7c84b7c2c2ce1104e9c72442a";
    private const string BasePureSitkaSave = "3:f6b65d21694b5c0acc238829b489602d29c0821110ea0df64e8e5ccf1af38321";
    private const string BaseBrowsedEcology = "ed6dfa89cbd44bbb21a647eecfd9fdd926d1fc236943cd52f1425012f6fb9121";

    internal static void Register()
    {
        Rules();
        Shelter();
        Inheritance();
        Grading();
        Determinism();
        Saves();
        ZeroDrift();
    }

    // ============================================================================================ BFD-01/02 the yearly rule
    private static void Rules()
    {
        T.Add("stem-form BFD-01: one isolated browse is MinorRecoverable and grows out to None after exactly two clean years", () =>
        {
            var h = BrowseFormDamageRules.Advance(JuvenileBrowseHistory.Unbrowsed, browsed: false, 1, 0.6f);
            T.True(ReferenceEquals(JuvenileBrowseHistory.Unbrowsed, h), "an unbrowsed year leaves the default history untouched");
            h = BrowseFormDamageRules.Advance(h, browsed: true, 2, 0.62f);
            T.Eq(new JuvenileBrowseHistory(1, 1, 2, StemFormDamage.MinorRecoverable, null), h, "first browse: MinorRecoverable");
            h = BrowseFormDamageRules.Advance(h, browsed: false, 3, 0.7f);
            T.Eq(new JuvenileBrowseHistory(1, 0, 2, StemFormDamage.MinorRecoverable, null), h, "one clean year: still MinorRecoverable");
            h = BrowseFormDamageRules.Advance(h, browsed: false, 4, 0.8f);
            T.Eq(new JuvenileBrowseHistory(1, 0, 2, StemFormDamage.None, null), h, "two clean years: grown out to None");
            T.True(!h.IsUnbrowsed && !h.HasPersistentFork, "the browse count is kept; no fork");
        });

        T.Add("stem-form BFD-02: repeated leader browsing embeds a PersistentFork at the first transition height that never clears", () =>
        {
            // Two browsed years in a row.
            var h = BrowseFormDamageRules.Advance(JuvenileBrowseHistory.Unbrowsed, true, 5, 0.60f);
            h = BrowseFormDamageRules.Advance(h, true, 6, 0.66f);
            T.Eq(new JuvenileBrowseHistory(2, 2, 6, StemFormDamage.PersistentFork, 0.66f), h, "consecutive browses: fork at the year-6 height");
            h = BrowseFormDamageRules.Advance(h, true, 7, 0.71f);
            T.Eq(0.66f, h.FormDamageHeightM!.Value, "a later browse keeps the lowest (first) fork height");
            for (int year = 8; year <= 20; year++) h = BrowseFormDamageRules.Advance(h, false, year, 0.8f + year * 0.1f);
            T.Eq(new JuvenileBrowseHistory(3, 0, 7, StemFormDamage.PersistentFork, 0.66f), h, "13 clean years: the fork never recovers");

            // Three browsed years in total with clean gaps between them (never two in a row).
            var g = JuvenileBrowseHistory.Unbrowsed;
            g = BrowseFormDamageRules.Advance(g, true, 1, 0.30f);
            g = BrowseFormDamageRules.Advance(g, false, 2, 0.35f);
            g = BrowseFormDamageRules.Advance(g, true, 3, 0.40f);
            T.Eq(StemFormDamage.MinorRecoverable, g.FormDamage, "two separated browses: still recoverable");
            g = BrowseFormDamageRules.Advance(g, false, 4, 0.45f);
            g = BrowseFormDamageRules.Advance(g, true, 5, 0.50f);
            T.Eq(new JuvenileBrowseHistory(3, 1, 5, StemFormDamage.PersistentFork, 0.50f), g, "the third browse in total embeds the fork");
        });

        T.Add("stem-form BFD-02b: grading flag only for a fork within the 4.9 m butt-log zone; none without a fork", () =>
        {
            T.Eq(StemQualityFlags.None, BrowseFormDamageRules.GradingFlags(null), "no fork: no flag");
            T.Eq(StemQualityFlags.BrowseFormDamage, BrowseFormDamageRules.GradingFlags(0.66f), "low fork: BrowseFormDamage");
            T.Eq(StemQualityFlags.BrowseFormDamage, BrowseFormDamageRules.GradingFlags(4.9f), "at 4.9 m: still the butt log");
            T.Eq(StemQualityFlags.None, BrowseFormDamageRules.GradingFlags(4.95f), "above the butt log: no flag");
        });
    }

    // ============================================================================================ BFD-03 shelter
    private static void Shelter()
    {
        T.Add("stem-form BFD-03: a sheltered juvenile under maximum browse pressure takes zero form damage; its open twin forks", () =>
        {
            // Pure step: 8 open and 8 sheltered planted oaks, light 1, background browse pressure 1.0.
            var inputs = EmptySquares();
            var light = FixedLight(inputs, 2.5, (_, _) => 1f);
            var options = Stage5Options.Default with { BackgroundBrowsePressure = 1f };
            var juveniles = Enumerable.Range(0, 8).Select(k => Juvenile("PJ" + (k + 1).ToString("0000", CultureInfo.InvariantCulture), "MA-A", Oak,
                1.1f + (k % 4) * 2.4f, 2.1f + (k / 4) * 5f, 3f, 0.6f)).ToArray();
            var (s5, s2) = EmptyStates(inputs, options);
            var open = (S5: s5, S2: s2 with { Juveniles = juveniles });
            var sheltered = (S5: s5, S2: s2 with
            {
                Juveniles = juveniles,
                Shelters = juveniles.Select(j => new BrowseShelter("S-J" + j.JuvenileId, j.JuvenileId, j.XM, j.ZM, 1, 8, -1)).ToArray(),
            });
            for (int year = 1; year <= 6; year++)
            {
                var o = Phase2Annual.Step(open.S5, open.S2, inputs, year, Array.Empty<Phase2DensityRecord>(), light);
                var sh = Phase2Annual.Step(sheltered.S5, sheltered.S2, inputs, year, Array.Empty<Phase2DensityRecord>(), light);
                open = (o.NextStage5, o.NextPhase2);
                sheltered = (sh.NextStage5, sh.NextPhase2);
            }
            T.True(sheltered.S2.Juveniles.All(j => j.BrowseHistory.IsUnbrowsed), "every sheltered juvenile: never browsed, no form damage");
            int forked = open.S2.Juveniles.Count(j => j.BrowseHistory.HasPersistentFork);
            T.True(forked >= 1, "the open twins at p = 0.95 fork (" + forked + " of 8)");
            T.True(open.S2.Juveniles.Where(j => j.BrowseHistory.HasPersistentFork).All(j => j.BrowseHistory.FormDamageHeightM <= 1.8f),
                "every fork height lies below the oak browse escape height");

            // Live pine / birch / alder rule: a sheltered juvenile is never browsed, at any pressure.
            T.True(!ScotsPineAnnual.Juvenile(0.6f, 1f, 0f, sheltered: true, 1f, 1f).Browsed, "sheltered Scots pine: not browsed");
            T.True(!BirchAlderAnnual.Juvenile(0.6f, 1f, 0f, sheltered: true, 1f, 1f).Browsed, "sheltered birch/alder: not browsed");

            // The whole annual pipeline at pressure 1.0: the sheltered pine and oak keep the default history.
            var c = BrowseFormDamageDriftProbe.PlantedWoodland(1f, 6);
            var p2 = BrowseFormDamageDriftProbe.RootOf(c).Phase2!;
            var shelteredIds = p2.Shelters.Select(s => s.JuvenileId).ToHashSet(StringComparer.Ordinal);
            T.Eq(2, shelteredIds.Count, "two sheltered plantings");
            T.True(p2.Juveniles.Where(j => shelteredIds.Contains(j.JuvenileId)).All(j => j.BrowseHistory.IsUnbrowsed),
                "session: sheltered pine and oak never browsed");
            var openPine = p2.Juveniles.Single(j => !shelteredIds.Contains(j.JuvenileId) && ScotsPineLive.IsPine(j.SpeciesId));
            T.True(openPine.BrowseHistory.HasPersistentFork, "session: the open Scots pine forks under the existing every-year rule");
            Console.WriteLine("  BFD-03 pure step open forks " + forked + "/8, sheltered 0/8; session open pine " + Describe(openPine.BrowseHistory));
        });
    }

    // ============================================================================================ BFD-04 inheritance
    private static void Inheritance()
    {
        T.Add("stem-form BFD-04a: promotion carries a PersistentFork and its height onto the adult; recovered or unbrowsed juveniles carry nothing", () =>
        {
            var inputs = EmptySquares();
            var light = FixedLight(inputs, 2.5, (_, _) => 1f);
            var (s5, s2) = EmptyStates(inputs);
            var fork = new JuvenileBrowseHistory(4, 0, 3, StemFormDamage.PersistentFork, 0.7f);
            var minor = new JuvenileBrowseHistory(1, 0, 4, StemFormDamage.MinorRecoverable, null);
            s2 = s2 with
            {
                Juveniles = new[]
                {
                    Juvenile("PJ0001", "MA-A", Oak, 2.1f, 2.1f, 9f, 3.4f) with { BrowseHistory = fork },
                    Juvenile("PJ0002", "MA-A", Oak, 6.1f, 2.1f, 9f, 3.4f) with { BrowseHistory = minor },
                    Juvenile("PJ0003", "MA-B", Beech, 13.1f, 7.1f, 9f, 3.4f),
                },
            };
            var r = Phase2Annual.Step(s5, s2, inputs, 7, Array.Empty<Phase2DensityRecord>(), light);
            var p2 = r.NextPhase2;
            T.Eq("PL-PJ0001,PL-PJ0002,PL-PJ0003", string.Join(",", p2.Juveniles.Select(j => j.PromotedTreeId ?? "-")), "all three promote");
            T.Eq(1, p2.BrowseForkedTrees.Count, "only the forked juvenile's tree is marked");
            T.Eq(0.7f, p2.BrowseForkHeightOf("PL-PJ0001")!.Value, "hasBrowseFormDamage with the embedded fork height");
            T.True(p2.BrowseForkHeightOf("PL-PJ0002") is null && p2.BrowseForkHeightOf("PL-PJ0003") is null, "no damage inherited otherwise");
            T.True(p2.Juveniles[0].BrowseHistory == fork, "a juvenile above its escape height is not browsed: the fork is unchanged");
        });

        T.Add("stem-form BFD-04b: in the live annual pipeline a browsed planted Scots pine forks, promotes and its adult inherits the fork", () =>
        {
            var c = BrowseFormDamageDriftProbe.PlantedWoodland(0.2f, 14);
            var root = BrowseFormDamageDriftProbe.RootOf(c);
            var p2 = root.Phase2!;
            var promotedForked = p2.Juveniles.Where(j => j.PromotedTreeId is not null && j.BrowseHistory.HasPersistentFork).ToArray();
            T.True(promotedForked.Length >= 1, "at least one forked juvenile was promoted");
            foreach (var j in p2.Juveniles.Where(j => j.PromotedTreeId is not null))
            {
                float? inherited = p2.BrowseForkHeightOf(j.PromotedTreeId!);
                T.Eq(j.BrowseHistory.HasPersistentFork ? j.BrowseHistory.FormDamageHeightM : null, inherited, "adult " + j.PromotedTreeId + " inherits exactly");
                T.True(root.Areas.Any(a => a.State.Trees.Any(t => t.TreeId == j.PromotedTreeId)), "the adult is on the map");
            }
            foreach (var j in p2.Juveniles)
                Console.WriteLine("  BFD-04b " + j.JuvenileId + " " + j.SpeciesId + " alive=" + j.Alive + " promoted=" + (j.PromotedTreeId ?? "-") +
                    " " + Describe(j.BrowseHistory));
        });
    }

    // ============================================================================================ BFD-04c grading
    private static void Grading()
    {
        T.Add("stem-form BFD-04c: the harvest quote passes BrowseFormDamage to D-062 and the damaged stem grades lower than its identical undamaged control", () =>
        {
            var (experiment, options, _) = MultiAreaDemoExperiments.CreateMixedDemo();
            var session = new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2WithEconomy, null, null, options);
            var start = Root(session);
            var trees = start.Areas.SelectMany(a => a.State.Trees.Where(t => t.IsLiving).Select(t => (a.AreaId, Tree: t))).ToArray();
            var oak = trees.First(p => start.Phase2!.SpeciesIdOf(p.Tree.TreeId) == Oak);
            var sitka = trees.First(p => start.Phase2!.SpeciesIdOf(p.Tree.TreeId) == Sitka);
            var beech = trees.First(p => start.Phase2!.SpeciesIdOf(p.Tree.TreeId) == Beech);
            var v = session.ReadView();
            foreach (var (areaId, tree) in new[] { oak, sitka, beech })
                v = session.AddPending(Fence(v), areaId, tree.TreeId, "stem-form counterfactual").View;
            var pending = Root(session);
            var token = session.ReadView().Source;
            var baseline = EconomyQuoteCalculator.ComputePending(pending, token);

            // The identical big, pruned control stems (70 cm DBH, 28 m, pruned to 6.0 m), with and without the inherited fork.
            var ids = new[] { oak.Tree.TreeId, sitka.Tree.TreeId, beech.Tree.TreeId };
            var control = pending with
            {
                Areas = Array.AsReadOnly(pending.Areas.Select(a => a with
                {
                    State = a.State with
                    {
                        Trees = Array.AsReadOnly(a.State.Trees.Select(t => ids.Contains(t.TreeId) ? t with { DbhCm = 70f, HeightM = 28f } : t).ToArray()),
                    },
                }).ToArray()),
                Stage4 = pending.Stage4! with
                {
                    Pruning = new Dictionary<string, TreePruningState>(pending.Stage4!.Pruning, StringComparer.Ordinal)
                    {
                        [oak.Tree.TreeId] = new(1, 6f, 0), [sitka.Tree.TreeId] = new(1, 6f, 0), [beech.Tree.TreeId] = new(1, 6f, 0),
                    },
                },
            };
            var damaged = control with
            {
                Phase2 = control.Phase2! with { BrowseForkedTrees = ids.ToDictionary(id => id, _ => 0.7f, StringComparer.Ordinal) },
            };
            var highFork = control with
            {
                Phase2 = control.Phase2! with { BrowseForkedTrees = ids.ToDictionary(id => id, _ => 6.5f, StringComparer.Ordinal) },
            };
            var qControl = EconomyQuoteCalculator.ComputePending(control, token).HarvestJob!;
            var qDamaged = EconomyQuoteCalculator.ComputePending(damaged, token).HarvestJob!;
            var qHigh = EconomyQuoteCalculator.ComputePending(highFork, token).HarvestJob!;
            T.True(baseline.HarvestJob is not null, "the unmodified woodland quotes");

            D062StemYield Stem(EconomyHarvestQuote q, string id) => q.Stems.Single(s => s.TreeId == id);
            string Logs(D062StemYield s) => string.Join(" + ", s.Logs.GroupBy(l => l.SpecificationId)
                .Select(g => g.Count() + "x " + g.Key + " (" + g.Sum(l => l.VolumeCm3) + " cm3, EUR " + (g.Sum(l => l.RevenueCents) / 100m).ToString("0.00", CultureInfo.InvariantCulture) + ")"));
            foreach (var id in ids)
            {
                Console.WriteLine("  BFD-04c control " + Stem(qControl, id).SpeciesId + " " + id + ": " + Logs(Stem(qControl, id)) +
                    " = EUR " + (Stem(qControl, id).TimberRevenueCents / 100m).ToString("0.00", CultureInfo.InvariantCulture));
                Console.WriteLine("  BFD-04c damaged " + Stem(qDamaged, id).SpeciesId + " " + id + ": " + Logs(Stem(qDamaged, id)) +
                    " = EUR " + (Stem(qDamaged, id).TimberRevenueCents / 100m).ToString("0.00", CultureInfo.InvariantCulture));
                T.Eq(Stem(qControl, id).StemVolumeCm3, Stem(qDamaged, id).StemVolumeCm3, "identical stem volume " + id);
                T.True(Stem(qDamaged, id).Logs.All(l => (l.Quality & StemQualityFlags.BrowseFormDamage) != 0), "every damaged log carries the flag " + id);
                T.True(Stem(qControl, id).Logs.All(l => (l.Quality & StemQualityFlags.BrowseFormDamage) == 0), "no control log carries it " + id);
            }
            // Oak: pruned veneer is excluded by the existing FormDefects mask; beam is not, so the butt logs fall to beam.
            T.True(Stem(qControl, oak.Tree.TreeId).Logs.Any(l => l.Assortment == TimberAssortmentKind.VeneerPlanking), "oak control: veneer");
            T.True(Stem(qDamaged, oak.Tree.TreeId).Logs.All(l => l.Assortment != TimberAssortmentKind.VeneerPlanking), "oak damaged: no veneer");
            T.True(Stem(qDamaged, oak.Tree.TreeId).TimberRevenueCents < Stem(qControl, oak.Tree.TreeId).TimberRevenueCents, "oak damaged is worth less");
            // Sitka: sawlog, pallet and stake exclude it; only pulp remains.
            T.True(Stem(qDamaged, sitka.Tree.TreeId).Logs.All(l => l.Assortment == TimberAssortmentKind.Pulp), "Sitka damaged: pulp only");
            T.True(Stem(qDamaged, sitka.Tree.TreeId).TimberRevenueCents < Stem(qControl, sitka.Tree.TreeId).TimberRevenueCents, "Sitka damaged is worth less");
            // Beech: its two rungs do not exclude BrowseFormDamage (existing rule, reused verbatim): the value is unchanged.
            T.Eq(Stem(qControl, beech.Tree.TreeId).TimberRevenueCents, Stem(qDamaged, beech.Tree.TreeId).TimberRevenueCents, "beech value unchanged");
            T.True(qDamaged.TimberSaleRevenueCents < qControl.TimberSaleRevenueCents, "the job's timber revenue falls");
            // A fork above the butt log passes no flag: that quote equals the control exactly.
            T.Eq(qControl.TimberSaleRevenueCents, qHigh.TimberSaleRevenueCents, "fork above 4.9 m: unchanged revenue");
            T.True(ids.All(id => Stem(qHigh, id).Logs.SequenceEqual(Stem(qControl, id).Logs)), "fork above 4.9 m: identical logs");
            Console.WriteLine("  BFD-04c job timber revenue control EUR " + (qControl.TimberSaleRevenueCents / 100m).ToString("0.00", CultureInfo.InvariantCulture) +
                ", damaged EUR " + (qDamaged.TimberSaleRevenueCents / 100m).ToString("0.00", CultureInfo.InvariantCulture));
        });
    }

    // ============================================================================================ BFD-05 determinism
    private static void Determinism()
    {
        T.Add("stem-form BFD-05: same seed, same browse histories and forks (two full runs); zero pressure leaves every history at the default", () =>
        {
            string Histories(MultiAreaContinuation c)
            {
                var r = BrowseFormDamageDriftProbe.RootOf(c);
                return string.Join(";", r.Phase2!.Juveniles.Select(j => j.JuvenileId + "=" + Describe(j.BrowseHistory))) + "|" +
                    string.Join(";", (r.ScotsPine?.Recruits ?? Array.Empty<ScotsPineRecruit>()).Select(x => x.RecruitId + "=" + Describe(x.BrowseHistory))) + "|" +
                    string.Join(";", r.Phase2.BrowseForkedTrees.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => p.Key + "@" + F32.Bits(p.Value).ToString("x8", CultureInfo.InvariantCulture)));
            }
            string a = Histories(BrowseFormDamageDriftProbe.PlantedWoodland(0.2f, 9));
            string b = Histories(BrowseFormDamageDriftProbe.PlantedWoodland(0.2f, 9));
            T.Eq(a, b, "two runs from the same seed");
            T.True(a.Contains("PersistentFork", StringComparison.Ordinal), "the run does carry damage");
            var zero = BrowseFormDamageDriftProbe.RootOf(BrowseFormDamageDriftProbe.PlantedWoodland(0f, 9));
            T.True(zero.Phase2!.Juveniles.All(j => j.BrowseHistory.IsUnbrowsed) && zero.Phase2.BrowseForkedTrees.Count == 0 &&
                (zero.ScotsPine?.Recruits ?? Array.Empty<ScotsPineRecruit>()).All(x => x.BrowseHistory.IsUnbrowsed), "pressure 0: all defaults");
            Console.WriteLine("  BFD-05 " + a);
        });
    }

    // ============================================================================================ BFD-06 saves
    private static void Saves()
    {
        T.Add("stem-form BFD-06a: Version 3 save/load round-trips damaged and undamaged histories and inherited forks; the next year is identical", () =>
        {
            var c = BrowseFormDamageDriftProbe.PlantedWoodland(0.2f, 14);
            var before = BrowseFormDamageDriftProbe.RootOf(c);
            T.True(before.Phase2!.BrowseForkedTrees.Count >= 1 && before.Phase2.Juveniles.Any(j => j.BrowseHistory.IsUnbrowsed) &&
                before.Phase2.Juveniles.Any(j => j.BrowseHistory.HasPersistentFork), "the woodland holds forked adults, forked and undamaged juveniles");
            var (schema, bytes) = c.CaptureSaveBytes(Fence(c.ReadView()), "stem-form", 1);
            T.Eq(3, schema, "Version 3");
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(decoded.Envelope.Blocks.ContainsKey(SaveV3Format.StemFormDamageBlockKey), "stemFormDamage block written");
            T.Eq(SaveV3Format.StemFormDamageBlockKey, decoded.Envelope.Blocks.Keys.Last(), "it is the last block");
            T.True(!Encoding.UTF8.GetString(bytes).Split("\"blocks\":")[0].Contains("yearsBrowsed", StringComparison.Ordinal),
                "the frozen v2 header and payload carry no stem-form field");
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "restored: " + result.RefusalCode);
            var after = BrowseFormDamageDriftProbe.RootOf(restored);
            T.True(after.Phase2!.Juveniles.SequenceEqual(before.Phase2.Juveniles), "juveniles identical, browse histories included");
            T.True(after.Phase2.Juveniles.Select(j => j.BrowseHistory).SequenceEqual(before.Phase2.Juveniles.Select(j => j.BrowseHistory)), "histories identical");
            T.True(after.Phase2.BrowseForkedTrees.OrderBy(p => p.Key, StringComparer.Ordinal)
                .SequenceEqual(before.Phase2.BrowseForkedTrees.OrderBy(p => p.Key, StringComparer.Ordinal)), "inherited forks identical");
            T.True(after.ScotsPine!.Recruits.SequenceEqual(before.ScotsPine!.Recruits), "recruits identical");
            var (_, resaved) = restored.CaptureSaveBytes(Fence(result.View), "stem-form", 2);
            T.Eq(decoded.Envelope.Blocks[SaveV3Format.StemFormDamageBlockKey].CanonicalDataJson,
                SaveV3Codec.Decode(resaved).Envelope.Blocks[SaveV3Format.StemFormDamageBlockKey].CanonicalDataJson, "canonical block on re-save");
            c.Advance(Fence(c.ReadView()), consentToCancelWork: true);
            restored.Advance(Fence(restored.ReadView()), consentToCancelWork: true);
            T.True(BrowseFormDamageDriftProbe.RootOf(c).Phase2!.Juveniles.SequenceEqual(BrowseFormDamageDriftProbe.RootOf(restored).Phase2!.Juveniles),
                "the year after load equals the year without a load");
            Console.WriteLine("  BFD-06a block " + decoded.Envelope.Blocks[SaveV3Format.StemFormDamageBlockKey].CanonicalDataJson);
        });

        T.Add("stem-form BFD-06b: an older Version 3 save without the block loads with clean defaults; an undamaged woodland writes no block", () =>
        {
            var c = BrowseFormDamageDriftProbe.PlantedWoodland(0.2f, 14);
            var (_, bytes) = c.CaptureSaveBytes(Fence(c.ReadView()), "stem-form", 1);
            byte[] older = WithoutStemFormBlock(bytes);
            var decoded = SaveV3Codec.Decode(older);
            T.True(!decoded.Envelope.Blocks.ContainsKey(SaveV3Format.StemFormDamageBlockKey), "the older save has no block");
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "older save restored: " + result.RefusalCode);
            var r = BrowseFormDamageDriftProbe.RootOf(restored);
            T.True(r.Phase2!.Juveniles.All(j => j.BrowseHistory.IsUnbrowsed) && r.Phase2.BrowseForkedTrees.Count == 0 &&
                r.ScotsPine!.Recruits.All(x => x.BrowseHistory.IsUnbrowsed), "every history and fork defaults to undamaged");
            var (_, resaved) = restored.CaptureSaveBytes(Fence(result.View), "stem-form", 2);
            T.True(!SaveV3Codec.Decode(resaved).Envelope.Blocks.ContainsKey(SaveV3Format.StemFormDamageBlockKey), "re-saved without a block");

            var zero = BrowseFormDamageDriftProbe.PlantedWoodland(0f, 6);
            var (_, zeroBytes) = zero.CaptureSaveBytes(Fence(zero.ReadView()), "stem-form", 1);
            T.True(!Encoding.UTF8.GetString(zeroBytes).Contains(SaveV3Format.StemFormDamageBlockKey, StringComparison.Ordinal),
                "an undamaged woodland's save has no stemFormDamage block");
        });

        T.Add("stem-form BFD-06c: the stemFormDamage block is fail-closed (tampered hash, unknown juvenile, orphan fork, bad version)", () =>
        {
            var c = BrowseFormDamageDriftProbe.PlantedWoodland(0.2f, 14);
            var root = BrowseFormDamageDriftProbe.RootOf(c);
            var codec = new StemFormDamageFeatureBlockCodec();
            string json = codec.Encode(root);
            var clean = WithoutState(root);
            var applied = codec.Decode(json, 1, clean);
            T.True(applied.Phase2!.Juveniles.SequenceEqual(root.Phase2!.Juveniles), "codec round trip onto default state");
            T.Refuses("SaveBlockVersionUnsupported", () => codec.Decode(json, 2, clean));
            int hashAt = json.LastIndexOf("\"contentHash\":\"", StringComparison.Ordinal) + "\"contentHash\":\"".Length;
            string tampered = json[..hashAt] + (json[hashAt] == '0' ? '1' : '0') + json[(hashAt + 1)..];
            T.Refuses("SaveStemFormDamageHashMismatch", () => codec.Decode(tampered, 1, clean));
            var parts = StemFormDamageFeatureBlockCodec.Extract(root);
            T.Refuses("SaveInconsistent", () => StemFormDamageFeatureBlockCodec.Apply(clean, parts with
            {
                Juveniles = Array.AsReadOnly(parts.Juveniles.Select(p => ("PJ9999", p.History)).Take(1).ToArray()),
                ForkedTrees = Array.Empty<(string, float)>(),
            }));
            T.Refuses("SaveInconsistent", () => StemFormDamageFeatureBlockCodec.Apply(clean, parts with
            {
                ForkedTrees = Array.AsReadOnly(parts.ForkedTrees.Append(("MA-A-001", 0.5f)).OrderBy(p => p.Item1, StringComparer.Ordinal).ToArray()),
            }));
            T.Refuses("SaveInconsistent", () => StemFormDamageFeatureBlockCodec.Apply(clean, parts with { ForkedTrees = Array.Empty<(string, float)>() }));
        });

        T.Add("stem-form BFD-08: natural Scots pine and Downy birch recruits record browsing, fork, pass the fork to their PN- adults, and their histories round-trip in the block", () =>
        {
            // Pure steps on two empty, fully lit racks at the default 0.2 pressure: one pine recruit in A, one birch recruit in B.
            var inputs = EmptySquares();
            var (s5, s2) = EmptyStates(inputs);
            s5 = s5 with
            {
                Areas = Array.AsReadOnly(s5.Areas.Select(a => a with
                {
                    Cells = Array.AsReadOnly(a.Cells.Select(cell => cell with { Light = 1f, Bramble = 0f, Bracken = 0f }).ToArray()),
                }).ToArray()),
            };
            var field = new SiteMoistureField(SiteMoistureSetting.Neutral, new StandBounds(0, 0, 20, 10));
            var pine = MultiAreaScotsPineState.Create() with
            {
                Recruits = new[] { new ScotsPineRecruit("SPR0001", "MA-A", 2.1f, 2.1f, 0, 1f, LiveLoopGlue.RecruitInitialHeightM, true, null, -1, null, 0) },
                NextRecruitNumber = 2,
            };
            var native = MultiAreaBirchAlderState.Create() with
            {
                Recruits = new[] { new BirchAlderRecruit("BR0001", BirchAlderLive.BirchSpeciesId, "MA-B", 12.1f, 2.1f, 0, 1f, LiveLoopGlue.RecruitInitialHeightM,
                    true, null, -1, null, 0) },
                NextRecruitNumber = 2,
            };
            var phase2 = s2;
            for (int year = 1; year <= 14; year++)
            {
                var p = ScotsPineAnnual.Step(pine, phase2, s5, inputs, field, 7UL, year, new ScotsPineAdultTally());
                var b = BirchAlderAnnual.Step(native, p.NextPhase2, s5, inputs, field, 7UL, year, new BirchAlderAdultTally(), new BirchAlderAdultTally(),
                    p.NextState.Recruits);
                (pine, native, phase2) = (p.NextState, b.NextState, b.NextPhase2);
            }
            var pr = pine.Recruits.Single(r => r.RecruitId == "SPR0001");
            var br = native.Recruits.Single(r => r.RecruitId == "BR0001");
            Console.WriteLine("  BFD-08 SPR0001 promoted=" + (pr.PromotedTreeId ?? "-") + " " + Describe(pr.BrowseHistory) +
                "; BR0001 promoted=" + (br.PromotedTreeId ?? "-") + " " + Describe(br.BrowseHistory));
            T.True(pr.BrowseHistory.HasPersistentFork && br.BrowseHistory.HasPersistentFork, "both unsheltered recruits fork under the every-year rule");
            T.Eq("PN-SPR0001", pr.PromotedTreeId, "the pine recruit promotes");
            T.Eq("PN-BR0001", br.PromotedTreeId, "the birch recruit promotes");
            T.Eq(pr.BrowseHistory.FormDamageHeightM, phase2.BrowseForkHeightOf("PN-SPR0001"), "pine adult inherits the fork height");
            T.Eq(br.BrowseHistory.FormDamageHeightM, phase2.BrowseForkHeightOf("PN-BR0001"), "birch adult inherits the fork height");
            T.True(phase2.BrowseForkHeightOf("PN-SPR0001") < ScotsPineLive.BrowseEscapeHeightM, "the fork lies below the 1.5 m escape height");

            // The same histories and forks travel through the stemFormDamage block on a real woodland root.
            var root = BrowseFormDamageDriftProbe.RootOf(BrowseFormDamageDriftProbe.PlantedWoodland(0f, 1));
            var withRecruits = root with
            {
                ScotsPine = root.ScotsPine! with { Recruits = pine.Recruits },
                BirchAlder = native,
                Phase2 = root.Phase2! with { BrowseForkedTrees = phase2.BrowseForkedTrees },
            };
            var codec = new StemFormDamageFeatureBlockCodec();
            string json = codec.Encode(withRecruits);
            T.True(json.Contains("\"id\":\"SPR0001\"", StringComparison.Ordinal) && json.Contains("\"id\":\"BR0001\"", StringComparison.Ordinal), "both recruits saved");
            var restored = codec.Decode(json, 1, WithoutState(withRecruits));
            T.True(restored.ScotsPine!.Recruits.SequenceEqual(withRecruits.ScotsPine.Recruits), "pine recruit histories restored");
            T.True(restored.BirchAlder!.Recruits.SequenceEqual(withRecruits.BirchAlder.Recruits), "birch recruit histories restored");
            T.True(restored.Phase2!.BrowseForkedTrees.OrderBy(kv => kv.Key, StringComparer.Ordinal)
                .SequenceEqual(phase2.BrowseForkedTrees.OrderBy(kv => kv.Key, StringComparer.Ordinal)), "recruit forks restored");
        });

        T.Add("stem-form BFD-06d: Version 2 saves are untouched: a browsed recipe-less test woodland (not a known built-in stand) still saves the frozen v2 format with no stem-form field", () =>
        {
            var c = MixedSession(Stage5Options.Default with { BackgroundBrowsePressure = 1f });
            var points = new List<(float X, float Z)>();
            for (int k = 0; k < 3; k++)
            {
                var p = FindPoint(c, "MA-B", 1.2f, (x, z) => points.All(q => (q.X - x) * (q.X - x) + (q.Z - z) * (q.Z - z) >= 1.5f * 1.5f));
                points.Add(p);
                c.AddPlant(Fence(c.ReadView()), "MA-B", Oak, p.X, p.Z);
            }
            ApproveAndExecute(c);
            for (int y = 0; y < 3; y++) Advance(c, consent: true);
            T.True(Root(c).Phase2!.Juveniles.Any(j => !j.BrowseHistory.IsUnbrowsed), "the live session recorded browsing");
            var (schema, bytes) = c.CaptureSaveBytes(Fence(c.ReadView()), "v2", 1);
            T.Eq(2, schema, "recipe-less test woodland: Version 2");
            string text = Encoding.UTF8.GetString(bytes);
            T.True(!text.Contains("yearsBrowsed", StringComparison.Ordinal) && !text.Contains("stemFormDamage", StringComparison.Ordinal) &&
                !text.Contains("forkHeight", StringComparison.Ordinal), "no stem-form field in the v2 file");
        });
    }

    // ============================================================================================ BFD-07 zero drift
    private static void ZeroDrift()
    {
        T.Add("stem-form BFD-07: zero drift against the base commit: zero-browse planted save, pure-Sitka save and the ecology of a browsed run", () =>
        {
            var (zero, pure, browsed) = BrowseFormDamageDriftProbe.Run();
            Console.WriteLine("  BFD-07 zero-browse save " + zero + " | pure Sitka save " + pure + " | browsed ecology " + browsed);
            T.Eq(BaseZeroBrowseSave, zero, "zero-browse planted woodland: save byte-identical to base (savedUtc/keys normalised)");
            T.Eq(BasePureSitkaSave, pure, "pure Sitka woodland: save byte-identical to base");
            T.Eq(BaseBrowsedEcology, browsed, "browse pressure 0.2: trees, cells, bands, juveniles and recruits identical to base");
        });
    }

    // ---------------------------------------------------------------------------------------------- helpers

    private static string Describe(JuvenileBrowseHistory h) =>
        h.FormDamage + "(" + h.YearsBrowsed + "y," + h.ConsecutiveBrowseYears + "c,last " + (h.LastBrowseYear?.ToString(CultureInfo.InvariantCulture) ?? "-") +
        (h.FormDamageHeightM is float f ? ",at " + f.ToString("0.000", CultureInfo.InvariantCulture) + " m" : "") + ")";

    private static MultiAreaRoot WithoutState(MultiAreaRoot root) => root with
    {
        Phase2 = root.Phase2! with
        {
            Juveniles = Array.AsReadOnly(root.Phase2.Juveniles.Select(j => j with { BrowseHistory = JuvenileBrowseHistory.Unbrowsed }).ToArray()),
            BrowseForkedTrees = new Dictionary<string, float>(StringComparer.Ordinal),
        },
        ScotsPine = root.ScotsPine is null ? null : root.ScotsPine with
        {
            Recruits = Array.AsReadOnly(root.ScotsPine.Recruits.Select(x => x with { BrowseHistory = JuvenileBrowseHistory.Unbrowsed }).ToArray()),
        },
        BirchAlder = root.BirchAlder is null ? null : root.BirchAlder with
        {
            Recruits = Array.AsReadOnly(root.BirchAlder.Recruits.Select(x => x with { BrowseHistory = JuvenileBrowseHistory.Unbrowsed }).ToArray()),
        },
    };

    /// <summary>The same Version 3 save as an older build would have written it: the last block removed, the checksum resealed.</summary>
    private static byte[] WithoutStemFormBlock(byte[] bytes)
    {
        string text = Encoding.UTF8.GetString(bytes);
        int checksumAt = text.LastIndexOf(",\"checksum\":", StringComparison.Ordinal);
        string prefix = text[..checksumAt];
        int blockAt = prefix.IndexOf(",\"" + SaveV3Format.StemFormDamageBlockKey + "\":", StringComparison.Ordinal);
        if (blockAt < 0 || !prefix.EndsWith("}}}", StringComparison.Ordinal)) throw new Exception("stemFormDamage is not the last block");
        string older = prefix[..blockAt] + "}";
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(older))).ToLowerInvariant();
        return Encoding.UTF8.GetBytes(older + ",\"checksum\":{\"alg\":\"" + SaveV3Format.ChecksumAlgorithm + "\",\"value\":\"" + sum + "\"}}");
    }
}
