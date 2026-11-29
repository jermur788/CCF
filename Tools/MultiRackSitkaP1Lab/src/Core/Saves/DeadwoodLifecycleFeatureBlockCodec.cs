using System.Globalization;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses.Deadwood;

namespace SitkaP1.Core.Saves;

/// <summary>One saved active (standing or fallen, still decaying) stem of the <c>standingDeadwood</c> block.</summary>
internal sealed record DeadwoodActiveEntry(
    string DeadwoodId,
    string TreeId,
    string AreaId,
    string SpeciesId,
    DeadwoodEntryKind EntryKind,
    int EntryYear,
    DeadwoodPosture Posture,
    DeadwoodDecayStage DecayStage,
    double RemainingVolumeM3,
    int? FallYear);

/// <summary>
/// Save v3 feature block <c>standingDeadwood</c> (SPEC-multi-2d-standing-snags-decay-v1 Part 2): the woodland's standing-deadwood
/// and gradual-decay lifecycle, written only when the woodland records it (Disabled woodlands write no block and every other
/// save is unchanged). Canonical compact JSON with a fixed key order and fail-closed decoding.
/// <para>
/// Each active stem stores its identity, entry, posture, decay stage, fall year and remaining volume; each stem that has
/// decayed into the forest floor stores its ledger entry. Every double is stored as its exact IEEE-754 bit pattern
/// (<c>{"k":"f64","b":"&lt;16 hex&gt;"}</c>). Position, size and original volume are not stored: they are read from the stem's own
/// Stage 4 deadwood record (the inner v2 payload), so the two can never disagree. On load the stage is re-derived from the
/// remaining volume by the Part 1 <see cref="DeadwoodStem.Restore"/> (a disagreement refuses the load), every stem is checked
/// against its deadwood record, every deadwood record must have exactly one lifecycle record (a salvaged stem has none), and
/// the whole lifecycle must equal the engine's own replay of the woodland's death records (exact chronology).
/// </para>
/// <para>
/// The block can be omitted only by a woodland without the lifecycle. Whether a woodland records it is also stamped in the save
/// header's engine lineage (<see cref="DeadwoodLifecycleIdentity"/>), so a save whose lineage records it but whose block is
/// missing is refused by <see cref="SaveV3Codec.Decode"/> instead of loading as Disabled.
/// </para>
/// </summary>
internal sealed class DeadwoodLifecycleFeatureBlockCodec : IFeatureBlockCodec
{
    private static readonly string[] RootKeys = { "model", "active", "completed" };

    private static readonly string[] ActiveKeys =
    {
        "deadwoodId", "treeId", "areaId", "speciesId", "entryKind", "entryYear", "posture", "decayStage", "remainingVolumeM3", "fallYear",
    };

    private static readonly string[] CompletedKeys =
    {
        "deadwoodId", "treeId", "areaId", "speciesId", "entryKind", "entryYear", "posture", "fallYear", "completionYear",
        "returnedToFloorVolumeM3",
    };

    private static readonly IReadOnlySet<string> NoneExtracted = new HashSet<string>(StringComparer.Ordinal);

    public string BlockKey => SaveV3Format.DeadwoodLifecycleBlockKey;
    public int CurrentBlockVersion => 1;
    public bool CanRead(int blockVersion) => blockVersion == CurrentBlockVersion;

    /// <summary>Encodes the reconciled lifecycle (the one the next annual step would see), so a save covers every deadwood record.</summary>
    public string Encode(MultiAreaRoot root)
    {
        ArgumentNullException.ThrowIfNull(root);
        var state = DeadwoodLifecycleRules.Reconcile(root)
            ?? throw new P1Refusal("SaveRequiredBlockMissing", "this woodland records no standing deadwood lifecycle");
        return Encode(state.Model, state.Active.Select(EntryOf).ToArray(), state.Completed);
    }

