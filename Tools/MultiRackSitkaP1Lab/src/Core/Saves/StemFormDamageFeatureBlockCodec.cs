using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;

namespace SitkaP1.Core.Saves;

/// <summary>
/// The stem-form damage state that is not the default: browsed juveniles and recruits (in their live list order) and the
/// adults that inherited a browse fork (ordinal tree ID order).
/// </summary>
internal sealed record StemFormDamageSaveParts(
    IReadOnlyList<(string Id, JuvenileBrowseHistory History)> Juveniles,
    IReadOnlyList<(string Id, JuvenileBrowseHistory History)> ScotsPineRecruits,
    IReadOnlyList<(string Id, JuvenileBrowseHistory History)> BirchAlderRecruits,
    IReadOnlyList<(string TreeId, float ForkHeightM)> ForkedTrees)
{
    public bool IsEmpty => Juveniles.Count == 0 && ScotsPineRecruits.Count == 0 && BirchAlderRecruits.Count == 0 && ForkedTrees.Count == 0;
}

/// <summary>
/// Save v3 feature-block codec for <c>blocks.stemFormDamage</c> (deer stem-form damage, additive). Fail-closed canonical
/// JSON with exact keys, a version gate and an inner <c>contentHash</c> (SHA-256 of the block body without that field).
/// The block is written only when the woodland has some browse history or browse fork, so an undamaged save is byte-identical
/// to one written before this feature. An absent block means "never browsed, no forks": older Version 3 saves load with
/// those defaults. Version 2 saves are untouched (the frozen v2 payload cannot carry this state).
/// </summary>
internal sealed class StemFormDamageFeatureBlockCodec : IFeatureBlockCodec
{
    private static readonly string[] TopKeys = { "juveniles", "scotsPineRecruits", "birchAlderRecruits", "forkedTrees", "contentHash" };
    private static readonly string[] HistoryKeys =
        { "id", "yearsBrowsed", "consecutiveBrowseYears", "lastBrowseYear", "formDamage", "formDamageHeightM" };
    private static readonly string[] ForkKeys = { "treeId", "forkHeightM" };

    public string BlockKey => SaveV3Format.StemFormDamageBlockKey;

    public int CurrentBlockVersion => 1;

    public bool CanRead(int blockVersion) => blockVersion == CurrentBlockVersion;

    /// <summary>True when the root holds any stem-form damage state worth saving (the block is written only then).</summary>
    internal static bool HasState(MultiAreaRoot root) => !Extract(root).IsEmpty;

    public string Encode(MultiAreaRoot root)
    {
        ArgumentNullException.ThrowIfNull(root);
        return WithHash(EncodeBody(Extract(root)));
    }

    public MultiAreaRoot Decode(string canonicalBlockJson, int blockVersion, MultiAreaRoot restoredSoFar)
    {
        ArgumentNullException.ThrowIfNull(canonicalBlockJson);
        ArgumentNullException.ThrowIfNull(restoredSoFar);
        return Apply(restoredSoFar, DecodeParts(canonicalBlockJson, blockVersion));
    }

    /// <summary>The non-default stem-form damage state of a root.</summary>
    internal static StemFormDamageSaveParts Extract(MultiAreaRoot root)
    {
        static IReadOnlyList<(string, JuvenileBrowseHistory)> Browsed<T>(IEnumerable<T>? items, Func<T, string> id,
            Func<T, JuvenileBrowseHistory> history) =>
            Array.AsReadOnly((items ?? Enumerable.Empty<T>()).Where(item => !history(item).IsUnbrowsed)
                .Select(item => (id(item), history(item))).ToArray());
        var forks = root.Phase2?.BrowseForkedTrees ?? new Dictionary<string, float>();
        return new StemFormDamageSaveParts(
            Browsed(root.Phase2?.Juveniles, j => j.JuvenileId, j => j.BrowseHistory),
            Browsed(root.ScotsPine?.Recruits, r => r.RecruitId, r => r.BrowseHistory),
            Browsed(root.BirchAlder?.Recruits, r => r.RecruitId, r => r.BrowseHistory),
            Array.AsReadOnly(forks.OrderBy(pair => pair.Key, StringComparer.Ordinal).Select(pair => (pair.Key, pair.Value)).ToArray()));
    }

