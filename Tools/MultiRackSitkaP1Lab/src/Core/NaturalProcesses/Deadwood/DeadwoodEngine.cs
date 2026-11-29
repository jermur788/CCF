namespace SitkaP1.Core.NaturalProcesses.Deadwood;

/// <summary>
/// Versioned stream and key constants owned by this isolated module in Part 1. Strictly prefix-free against every
/// existing RngSalts and NaturalProcessStreams family. Part 2 registers this prefix in RngSalts.cs without changing it.
/// </summary>
public static class SnagFallStreams
{
    public const string StandingPrefix = "SNAG-FALL-v1-";

    /// <summary>
    /// Builds the deterministic injective key for one standing stem's annual fall roll from its species ID and deadwood
    /// ID. Only the six supported species IDs are accepted. None contains '/', so the first '/' after the prefix always
    /// ends the species ID and <c>prefix + speciesId + "/" + deadwoodId</c> uniquely identifies the pair, even when a
    /// deadwood ID itself contains '/'.
    /// </summary>
    public static string KeyFor(string speciesId, string deadwoodId)
    {
        if (!DeadwoodHazard.IsSupportedSpecies(speciesId))
            throw new ArgumentException($"Unknown deadwood species id '{speciesId}'.", nameof(speciesId));
        DeadwoodIds.RequireText(deadwoodId, nameof(deadwoodId));
        return StandingPrefix + speciesId + "/" + deadwoodId;
    }
}

/// <summary>
/// Pure, deterministic annual evaluator for standing-snag fall and gradual deadwood decay
/// (SPEC-multi-2d-standing-snags-decay-v1).
///
/// Version gate: <see cref="DeadwoodModelVersion.Disabled"/> (default) returns active stems unchanged, draws no RNG and
/// performs no deadwood evaluation, so frozen baselines and legacy saves remain byte-identical.
///
/// Determinism: <see cref="DeadwoodModelVersion.SnagDecayV1"/> evaluates in deadwood-ID ordinal order, applies one
/// decay step per stem, then makes exactly one stateless keyed roll for each stem that is still standing and active.
/// The roll is 64-bit FNV-1a over the versioned key, mixed with year and seed through SplitMix64, and converted to a
/// uniform 53-bit double in [0, 1). No <see cref="Random"/>, clock or I/O is used, and input order cannot affect fates.
///
/// Version discipline (D-050 rule 4): SnagDecayV1 and the prefix <c>SNAG-FALL-v1-</c> have never been accepted,
/// registered or persisted. Any change after Part 2 integration requires SnagDecayV2, never an edit to v1.
/// </summary>
public static class DeadwoodEngine
{
    /// <summary>Evaluates one simulation year of snag fall and gradual decay.</summary>
    public static DeadwoodYearResult Evaluate(DeadwoodYearRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (!Enum.IsDefined(request.Model))
            throw new ArgumentOutOfRangeException(nameof(request), request.Model, "Unknown deadwood model version.");
        ArgumentOutOfRangeException.ThrowIfLessThan(request.Year, 1);

        if (request.Model == DeadwoodModelVersion.Disabled)
        {
            IReadOnlyList<DeadwoodStem> unchanged = request.Stems ?? Array.Empty<DeadwoodStem>();
            return new DeadwoodYearResult(
                DeadwoodModelVersion.Disabled,
                unchanged,
                Array.Empty<DeadwoodStem>(),
                Array.Empty<DeadwoodEvent>(),
                RngDrawCount: 0,
                StemsEvaluated: 0,
                DeadwoodHabitatReadout.Empty);
        }

        if (request.Stems is null)
            throw new ArgumentNullException(nameof(request), "Stems must be provided when the model is enabled.");

        int count = request.Stems.Count;
        var validated = new DeadwoodStem[count];
        var seenDeadwoodIds = new HashSet<string>(StringComparer.Ordinal);
        var seenTrees = new HashSet<(string AreaId, string TreeId)>();

        for (int i = 0; i < count; i++)
        {
            DeadwoodStem? stem = request.Stems[i];
            if (stem is null)
                throw new ArgumentException($"Deadwood stem at index {i} is null.", nameof(request));
            if (stem.IsComplete)
                throw new ArgumentException($"Completed deadwood '{stem.DeadwoodId}' cannot be evaluated as active.", nameof(request));
            if (!DeadwoodHazard.IsSupportedSpecies(stem.SpeciesId))
                throw new ArgumentException($"Unknown deadwood species id '{stem.SpeciesId}'.", nameof(request));
            if (!seenDeadwoodIds.Add(stem.DeadwoodId))
                throw new ArgumentException($"Duplicate DeadwoodId '{stem.DeadwoodId}'.", nameof(request));
            if (!seenTrees.Add((stem.AreaId, stem.TreeId)))
                throw new ArgumentException($"Duplicate dead stem '{stem.AreaId}/{stem.TreeId}'.", nameof(request));
            if (stem.EntryYear > request.Year)
                throw new ArgumentException(
                    $"Deadwood '{stem.DeadwoodId}' enters in year {stem.EntryYear}, after evaluation year {request.Year}.",
                    nameof(request));
            if (stem.FallYear is { } fallYear && fallYear > request.Year)
                throw new ArgumentException(
                    $"Deadwood '{stem.DeadwoodId}' falls in year {fallYear}, after evaluation year {request.Year}.",
                    nameof(request));
            validated[i] = stem;
        }

        Array.Sort(validated, static (a, b) => StringComparer.Ordinal.Compare(a.DeadwoodId, b.DeadwoodId));

        var active = new List<DeadwoodStem>(count);
        var completed = new List<DeadwoodStem>();
        var events = new List<DeadwoodEvent>();
        int drawCount = 0;

        foreach (DeadwoodStem stem in validated)
        {
            double remaining = DeadwoodDecay.NextRemainingVolume(stem.RemainingVolumeM3, stem.Posture);

            if (DeadwoodDecay.IsComplete(stem.OriginalVolumeM3, remaining))
            {
                completed.Add(stem.Complete(request.Year, remaining));
                events.Add(new DeadwoodEvent(
                    DeadwoodEventKind.CompleteBreakdown, stem.DeadwoodId, stem.TreeId,
                    stem.DecayStage, DeadwoodDecayStage.CompleteBreakdown, stem.Posture,
                    request.Year, remaining));
                continue;
            }

            DeadwoodDecayStage stage = DeadwoodDecay.StageForVolumes(stem.OriginalVolumeM3, remaining);
            DeadwoodPosture posture = stem.Posture;
            int? fallYear = stem.FallYear;

            if (stage != stem.DecayStage)
            {
                events.Add(new DeadwoodEvent(
                    DeadwoodEventKind.DecayStageAdvanced, stem.DeadwoodId, stem.TreeId,
                    stem.DecayStage, stage, posture, request.Year, remaining));
            }

            if (posture == DeadwoodPosture.Standing)
            {
                double hazard = DeadwoodHazard.AnnualSnagFallHazard(stem.SpeciesId, stem.DbhCm);
                double roll = RollKeyed(SnagFallStreams.KeyFor(stem.SpeciesId, stem.DeadwoodId), request.Year, request.Seed);
                drawCount++;

                if (roll < hazard)
                {
                    posture = DeadwoodPosture.Fallen;
                    fallYear = request.Year;
                    events.Add(new DeadwoodEvent(
                        DeadwoodEventKind.SnagFell, stem.DeadwoodId, stem.TreeId,
                        stage, stage, DeadwoodPosture.Fallen, request.Year, remaining));
                }
            }

            active.Add(stem.Advance(posture, stage, remaining, fallYear));
        }

        return new DeadwoodYearResult(
            DeadwoodModelVersion.SnagDecayV1,
            active,
            completed,
            events,
            drawCount,
            count,
            DeadwoodReadout.From(active, completed));
    }