    public MultiAreaRoot Decode(string canonicalBlockJson, int blockVersion, MultiAreaRoot restoredSoFar)
    {
        ArgumentNullException.ThrowIfNull(canonicalBlockJson);
        ArgumentNullException.ThrowIfNull(restoredSoFar);
        var (active, completed) = DecodeEntries(canonicalBlockJson, blockVersion);
        return restoredSoFar with { DeadwoodLifecycle = Restore(active, completed, restoredSoFar) };
    }

    /// <summary>Parses the block strictly and requires its one canonical encoding. Checks nothing against the woodland.</summary>
    internal (IReadOnlyList<DeadwoodActiveEntry> Active, IReadOnlyList<DeadwoodLifecycleCompletion> Completed) DecodeEntries(
        string json, int blockVersion)
    {
        if (!CanRead(blockVersion))
            throw new P1Refusal("SaveBlockVersionUnsupported", "Unsupported standingDeadwood block version.");
        var fields = J.Keys(StrictJson.Parse(Encoding.UTF8.GetBytes(json)), BlockKey, RootKeys);
        string model = J.Str(fields["model"], "standingDeadwood.model");
        if (!string.Equals(model, nameof(DeadwoodModelVersion.SnagDecayV1), StringComparison.Ordinal))
            throw Invalid("the standingDeadwood block records standing deadwood and gradual decay version 1 only; " +
                "a woodland without it saves no block");
        var active = Array.AsReadOnly(J.Arr(fields["active"], "standingDeadwood.active").Items.Select(ReadActive).ToArray());
        var completed = Array.AsReadOnly(J.Arr(fields["completed"], "standingDeadwood.completed").Items.Select(ReadCompleted).ToArray());
        if (!string.Equals(Encode(DeadwoodModelVersion.SnagDecayV1, active, completed), json, StringComparison.Ordinal))
            throw new P1Refusal("SaveNotCanonical", "The standingDeadwood block is not canonical.");
        return (active, completed);
    }

    // ------------------------------------------------------------------------------------------------ restore and checks

