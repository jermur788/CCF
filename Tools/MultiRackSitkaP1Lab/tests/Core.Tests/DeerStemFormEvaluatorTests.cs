using System.Globalization;
using SitkaP1.Core;
using SitkaP1.Core.LandscapeFeatures.Authoring;
using SitkaP1.Core.NaturalProcesses.DeerBrowsing;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Tests;

/// <summary>
/// The opt-in deer stem-form evaluator (NaturalProcesses/DeerBrowsing): protection, single and repeated bites, recovery,
/// species sensitivity, escape heights, the forecast, timber grades, agreement with the live browse and fork rules, refusals,
/// and proof that default runs do not change. Author tests, not independent review.
/// </summary>
internal static class DeerStemFormEvaluatorTests
{
    private const string Sitka = Phase2Species.SitkaId;
    private const string Oak = Phase2Species.OakId;
    private const string Beech = Phase2Species.BeechId;
    private const string Pine = SpeciesMoistureTable.ScotsPine;
    private const string Birch = SpeciesMoistureTable.DownyBirch;
    private const string Alder = SpeciesMoistureTable.CommonAlder;

    private const DeerEnclosureStatus NoFence = DeerEnclosureStatus.Unfenced;
    private const DeerEnclosureStatus Enclosed = DeerEnclosureStatus.EnclosedProtected;

    // The digest BrowseFormDamageTests (BFD-07) froze on the base commit 66d0efe3 for the same browsed run.
    private const string BaseBrowsedEcology = "ed6dfa89cbd44bbb21a647eecfd9fdd926d1fc236943cd52f1425012f6fb9121";

    private static readonly string[] AllSpecies = { Sitka, Oak, Beech, Pine, Birch, Alder };
    private static readonly JuvenileBrowseHistory NeverBitten = JuvenileBrowseHistory.Unbrowsed;
    private static readonly StemFormChances StraightForSure = new(1.0, 0.0, 0.0);
    private static readonly StemFormChances ForkedForSure = new(0.0, 0.0, 1.0);

    // Every timber sentence a player can read, written out here in full and never taken from the evaluator. A part of a sentence
    // is not enough: the rest could be false. DSF-15 checks against the live grader that each species has the right one.
    private const string UnforkedSentence = "No lasting deer damage is recorded, so the timber grade is not affected.";
    private const string HighForkSentence =
        "The fork is above the butt log. The timber grading does not count a fork that high, so the grade does not change.";
    private const string NoGradeExcludesForkSentence =
        "The fork is in the butt log, but no timber grade of this species excludes it. The grade does not change.";
    private const string GradingIgnoresForksSentence =
        "The fork is in the butt log, but the timber grading of this species does not look at forks yet. The grade does not change.";
    private static readonly Dictionary<string, string> ForkedSentences = new()
    {
        [Sitka] = "The fork is in the butt log. No log from this stem can be sold as: sawlog, pallet, stake. " +
            "Still possible, depending on the size of each log: pulp.",
        [Oak] = "The fork is in the butt log. No log from this stem can be sold as: veneer planking. " +
            "Still possible, depending on the size of each log: beam, fencing, second-quality planking, firewood.",
        [Beech] = NoGradeExcludesForkSentence,
        [Pine] = GradingIgnoresForksSentence,
        [Birch] = GradingIgnoresForksSentence,
        [Alder] = GradingIgnoresForksSentence,
    };

