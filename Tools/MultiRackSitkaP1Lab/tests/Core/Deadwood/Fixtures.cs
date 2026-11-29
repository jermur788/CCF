using System.Globalization;
using System.Text;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Deadwood.Tests;

/// <summary>Shared deterministic fixtures. Nothing here uses System.Random, the clock or machine state.</summary>
internal static class Fixtures
{
    public const int Seed = 20261129;

    public const string Alder = SpeciesMoistureTable.CommonAlder;
    public const string Birch = SpeciesMoistureTable.DownyBirch;
    public const string Sitka = SpeciesMoistureTable.SitkaSpruce;
    public const string Beech = SpeciesMoistureTable.EuropeanBeech;
    public const string Pine = SpeciesMoistureTable.ScotsPine;
    public const string Oak = SpeciesMoistureTable.SessileOak;

    public static readonly string[] SixSpecies = { Alder, Birch, Sitka, Beech, Pine, Oak };

    /// <summary>A fresh natural-death snag. Original volume defaults to 1.0 so fractions read directly.</summary>
    public static DeadwoodStem Snag(string deadwoodId, string speciesId, double dbhCm = 30.0, int entryYear = 1,
        string areaId = "A", string? treeId = null, double volumeM3 = 1.0) =>
        DeadwoodStem.NaturalDeath(deadwoodId, treeId ?? "T-" + deadwoodId, areaId, speciesId, 5.0, 7.0, entryYear,
            dbhCm, 20.0, volumeM3);

    public static DeadwoodStem Fallen(string deadwoodId, string speciesId, double dbhCm = 30.0, int entryYear = 1,
        string areaId = "A", string? treeId = null, double volumeM3 = 1.0) =>
        DeadwoodStem.Windthrow(deadwoodId, treeId ?? "T-" + deadwoodId, areaId, speciesId, 5.0, 7.0, entryYear,
            dbhCm, 20.0, volumeM3);

    /// <summary>
    /// <paramref name="count"/> stems cycling through the species and the three entry kinds, with diameters spread over
    /// 8..70 cm. IDs are DW0000, DW0001, ... so the list is already in ordinal ID order.
    /// </summary>
    public static List<DeadwoodStem> MixedPopulation(int count)
    {
        var stems = new List<DeadwoodStem>(count);
        for (int i = 0; i < count; i++)
        {
            string id = $"DW{i:D4}";
            string species = SixSpecies[i % 6];
            double dbh = 8.0 + (i * 13) % 63;
            stems.Add((i % 3) switch
            {
                0 => Snag(id, species, dbh),
                1 => Fallen(id, species, dbh),
                _ => DeadwoodStem.RetainedFelling(id, "T-" + id, "A", species, 5.0, 7.0, 1, dbh, 20.0, 1.0),
            });
        }
        return stems;
    }

    public static DeadwoodYearResult Run(int year, IReadOnlyList<DeadwoodStem> stems, int seed = Seed) =>
        DeadwoodEngine.Evaluate(new DeadwoodYearRequest(year, seed, DeadwoodModelVersion.SnagDecayV1, stems));

    /// <summary>Runs consecutive years, replacing the active set with each year's survivors.</summary>
    public static List<DeadwoodStem> RunYears(List<DeadwoodStem> stems, int firstYear, int years, int seed = Seed,
        List<DeadwoodEvent>? events = null, List<DeadwoodStem>? completed = null)
    {
        List<DeadwoodStem> active = stems;
        for (int offset = 0; offset < years; offset++)
        {
            DeadwoodYearResult result = Run(firstYear + offset, active, seed);
            active = result.Active.ToList();
            events?.AddRange(result.Events);
            completed?.AddRange(result.Completed);
        }
        return active;
    }

    public static string Describe(DeadwoodYearResult result)
    {
        var text = new StringBuilder();
        text.Append(result.Model).Append('|').Append(result.RngDrawCount).Append('|').Append(result.StemsEvaluated).Append('|');
        foreach (DeadwoodStem stem in result.Active)
            text.Append("A:").Append(DescribeStem(stem)).Append(';');
        text.Append('|');
        foreach (DeadwoodStem stem in result.Completed)
            text.Append("C:").Append(DescribeStem(stem)).Append(';');
        text.Append('|');
        foreach (DeadwoodEvent e in result.Events)
            text.Append("E:").Append(e.Kind).Append('/').Append(e.DeadwoodId).Append('/').Append(e.TreeId).Append('/')
                .Append(e.FromStage).Append('/').Append(e.ToStage).Append('/').Append(e.ResultingPosture).Append('/')
                .Append(e.Year).Append('/').Append(Bits(e.VolumeM3)).Append(';');
        text.Append('|').Append(DescribeReadout(result.Habitat));
        return text.ToString();
    }