    /// <summary>
    /// Rebuilds the lifecycle against the restored woodland. Every stem must match its own deadwood record; the decay stage
    /// is re-derived from the stored remaining volume by <see cref="DeadwoodStem.Restore"/>; every deadwood record must have
    /// exactly one lifecycle record, except a salvaged stem, which has none; and the result must be the engine's own replay.
    /// </summary>
    internal static MultiAreaDeadwoodLifecycleState Restore(IReadOnlyList<DeadwoodActiveEntry> active,
        IReadOnlyList<DeadwoodLifecycleCompletion> completed, MultiAreaRoot root)
    {
        Rule(root.GenesisRecipe is not null && root.Phase2 is not null && root.Stage4 is not null,
            "standing deadwood needs a Forest Maker woodland with Stage 4 deadwood records");
        // A woodland with jay dispersal or windstorms keeps stable windthrow IDs that its inner v2 payload renumbers; the load
        // re-derives them after every block, so the check re-derives them the same way (the woodland itself is not changed).
        var live = root.JayWindstorms is null ? root : JayWindstormsFeatureBlockCodec.RestoreLiveDeadwoodIds(root);
        var records = new Dictionary<string, FallenDeadwoodRecord>(StringComparer.Ordinal);
        foreach (var record in live.Stage4!.Deadwood)
            Rule(records.TryAdd(record.DeadwoodId, record), "deadwood record IDs are unique");
        var extracted = live.JayWindstorms?.ExtractedDeadwoodIds ?? NoneExtracted;
        int year = root.EcologicalYear;

        for (int i = 1; i < active.Count; i++)
            Rule(string.CompareOrdinal(active[i - 1].DeadwoodId, active[i].DeadwoodId) < 0,
                "active stems are unique and in DeadwoodId order");
        for (int i = 1; i < completed.Count; i++)
        {
            var (a, b) = (completed[i - 1], completed[i]);
            Rule(a.CompletionYear < b.CompletionYear ||
                 (a.CompletionYear == b.CompletionYear && string.CompareOrdinal(a.DeadwoodId, b.DeadwoodId) < 0),
                "decayed stems are unique and in completion order");
        }
        var lifecycleIds = new HashSet<string>(StringComparer.Ordinal);
        var trees = new HashSet<(string AreaId, string TreeId)>();
        foreach (var (id, areaId, treeId) in active.Select(e => (e.DeadwoodId, e.AreaId, e.TreeId))
                     .Concat(completed.Select(c => (c.DeadwoodId, c.AreaId, c.TreeId))))
        {
            Rule(lifecycleIds.Add(id), "each dead stem has exactly one lifecycle record");
            Rule(trees.Add((areaId, treeId)), "each dead tree has exactly one lifecycle record");
        }

        var stems = new DeadwoodStem[active.Count];
        for (int i = 0; i < active.Count; i++)
        {
            var e = active[i];
            Rule(records.TryGetValue(e.DeadwoodId, out var record), "every active stem names a deadwood record");
            Rule(!extracted.Contains(e.DeadwoodId), "a salvaged stem is no longer active deadwood");
            RequireIdentity(e.DeadwoodId, e.TreeId, e.AreaId, e.SpeciesId, e.EntryKind, e.EntryYear, record!);
            int evaluatedYears = year - record!.DeathYear;
            Rule(evaluatedYears >= 0, "a deadwood record does not lie after the saved year");
            try
            {
                stems[i] = DeadwoodStem.Restore(e.DeadwoodId, e.TreeId, e.AreaId, e.SpeciesId, record.XM, record.ZM, e.EntryYear,
                    e.EntryKind, record.DbhCm, record.HeightM, record.EstimatedVolumeM3, e.Posture, e.DecayStage, e.RemainingVolumeM3,
                    e.FallYear);
            }
            catch (ArgumentException ex)
            {
                throw Invalid("active stem " + e.DeadwoodId + " is not a consistent deadwood record: " + ex.Message);
            }
            // A stem decays once in every annual step after the year it died or was felled, never before.
            Rule(evaluatedYears == 0 ? e.RemainingVolumeM3 == record.EstimatedVolumeM3 : e.RemainingVolumeM3 < record.EstimatedVolumeM3,
                "a stem's remaining volume matches the years it has been deadwood");
            if (e.EntryKind == DeadwoodEntryKind.NaturalDeath && e.FallYear is int fell)
                Rule(fell > record.DeathYear && fell <= year, "a snag falls after the year it died and not after the saved year");
        }

        foreach (var c in completed)
        {
            Rule(records.TryGetValue(c.DeadwoodId, out var record), "every decayed stem names a deadwood record");
            // Salvage is refused once a storm log has decayed into the forest floor, so a salvaged stem never has a ledger entry.
            Rule(!extracted.Contains(c.DeadwoodId), "a salvaged stem left the woodland and cannot also have decayed into the forest floor");
            RequireIdentity(c.DeadwoodId, c.TreeId, c.AreaId, c.SpeciesId, c.EntryKind, c.EntryYear, record!);
            Rule(c.CompletionYear > record!.DeathYear && c.CompletionYear <= year,
                "a stem decays into the forest floor after the year it died and not after the saved year");
            bool mechanical = c.EntryKind != DeadwoodEntryKind.NaturalDeath;
            Rule(mechanical
                    ? c.Posture == DeadwoodPosture.Fallen && c.FallYear == c.EntryYear
                    : c.Posture == DeadwoodPosture.Standing ? c.FallYear is null
                        : c.FallYear is int fell && fell > record.DeathYear && fell < c.CompletionYear,
                "a decayed stem keeps the posture and fall year it held when it broke down");
            double original = record.EstimatedVolumeM3;
            Rule(double.IsFinite(c.ReturnedToFloorVolumeM3) && c.ReturnedToFloorVolumeM3 >= 0.0 && c.ReturnedToFloorVolumeM3 <= original &&
                 DeadwoodDecay.IsComplete(original, c.ReturnedToFloorVolumeM3),
                "the volume returned to the forest floor is what remained at complete breakdown");
        }

        foreach (var id in records.Keys)
            Rule(lifecycleIds.Contains(id) || extracted.Contains(id), "every deadwood record has a lifecycle record");

        RequireEngineChronology(active, completed, live, year);
        return new MultiAreaDeadwoodLifecycleState(DeadwoodModelVersion.SnagDecayV1, Array.AsReadOnly(stems), completed);
    }

