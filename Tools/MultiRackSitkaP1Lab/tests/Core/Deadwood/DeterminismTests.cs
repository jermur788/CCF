using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using static SitkaP1.Core.Deadwood.Tests.Fixtures;
using static SitkaP1.Core.Deadwood.Tests.TestRunner;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>
/// AC-5: one canonical text over a fixed grid of engine outputs, hashed with SHA-256. Doubles are written as raw
/// IEEE-754 bits so any change in the last bit changes the digest. Two separate processes must print the same digest.
/// </summary>
internal static class DeterminismTests
{
    private const string Suite = "Determinism";

    /// <summary>
    /// Digest observed on the first verified run of this branch (SDK 8.0.133, linux-x64). Any output change must update
    /// it deliberately. The module uses only IEEE-754 multiplication and comparison, so no transcendental function ties
    /// the pin to a runtime.
    /// </summary>
    internal const string PinnedDigest = "f8a67cba5afb1a087375f862289ca9b26b2d67dc330f7107a6d20a53e3eae409";

    public static string CanonicalDigest() =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(CanonicalText()))).ToLowerInvariant();

    private static string CanonicalText()
    {
        var text = new StringBuilder();
        AppendHazard(text);
        AppendDecay(text);
        AppendRolls(text);
        AppendPopulation(text);
        return text.ToString();
    }

    private static void AppendHazard(StringBuilder text)
    {
        foreach (SnagFallSpeciesProfile profile in DeadwoodHazard.Profiles)
        {
            text.Append("P|").Append(profile.SpeciesId).Append('|').Append(profile.Group).Append('|')
                .Append(Bits(profile.MinimumAnnualHazard)).Append('|').Append(Bits(profile.MaximumAnnualHazard)).Append('|')
                .Append(profile.Evidence).Append('\n');
            for (int dbh = 1; dbh <= 80; dbh++)
                text.Append("H|").Append(profile.SpeciesId).Append('|').Append(dbh).Append('|')
                    .Append(Bits(DeadwoodHazard.AnnualSnagFallHazard(profile.SpeciesId, dbh))).Append('\n');
        }
    }

    private static void AppendDecay(StringBuilder text)
    {
        foreach (DeadwoodPosture posture in new[] { DeadwoodPosture.Standing, DeadwoodPosture.Fallen })
        {
            text.Append("D|").Append(posture).Append('|').Append(Bits(DeadwoodDecay.AnnualLossRate(posture))).Append('\n');
            double remaining = 1.0;
            for (int year = 1; year <= 400; year++)
            {
                remaining = DeadwoodDecay.NextRemainingVolume(remaining, posture);
                DeadwoodDecayStage stage = DeadwoodDecay.StageForVolumes(1.0, remaining);
                text.Append("Y|").Append(posture).Append('|').Append(year).Append('|').Append(Bits(remaining)).Append('|')
                    .Append(stage).Append('\n');
                if (stage == DeadwoodDecayStage.CompleteBreakdown)
                    break;
            }
        }
    }

    private static void AppendRolls(StringBuilder text)
    {
        foreach (string species in SixSpecies)
        foreach (string id in new[] { "DW0001", "DW0002", "LANE-3/DW0001", "X" })
        foreach (int year in new[] { 1, 2, 100 })
        foreach (int seed in new[] { 0, Seed })
            text.Append("R|").Append(SnagFallStreams.KeyFor(species, id)).Append('|').Append(year).Append('|').Append(seed).Append('|')
                .Append(Bits(DeadwoodEngine.RollUniform(species, id, year, seed))).Append('\n');
    }

    /// <summary>A fixed 60-stem, six-species, three-posture population run for 120 years from year 1.</summary>
    private static void AppendPopulation(StringBuilder text)
    {
        List<DeadwoodStem> active = MixedPopulation(60);
        for (int year = 1; year <= 120; year++)
        {
            DeadwoodYearResult result = Run(year, active);
            text.Append("Z|").Append(year).Append('|').Append(Describe(result)).Append('\n');
            active = result.Active.ToList();
            if (active.Count == 0)
                break;
        }
    }

    public static void Register()
    {
        TestRunner.Add(Suite, "DET-01 identical input produces an identical result description", () =>
        {
            List<DeadwoodStem> stems = MixedPopulation(80);
            Eq(Describe(Run(9, stems)), Describe(Run(9, stems)), "same seed and input");
        });

        TestRunner.Add(Suite, "DET-02 shuffled caller order produces the identical result, including event order", () =>
        {
            List<DeadwoodStem> stems = MixedPopulation(200);
            List<DeadwoodStem> shuffled = DeterministicShuffle(stems, 0xC0FFEEUL);
            True(!stems.Select(s => s.DeadwoodId).SequenceEqual(shuffled.Select(s => s.DeadwoodId)), "permutation is real");
            Eq(Describe(Run(17, stems)), Describe(Run(17, shuffled)), "input order cannot affect output");
        });

        TestRunner.Add(Suite, "DET-03 seed and year both change the keyed rolls", () =>
        {
            True(DeadwoodEngine.RollUniform(Alder, "DW0001", 1, 1) != DeadwoodEngine.RollUniform(Alder, "DW0001", 1, 2), "seed");
            True(DeadwoodEngine.RollUniform(Alder, "DW0001", 1, 1) != DeadwoodEngine.RollUniform(Alder, "DW0001", 2, 1), "year");
            True(DeadwoodEngine.RollUniform(Alder, "DW0001", 1, 1) != DeadwoodEngine.RollUniform(Birch, "DW0001", 1, 1), "species");
            True(DeadwoodEngine.RollUniform(Alder, "DW0001", 1, 1) != DeadwoodEngine.RollUniform(Alder, "DW0002", 1, 1), "id");
            True(DeadwoodEngine.RollUniform(Alder, "DW0001", 1, 1) >= 0.0 && DeadwoodEngine.RollUniform(Alder, "DW0001", 1, 1) < 1.0,
                "roll in [0, 1)");
        });

        TestRunner.Add(Suite, "DET-04 20,000 synthetic deadwood ids give 20,000 distinct rolls", () =>
        {
            var rolls = new HashSet<double>();
            for (int i = 0; i < 20000; i++)
                rolls.Add(DeadwoodEngine.RollUniform(Alder, $"DW{i:D6}", 3, Seed));
            Eq(20000, rolls.Count, "no shared 64-bit roll");
        });

        TestRunner.Add(Suite, "DET-05 a 32-bit key collision pair still receives different 64-bit rolls", () =>
        {
            // Find two deadwood ids whose full snag-fall keys collide under 32-bit FNV-1a. The 64-bit roll must keep them
            // apart, which is why v1 hashes with 64 bits rather than reusing Model 1's 32-bit key hash.
            var seen = new Dictionary<uint, string>();
            string? first = null;
            string? second = null;
            for (int i = 0; i < 500000 && second is null; i++)
            {
                string id = SyntheticId(i);
                uint hash = KeyHash32(SnagFallStreams.KeyFor(Alder, id));
                if (seen.TryGetValue(hash, out string? previous))
                {
                    first = previous;
                    second = id;
                }
                else
                {
                    seen.Add(hash, id);
                }
            }

            True(first is not null && second is not null, "found a 32-bit key collision pair");
            Eq(KeyHash32(SnagFallStreams.KeyFor(Alder, first!)), KeyHash32(SnagFallStreams.KeyFor(Alder, second!)), "32-bit collision");
            True(DeadwoodEngine.RollUniform(Alder, first!, 1, Seed) != DeadwoodEngine.RollUniform(Alder, second!, 1, Seed),
                "64-bit rolls diverge");
        });

        TestRunner.Add(Suite, "DET-06 the canonical digest matches the pinned value for this verified runtime", () =>
        {
            Eq(PinnedDigest, CanonicalDigest(), "canonical digest");
            True(PinnedDigest.Length == 64, "a full SHA-256 digest is pinned");
        });

        TestRunner.Add(Suite, "DET-07 independently computed hash and roll vectors pin the UTF-16 key encoding", () =>
        {
            // Computed outside this C# module from the written definition: 64-bit FNV-1a over the UTF-16 code units,
            // then SplitMix64 with year and seed, then the top 53 bits. All key characters are ASCII, so the values can
            // be checked against a simple external implementation.
            const string key = "SNAG-FALL-v1-common-alder/DW0001";
            Eq(0xE761F8392DE124CAUL, DeadwoodEngine.KeyHash64(key), "FNV-1a-64 vector");
            Eq(0x3FC18AE0190B27C8L, BitConverter.DoubleToInt64Bits(DeadwoodEngine.RollKeyed(key, 1, Seed)), "roll vector 1");

            const string key2 = "SNAG-FALL-v1-sessile-oak/LANE-3/DW0042";
            Eq(0x90CEE9772A43CF10UL, DeadwoodEngine.KeyHash64(key2), "FNV-1a-64 vector 2");
            Eq(0x3FCAF341FB5170D0L, BitConverter.DoubleToInt64Bits(DeadwoodEngine.RollKeyed(key2, 7, Seed)), "roll vector 2");
        });
    }

    private static uint KeyHash32(string key)
    {
        uint hash = 2166136261u;
        foreach (char c in key)
            hash = unchecked((hash ^ c) * 16777619u);
        return hash;
    }

    /// <summary>A deterministic, mixed hexadecimal id so a 32-bit key collision is found quickly.</summary>
    private static string SyntheticId(int index)
    {
        ulong z = unchecked((ulong)(uint)index + 0x9E3779B97F4A7C15UL);
        z = unchecked((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL);
        z = unchecked((z ^ (z >> 27)) * 0x94D049BB133111EBUL);
        z ^= z >> 31;
        return "DW" + z.ToString("X16", CultureInfo.InvariantCulture);
    }
}