    public static string DescribeStem(DeadwoodStem stem)
    {
        var text = new StringBuilder();
        text.Append(stem.DeadwoodId).Append('/').Append(stem.TreeId).Append('/').Append(stem.AreaId).Append('/')
            .Append(stem.SpeciesId).Append('/').Append(stem.EntryKind).Append('/').Append(stem.EntryYear).Append('/')
            .Append(Bits(stem.XM)).Append('/').Append(Bits(stem.ZM)).Append('/')
            .Append(Bits(stem.DbhCm)).Append('/').Append(Bits(stem.HeightM)).Append('/')
            .Append(Bits(stem.OriginalVolumeM3)).Append('/').Append(stem.Posture).Append('/')
            .Append(stem.DecayStage).Append('/').Append(Bits(stem.RemainingVolumeM3)).Append('/')
            .Append(Bits(stem.VolumeReturnedToFloorM3)).Append('/')
            .Append(stem.FallYear?.ToString(CultureInfo.InvariantCulture) ?? "null").Append('/')
            .Append(stem.CompletionYear?.ToString(CultureInfo.InvariantCulture) ?? "null");
        return text.ToString();
    }

    public static string DescribeReadout(DeadwoodHabitatReadout readout)
    {
        var text = new StringBuilder();
        text.Append(readout.TotalCount).Append('/').Append(Bits(readout.TotalVolumeM3)).Append('/')
            .Append(readout.StandingCount).Append('/').Append(Bits(readout.StandingVolumeM3)).Append('/')
            .Append(readout.FallenCount).Append('/').Append(Bits(readout.FallenVolumeM3)).Append('/')
            .Append(readout.LargeDiameterCount).Append('/').Append(Bits(readout.LargeDiameterVolumeM3)).Append('/')
            .Append(string.Join(",", readout.StageCounts)).Append('/').Append(readout.DecayStageCount).Append('/')
            .Append(readout.CompletedThisYearCount).Append('/').Append(Bits(readout.CompletedThisYearVolumeM3));
        return text.ToString();
    }

    public static string Bits(double value) =>
        BitConverter.DoubleToInt64Bits(value).ToString("X16", CultureInfo.InvariantCulture);

    /// <summary>Fisher-Yates shuffle driven by a SplitMix64 counter, so the permutation is fixed for a given seed.</summary>
    public static List<T> DeterministicShuffle<T>(IReadOnlyList<T> items, ulong seed)
    {
        var copy = new List<T>(items);
        ulong state = seed;
        for (int i = copy.Count - 1; i > 0; i--)
        {
            state = unchecked(state + 0x9E3779B97F4A7C15UL);
            ulong z = state;
            z = unchecked((z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL);
            z = unchecked((z ^ (z >> 27)) * 0x94D049BB133111EBUL);
            z ^= z >> 31;
            int j = (int)(z % (ulong)(i + 1));
            (copy[i], copy[j]) = (copy[j], copy[i]);
        }
        return copy;
    }

    /// <summary>Walks up from the executable to find a repository directory such as src/Core/NaturalProcesses/Deadwood.</summary>
    public static string? FindDir(params string[] parts)
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            string candidate = Path.Combine(new[] { dir.FullName }.Concat(parts).ToArray());
            if (Directory.Exists(candidate))
                return candidate;
            dir = dir.Parent;
        }
        return null;
    }

    /// <summary>
    /// A hostile caller collection: its CopyTo keeps a reference to the destination array so the caller can overwrite a
    /// snapshot that was taken with <c>ToArray()</c> or <c>new List&lt;T&gt;(source)</c>.
    /// </summary>
    public sealed class RetainingCollection<T> : IReadOnlyList<T>, ICollection<T>
    {
        private readonly List<T> _items;
        private readonly List<T[]> _captured = new();

        public RetainingCollection(IEnumerable<T> items) => _items = items.ToList();

        public int CopyToCalls { get; private set; }
        public int Count => _items.Count;
        public bool IsReadOnly => true;
        public T this[int index] => _items[index];

        public void CopyTo(T[] array, int arrayIndex)
        {
            CopyToCalls++;
            _items.CopyTo(array, arrayIndex);
            _captured.Add(array);
        }

        public void OverwriteCaptured(T replacement)
        {
            foreach (T[] array in _captured)
                for (int i = 0; i < array.Length; i++)
                    array[i] = replacement;
        }

        public IEnumerator<T> GetEnumerator() => _items.GetEnumerator();
        System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator() => GetEnumerator();
        public bool Contains(T item) => _items.Contains(item);
        public void Add(T item) => throw new NotSupportedException();
        public void Clear() => throw new NotSupportedException();
        public bool Remove(T item) => throw new NotSupportedException();
    }
}