    /// <summary>
    /// Exact chronology. Every rule in <see cref="Restore"/> can still hold for a lifecycle the engine never produces (a storm log
    /// that "decayed into the forest floor" in year 2 instead of year 50, a moved fall year, a remaining volume off its yearly
    /// trajectory), so the saved lifecycle must also equal, bit for bit, the Part 1 engine's own replay of this woodland's death
    /// records with its seed up to the saved year (<see cref="DeadwoodLifecycleRules.Replay"/>). Stems never interact, so a
    /// salvaged stem is simply left out, and a storm log can only have been salvaged in a year before it broke down.
    /// </summary>
    private static void RequireEngineChronology(IReadOnlyList<DeadwoodActiveEntry> active,
        IReadOnlyList<DeadwoodLifecycleCompletion> completed, MultiAreaRoot live, int year)
    {
        IReadOnlyList<DeadwoodStem> replayActive;
        IReadOnlyList<DeadwoodLifecycleCompletion> replayCompleted;
        try
        {
            (replayActive, replayCompleted) = DeadwoodLifecycleRules.Replay(DeadwoodModelVersion.SnagDecayV1, live.Stage4!.Deadwood,
                DeadwoodLifecycleRules.EngineSeed(live), year);
        }
        catch (ArgumentException ex)
        {
            throw Invalid("the woodland's deadwood records cannot be replayed by the engine: " + ex.Message);
        }
        catch (P1Refusal r) when (!string.Equals(r.Code, "SaveInconsistent", StringComparison.Ordinal))
        {
            throw Invalid("the woodland's deadwood records cannot be replayed by the engine: " + r.Message);
        }
        var activeById = replayActive.ToDictionary(stem => stem.DeadwoodId, StringComparer.Ordinal);
        var completedById = replayCompleted.ToDictionary(done => done.DeadwoodId, StringComparer.Ordinal);
        foreach (var e in active)
        {
            if (completedById.TryGetValue(e.DeadwoodId, out var gone))
                throw Invalid("active stem " + e.DeadwoodId + " had already decayed into the forest floor in year " +
                    gone.CompletionYear.ToString(CultureInfo.InvariantCulture) + " in the engine's replay of this woodland");
            Rule(activeById.TryGetValue(e.DeadwoodId, out var stem) && SameEntry(e, EntryOf(stem)),
                "active stem " + e.DeadwoodId + " does not have the remaining volume, stage, posture and fall year of the engine's " +
                "replay of this woodland in year " + year.ToString(CultureInfo.InvariantCulture));
        }
        foreach (var c in completed)
        {
            Rule(completedById.TryGetValue(c.DeadwoodId, out var done),
                "decayed stem " + c.DeadwoodId + " is still decaying in year " + year.ToString(CultureInfo.InvariantCulture) +
                " in the engine's replay of this woodland");
            Rule(SameCompletion(c, done!),
                "decayed stem " + c.DeadwoodId + " broke down in year " + c.CompletionYear.ToString(CultureInfo.InvariantCulture) +
                ", but in the engine's replay of this woodland it breaks down in year " + done!.CompletionYear.ToString(CultureInfo.InvariantCulture) +
                " with its own posture, fall year and returned volume");
        }
        foreach (var (salvageYear, deadwoodId, _) in WindthrowWork.RecordedExtractions(live))
            Rule(!completedById.TryGetValue(deadwoodId, out var broke) || broke.CompletionYear > salvageYear,
                "storm log " + deadwoodId + " was salvaged in year " + salvageYear.ToString(CultureInfo.InvariantCulture) +
                " after it had decayed into the forest floor in the engine's replay of this woodland");
    }