    /// <summary>
    /// Puts the saved histories and forks back onto a restored root, refusing anything inconsistent: every named juvenile,
    /// recruit and tree must exist, entries must be in their canonical order, and every fork must match the promoted juvenile
    /// or recruit it came from (and every promoted forked juvenile or recruit must have its fork).
    /// </summary>
    internal static MultiAreaRoot Apply(MultiAreaRoot restored, StemFormDamageSaveParts parts)
    {
        var phase2 = restored.Phase2;
        if (phase2 is null)
        {
            Rule(parts.IsEmpty, "browse history needs a Phase 2 save");
            return restored;
        }

        var juveniles = phase2.Juveniles.ToArray();
        var juvenileIndex = IndexOf(juveniles.Select(j => j.JuvenileId));
        foreach (var (index, history) in Place(parts.Juveniles, juvenileIndex, "juvenile"))
            juveniles[index] = juveniles[index] with { BrowseHistory = history };

        var scotsPine = restored.ScotsPine;
        if (parts.ScotsPineRecruits.Count > 0)
        {
            Rule(scotsPine is not null, "Scots pine recruit histories need Scots pine state");
            var recruits = scotsPine!.Recruits.ToArray();
            foreach (var (index, history) in Place(parts.ScotsPineRecruits, IndexOf(recruits.Select(r => r.RecruitId)), "Scots pine recruit"))
                recruits[index] = recruits[index] with { BrowseHistory = history };
            scotsPine = scotsPine with { Recruits = Array.AsReadOnly(recruits) };
        }

        var birchAlder = restored.BirchAlder;
        if (parts.BirchAlderRecruits.Count > 0)
        {
            Rule(birchAlder is not null, "Downy birch / Common alder recruit histories need native broadleaf state");
            var recruits = birchAlder!.Recruits.ToArray();
            foreach (var (index, history) in Place(parts.BirchAlderRecruits, IndexOf(recruits.Select(r => r.RecruitId)), "native recruit"))
                recruits[index] = recruits[index] with { BrowseHistory = history };
            birchAlder = birchAlder with { Recruits = Array.AsReadOnly(recruits) };
        }

        // Every fork belongs to exactly one promoted juvenile or recruit whose own history embeds it at the same height.
        var promotedForks = new Dictionary<string, float>(StringComparer.Ordinal);
        void AddSource(string? promotedTreeId, JuvenileBrowseHistory history)
        {
            if (promotedTreeId is not null && history.HasPersistentFork && history.FormDamageHeightM is float height)
                promotedForks[promotedTreeId] = height;
        }
        foreach (var j in juveniles) AddSource(j.PromotedTreeId, j.BrowseHistory);
        foreach (var r in scotsPine?.Recruits ?? Array.Empty<ScotsPineRecruit>()) AddSource(r.PromotedTreeId, r.BrowseHistory);
        foreach (var r in birchAlder?.Recruits ?? Array.Empty<BirchAlderRecruit>()) AddSource(r.PromotedTreeId, r.BrowseHistory);
        var forks = new Dictionary<string, float>(StringComparer.Ordinal);
        for (int i = 0; i < parts.ForkedTrees.Count; i++)
        {
            var (treeId, height) = parts.ForkedTrees[i];
            if (i > 0 && string.CompareOrdinal(parts.ForkedTrees[i - 1].TreeId, treeId) >= 0)
                throw new P1Refusal("SaveNotCanonical", "stemFormDamage.forkedTrees must be unique and ordinal-sorted");
            Rule(promotedForks.TryGetValue(treeId, out var sourceHeight) && F32.Bits(sourceHeight) == F32.Bits(height),
                "a forked tree matches the promoted juvenile or recruit it came from");
            forks[treeId] = height;
        }
        Rule(forks.Count == promotedForks.Count, "every promoted juvenile or recruit with a persistent fork passes it to its tree");

        return restored with
        {
            Phase2 = phase2 with
            {
                Juveniles = Array.AsReadOnly(juveniles),
                BrowseForkedTrees = forks.Count == 0 ? phase2.BrowseForkedTrees : forks,
            },
            ScotsPine = scotsPine,
            BirchAlder = birchAlder,
        };
    }