    /// <summary>
    /// Pure deterministic uniform roll in [0, 1) keyed by (speciesId, deadwoodId, year, seed) under
    /// <see cref="SnagFallStreams.StandingPrefix"/>.
    /// </summary>
    public static double RollUniform(string speciesId, string deadwoodId, int year, int seed)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(year, 1);
        string key = SnagFallStreams.KeyFor(speciesId, deadwoodId);
        return RollKeyed(key, year, seed);
    }

    /// <summary>The 64-bit FNV-1a hash of every UTF-16 code unit of <paramref name="key"/>.</summary>
    internal static ulong KeyHash64(string key)
    {
        ulong hash = 14695981039346656037UL;
        foreach (char c in key)
            hash = unchecked((hash ^ c) * 1099511628211UL);
        return hash;
    }

    /// <summary>
    /// The keyed roll over a full key. Internal (not private) only so the standalone test executable, which compiles these
    /// sources directly, can test the hash and the mixing separately.
    /// </summary>
    internal static double RollKeyed(string key, int year, int seed)
    {
        // 64-bit key hash, then Model 1's SplitMix64 mixing with year and seed. Each step is a bijection on 64 bits for a
        // fixed year and seed, so distinct key hashes always give distinct mixed states. The top 53 bits give a uniform
        // double in [0, 1) with full IEEE-754 resolution against small hazards.
        ulong state = Mix(KeyHash64(key) ^ (ulong)(uint)year);
        state = Mix(state ^ unchecked((ulong)(uint)seed * 0x9E3779B97F4A7C15UL));
        return (state >> 11) * (1.0 / 9007199254740992.0);
    }

    private static ulong Mix(ulong z)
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