    // Saved and replayed records agree exactly, with every double compared by its IEEE-754 bits.
    private static bool SameEntry(DeadwoodActiveEntry saved, DeadwoodActiveEntry replayed) =>
        saved == replayed && BitConverter.DoubleToUInt64Bits(saved.RemainingVolumeM3) == BitConverter.DoubleToUInt64Bits(replayed.RemainingVolumeM3);

    private static bool SameCompletion(DeadwoodLifecycleCompletion saved, DeadwoodLifecycleCompletion replayed) =>
        saved == replayed &&
        BitConverter.DoubleToUInt64Bits(saved.ReturnedToFloorVolumeM3) == BitConverter.DoubleToUInt64Bits(replayed.ReturnedToFloorVolumeM3);

    /// <summary>
    /// Re-checks a restored woodland's lifecycle against its final deadwood records (after every block, the live windthrow IDs
    /// and any genesis species defaults), so no later restore step can leave a stem that disagrees with its record.
    /// </summary>
    internal static void RequireConsistent(MultiAreaRoot root)
    {
        ArgumentNullException.ThrowIfNull(root);
        if (root.DeadwoodLifecycle is not { } state) return;
        _ = Restore(state.Active.Select(EntryOf).ToArray(), state.Completed, root);
    }

    // The saved identity of a lifecycle record must be exactly what its deadwood record gives.
    private static void RequireIdentity(string deadwoodId, string treeId, string areaId, string speciesId, DeadwoodEntryKind kind,
        int entryYear, FallenDeadwoodRecord record)
    {
        Rule(string.Equals(treeId, record.TreeId, StringComparison.Ordinal) && string.Equals(areaId, record.AreaId, StringComparison.Ordinal),
            "lifecycle record " + deadwoodId + " names its deadwood record's tree and area");
        Rule(string.Equals(speciesId, DeadwoodLifecycleRules.EngineSpeciesId(record.SpeciesId), StringComparison.Ordinal) &&
             DeadwoodHazard.IsSupportedSpecies(speciesId),
            "lifecycle record " + deadwoodId + " names its deadwood record's species");
        P1Refusal? cause = null;
        DeadwoodEntryKind expected = default;
        try { expected = DeadwoodLifecycleRules.EntryKindFor(record.Cause); }
        catch (P1Refusal r) { cause = r; }
        Rule(cause is null && kind == expected, "lifecycle record " + deadwoodId + " enters as its death cause requires");
        Rule(entryYear == DeadwoodLifecycleRules.EntryYearFor(record), "lifecycle record " + deadwoodId + " enters in its death year");
    }

    // ------------------------------------------------------------------------------------------------ canonical text

    private static DeadwoodActiveEntry EntryOf(DeadwoodStem s) => new(s.DeadwoodId, s.TreeId, s.AreaId, s.SpeciesId, s.EntryKind,
        s.EntryYear, s.Posture, s.DecayStage, s.RemainingVolumeM3, s.FallYear);

    private static string Encode(DeadwoodModelVersion model, IReadOnlyList<DeadwoodActiveEntry> active,
        IReadOnlyList<DeadwoodLifecycleCompletion> completed)
    {
        var w = new CanonicalWriter().BeginObject().Str("model", model.ToString()).BeginArray("active");
        foreach (var e in active)
        {
            w.BeginObject().Str("deadwoodId", e.DeadwoodId).Str("treeId", e.TreeId).Str("areaId", e.AreaId).Str("speciesId", e.SpeciesId)
                .Str("entryKind", e.EntryKind.ToString()).Int("entryYear", e.EntryYear).Str("posture", e.Posture.ToString())
                .Str("decayStage", e.DecayStage.ToString());
            F64(w, "remainingVolumeM3", e.RemainingVolumeM3).IntOrNull("fallYear", e.FallYear).EndObject();
        }
        w.EndArray().BeginArray("completed");
        foreach (var c in completed)
        {
            w.BeginObject().Str("deadwoodId", c.DeadwoodId).Str("treeId", c.TreeId).Str("areaId", c.AreaId).Str("speciesId", c.SpeciesId)
                .Str("entryKind", c.EntryKind.ToString()).Int("entryYear", c.EntryYear).Str("posture", c.Posture.ToString())
                .IntOrNull("fallYear", c.FallYear).Int("completionYear", c.CompletionYear);
            F64(w, "returnedToFloorVolumeM3", c.ReturnedToFloorVolumeM3).EndObject();
        }
        return w.EndArray().EndObject().ToString();
    }