    internal StemFormDamageSaveParts DecodeParts(string canonicalBlockJson, int blockVersion)
    {
        if (!CanRead(blockVersion))
            throw new P1Refusal("SaveBlockVersionUnsupported", $"stemFormDamage block version {blockVersion} is not supported by this build");
        var node = StrictJson.Parse(Encoding.UTF8.GetBytes(canonicalBlockJson));
        var map = J.Keys(node, "blocks.stemFormDamage.data", TopKeys);
        string storedHash = J.Str(map["contentHash"], "blocks.stemFormDamage.data.contentHash");
        if (storedHash.Length != 64 || storedHash.Any(c => c is not ((>= '0' and <= '9') or (>= 'a' and <= 'f'))))
            throw new P1Refusal("SaveStemFormDamageHashInvalid", "blocks.stemFormDamage.data.contentHash must be 64 lowercase hex digits");

        var parts = new StemFormDamageSaveParts(
            Histories(map["juveniles"], "juveniles"),
            Histories(map["scotsPineRecruits"], "scotsPineRecruits"),
            Histories(map["birchAlderRecruits"], "birchAlderRecruits"),
            Array.AsReadOnly(J.Arr(map["forkedTrees"], "stemFormDamage.forkedTrees").Items.Select(item =>
            {
                var m = J.Keys(item, "stemFormDamage.forkedTrees[]", ForkKeys);
                float height = F32.FromBits(J.F32Bits(m["forkHeightM"], "stemFormDamage.forkHeightM"));
                Rule(float.IsFinite(height) && height >= 0f, "a fork height is finite and not negative");
                return (J.Str(m["treeId"], "stemFormDamage.treeId"), height);
            }).ToArray()));

        string body = EncodeBody(parts);
        if (!string.Equals(Sha256Hex(body), storedHash, StringComparison.Ordinal))
            throw new P1Refusal("SaveStemFormDamageHashMismatch", "blocks.stemFormDamage.data.contentHash does not match the block content");
        if (!string.Equals(WithHash(body), canonicalBlockJson, StringComparison.Ordinal))
            throw new P1Refusal("SaveNotCanonical", "blocks.stemFormDamage.data is not in canonical form");
        return parts;
    }

    // ------------------------------------------------------------------------------------------------ encoding

    private static string EncodeBody(StemFormDamageSaveParts parts)
    {
        var w = new CanonicalWriter().BeginObject();
        WriteHistories(w, "juveniles", parts.Juveniles);
        WriteHistories(w, "scotsPineRecruits", parts.ScotsPineRecruits);
        WriteHistories(w, "birchAlderRecruits", parts.BirchAlderRecruits);
        w.BeginArray("forkedTrees");
        foreach (var (treeId, height) in parts.ForkedTrees)
            w.BeginObject().Str("treeId", treeId).F32("forkHeightM", F32.Bits(height)).EndObject();
        w.EndArray().EndObject();
        return w.ToString();
    }

    private static void WriteHistories(CanonicalWriter w, string key, IReadOnlyList<(string Id, JuvenileBrowseHistory History)> items)
    {
        w.BeginArray(key);
        foreach (var (id, h) in items)
        {
            w.BeginObject().Str("id", id).Int("yearsBrowsed", h.YearsBrowsed).Int("consecutiveBrowseYears", h.ConsecutiveBrowseYears)
                .IntOrNull("lastBrowseYear", h.LastBrowseYear).Str("formDamage", DamageWire(h.FormDamage));
            if (h.FormDamageHeightM is float height) w.F32("formDamageHeightM", F32.Bits(height));
            else w.StrOrNull("formDamageHeightM", null);
            w.EndObject();
        }
        w.EndArray();
    }

    private static string WithHash(string body) => body[..^1] + ",\"contentHash\":\"" + Sha256Hex(body) + "\"}";

    private static string Sha256Hex(string text) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();

    // ------------------------------------------------------------------------------------------------ decoding

