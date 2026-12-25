using System.Runtime.CompilerServices;

namespace SitkaP1.Core;

/// <summary>
/// Deterministic spatial-pocket species layout for <see cref="WorkingMixedForestPreset"/> and its hillside version
/// <see cref="WorkingMixedForestHillsidePreset"/>, which differs only in its smaller Scots pine quota.
/// <para>
/// The stand is divided into a mosaic of 5 m x 5 m patches. Each minority species gets three pockets; each pocket starts from a
/// seeded patch and grows one neighbouring patch at a time (round robin, nearest-to-seed first with a small seeded tie-break,
/// so the edges are irregular rather than square). Scots pine pockets grow only on the dry ridge strip; sessile oak and European
/// beech pockets grow only on the fresh moist mineral ground. Every patch no pocket claims is Sitka spruce, which forms the
/// commercial matrix across all racks. A stem takes the species of the patch it stands in.
/// </para>
/// <para>
/// Patch quotas are the species shares of the patch count, so stem counts track the shares to within the lattice noise of a
/// patch (3-5 stems). Randomness is integer SplitMix64 keyed only from the recipe seed and is independent of every engine stream.
/// </para>
/// </summary>
internal static class WorkingMixedForestPockets
{
    internal const long PatchSizeMm = 5_000;

    // [Calibration] Scenario 2 species shares of the patch mosaic. Sitka spruce takes the remainder (50 %).
    internal const int ScotsPinePercent = 20;
    internal const int OakPercent = 15;
    internal const int BeechPercent = 15;
    internal const int PocketsPerSpecies = 3;

    // Distinct salts for this generator's SplitMix64 keys (generation time only; no engine stream uses them).
    private const ulong SeedPlacementSalt = 0x5332_5345_4544UL;
    private const ulong GrowthTieBreakSalt = 0x5332_4752_4F57UL;

    /// <summary>One pocket of the mosaic.</summary>
    internal sealed record Pocket(int Index, string SpeciesId, int SeedColumn, int SeedRow, int PatchQuota, int PatchCount);

    /// <summary>The finished mosaic. Patches are indexed row-major (row = y / 5 m, column = x / 5 m).</summary>
    internal sealed class PocketMap
    {
        private readonly string[] species;
        private readonly int[] pocketOf;

        internal PocketMap(int columns, int rows, long dryBoundaryMm, string[] species, int[] pocketOf, IReadOnlyList<Pocket> pockets)
        {
            Columns = columns;
            Rows = rows;
            DryBoundaryMm = dryBoundaryMm;
            this.species = species;
            this.pocketOf = pocketOf;
            Pockets = pockets;
        }

        internal int Columns { get; }
        internal int Rows { get; }

        /// <summary>The dry ridge strip is x below this boundary (25 % of the stand width).</summary>
        internal long DryBoundaryMm { get; }

        internal IReadOnlyList<Pocket> Pockets { get; }

        internal string SpeciesOfPatch(int column, int row) => species[row * Columns + column];

        /// <summary>The pocket index of a patch, or -1 for the Sitka matrix.</summary>
        internal int PocketOfPatch(int column, int row) => pocketOf[row * Columns + column];

        internal bool IsDryPatch(int column) => column * PatchSizeMm + PatchSizeMm / 2 < DryBoundaryMm;

        internal int PatchCount(string speciesId) => species.Count(s => string.Equals(s, speciesId, StringComparison.Ordinal));

        internal string SpeciesAt(long xMm, long yMm)
        {
            int column = (int)Math.Clamp(xMm / PatchSizeMm, 0L, Columns - 1L);
            int row = (int)Math.Clamp(yMm / PatchSizeMm, 0L, Rows - 1L);
            return SpeciesOfPatch(column, row);
        }
    }

    // One immutable map per recipe instance; the generator asks once per stem, so the mosaic is built once per Generate call.
    private static readonly ConditionalWeakTable<ForestMakerRecipe, PocketMap> Cache = new();

    /// <summary>The species of the patch containing (x, y). Pure: depends only on the recipe.</summary>
    internal static string SpeciesAt(ForestMakerRecipe recipe, long xMm, long yMm) => MapFor(recipe).SpeciesAt(xMm, yMm);

