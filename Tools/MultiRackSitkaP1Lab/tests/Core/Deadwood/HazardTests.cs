using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.SpeciesWave2;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>AC-2: annual snag-fall hazard stays gentle, decreases with diameter and follows the species-group order.</summary>
internal static class HazardTests
{
    private const string Suite = "Hazard";

    public static void Register()
    {
        TestRunner.Add(Suite, "HAZ-01 the six profiles cover exactly the SpeciesMoistureTable ids with the locked groups", () =>
        {
            Eq(string.Join(",", SpeciesMoistureTable.SpeciesIds.Order(StringComparer.Ordinal)),
                string.Join(",", DeadwoodHazard.Profiles.Select(p => p.SpeciesId).Order(StringComparer.Ordinal)),
                "six species covered once");
            Eq(SnagFallGroup.Pioneer, DeadwoodHazard.GroupFor(Alder), "alder pioneer");
            Eq(SnagFallGroup.Pioneer, DeadwoodHazard.GroupFor(Birch), "birch pioneer");
            Eq(SnagFallGroup.Intermediate, DeadwoodHazard.GroupFor(Beech), "beech intermediate");
            Eq(SnagFallGroup.Durable, DeadwoodHazard.GroupFor(Sitka), "sitka durable");
            Eq(SnagFallGroup.Durable, DeadwoodHazard.GroupFor(Pine), "pine durable");
            Eq(SnagFallGroup.Durable, DeadwoodHazard.GroupFor(Oak), "oak durable");
            True(DeadwoodHazard.Profiles.All(p => p.Evidence.Primary == EvidenceClass.Calibration),
                "every numeric profile is calibration");
        });

        TestRunner.Add(Suite, "HAZ-02 every species x diameter hazard is finite and inside [0.03, 0.10]", () =>
        {
            foreach (string species in SixSpecies)
            {
                for (int dbh = 1; dbh <= 80; dbh++)
                {
                    double hazard = DeadwoodHazard.AnnualSnagFallHazard(species, dbh);
                    True(double.IsFinite(hazard), species + " finite at " + dbh);
                    True(hazard >= 0.03 && hazard <= 0.10, species + " inside band at " + dbh + ": " + hazard);
                }
            }
        });

        TestRunner.Add(Suite, "HAZ-03 hazard is non-increasing across the 1-80 cm grid for every species", () =>
        {
            foreach (string species in SixSpecies)
            {
                double previous = double.PositiveInfinity;
                for (int dbh = 1; dbh <= 80; dbh++)
                {
                    double hazard = DeadwoodHazard.AnnualSnagFallHazard(species, dbh);
                    True(hazard <= previous, species + " must not increase at " + dbh);
                    previous = hazard;
                }
            }
        });

        TestRunner.Add(Suite, "HAZ-04 at equal diameter Pioneer > Intermediate > Durable", () =>
        {
            foreach (int dbh in new[] { 1, 10, 20, 40, 60, 80 })
            {
                double pioneer = DeadwoodHazard.AnnualSnagFallHazard(Alder, dbh);
                double intermediate = DeadwoodHazard.AnnualSnagFallHazard(Beech, dbh);
                double durable = DeadwoodHazard.AnnualSnagFallHazard(Oak, dbh);
                True(pioneer > intermediate, "pioneer > intermediate at " + dbh);
                True(intermediate > durable, "intermediate > durable at " + dbh);
            }
        });

        TestRunner.Add(Suite, "HAZ-05 thin stems use the group maximum and thick stems the group minimum", () =>
        {
            foreach (SnagFallSpeciesProfile profile in DeadwoodHazard.Profiles)
            {
                BitEq(profile.MaximumAnnualHazard, DeadwoodHazard.AnnualSnagFallHazard(profile.SpeciesId, 5.0), "thin max");
                BitEq(profile.MaximumAnnualHazard, DeadwoodHazard.AnnualSnagFallHazard(profile.SpeciesId, 10.0), "10 cm max");
                BitEq(profile.MinimumAnnualHazard, DeadwoodHazard.AnnualSnagFallHazard(profile.SpeciesId, 60.0), "60 cm min");
                BitEq(profile.MinimumAnnualHazard, DeadwoodHazard.AnnualSnagFallHazard(profile.SpeciesId, 90.0), "thick min");
            }
        });

        TestRunner.Add(Suite, "HAZ-06 diameter factor is 1 at 10 cm, 0 at 60 cm and 0.5 at 35 cm", () =>
        {
            BitEq(1.0, DeadwoodHazard.DiameterFactor(3.0), "thin");
            BitEq(1.0, DeadwoodHazard.DiameterFactor(10.0), "10 cm");
            BitEq(0.5, DeadwoodHazard.DiameterFactor(35.0), "35 cm");
            BitEq(0.0, DeadwoodHazard.DiameterFactor(60.0), "60 cm");
            BitEq(0.0, DeadwoodHazard.DiameterFactor(75.0), "thick");
        });

        TestRunner.Add(Suite, "HAZ-07 observed fall rates over 20,000 stems track the stated hazard in different years and seeds", () =>
        {
            var stems = new List<DeadwoodStem>();
            for (int i = 0; i < 20000; i++)
                stems.Add(Snag($"DW{i:D5}", Alder, dbhCm: 25.0));

            double expected = DeadwoodHazard.AnnualSnagFallHazard(Alder, 25.0);
            foreach ((int year, int seed) in new[] { (1, 1), (7, 999), (50, Seed) })
            {
                DeadwoodYearResult result = Run(year, stems, seed);
                int falls = result.Events.Count(e => e.Kind == DeadwoodEventKind.SnagFell);
                double observed = falls / 20000.0;
                ApproxEq(expected, observed, 0.006, $"fall rate in year {year}");
            }
        });

        TestRunner.Add(Suite, "HAZ-08 unknown species and invalid diameters are refused", () =>
        {
            Throws<ArgumentException>(() => DeadwoodHazard.AnnualSnagFallHazard("norway-spruce", 30.0), "unknown species");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodHazard.AnnualSnagFallHazard(Alder, 0.0), "zero diameter");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodHazard.AnnualSnagFallHazard(Alder, -1.0), "negative diameter");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodHazard.AnnualSnagFallHazard(Alder, double.NaN), "NaN diameter");
            Throws<ArgumentOutOfRangeException>(() => DeadwoodHazard.AnnualSnagFallHazard(Alder, double.PositiveInfinity), "infinite diameter");
        });
    }
}