    internal static void Register()
    {
        T.Add("deer stem form DSF-01: an intact enclosure or an effective shelter stops every bite; partial, open or breached fencing stops none", () =>
        {
            foreach (string species in AllSpecies)
            {
                foreach (DeerEnclosureStatus status in Enum.GetValues<DeerEnclosureStatus>())
                {
                    var result = Repeat(species, bites: 4, status, sheltered: false);
                    if (status == Enclosed)
                    {
                        T.Eq(LeaderExposure.ProtectedByEnclosure, result.Exposure, species + " enclosed");
                        T.True(!result.BiteCounted && result.History.IsUnbrowsed, species + " enclosed: no bite is recorded");
                        T.Eq(StraightForSure, result.Chances, species + " enclosed: straight");
                    }
                    else
                    {
                        T.Eq(LeaderExposure.Exposed, result.Exposure, species + " " + status + " gives no protection");
                        T.Eq(ForkedForSure, result.Chances, species + " " + status + ": four bites in a row fork the stem");
                    }
                }
                var sheltered = Repeat(species, bites: 4, NoFence, sheltered: true);
                T.Eq(LeaderExposure.ProtectedByShelter, sheltered.Exposure, species + " sheltered");
                T.True(sheltered.History.IsUnbrowsed && sheltered.Chances == StraightForSure, species + " sheltered: no damage");
            }
        });

        T.Add("deer stem form DSF-02: a real shelter protects for exactly its working life; bites count again from the year it fails", () =>
        {
            var shelter = new BrowseShelter("S-1", "PJ0001", 1f, 1f, InstalledYear: 1, Phase2Constants.ShelterEffectiveYears, FailedYear: -1);
            int firstOpenYear = 1 + Phase2Constants.ShelterEffectiveYears;
            var history = NeverBitten;
            for (int year = 1; year <= firstOpenYear + 1; year++)
            {
                bool effective = Phase2Annual.AccessAt(new[] { shelter }, 1f, 1f, year) == 0f;
                var result = One(Oak, year, 0.6f, effective, bitten: true, history, NoFence);
                T.Eq(year >= firstOpenYear, result.BiteCounted, "bite counted in year " + year);
                history = result.History;
            }
            T.True(history.HasPersistentFork, "two open years after the shelter failed fork the stem");
        });

        T.Add("deer stem form DSF-03: protection added later never heals a fork, but lets a kinked leader grow out after two clean years", () =>
        {
            foreach (string species in AllSpecies)
            {
                var forked = Repeat(species, bites: 2, NoFence, sheltered: false);
                var kinked = Repeat(species, bites: 1, NoFence, sheltered: false);
                T.Eq(ForkedForSure, forked.Chances, species + " forked");
                var fenced = forked;
                for (int year = 3; year <= 12; year++) fenced = One(species, year, 0.6f, sheltered: true, bitten: true, fenced.History, Enclosed);
                T.Eq(ForkedForSure, fenced.Chances, species + ": ten protected years do not heal the fork");
                T.Eq(forked.History.FormDamageHeightM, fenced.History.FormDamageHeightM, species + ": the fork stays where it was");

                var firstClean = One(species, 2, 0.6f, sheltered: false, bitten: true, kinked.History, Enclosed);
                T.Eq(kinked.Chances, firstClean.Chances, species + ": one clean year is not enough");
                var secondClean = One(species, 3, 0.6f, sheltered: false, bitten: true, firstClean.History, Enclosed);
                T.Eq(StraightForSure, secondClean.Chances, species + ": grown out after two clean years");
            }
        });

        T.Add("deer stem form DSF-04: one bite can only kink the leader; two in a row or three in total fork it, for every species", () =>
        {
            foreach (string species in AllSpecies)
            {
                double kink = species is Sitka or Pine ? 0.7 : 0.4;
                var one = Repeat(species, bites: 1, NoFence, sheltered: false);
                T.Eq(new StemFormChances(1.0 - kink, kink, 0.0), one.Chances, species + " after one bite");
                T.Eq(TimberGradeEffect.NoRecordedDamage, one.Timber.Effect, species + ": a kink closes no grade");
                T.Eq(UnforkedSentence, one.Timber.Explanation, species + ": what one bite is said to do");
                T.Eq(ForkedForSure, Repeat(species, bites: 2, NoFence, sheltered: false).Chances, species + " after two bites in a row");
                T.Eq(ForkedSentences[species], Repeat(species, bites: 2, NoFence, sheltered: false).Timber.Explanation, species + ": what two bites are said to do");

                // Bitten in years 1, 3 and 5 only.
                var history = NeverBitten;
                for (int year = 1; year <= 5; year++)
                {
                    var result = One(species, year, 0.6f, false, bitten: year % 2 == 1, history, NoFence);
                    history = result.History;
                    T.Eq(year == 5 ? 1.0 : 0.0, result.Chances.Forked, species + " separated bites, year " + year);
                }
            }
        });

        T.Add("deer stem form DSF-05: conifers are more form-sensitive than broadleaves, every number is labelled Calibration and the evidence gaps are stated", () =>
        {
            T.Eq(string.Join(",", AllSpecies), string.Join(",", StemFormSensitivity.Profiles.Select(p => p.SpeciesId)), "all six species, once each");
            var conifers = StemFormSensitivity.Profiles.Where(p => p.Group == StemFormGroup.Conifer).ToArray();
            var broadleaves = StemFormSensitivity.Profiles.Where(p => p.Group == StemFormGroup.Broadleaf).ToArray();
            T.Eq("sitka-spruce,scots-pine", string.Join(",", conifers.Select(p => p.SpeciesId)), "conifers");
            T.Eq("sessile-oak,beech,downy-birch,common-alder", string.Join(",", broadleaves.Select(p => p.SpeciesId)), "broadleaves");
            T.True(conifers.Min(p => p.KinkChance) > broadleaves.Max(p => p.KinkChance), "every conifer is more sensitive than every broadleaf");
            foreach (var profile in StemFormSensitivity.Profiles)
            {
                T.True(profile.KinkChance is > 0.0 and < 1.0, profile.SpeciesId + ": a real chance");
                T.Eq(EvidenceTag.Of(EvidenceClass.Calibration), profile.Evidence, profile.SpeciesId + ": honest label");
            }
            T.True(StemFormSensitivity.For(Alder).EvidenceNote.StartsWith("Evidence gap", StringComparison.Ordinal), "alder is a stated gap");
            foreach (string species in new[] { Pine, Birch })
                T.True(StemFormSensitivity.For(species).EvidenceNote.StartsWith("No measured kink rate after browsing", StringComparison.Ordinal),
                    species + ": no measured rate is claimed");
            // The whole note, because a false claim could follow a true opening.
            var notes = new Dictionary<string, string>
            {
                [Sitka] = "The project records multiple leaders and forks after repeated leader loss in Sitka spruce, transferred from outside Ireland. " +
                    "It records no measured kink rate after browsing.",
                [Oak] = "The project's proposal rates oak as moderate. It records no measured kink rate after browsing.",
                [Beech] = "The project's proposal rates beech as moderate. It records no measured kink rate after browsing.",
                [Pine] = "No measured kink rate after browsing is recorded for Scots pine. It borrows the conifer value from Sitka spruce.",
                [Birch] = "No measured kink rate after browsing is recorded for Downy birch. It borrows the broadleaf value from oak and beech.",
                [Alder] = "Evidence gap: no measured kink rate after browsing and no alder-specific browse palatability are recorded for Common alder. " +
                    "It borrows the broadleaf value from oak and beech.",
            };
            foreach (string species in AllSpecies) T.Eq(notes[species], StemFormSensitivity.For(species).EvidenceNote, species + " evidence note");
            T.True(ReferenceEquals(StemFormSensitivity.For(Beech), StemFormSensitivity.For(SpeciesMoistureTable.EuropeanBeech)), "both beech IDs");
        });

        T.Add("deer stem form DSF-06: bite chance is exactly the live browse rule and is never mixed into form sensitivity", () =>
        {
            foreach (float pressure in new[] { 0f, 0.1f, 0.2f, 0.4f, 1f })
                for (int cm = 5; cm <= 250; cm += 5)
                {
                    float h = cm / 100f;
                    string at = " at " + h.ToString(CultureInfo.InvariantCulture) + " m, pressure " + pressure.ToString(CultureInfo.InvariantCulture);
                    T.Eq((double)Stage5Juvenile.BrowseProbability(pressure, h), DeerExposure.BiteChance(Sitka, h, pressure), "Sitka" + at);
                    T.Eq((double)Phase2Juvenile.BrowseProbability(Phase2Species.Oak, pressure, h, 1f), DeerExposure.BiteChance(Oak, h, pressure), "oak" + at);
                    T.Eq((double)Phase2Juvenile.BrowseProbability(Phase2Species.Beech, pressure, h, 1f), DeerExposure.BiteChance(Beech, h, pressure), "beech" + at);
                    double live = pressure > 0f && h < LiveLoopGlue.BrowseEscapeHeightM ? 1.0 : 0.0;
                    foreach (string species in new[] { Pine, Birch, Alder }) T.Eq(live, DeerExposure.BiteChance(species, h, pressure), species + at);
                }
            // Oak is bitten more often than beech (0.2 against 0.1 at the standard pressure; 0.95, the cap, against 0.5 at full
            // pressure), but one bite does the same to both.
            Near(0.2, DeerExposure.BiteChance(Oak, 0.6f, 0.2f), "oak at 0.2");
            Near(0.1, DeerExposure.BiteChance(Beech, 0.6f, 0.2f), "beech at 0.2");
            Near(0.95, DeerExposure.BiteChance(Oak, 0.6f, 1f), "oak at 1");
            Near(0.5, DeerExposure.BiteChance(Beech, 0.6f, 1f), "beech at 1");
            T.Eq(Repeat(Oak, 1, NoFence, false).Chances, Repeat(Beech, 1, NoFence, false).Chances, "form sensitivity does not");
        });

        T.Add("deer stem form DSF-07: a leader at or above its species' escape height takes no new damage; just below it does", () =>
        {
            var expected = new Dictionary<string, float> { [Sitka] = 0.8f, [Oak] = 1.8f, [Beech] = 1.8f, [Pine] = 1.5f, [Birch] = 1.5f, [Alder] = 1.5f };
            foreach (string species in AllSpecies)
            {
                float escape = expected[species];
                T.Eq(escape, DeerExposure.EscapeHeightM(species), species + " escape height");
                float below = MathF.BitDecrement(escape);
                T.True(One(species, 1, below, false, true, NeverBitten, NoFence).BiteCounted, species + " just below");
                foreach (float height in new[] { escape, MathF.BitIncrement(escape), 12f })
                {
                    var above = One(species, 1, height, false, true, NeverBitten, NoFence);
                    T.Eq(LeaderExposure.AboveBrowseReach, above.Exposure, species + " above reach");
                    T.True(!above.BiteCounted && above.History.IsUnbrowsed, species + " above reach: nothing recorded");
                    T.Eq(0.0, DeerExposure.BiteChance(species, height, 1f), species + ": the live rule agrees");
                }
                T.True(DeerExposure.BiteChance(species, escape - 0.01f, 1f) > 0.0, species + ": the live rule still bites just below");
            }
        });

        T.Add("deer stem form DSF-08: over all 1,024 ten-year bite patterns the history and the fork always equal the live rule", () =>
        {
            foreach (string species in AllSpecies)
                for (int pattern = 0; pattern < 1024; pattern++)
                {
                    var live = NeverBitten;
                    var mine = NeverBitten;
                    for (int year = 1; year <= 10; year++)
                    {
                        bool bitten = (pattern >> (year - 1) & 1) == 1;
                        float height = 0.3f + year * 0.04f;
                        live = BrowseFormDamageRules.Advance(live, bitten, year, height);
                        var result = One(species, year, height, false, bitten, mine, NoFence);
                        mine = result.History;
                        T.Eq(live, mine, species + " history");
                        T.Eq(live.HasPersistentFork ? 1.0 : 0.0, result.Chances.Forked, species + " fork");
                        T.True((result.Chances.Kinked > 0.0) == (live.FormDamage == StemFormDamage.MinorRecoverable), species + " kink");
                        T.Eq(BrowseFormDamageRules.GradingFlags(live.FormDamageHeightM), result.Timber.Flags, species + " grading flag");
                    }
                }
        });

        T.Add("deer stem form DSF-09: the forecast matches a hand calculation and a full enumeration of every bite pattern", () =>
        {
            // Oak, pressure 0.2, 0.6 m: bitten with chance 0.2 a year. Two years: fork 0.2 x 0.2; exactly one bite 2 x 0.2 x 0.8.
            var two = Forecast(Oak, 0.2f, Open(1, 0.6f), Open(2, 0.6f));
            Near(0.04, two.Chances.Forked, "hand: forked");
            Near(0.32 * 0.4, two.Chances.Kinked, "hand: kinked");
            Near(0.64 + 0.32 * 0.6, two.Chances.Straight, "hand: straight");
            Near(0.04, two.GradeLossChance, "hand: grade loss");

            var years = new[]
            {
                Open(4, 0.5f), Open(5, 0.7f), new ForecastYear(6, 0.9f, true, NoFence), Open(7, 1.1f), Open(8, 1.3f),
                new ForecastYear(9, 1.4f, false, Enclosed), Open(10, 1.5f), new ForecastYear(11, 1.6f, false, DeerEnclosureStatus.PartiallyFenced), Open(12, 1.9f),
            };
            var starts = new[]
            {
                NeverBitten,
                new JuvenileBrowseHistory(1, 1, 3, StemFormDamage.MinorRecoverable, null),
                new JuvenileBrowseHistory(1, 0, 1, StemFormDamage.None, null),
                new JuvenileBrowseHistory(2, 2, 3, StemFormDamage.PersistentFork, 0.4f),
            };
            foreach (string species in AllSpecies)
                foreach (var start in starts)
                {
                    double straight = 0, kinked = 0, forked = 0;
                    for (int pattern = 0; pattern < 1 << years.Length; pattern++)
                    {
                        double chance = 1.0;
                        var history = start;
                        for (int i = 0; i < years.Length; i++)
                        {
                            bool open = !years[i].ShelterEffective && years[i].Enclosure != Enclosed;
                            double p = open ? DeerExposure.BiteChance(species, years[i].HeightM, 0.4f) : 0.0;
                            bool bitten = (pattern >> i & 1) == 1;
                            chance *= bitten ? p : 1.0 - p;
                            history = BrowseFormDamageRules.Advance(history, bitten, years[i].Year, years[i].HeightM);
                        }
                        double kink = history.FormDamage == StemFormDamage.MinorRecoverable ? StemFormSensitivity.For(species).KinkChance : 0.0;
                        double fork = history.HasPersistentFork ? 1.0 : 0.0;
                        forked += chance * fork;
                        kinked += chance * kink;
                        straight += chance * (1.0 - fork - kink);
                    }
                    var forecast = DeerStemFormEvaluator.Forecast(new StemFormForecastRequest(species, start, 0.4f, years));
                    Near(forked, forecast.Chances.Forked, species + " forked");
                    Near(kinked, forecast.Chances.Kinked, species + " kinked");
                    Near(straight, forecast.Chances.Straight, species + " straight");
                    Near(1.0, forecast.Chances.Straight + forecast.Chances.Kinked + forecast.Chances.Forked, species + " adds up to 1");
                }
        });

        T.Add("deer stem form DSF-10: forecasts order as expected by pressure, protection and exposure, and explain themselves", () =>
        {
            ForecastYear[] Years(DeerEnclosureStatus status) => Enumerable.Range(1, 5).Select(y => new ForecastYear(y, 0.4f + y * 0.05f, false, status)).ToArray();
            double Fork(string species, float pressure, DeerEnclosureStatus status) => Forecast(species, pressure, Years(status)).Chances.Forked;
            T.True(Fork(Oak, 0.4f, NoFence) > Fork(Oak, 0.2f, NoFence) && Fork(Oak, 0.2f, NoFence) > 0.0, "more pressure, more forks");
            T.True(Fork(Oak, 0.2f, NoFence) > Fork(Beech, 0.2f, NoFence), "oak is bitten more often than beech, so it forks more often");
            foreach (string species in AllSpecies)
            {
                T.Eq(StraightForSure, Forecast(species, 1f, Years(Enclosed)).Chances, species + " enclosed");
                T.Eq(StraightForSure, Forecast(species, 0f, Years(NoFence)).Chances, species + " without deer");
                T.Eq(Fork(species, 0.2f, NoFence), Fork(species, 0.2f, DeerEnclosureStatus.EnclosedButGateOpenOrBreached), species + " open gate");
            }
            T.Eq(1.0, Fork(Pine, 0.1f, NoFence), "Scots pine: the live rule bites every exposed year, so the fork is certain");

            var openOak = Forecast(Oak, 0.2f, Years(NoFence));
            // What the timber sentence itself says is checked against the live grader in DSF-15.
            T.Eq("Deer can bite the leading shoot in 5 of 5 years. Repeated bites can leave a permanent fork. If that happens: " +
                StemFormTimberOutlook.For(Oak, 0.5f).Explanation, openOak.Explanation, "open oak");
            T.Eq("Deer cannot bite the leading shoot in any of these years, so no new damage is expected.",
                Forecast(Oak, 0.2f, Years(Enclosed)).Explanation, "enclosed oak");
            T.Eq("Deer can bite the leading shoot in 1 of 1 years. That is not enough to leave a permanent fork, but the leading shoot may be " +
                "kinked until it grows out.", Forecast(Oak, 0.2f, Open(1, 0.6f)).Explanation, "one open year");
            foreach (string species in AllSpecies)
            {
                // Two of these four years are sheltered, so the two counts in the sentence must differ.
                T.Eq("Deer can bite the leading shoot in 2 of 4 years. Repeated bites can leave a permanent fork. If that happens: " + ForkedSentences[species],
                    Forecast(species, 0.2f, Open(1, 0.5f), Open(2, 0.5f), new ForecastYear(3, 0.5f, true, NoFence), new ForecastYear(4, 0.5f, true, NoFence)).Explanation,
                    species + ", two of four years open");
                var fork = Repeat(species, bites: 2, NoFence, sheltered: false).History;
                T.Eq("This tree already has a permanent fork. Protection stops new bites but cannot heal it. " + ForkedSentences[species],
                    DeerStemFormEvaluator.Forecast(new StemFormForecastRequest(species, fork, 0.2f, new[] { new ForecastYear(3, 0.6f, false, Enclosed) })).Explanation,
                    species + ", already forked");
            }
            foreach (string species in AllSpecies)
            {
                var f = Forecast(species, 0.2f, Years(NoFence));
                Console.WriteLine("  DSF-10 " + species + " 5 open years, pressure 0.2: straight " + Text(f.Chances.Straight) + ", kinked " +
                    Text(f.Chances.Kinked) + ", forked " + Text(f.Chances.Forked) + ", grade loss " + Text(f.GradeLossChance));
            }
        });

        T.Add("deer stem form DSF-11: the timber outlook names the same grades the live D-062 grader gives a clean and a forked stem", () =>
        {
            var tree = AnyAdult() with { DbhCm = 70f, HeightM = 28f };
            var pruned = new TreePruningState(1, 6f, 0);
            var expected = new Dictionary<string, (TimberGradeEffect Effect, string Lost)>
            {
                [Sitka] = (TimberGradeEffect.GradesLost, "Sawlog,Pallet,Stake"),
                [Oak] = (TimberGradeEffect.GradesLost, "VeneerPlanking"),
                [Beech] = (TimberGradeEffect.NoGradeExcludesFork, ""),
                [Pine] = (TimberGradeEffect.GraderDoesNotReadForks, ""),
                [Birch] = (TimberGradeEffect.GraderDoesNotReadForks, ""),
                [Alder] = (TimberGradeEffect.GraderDoesNotReadForks, ""),
            };
            foreach (string species in AllSpecies)
            {
                var clean = StemFormTimberOutlook.For(species, null);
                var forked = StemFormTimberOutlook.For(species, 0.7f);
                T.Eq(TimberGradeEffect.NoRecordedDamage, clean.Effect, species + " clean");
                T.Eq(expected[species].Effect, forked.Effect, species + " forked");
                T.Eq(expected[species].Lost, string.Join(",", forked.LostGrades), species + " lost grades");

                var cleanLogs = D062TimberAssortmentEngine.GradeStem(tree, species, pruned, clean.Flags, woodlandCi: 1f).Logs;
                var forkedLogs = D062TimberAssortmentEngine.GradeStem(tree, species, pruned, forked.Flags, woodlandCi: 1f).Logs;
                T.True(cleanLogs.Count > 0 && forkedLogs.Count > 0, species + " grades");
                if (forked.Effect == TimberGradeEffect.GradesLost)
                {
                    T.Eq(clean.BestGradeWithThisForm!.Value, cleanLogs[0].Assortment, species + ": the clean butt log reaches the best grade");
                    T.Eq(forked.BestGradeWithThisForm!.Value, forkedLogs[0].Assortment, species + ": the forked butt log reaches the best grade left");
                    T.True(forkedLogs.All(l => !forked.LostGrades.Contains(l.Assortment)), species + ": no log is sold in a lost grade");
                }
                else
                {
                    T.Eq(string.Join(",", cleanLogs.Select(l => l.Assortment + ":" + l.RevenueCents)),
                        string.Join(",", forkedLogs.Select(l => l.Assortment + ":" + l.RevenueCents)), species + ": the live grades do not change");
                    T.Eq(0.0, Forecast(species, 1f, Open(1, 0.5f), Open(2, 0.5f)).GradeLossChance, species + ": no grade loss is claimed");
                }
                Console.WriteLine("  DSF-11 " + species + ": " + forked.Explanation);
            }
            foreach (string species in AllSpecies)
            {
                var high = StemFormTimberOutlook.For(species, 4.95f);
                T.True(high.Flags == StemQualityFlags.None && high.LostGrades.Count == 0, species + ": a fork above the butt log closes nothing");
                T.True(high.Explanation.Contains("fork is above the butt log", StringComparison.Ordinal), species + ": but the fork is not denied: " + high.Explanation);
                T.True(!high.Explanation.Contains("No lasting", StringComparison.Ordinal), species + ": a high fork is lasting damage");
                T.Eq(HighForkSentence, high.Explanation, species + ": the whole high-fork sentence");
            }
        });

        T.Add("deer stem form DSF-12: the same input gives the same output in any order, and later edits to the caller's list change nothing", () =>
        {
            var trees = AllSpecies.SelectMany((s, i) => new[]
            {
                new YoungTreeYear("T-" + i + "a", s, 0.6f, false, true, new JuvenileBrowseHistory(1, 1, 6, StemFormDamage.MinorRecoverable, null)),
                new YoungTreeYear("T-" + i + "b", s, 0.6f, i % 2 == 0, true, NeverBitten),
            }).ToList();
            var forward = new StemFormYearRequest(7, NoFence, trees);
            var a = DeerStemFormEvaluator.EvaluateYear(forward);
            var b = DeerStemFormEvaluator.EvaluateYear(new StemFormYearRequest(7, NoFence, trees.AsEnumerable().Reverse().ToArray()));
            T.Eq(trees.Count, a.Count, "one result per tree");
            T.Eq(a, b, "tree order");
            trees.Clear();
            T.Eq(a, DeerStemFormEvaluator.EvaluateYear(forward), "the request kept its own copy");

            var years = new[] { Open(1, 0.5f), Open(2, 0.7f), new ForecastYear(3, 0.9f, true, NoFence), Open(4, 1.1f) };
            T.Eq(Forecast(Oak, 0.2f, years), Forecast(Oak, 0.2f, years.Reverse().ToArray()), "year order");
        });

        T.Add("deer stem form DSF-13: NaN, out-of-range, unknown and inconsistent input is refused", () =>
        {
            foreach (float bad in new[] { float.NaN, float.PositiveInfinity, 0f, -0.1f })
            {
                Throws("height " + bad, () => One(Oak, 1, bad, false, true, NeverBitten, NoFence));
                Throws("forecast height " + bad, () => Forecast(Oak, 0.2f, Open(1, bad)));
            }
            foreach (float bad in new[] { float.NaN, -0.01f, 1.01f, float.PositiveInfinity })
                foreach (string species in AllSpecies) Throws(species + " pressure " + bad, () => Forecast(species, bad, Open(1, 0.6f)));
            Throws("unknown species", () => One("ash", 1, 0.6f, false, true, NeverBitten, NoFence));
            Throws("unknown fence status", () => One(Oak, 1, 0.6f, false, true, NeverBitten, (DeerEnclosureStatus)9));
            Throws("unknown fence status, no trees", () => DeerStemFormEvaluator.EvaluateYear(new StemFormYearRequest(1, (DeerEnclosureStatus)9, Array.Empty<YoungTreeYear>())));
            Throws("year 0", () => One(Oak, 0, 0.6f, false, true, NeverBitten, NoFence));
            Throws("blank ID", () => DeerStemFormEvaluator.EvaluateYear(new StemFormYearRequest(1, NoFence, new[] { new YoungTreeYear(" ", Oak, 0.6f, false, false, NeverBitten) })));
            var twin = new YoungTreeYear("T-1", Oak, 0.6f, false, false, NeverBitten);
            Throws("duplicate ID", () => DeerStemFormEvaluator.EvaluateYear(new StemFormYearRequest(1, NoFence, new[] { twin, twin })));
            Throws("no history", () => One(Oak, 1, 0.6f, false, true, null!, NoFence));
            Throws("no forecast years", () => Forecast(Oak, 0.2f));
            Throws("forecast gap", () => Forecast(Oak, 0.2f, Open(1, 0.6f), Open(3, 0.6f)));
            Throws("forecast repeat", () => Forecast(Oak, 0.2f, Open(1, 0.6f), Open(1, 0.6f)));

            // Histories the live rule cannot produce by the end of year 9 (evaluated in year 10).
            var impossible = new (string Why, JuvenileBrowseHistory History)[]
            {
                ("bite in the year being evaluated", new(1, 1, 10, StemFormDamage.MinorRecoverable, null)),
                ("missing years after a bite", new(1, 1, 5, StemFormDamage.MinorRecoverable, null)),
                ("bitten last year without a run", new(1, 0, 9, StemFormDamage.MinorRecoverable, null)),
                ("should have grown out", new(1, 0, 7, StemFormDamage.MinorRecoverable, null)),
                ("grown out too early", new(1, 0, 8, StemFormDamage.None, null)),
                ("three bites without a fork", new(3, 0, 8, StemFormDamage.MinorRecoverable, null)),
                ("two in a row without a fork", new(2, 2, 9, StemFormDamage.MinorRecoverable, null)),
                ("fork without a height", new(2, 2, 9, StemFormDamage.PersistentFork, null)),
                ("fork with a NaN height", new(2, 2, 9, StemFormDamage.PersistentFork, float.NaN)),
                ("fork above the reach of deer", new(2, 2, 9, StemFormDamage.PersistentFork, 1.8f)),
                ("fork after one bite", new(1, 1, 9, StemFormDamage.PersistentFork, 0.6f)),
                ("kink with a fork height", new(1, 1, 9, StemFormDamage.MinorRecoverable, 0.6f)),
                ("run longer than the total", new(1, 2, 9, StemFormDamage.PersistentFork, 0.6f)),
                ("damage without bites", new(0, 0, null, StemFormDamage.MinorRecoverable, null)),
                ("unknown damage", new(1, 1, 9, (StemFormDamage)7, null)),
                ("more bitten years than years", new(10, 1, 9, StemFormDamage.PersistentFork, 0.6f)),
                ("a bite count at the integer limit", new(int.MaxValue, 1, 9, StemFormDamage.PersistentFork, 0.6f)),
            };
            foreach (var (why, history) in impossible) Throws(why, () => One(Oak, 10, 0.6f, false, false, history, NoFence));
            Throws("two bites by year 1", () => DeerStemFormEvaluator.Forecast(new StemFormForecastRequest(Oak,
                new(2, 2, 1, StemFormDamage.PersistentFork, 0.4f), 0.2f, new[] { Open(2, 0.6f) })));
            T.True(One(Oak, 10, 0.6f, false, true, new(9, 9, 9, StemFormDamage.PersistentFork, 0.6f), NoFence).BiteCounted, "bitten every year since year 1 is possible");
            T.True(One(Oak, 10, 0.6f, false, false, new(1, 1, 9, StemFormDamage.MinorRecoverable, null), NoFence).Chances.Kinked > 0.0, "a possible history is accepted");
        });

        T.Add("deer stem form DSF-14: live histories are read as they are, the default run and its save stay unchanged, and no other source file calls the evaluator", () =>
        {
            var session = BrowseFormDamageDriftProbe.PlantedWoodland(0.2f, 10);
            string saveBefore = BrowseFormDamageDriftProbe.NormalisedSaveDigest(session);
            var phase2 = BrowseFormDamageDriftProbe.RootOf(session).Phase2!;
            int forks = 0;
            foreach (var juvenile in phase2.Juveniles)
            {
                var chances = DeerStemFormEvaluator.ChancesOf(juvenile.SpeciesId, juvenile.BrowseHistory);
                T.Eq(juvenile.BrowseHistory.HasPersistentFork ? 1.0 : 0.0, chances.Forked, juvenile.JuvenileId + " fork");
                if (juvenile.BrowseHistory.HasPersistentFork) forks++;
                if (!juvenile.IsActive) continue;
                // The live session's next year, asked of the evaluator, starts from the live history without a refusal.
                int nextYear = juvenile.LastAssessmentYear + 1;
                One(juvenile.SpeciesId, nextYear, juvenile.HeightM, false, false, juvenile.BrowseHistory, NoFence);
            }
            T.True(forks >= 1, "the live run does contain a fork");
            T.Eq(BaseBrowsedEcology, BrowseFormDamageDriftProbe.EcologyDigest(session), "the default ecology equals the frozen base digest");
            T.Eq(saveBefore, BrowseFormDamageDriftProbe.NormalisedSaveDigest(session), "the save is unchanged by the evaluator");

            string source = Path.Combine(Fx.FindP1Root(), "src");
            string own = Path.Combine(source, "Core", "NaturalProcesses", "DeerBrowsing") + Path.DirectorySeparatorChar;
            var names = new[] { "NaturalProcesses.DeerBrowsing", "DeerStemFormEvaluator", "StemFormTimberOutlook", "StemFormSensitivity", "DeerExposure" };
            var files = Directory.GetFiles(source, "*.cs", SearchOption.AllDirectories);
            T.Eq(5, files.Count(f => f.StartsWith(own, StringComparison.Ordinal)), "the scan sees the evaluator's own files");
            foreach (string file in files.Where(f => !f.StartsWith(own, StringComparison.Ordinal)))
            {
                string text = File.ReadAllText(file);
                foreach (string name in names) T.True(!text.Contains(name, StringComparison.Ordinal), Path.GetFileName(file) + " must not use " + name);
            }
        });

        T.Add("deer stem form DSF-15: what each timber sentence closes and leaves open is exactly what the live grader sells, over many stem sizes", () =>
        {
            // The test's own words for each grade, so a wrong name in the evaluator cannot agree with itself.
            var words = new (TimberAssortmentKind Grade, string Word)[]
            {
                (TimberAssortmentKind.Sawlog, "sawlog"), (TimberAssortmentKind.Pallet, "pallet"), (TimberAssortmentKind.Stake, "stake"),
                (TimberAssortmentKind.Pulp, "pulp"), (TimberAssortmentKind.VeneerPlanking, "veneer planking"), (TimberAssortmentKind.Beam, "beam"),
                (TimberAssortmentKind.Fencing, "fencing"), (TimberAssortmentKind.SecondPlanking, "second-quality planking"), (TimberAssortmentKind.Firewood, "firewood"),
            };
            string Words(Func<TimberAssortmentKind, bool> include) => string.Join(", ", words.Where(w => include(w.Grade)).Select(w => w.Word));
            var any = AnyAdult();
            D062AllocatedLog[] Graded(string species, float dbh, float height, bool pruned, StemQualityFlags quality) => D062TimberAssortmentEngine.GradeStem(
                any with { DbhCm = dbh, HeightM = height, AgeYears = 80 }, species, pruned ? new TreePruningState(1, 6f, 0) : TreePruningState.Unpruned,
                quality, woodlandCi: 1f).Logs.ToArray();
            D062AllocatedLog[] Logs(string species, float dbh, float height, bool pruned, float? fork) =>
                Graded(species, dbh, height, pruned, BrowseFormDamageRules.GradingFlags(fork));
            // Every other fault the grader can be told about. A grader that sells the same logs in spite of all of them reads no stem quality.
            const StemQualityFlags otherFaults = StemQualityFlags.PoorForm | StemQualityFlags.StemDefect | StemQualityFlags.WindDamage | StemQualityFlags.Unusable;

            foreach (string species in AllSpecies)
            {
                var soldClean = new HashSet<TimberAssortmentKind>();
                var soldForked = new HashSet<TimberAssortmentKind>();
                bool anyStemChanged = false, readsStemQuality = false;
                for (float dbh = 8f; dbh <= 90f; dbh += 2f)
                    foreach (float height in new[] { 10f, 18f, 28f })
                        foreach (bool pruned in new[] { false, true })
                        {
                            var clean = Logs(species, dbh, height, pruned, null);
                            var forked = Logs(species, dbh, height, pruned, 0.6f);
                            soldClean.UnionWith(clean.Select(l => l.Assortment));
                            soldForked.UnionWith(forked.Select(l => l.Assortment));
                            anyStemChanged |= !clean.Select(l => l.Assortment).SequenceEqual(forked.Select(l => l.Assortment));
                            readsStemQuality |= !clean.Select(l => l.Assortment).SequenceEqual(
                                Graded(species, dbh, height, pruned, otherFaults).Select(l => l.Assortment));
                        }

                string cleanSentence = StemFormTimberOutlook.For(species, null).Explanation;
                string forkedSentence = StemFormTimberOutlook.For(species, 0.6f).Explanation;
                T.Eq(UnforkedSentence, cleanSentence, species + " unforked");
                T.Eq(ForkedSentences[species], forkedSentence, species + " forked, whole sentence");
                if (soldClean.SetEquals(soldForked))
                {
                    T.True(!anyStemChanged && forkedSentence.EndsWith("The grade does not change.", StringComparison.Ordinal), species + ": " + forkedSentence);
                    // Which sentence is true comes from the live grader: it reacts to other faults (beech), or to none at all (pine, birch, alder).
                    T.Eq(species == Beech, readsStemQuality, species + ": the live grader reads stem quality");
                    T.Eq(readsStemQuality ? NoGradeExcludesForkSentence : GradingIgnoresForksSentence, forkedSentence, species + " forked, by the grader's behaviour");
                    continue;
                }
                T.Eq("The fork is in the butt log. No log from this stem can be sold as: " + Words(g => soldClean.Contains(g) && !soldForked.Contains(g)) +
                    ". Still possible, depending on the size of each log: " + Words(soldForked.Contains) + ".", forkedSentence, species + " forked");
            }
            T.Eq(2, AllSpecies.Count(s => StemFormTimberOutlook.For(s, 0.6f).Effect == TimberGradeEffect.GradesLost), "only Sitka spruce and oak lose a grade");

            // The reviewer's 50 cm pruned oak: veneer planking is lost, second-quality planking is still sold.
            string Count(D062AllocatedLog[] logs) => string.Join(", ", logs.GroupBy(l => l.Assortment).Select(g => g.Count() + " " + g.Key));
            var oakClean = Logs(Oak, 50f, 28f, true, null);
            var oakForked = Logs(Oak, 50f, 28f, true, 0.6f);
            T.True(oakClean.Any(l => l.Assortment == TimberAssortmentKind.VeneerPlanking), "50 cm oak, no fork: veneer planking");
            T.Eq("7 Beam, 1 SecondPlanking, 2 Fencing", Count(oakForked), "50 cm oak, forked");
            // A 28 cm oak is too thin for beam: both forms start with second-quality planking.
            T.Eq(TimberAssortmentKind.SecondPlanking, Logs(Oak, 28f, 28f, true, 0.6f)[0].Assortment, "28 cm oak, forked");
            T.Eq(Count(Logs(Oak, 28f, 28f, true, null)), Count(Logs(Oak, 28f, 28f, true, 0.6f)), "28 cm oak: the fork changes nothing");
            Console.WriteLine("  DSF-15 50 cm oak clean: " + Count(oakClean) + " | forked: " + Count(oakForked));
        });
    }