    private static DeadwoodActiveEntry ReadActive(JNode node)
    {
        var m = J.Keys(node, "standingDeadwood.active[]", ActiveKeys);
        return new DeadwoodActiveEntry(Text(m, "deadwoodId"), Text(m, "treeId"), Text(m, "areaId"), Text(m, "speciesId"),
            EnumValue<DeadwoodEntryKind>(m, "entryKind"), Int(m, "entryYear"), EnumValue<DeadwoodPosture>(m, "posture"),
            EnumValue<DeadwoodDecayStage>(m, "decayStage"), F64(m, "remainingVolumeM3"), IntOrNull(m, "fallYear"));
    }

    private static DeadwoodLifecycleCompletion ReadCompleted(JNode node)
    {
        var m = J.Keys(node, "standingDeadwood.completed[]", CompletedKeys);
        return new DeadwoodLifecycleCompletion(Text(m, "deadwoodId"), Text(m, "treeId"), Text(m, "areaId"), Text(m, "speciesId"),
            EnumValue<DeadwoodEntryKind>(m, "entryKind"), Int(m, "entryYear"), EnumValue<DeadwoodPosture>(m, "posture"),
            IntOrNull(m, "fallYear"), Int(m, "completionYear"), F64(m, "returnedToFloorVolumeM3"));
    }

    // Writes one double as its exact IEEE-754 bit pattern, in the same tagged form as the frozen v2 payload.
    private static CanonicalWriter F64(CanonicalWriter w, string key, double value) =>
        w.BeginObject(key).Str("k", "f64").Str("b", BitConverter.DoubleToUInt64Bits(value).ToString("x16", CultureInfo.InvariantCulture))
            .EndObject();

    private static double F64(Dictionary<string, JNode> m, string key)
    {
        var tag = J.Keys(m[key], key, "k", "b");
        if (!string.Equals(J.Str(tag["k"], key + ".k"), "f64", StringComparison.Ordinal))
            throw new P1Refusal("FloatKindInvalid", key + ".k must be \"f64\"");
        string hex = J.Str(tag["b"], key + ".b");
        if (hex.Length != 16 || !hex.All(c => c is >= '0' and <= '9' or >= 'a' and <= 'f'))
            throw new P1Refusal("FloatBitsInvalid", key + " must be exactly 16 lowercase hex digits");
        double value = BitConverter.UInt64BitsToDouble(ulong.Parse(hex, NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture));
        if (!double.IsFinite(value)) throw new P1Refusal("FloatNotFinite", key + ": NaN and infinity are not allowed");
        return value;
    }

    private static string Text(Dictionary<string, JNode> m, string key)
    {
        string value = J.Str(m[key], key);
        if (string.IsNullOrWhiteSpace(value)) throw Invalid(key + " must not be empty");
        return value;
    }

    private static int Int(Dictionary<string, JNode> m, string key) =>
        J.Int(m[key], key) is >= int.MinValue and <= int.MaxValue and var n ? (int)n : throw Invalid(key + " is outside the Int32 range.");

    private static int? IntOrNull(Dictionary<string, JNode> m, string key) => m[key] is JNull ? null : Int(m, key);

    private static T EnumValue<T>(Dictionary<string, JNode> m, string key) where T : struct, Enum
    {
        string text = J.Str(m[key], key);
        return Enum.TryParse<T>(text, ignoreCase: false, out var value) && Enum.IsDefined(value) &&
               string.Equals(value.ToString(), text, StringComparison.Ordinal)
            ? value
            : throw Invalid("Invalid " + key + ".");
    }

    private static void Rule(bool ok, string message)
    {
        if (!ok) throw Invalid(message);
    }

    private static P1Refusal Invalid(string message) => new("SaveInconsistent", message);
}
