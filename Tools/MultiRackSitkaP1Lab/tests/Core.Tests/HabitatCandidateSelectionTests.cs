namespace SitkaP1.Core.Tests;

/// <summary>Habitat candidate bar: unit tests of <see cref="HabitatCandidateSelection"/> on hand-made stems.</summary>
internal static class HabitatCandidateSelectionTests
{
    private static HabitatCandidateStem Stem(string id, string area, float x, float z, string note, int rank,
        int living = 100, bool broadleaf = false) => new(id, area, x, z, note, rank, living, broadleaf);

    private static string Ids(IEnumerable<HabitatCandidateStem> stems) =>
        string.Join(",", HabitatCandidateSelection.Select(stems.ToArray()));

    internal static void Register()
    {
        T.Add("Habitat bar unit: feature points and the strong-feature gate are the documented calibration", () =>
        {
            T.Eq(3, HabitatCandidateCalibration.MaxPerRack, "cap");
            T.Eq(8.0, HabitatCandidateCalibration.MinSeparationM, "separation");
            T.Eq(3, HabitatCandidateSelection.FeaturePoints(Stem("a", "R", 0, 0, DefectNotes.TrunkCavity, 1)), "cavity");
            T.Eq(2, HabitatCandidateSelection.FeaturePoints(Stem("a", "R", 0, 0, DefectNotes.ForkedStem, 1)), "fork");
            T.Eq(2, HabitatCandidateSelection.FeaturePoints(Stem("a", "R", 0, 0, DefectNotes.CoarseBranching, 1)), "coarse");
            T.Eq(4, HabitatCandidateSelection.FeaturePoints(Stem("a", "R", 0, 0, DefectNotes.TrunkCavity, 1, broadleaf: true)), "broadleaf cavity");
            T.Eq(0, HabitatCandidateSelection.FeaturePoints(Stem("a", "R", 0, 0, DefectNotes.MinorSweep, 1, broadleaf: true)), "broadleaf alone");
            T.Eq(0, HabitatCandidateSelection.FeaturePoints(Stem("a", "R", 0, 0, DefectNotes.StraightBole, 1)), "straight");
            // Rank 75 of 100 is 0-based 74 → 0.74 (kept); rank 76 → 0.75 (the smallest quarter, dropped).
            T.True(HabitatCandidateSelection.HasStrongFeatures(Stem("a", "R", 0, 0, DefectNotes.ForkedStem, 75)), "rank 75 of 100");
            T.True(!HabitatCandidateSelection.HasStrongFeatures(Stem("a", "R", 0, 0, DefectNotes.ForkedStem, 76)), "rank 76 of 100");
            T.True(HabitatCandidateSelection.HasStrongFeatures(Stem("a", "R", 0, 0, DefectNotes.ForkedStem, 100, broadleaf: true)), "small broadleaf fork");
            T.True(HabitatCandidateSelection.HasStrongFeatures(Stem("a", "R", 0, 0, DefectNotes.TrunkCavity, 100)), "small cavity");
            T.True(HabitatCandidateSelection.IsBroadleafSpecies(Phase2Species.OakId) && HabitatCandidateSelection.IsBroadleafSpecies(Phase2Species.BeechId) &&
                HabitatCandidateSelection.IsBroadleafSpecies(BirchAlderLive.BirchSpeciesId) && HabitatCandidateSelection.IsBroadleafSpecies(BirchAlderLive.AlderSpeciesId) &&
                !HabitatCandidateSelection.IsBroadleafSpecies(Phase2Species.SitkaId) && !HabitatCandidateSelection.IsBroadleafSpecies(ScotsPineLive.SpeciesId) &&
                !HabitatCandidateSelection.IsBroadleafSpecies(null), "broadleaf species");
        });

        T.Add("Habitat bar unit: points first, then size, then ordinal ID; at most 3 per rack; 8 m spacing inclusive", () =>
        {
            var stems = new[]
            {
                Stem("c", "R", 0, 0, DefectNotes.ForkedStem, 5),
                Stem("b", "R", 0, 20, DefectNotes.CoarseBranching, 2),
                Stem("a", "R", 0, 40, DefectNotes.TrunkCavity, 50),
                Stem("d", "R", 0, 60, DefectNotes.ForkedStem, 10),
                Stem("e", "R", 8, 40, DefectNotes.ForkedStem, 1),      // exactly 8 m from the cavity: allowed
                Stem("f", "R", 7.99f, 0, DefectNotes.CoarseBranching, 3), // 7.99 m from "c" and ranked before it
            };
            // Order: a (3 points), e (rank 1), b (rank 2), f (rank 3, then the cap is reached), c, d.
            T.Eq("a,b,e", Ids(stems), "three in score order");
            T.Eq("a,b,c", Ids(stems.Where(s => s.TreeId is not "e" and not "f")), "without e and f");
            T.Eq("a,b,f", Ids(stems.Where(s => s.TreeId is not "e")), "f takes the third place");
            T.Eq("a,d,f", Ids(stems.Where(s => s.TreeId is not "e" and not "b")), "f blocks c at 7.99 m");
        });

        T.Add("Habitat bar unit: designated Habitat Trees count toward the cap and spacing; queued, Crop and rivals are skipped", () =>
        {
            var free = new[]
            {
                Stem("a", "R", 0, 0, DefectNotes.TrunkCavity, 1),
                Stem("b", "R", 0, 20, DefectNotes.ForkedStem, 2),
                Stem("c", "R", 0, 40, DefectNotes.ForkedStem, 3),
                Stem("d", "R", 0, 60, DefectNotes.ForkedStem, 4),
            };
            T.Eq("a,b,c", Ids(free), "free rack");
            var mark = Stem("m", "R", 0, 80, DefectNotes.StraightBole, 90) with { IsDesignatedHabitat = true };
            T.Eq("a,b", Ids(free.Append(mark)), "one designated takes one place");
            var near = Stem("n", "Other", 3, 20, DefectNotes.StraightBole, 90) with { IsDesignatedHabitat = true };
            T.Eq("a,c,d", Ids(free.Append(near)), "a designated tree in another rack blocks b within 8 m");
            T.Eq("b,c,d", Ids(free.Select(s => s.TreeId == "a" ? s with { IsQueuedForFell = true } : s)), "queued");
            T.Eq("b,c,d", Ids(free.Select(s => s.TreeId == "a" ? s with { IsDesignatedCrop = true } : s)), "Crop-marked");
            T.Eq("b,c,d", Ids(free.Select(s => s.TreeId == "a" ? s with { IsReleaseRival = true } : s)), "release rival");
            T.Eq("", Ids(Array.Empty<HabitatCandidateStem>()), "empty");
        });

        T.Add("Habitat bar unit: the result does not depend on input order", () =>
        {
            var random = new Random(923);
            var stems = Enumerable.Range(0, 60).Select(i => Stem($"T{i:000}", i % 2 == 0 ? "R1" : "R2", random.Next(0, 40),
                random.Next(0, 40), (i % 4) switch
                {
                    0 => DefectNotes.TrunkCavity, 1 => DefectNotes.ForkedStem, 2 => DefectNotes.CoarseBranching, _ => DefectNotes.MinorSweep,
                }, i + 1, 60, broadleaf: i % 7 == 0)).ToArray();
            string expected = Ids(stems);
            T.True(expected.Split(',').Length is > 0 and <= 6, "two racks, at most six: " + expected);
            for (int round = 0; round < 10; round++)
                T.Eq(expected, Ids(stems.OrderBy(_ => random.Next())), "shuffle " + round);
        });
    }
}
