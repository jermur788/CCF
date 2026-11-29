using System.Text.Json;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.SpeciesWave2.BirchAlder;
using SitkaP1.Core.SpeciesWave2.ScotsPine;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Part 2 live-wiring checks for SPEC-multi-2d-senescence-late-growth-v1: the isolated old-age stream is registered, the annual
/// pipeline is gated off by default and preserves frozen outcomes exactly when off, smooth late-life growth reaches the live
/// Wave 2 evaluators, and every old-age death is a biological death that feeds the six-species deadwood pathway.
/// </summary>
internal static class SenescencePart2Tests
{
    private static MultiAreaFence Fence(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    private static void Advance(MultiAreaContinuation c) => c.Advance(Fence(c), consentToCancelWork: true);

    /// <summary>The Wet Valley birch/alder preset without its canonical preset id, so the start age can be raised for a test.</summary>
    private static ForestMakerRecipe AgedWetValley(int startAgeYears) =>
        ForestMakerPresets.WetValleyBirchAlder064 with { PresetId = null, StartAgeYears = startAgeYears };

    private static MultiAreaContinuation Open(ForestMakerRecipe recipe, SenescenceModelVersion senescence) =>
        ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2,
            deadwoodModel: DeadwoodModelVersion.SnagDecayV1, senescenceModel: senescence).Session;

    private static IReadOnlyList<MultiAreaUiDeadwood> Deadwood(MultiAreaContinuation c) =>
        c.ReadCompositeUiSnapshot().Readout.Areas.SelectMany(area => area.Canopy.FallenDeadwood).ToArray();

    private static int OldAgeDeaths(MultiAreaContinuation c) =>
        Deadwood(c).Count(record => string.Equals(record.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal));