    private static IReadOnlyList<(string, JuvenileBrowseHistory)> Histories(JNode node, string what) =>
        Array.AsReadOnly(J.Arr(node, "stemFormDamage." + what).Items.Select(item =>
        {
            var m = J.Keys(item, "stemFormDamage." + what + "[]", HistoryKeys);
            string id = J.Str(m["id"], "stemFormDamage.id");
            int years = I32(m["yearsBrowsed"], "yearsBrowsed");
            int consecutive = I32(m["consecutiveBrowseYears"], "consecutiveBrowseYears");
            long? last = J.IntOrNull(m["lastBrowseYear"], "stemFormDamage.lastBrowseYear");
            var damage = ParseDamage(J.Str(m["formDamage"], "stemFormDamage.formDamage"));
            float? height = m["formDamageHeightM"] is JNull ? null
                : F32.FromBits(J.F32Bits(m["formDamageHeightM"], "stemFormDamage.formDamageHeightM"));
            var history = new JuvenileBrowseHistory(years, consecutive, last is null ? null : I32(last.Value, "lastBrowseYear"), damage, height);
            RequireValid(history);
            return (id, history);
        }).ToArray());

    /// <summary>Only a history the yearly rule can produce is accepted; the default history is never written.</summary>
    private static void RequireValid(JuvenileBrowseHistory h)
    {
        Rule(!h.IsUnbrowsed, "a saved history is not the default");
        Rule(h.YearsBrowsed >= 1 && h.ConsecutiveBrowseYears >= 0 && h.ConsecutiveBrowseYears <= h.YearsBrowsed && h.LastBrowseYear is not null,
            "a browsed history counts at least one browsed year and its latest year");
        if (h.FormDamage == StemFormDamage.PersistentFork)
            Rule(h.FormDamageHeightM is float height && float.IsFinite(height) && height >= 0f &&
                h.YearsBrowsed >= BrowseFormDamageRules.ForkConsecutiveBrowseYears, "a persistent fork has its embedded height");
        else
            Rule(h.FormDamageHeightM is null && h.YearsBrowsed < BrowseFormDamageRules.ForkTotalBrowseYears &&
                h.ConsecutiveBrowseYears < BrowseFormDamageRules.ForkConsecutiveBrowseYears, "only a persistent fork has a fork height");
    }

    /// <summary>Each saved entry names a distinct record, in that record list's order; returns the list positions.</summary>
    private static IEnumerable<(int Index, JuvenileBrowseHistory History)> Place(IReadOnlyList<(string Id, JuvenileBrowseHistory History)> entries,
        IReadOnlyDictionary<string, int> index, string what)
    {
        int previous = -1;
        var placed = new List<(int, JuvenileBrowseHistory)>(entries.Count);
        foreach (var (id, history) in entries)
        {
            Rule(index.TryGetValue(id, out int at), "every saved " + what + " history names a known " + what);
            if (at <= previous) throw new P1Refusal("SaveNotCanonical", "stemFormDamage " + what + " entries must follow the live list order once each");
            previous = at;
            placed.Add((at, history));
        }
        return placed;
    }

    private static IReadOnlyDictionary<string, int> IndexOf(IEnumerable<string> ids)
    {
        var index = new Dictionary<string, int>(StringComparer.Ordinal);
        int i = 0;
        foreach (var id in ids) index[id] = i++;
        return index;
    }

    private static string DamageWire(StemFormDamage damage) => damage switch
    {
        StemFormDamage.None => "None",
        StemFormDamage.MinorRecoverable => "MinorRecoverable",
        StemFormDamage.PersistentFork => "PersistentFork",
        _ => throw new P1Refusal("SaveInconsistent", "stemFormDamage block: unknown form damage"),
    };

    private static StemFormDamage ParseDamage(string wire) => wire switch
    {
        "None" => StemFormDamage.None,
        "MinorRecoverable" => StemFormDamage.MinorRecoverable,
        "PersistentFork" => StemFormDamage.PersistentFork,
        _ => throw new P1Refusal("SchemaInvalid", "stemFormDamage.formDamage must be None, MinorRecoverable or PersistentFork"),
    };

    private static int I32(JNode n, string what) => I32(J.Int(n, "stemFormDamage." + what), what);

    private static int I32(long v, string what)
    {
        if (v is < int.MinValue or > int.MaxValue) throw new P1Refusal("NumberOutOfRange", "stemFormDamage." + what + " is outside the 32-bit range");
        return (int)v;
    }

    private static void Rule(bool ok, string what)
    {
        if (!ok) throw new P1Refusal("SaveInconsistent", "stemFormDamage block: " + what);
    }
}