    /// <summary>One tree for one year, through the batch call.</summary>
    private static YoungTreeStemForm One(string species, int year, float heightM, bool sheltered, bool bitten, JuvenileBrowseHistory history,
        DeerEnclosureStatus enclosure) =>
        DeerStemFormEvaluator.EvaluateYear(new StemFormYearRequest(year, enclosure,
            new[] { new YoungTreeYear("T-1", species, heightM, sheltered, bitten, history) })).Single();

    /// <summary>The result after years 1 to <paramref name="bites"/>, with a bite reported in each. 0.6 m is within reach for every species.</summary>
    private static YoungTreeStemForm Repeat(string species, int bites, DeerEnclosureStatus enclosure, bool sheltered)
    {
        var result = One(species, 1, 0.6f, sheltered, true, NeverBitten, enclosure);
        for (int year = 2; year <= bites; year++) result = One(species, year, 0.6f, sheltered, true, result.History, enclosure);
        return result;
    }

    private static ForecastYear Open(int year, float heightM) => new(year, heightM, false, NoFence);

    private static StemFormForecast Forecast(string species, float pressure, params ForecastYear[] years) =>
        DeerStemFormEvaluator.Forecast(new StemFormForecastRequest(species, NeverBitten, pressure, years));

    private static AnnualTree AnyAdult()
    {
        var (experiment, options, _) = MultiAreaDemoExperiments.CreateMixedDemo();
        var session = new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2WithEconomy, null, null, options);
        return BrowseFormDamageDriftProbe.RootOf(session).Areas[0].State.Trees.First(t => t.IsLiving);
    }

    private static string Text(double value) => value.ToString("0.000", CultureInfo.InvariantCulture);

    private static void Near(double expected, double actual, string what) =>
        T.True(Math.Abs(expected - actual) < 1e-6, what + ": expected " + expected.ToString("R", CultureInfo.InvariantCulture) + ", got " +
            actual.ToString("R", CultureInfo.InvariantCulture));

    private static void Throws(string what, Action action)
    {
        try { action(); }
        catch (ArgumentException) { return; }
        throw new Exception("expected a refusal: " + what);
    }
}