    internal static PocketMap MapFor(ForestMakerRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(recipe);
        return Cache.GetValue(recipe, Build);
    }

    /// <summary>The dry strip boundary: the first quarter of the width, the same rule as the 25/75 site-moisture map.</summary>
    internal static long DryBoundaryMm(ForestMakerRecipe recipe) => recipe.WidthMm / 4;

    private static PocketMap Build(ForestMakerRecipe recipe)
    {
        int columns = checked((int)((recipe.WidthMm + PatchSizeMm - 1) / PatchSizeMm));
        int rows = checked((int)((recipe.LengthMm + PatchSizeMm - 1) / PatchSizeMm));
        int patchCount = columns * rows;
        long dryBoundary = DryBoundaryMm(recipe);
        int dryColumns = 0;
        while (dryColumns < columns && dryColumns * PatchSizeMm + PatchSizeMm / 2 < dryBoundary) dryColumns++;
        if (dryColumns < 1 || columns - dryColumns < 2 || rows < PocketsPerSpecies * 3)
            throw new P1Refusal("ForestMakerInfeasibleStocking", "the working mixed forest needs a dry strip and two moist halves of patches");

        bool IsDry(int patch) => patch % columns < dryColumns;

        var species = new string?[patchCount];
        var pocketOf = Enumerable.Repeat(-1, patchCount).ToArray();
        var specs = new List<(string Species, int Quota, int SeedColumn, int SeedRow, bool Dry)>();

        // Three bands along the rack length; pockets of one band sit apart from those of the next.
        int BandStart(int band) => band * rows / PocketsPerSpecies;
        int SeedRowIn(int band, int salt)
        {
            int start = BandStart(band), length = BandStart(band + 1) - start;
            return start + 1 + (int)(Key(recipe.Seed, SeedPlacementSalt, band, salt) % (ulong)Math.Max(1, length - 2));
        }

        int SeedColumnIn(int start, int length, int band, int salt) =>
            start + (length <= 2 ? 0 : 1 + (int)(Key(recipe.Seed, SeedPlacementSalt, band, salt + 1_000) % (ulong)(length - 2)));

        int pineQuota = Share(patchCount, ScenarioTwo.IsHillside(recipe) ? WorkingMixedForestHillsidePreset.ScotsPinePatchPercent : ScotsPinePercent);
        int oakQuota = Share(patchCount, OakPercent);
        int beechQuota = Share(patchCount, BeechPercent);

        // Scots pine: one pocket per band on the dry ridge strip.
        for (int band = 0; band < PocketsPerSpecies; band++)
        {
            int column = (int)(Key(recipe.Seed, SeedPlacementSalt, band, 1) % (ulong)dryColumns);
            specs.Add((ScotsPineLive.SpeciesId, Split(pineQuota, band), column, SeedRowIn(band, 1), true));
        }

        // Oak and beech: one pocket per band in each moist half, alternating so the two broadleaves interleave.
        int moistStart = dryColumns, moistLength = columns - dryColumns;
        int westLength = moistLength / 2, eastStart = moistStart + westLength, eastLength = moistLength - westLength;
        for (int band = 0; band < PocketsPerSpecies; band++)
        {
            bool oakWest = band % 2 == 0;
            specs.Add((oakWest ? Phase2Species.OakId : Phase2Species.BeechId,
                Split(oakWest ? oakQuota : beechQuota, band),
                SeedColumnIn(moistStart, westLength, band, 2), SeedRowIn(band, 2), false));
            specs.Add((oakWest ? Phase2Species.BeechId : Phase2Species.OakId,
                Split(oakWest ? beechQuota : oakQuota, band),
                SeedColumnIn(eastStart, eastLength, band, 3), SeedRowIn(band, 3), false));
        }

        var members = specs.Select(_ => new List<int>()).ToArray();
        for (int p = 0; p < specs.Count; p++)
        {
            int seedPatch = specs[p].SeedRow * columns + specs[p].SeedColumn;
            if (species[seedPatch] is not null)
                seedPatch = NearestFree(p, specs[p].Dry);
            Claim(p, seedPatch);
        }

        // Round robin: every unfinished pocket grows one patch per pass until all quotas are met.
        bool growing = true;
        while (growing)
        {
            growing = false;
            for (int p = 0; p < specs.Count; p++)
            {
                if (members[p].Count >= specs[p].Quota) continue;
                Claim(p, NextPatch(p));
                growing = true;
            }
        }

        var finalSpecies = species.Select(s => s ?? Phase2Species.SitkaId).ToArray();
        var pockets = specs.Select((spec, p) => new Pocket(p, spec.Species, spec.SeedColumn, spec.SeedRow, spec.Quota, members[p].Count))
            .ToArray();
        return new PocketMap(columns, rows, dryBoundary, finalSpecies, pocketOf, Array.AsReadOnly(pockets));

        void Claim(int pocket, int patch)
        {
            species[patch] = specs[pocket].Species;
            pocketOf[patch] = pocket;
            members[pocket].Add(patch);
        }

        bool Eligible(int patch, bool dry) => species[patch] is null && IsDry(patch) == dry;

        long Score(int pocket, int patch)
        {
            int dx = patch % columns - specs[pocket].SeedColumn;
            int dy = patch / columns - specs[pocket].SeedRow;
            // Nearest to the pocket seed first keeps pockets compact; the 0..31 tie-break makes their edges irregular.
            return (dx * dx + dy * dy) * 16L + (long)(Key(recipe.Seed, GrowthTieBreakSalt, pocket, patch) % 32UL);
        }

        int NextPatch(int pocket)
        {
            bool dry = specs[pocket].Dry;
            int best = -1;
            long bestScore = long.MaxValue;
            // First choice: a free neighbour on the pocket's own ground; then any free neighbour; then the nearest free patch.
            for (int pass = 0; pass < 2 && best < 0; pass++)
            {
                foreach (int member in members[pocket])
                {
                    int column = member % columns, row = member / columns;
                    foreach (var (nc, nr) in new[] { (column - 1, row), (column + 1, row), (column, row - 1), (column, row + 1) })
                    {
                        if (nc < 0 || nc >= columns || nr < 0 || nr >= rows) continue;
                        int candidate = nr * columns + nc;
                        if (species[candidate] is not null || (pass == 0 && IsDry(candidate) != dry)) continue;
                        long score = Score(pocket, candidate);
                        if (score < bestScore || (score == bestScore && candidate < best))
                        {
                            best = candidate;
                            bestScore = score;
                        }
                    }
                }
            }
            return best >= 0 ? best : NearestFree(pocket, dry);
        }

        // The free patch nearest the pocket seed, on the pocket's own ground first.
        int NearestFree(int pocket, bool dry)
        {
            int best = -1;
            long bestScore = long.MaxValue;
            for (int pass = 0; pass < 2 && best < 0; pass++)
            {
                for (int candidate = 0; candidate < patchCount; candidate++)
                {
                    if (pass == 0 ? !Eligible(candidate, dry) : species[candidate] is not null) continue;
                    long score = Score(pocket, candidate);
                    if (score < bestScore)
                    {
                        best = candidate;
                        bestScore = score;
                    }
                }
            }
            return best >= 0 ? best : throw new P1Refusal("ForestMakerInfeasibleStocking", "no free patch is left for a pocket");
        }
    }

    /// <summary>Integer round-half-up share of a count.</summary>
    private static int Share(int count, int percent) => (count * percent + 50) / 100;

    /// <summary>Splits a species quota across its pockets; earlier pockets take any remainder.</summary>
    private static int Split(int quota, int pocket) => quota / PocketsPerSpecies + (pocket < quota % PocketsPerSpecies ? 1 : 0);

    internal static ulong Key(int seed, ulong salt, int a, int b)
    {
        ulong z = unchecked((ulong)(long)seed * 0x9E3779B97F4A7C15UL);
        z = SplitMix(z ^ salt);
        z = SplitMix(z ^ (ulong)(uint)a);
        return SplitMix(z ^ ((ulong)(uint)b << 20));
    }

    internal static ulong SplitMix(ulong z)
    {
        unchecked
        {
            z += 0x9E3779B97F4A7C15UL;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
            return z ^ (z >> 31);
        }
    }
}