    internal static void Register()
    {
        T.Add("SEN-P2-01 RngSalts: the old-age stream is the Part 1 prefix, registered once and prefix-free", () =>
        {
            T.Eq("SENESCENCE-OLD-AGE-v1-", SenescenceStreams.OldAgeTreePrefix, "Part 1 prefix");
            T.Eq(SenescenceStreams.OldAgeTreePrefix, RngSalts.SenescenceOldAge, "registered value is unchanged");
            T.True(RngSalts.Families.Contains(RngSalts.SenescenceOldAge, StringComparer.Ordinal), "registered in Families");
            T.Eq(1, RngSalts.Families.Count(value => string.Equals(value, RngSalts.SenescenceOldAge, StringComparison.Ordinal)),
                "registered exactly once");
            foreach (string other in RngSalts.Families.Where(value => !string.Equals(value, RngSalts.SenescenceOldAge, StringComparison.Ordinal)))
            {
                T.True(!other.StartsWith(RngSalts.SenescenceOldAge, StringComparison.OrdinalIgnoreCase) &&
                       !RngSalts.SenescenceOldAge.StartsWith(other, StringComparison.OrdinalIgnoreCase),
                    "prefix-free against " + other);
            }
        });

        T.Add("SEN-P2-02 version gate: Disabled draws nothing and leaves twenty years of live outcomes bit-identical", () =>
        {
            var recipe = AgedWetValley(20);
            var off = Open(recipe, SenescenceModelVersion.Disabled);
            var on = Open(recipe, SenescenceModelVersion.OldAgeV1);
            for (int year = 0; year < 20; year++)
            {
                Advance(off);
                Advance(on);
            }
            T.Eq(JsonSerializer.Serialize(off.ReadView().Areas), JsonSerializer.Serialize(on.ReadView().Areas),
                "same rosters, deaths and stand summaries with the model off or on");
            T.Eq(0, OldAgeDeaths(off), "Disabled: no old-age record");
            T.Eq(0, OldAgeDeaths(on), "no tree is old enough for a hazard, so no old-age record yet");
            T.True(off.SenescenceModel == SenescenceModelVersion.Disabled, "Disabled is the session's recorded model");
            T.True(on.SenescenceModel == SenescenceModelVersion.OldAgeV1, "OldAgeV1 is the session's recorded model");
            T.True(!off.ReadView().Source.AreaModelVersion.Contains(SenescenceIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "Disabled adds no lineage marker");
            T.True(on.ReadView().Source.AreaModelVersion.Contains(SenescenceIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "OldAgeV1 adds its lineage marker");
        });

        T.Add("SEN-P2-03 smooth late-life growth reaches the live Wave 2 evaluators past age 60/70", () =>
        {
            var field = new SiteMoistureField(SiteMoistureSetting.Neutral, new StandBounds(0, 0, 40, 40));
            var stand = new AnnualStand(100, 500, 25, 28, 0.6);
            var pine = new AnnualTree("T-PINE", 10, 10, 61, 30, 20, 3);
            var alder = new AnnualTree("T-ALDER", 10, 10, 61, 25, 18, 3);
            var birch = new AnnualTree("T-BIRCH", 10, 10, 71, 25, 18, 3);

            T.True(ScotsPineAdult.Evaluate(pine, stand, 20, field, SenescenceModelVersion.Disabled).PotentialDbhIncrementCm is null,
                "pine stops at its age window when the model is off");
            T.True(ScotsPineAdult.Evaluate(pine, stand, 20, field, SenescenceModelVersion.OldAgeV1).PotentialDbhIncrementCm > 0,
                "pine continues smoothly with OldAgeV1");
            T.True(BirchAlderAdult.Evaluate(alder, BirchAlderLive.AlderSpeciesId, stand, 20, field,
                SenescenceModelVersion.Disabled).PotentialDbhIncrementCm is null, "alder stops at its teaching window when off");
            T.True(BirchAlderAdult.Evaluate(alder, BirchAlderLive.AlderSpeciesId, stand, 20, field,
                SenescenceModelVersion.OldAgeV1).PotentialDbhIncrementCm > 0, "alder continues smoothly with OldAgeV1");
            T.True(BirchAlderAdult.Evaluate(birch, BirchAlderLive.BirchSpeciesId, stand, 20, field,
                SenescenceModelVersion.Disabled).PotentialDbhIncrementCm is null, "birch stops at its teaching window when off");
            T.True(BirchAlderAdult.Evaluate(birch, BirchAlderLive.BirchSpeciesId, stand, 20, field,
                SenescenceModelVersion.OldAgeV1).PotentialDbhIncrementCm > 0, "birch continues smoothly with OldAgeV1");

            // Inside the window the live evaluator is still the existing one, bit for bit, whichever model is selected.
            var young = pine with { AgeYears = 30 };
            string offBits = JsonSerializer.Serialize(ScotsPineAdult.Evaluate(young, stand, 20, field, SenescenceModelVersion.Disabled));
            string onBits = JsonSerializer.Serialize(ScotsPineAdult.Evaluate(young, stand, 20, field, SenescenceModelVersion.OldAgeV1));
            T.Eq(offBits, onBits, "in-window pine growth is unchanged");

            // Sitka spruce, Sessile oak and European beech keep their existing growth equations and are refused by the continuation.
            foreach (string species in new[]
                     {
                         SpeciesMoistureTable.SitkaSpruce, SpeciesMoistureTable.SessileOak, SpeciesMoistureTable.EuropeanBeech,
                     })
            {
                T.True(!LateLifeGrowth.IsSupportedSpecies(species), species + " is not continued");
                Expect<ArgumentException>(() => LateLifeGrowth.CutoffAgeYears(species), species + " is refused");
            }
        });

        T.Add("SEN-P2-04 live old-age death: biological, never a Fell, and a natural-death deadwood stem", () =>
        {
            var session = Open(AgedWetValley(60), SenescenceModelVersion.OldAgeV1);
            MultiAreaAnnualResult? deathYear = null;
            for (int year = 0; year < 60 && OldAgeDeaths(session) == 0; year++)
            {
                var step = session.Advance(Fence(session), consentToCancelWork: true);
                if (OldAgeDeaths(session) > 0) deathYear = step.Annual;
            }
            T.True(OldAgeDeaths(session) > 0, "an old pioneer cohort loses stems to old age inside 60 years");
            T.True(deathYear is not null, "the death year's annual result is available");

            var snapshot = session.ReadCompositeUiSnapshot();
            var record = snapshot.Readout.Areas.SelectMany(area => area.Canopy.FallenDeadwood)
                .First(d => string.Equals(d.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal));
            var tree = snapshot.View.Areas.SelectMany(area => area.Trees).First(t => t.TreeId == record.TreeId);
            T.True(!tree.IsLiving, "the tree is dead");
            T.Eq(LifeState.BiologicallyDead, LifeStates.Of(tree), "old age is a biological death, not a stump");
            T.Eq(SenescenceText.CauseOldAge, tree.Death!.Cause, "the recorded cause is old-age");
            T.True(snapshot.View.Events.SelectMany(e => e.Areas).SelectMany(a => a.Fells).All(f => f.TreeId != record.TreeId),
                "no Fell record names the tree");
            T.Eq(DeadwoodEntryKind.NaturalDeath, DeadwoodLifecycleRules.EntryKindFor(record.Cause),
                "old age enters the lifecycle as a natural death");
            T.True(record.Life is { EntryKind: DeadwoodEntryKind.NaturalDeath, Posture: DeadwoodPosture.Standing },
                "the death starts as a standing natural-death snag");

            // The annual report must agree with its own death list: the victim's audit row shows the death, while the year's
            // growth measurements are preserved.
            var report = deathYear!.Areas.Select(area => area.Report).First(r =>
                r is not null && r.Deaths.Any(d => string.Equals(d.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal)))!;
            var audit = report.Trees.Single(row => string.Equals(row.Before.TreeId, record.TreeId, StringComparison.Ordinal));
            T.True(audit.After.Death is not null && string.Equals(audit.After.Death.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal),
                "the report's audit row carries the old-age death");
            T.Eq(report.After.LivingCount, report.Trees.Count(row => row.After.IsLiving), "the report's stand and audit agree");

            // The plain wording is Core-owned and must not depend on the standing-deadwood lifecycle being enabled.
            T.Eq("Died of old age", snapshot.Readout.Models.DeathCauseLabels[SenescenceText.CauseOldAge], "plain player wording");
            T.Eq("Died of old age", DeadwoodLifecycleText.CauseLabels[SenescenceText.CauseOldAge], "same wording in the Habitat lens");

            // The recorded History read-out carries the old-age count and tree IDs.
            var deathCalendarYear = record.DeathYear;
            var detail = session.ReadHistoryYear(deathCalendarYear);
            var outcome = detail.AnnualRecordEndingInYear!;
            var oldAge = outcome.Areas.SelectMany(area => area.OldAgeDeathTreeIds ?? Array.Empty<string>()).ToArray();
            T.True(outcome.Areas.Sum(area => area.OldAgeDeathCount) > 0, "History records the old-age death count");
            T.True(oldAge.Contains(record.TreeId, StringComparer.Ordinal), "History names the old-age tree");
            foreach (string banned in new[] { "[C]", "[E]", "[I]", "[T]", "calibration" })
                T.True(!SenescenceText.PlayerCauseOldAge.Contains(banned, StringComparison.OrdinalIgnoreCase),
                    "old-age wording has no '" + banned + "'");
        });

        T.Add("SEN-P2-05 six-species deadwood: every species admits an old-age stem through the live rules", () =>
        {
            T.Eq(6, DeadwoodHazard.SupportedSpecies.Count, "six supported deadwood species");
            for (int i = 0; i < SpeciesMoistureTable.SpeciesIds.Count; i++)
            {
                string species = SpeciesMoistureTable.SpeciesIds[i];
                var record = new FallenDeadwoodRecord(FallenDeadwoodRecord.IdFor(i + 1), "T-" + i, "MA-A", species, 1f, 2f,
                    10, SenescenceText.CauseOldAge, 20f, 16f, FallenDeadwoodRecord.StemVolumeM3(20f, 16f));
                var stem = DeadwoodLifecycleRules.FreshStemFor(record);
                T.Eq(species, stem.SpeciesId, species + " keeps its own identity");
                T.Eq(DeadwoodEntryKind.NaturalDeath, stem.EntryKind, species + " enters as a natural death");
                T.Eq(DeadwoodPosture.Standing, stem.Posture, species + " starts standing");
                T.Eq(10, stem.EntryYear, species + " enters in its death year");
            }
        });

        T.Add("SEN-P2-06 CreateSession follows the standing-deadwood opt-in and an explicit model can refuse it", () =>
        {
            var recipe = AgedWetValley(20);
            var plain = ForestMakerGenerator.CreateSession(recipe).Session;
            T.True(plain.SenescenceModel == SenescenceModelVersion.Disabled && plain.DeadwoodModel == DeadwoodModelVersion.Disabled,
                "off by default");
            var deadwood = ForestMakerGenerator.CreateSession(recipe, deadwoodModel: DeadwoodModelVersion.SnagDecayV1).Session;
            T.True(deadwood.SenescenceModel == SenescenceModelVersion.OldAgeV1, "standing deadwood selects old-age death");
            var refused = ForestMakerGenerator.CreateSession(recipe, deadwoodModel: DeadwoodModelVersion.SnagDecayV1,
                senescenceModel: SenescenceModelVersion.Disabled).Session;
            T.True(refused.SenescenceModel == SenescenceModelVersion.Disabled, "an explicit Disabled overrides the opt-in");
            T.True(!refused.ReadView().Source.AreaModelVersion.Contains(SenescenceIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "the override adds no lineage marker");
        });

        T.Add("SEN-P2-07 inspector read-out reports the smooth late-life increment in plain words", () =>
        {
            // A Scots pine woodland that starts at the top of the GROWFOR age window crosses it in one annual step.
            var recipe = ForestMakerPresets.ScotsPineTwoZone064 with { PresetId = null, StartAgeYears = 60, StemsPerHa = 600 };
            var session = ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2,
                deadwoodModel: DeadwoodModelVersion.SnagDecayV1, senescenceModel: SenescenceModelVersion.OldAgeV1).Session;
            Advance(session);
            var pineIds = session.ReadScotsPineView().PineTreeIds;
            var livingPine = session.ReadView().Areas
                .SelectMany(area => area.Trees.Select(tree => (area.AreaId, tree)))
                .FirstOrDefault(pair => pair.tree.IsLiving && pair.tree.AgeYears > 60 &&
                    pineIds.Contains(pair.tree.TreeId, StringComparer.Ordinal));
            T.True(livingPine.tree is not null, "a living Scots pine past the age window remains after the step");
            var detail = session.ReadScotsPineTree(Fence(session), livingPine.AreaId, livingPine.tree!.TreeId);
            T.True(detail.WithinGrowthDomain == true && detail.SiteAdjustedDbhIncrementCm > 0,
                "the tree keeps growing beyond the age window");
            T.True(detail.LateLifeContinuation, "the read-out marks this as the late-life continuation");
            T.True(detail.GrowthNote!.Contains("beyond the calibration age window", StringComparison.Ordinal),
                "the note says the tree is past the age window");
            T.True(detail.GrowthNote.Contains("continues", StringComparison.Ordinal), "the note says growth continues");
            T.True(!detail.GrowthNote.Contains("[C]", StringComparison.OrdinalIgnoreCase), "no evidence tag in the note");
        });
    }

    private static void Expect<TException>(Action action, string what) where TException : Exception
    {
        try
        {
            action();
        }
        catch (TException)
        {
            return;
        }
        throw new Exception("expected " + typeof(TException).Name + ": " + what);
    }
}
