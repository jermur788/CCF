using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;

namespace SitkaP1.Core.Saves;

/// <summary>
/// Everything about Downy birch, Common alder and the wet-valley site that the frozen Save v2 payload cannot name (its
/// validator only knows Sitka, Sessile Oak and Beech). Each list item keeps its exact position in the live list so a load
/// rebuilds the same order.
/// </summary>
internal sealed record BirchAlderSaveParts(
    SiteMoistureSetting? LegacySite,
    IReadOnlyList<string> BirchTreeIds,
    IReadOnlyList<string> AlderTreeIds,
    IReadOnlyList<string> NativeDeadwoodIds,
    IReadOnlyList<(int Index, PlantedJuvenile Item)> Juveniles,
    IReadOnlyList<(int Index, BrowseShelter Item)> Shelters,
    IReadOnlyList<(int Index, Phase2WorkRecord Item)> WorkLog,
    IReadOnlyList<(int Index, MultiAreaPlantOrder Item)> PendingOrders,
    IReadOnlyList<(int Index, MultiAreaPlantOrder Item)> ApprovedOrders,
    IReadOnlyList<BirchAlderRecruit> Recruits,
    int NextRecruitNumber,
    IReadOnlyList<BirchAlderYearAccount> Accounts);

/// <summary>
/// The v2 projection of a native broadleaf root and its inverse. The projection removes every Downy birch / Common alder item
/// from the Phase 2 lists and the species map, and names their deadwood as Sitka, so the inner v2 header + payload pass the
/// frozen v2 validator unchanged (src/Core/Phase1/** stays byte-identical). <see cref="Extract"/> returns exactly what was removed.
/// </summary>
internal static class BirchAlderSaveProjection
{
    internal static bool IsNativeShelter(BrowseShelter shelter, ISet<string> nativeJuveniles) => nativeJuveniles.Contains(shelter.JuvenileId);

    internal static bool IsNativeOrder(MultiAreaPlantingOrder order) =>
        order is MultiAreaPlantOrder plant && BirchAlderLive.IsBirchAlder(plant.SpeciesId);

    /// <summary>The root as the frozen v2 payload sees it (identity when the root has no native broadleaf state).</summary>
    internal static MultiAreaRoot ForV2(MultiAreaRoot root)
    {
        if (root.BirchAlder is null) return root;
        var phase2 = root.Phase2;
        var stage4 = root.Stage4;
        if (phase2 is not null)
        {
            var nativeJuveniles = phase2.Juveniles.Where(j => BirchAlderLive.IsBirchAlder(j.SpeciesId)).Select(j => j.JuvenileId)
                .ToHashSet(StringComparer.Ordinal);
            phase2 = phase2 with
            {
                TreeSpecies = phase2.TreeSpecies.Where(kv => !BirchAlderLive.IsBirchAlder(kv.Value))
                    .ToDictionary(kv => kv.Key, kv => kv.Value, StringComparer.Ordinal),
                Juveniles = Array.AsReadOnly(phase2.Juveniles.Where(j => !BirchAlderLive.IsBirchAlder(j.SpeciesId)).ToArray()),
                Shelters = Array.AsReadOnly(phase2.Shelters.Where(s => !IsNativeShelter(s, nativeJuveniles)).ToArray()),
                WorkLog = Array.AsReadOnly(phase2.WorkLog.Where(r => !BirchAlderLive.IsBirchAlder(r.SpeciesId)).ToArray()),
                PendingOrders = Array.AsReadOnly(phase2.PendingOrders.Where(o => !IsNativeOrder(o)).ToArray()),
                ApprovedOrders = Array.AsReadOnly(phase2.ApprovedOrders.Where(o => !IsNativeOrder(o)).ToArray()),
            };
        }
        if (stage4 is not null)
            stage4 = stage4 with
            {
                Deadwood = Array.AsReadOnly(stage4.Deadwood.Select(d => BirchAlderLive.IsBirchAlder(d.SpeciesId)
                    ? d with { SpeciesId = Phase2Species.SitkaId } : d).ToArray()),
            };
        // An approval left with no orders by the projection is refused by the frozen v2 validator. A loaded approval is never
        // restored anyway (load policy A), so the v2 view drops the empty marker; the orders travel in the birchAlder block.
        var approved = root.Approved;
        if (approved is not null && approved.Orders.Count == 0 && (root.Stage4?.ApprovedPrunes.Count ?? 0) == 0 &&
            (root.Stage5?.ApprovedClears.Count ?? 0) == 0 && (phase2?.ApprovedOrders.Count ?? 0) == 0)
            approved = null;
        return root with { Phase2 = phase2, Stage4 = stage4, Approved = approved, BirchAlder = null };
    }

    /// <summary>
    /// How many approved native broadleaf Plant orders a verified <c>birchAlder</c> block brings back as Pending drafts (0
    /// without the block). They never appear in the inner v2 saved approval, so a load adds this to that approval's draft count.
    /// </summary>
    internal static int RestoredApprovedPlantCount(IReadOnlyDictionary<string, SaveV3Block> blocks) =>
        blocks.TryGetValue(SaveV3Format.BirchAlderBlockKey, out var block)
            ? new BirchAlderFeatureBlockCodec().DecodeParts(block.CanonicalDataJson, block.BlockVersion).ApprovedOrders.Count
            : 0;

    /// <summary>The native broadleaf parts the projection removed, with their live positions.</summary>
    internal static BirchAlderSaveParts Extract(MultiAreaRoot root)
    {
        var state = root.BirchAlder ?? throw new P1Refusal("SaveRequiredBlockMissing", "cannot encode birchAlder block: root has no native broadleaf state");
        var phase2 = root.Phase2 ?? throw new P1Refusal("SaveInconsistent", "a native broadleaf woodland needs Phase 2 state");
        var nativeJuveniles = phase2.Juveniles.Where(j => BirchAlderLive.IsBirchAlder(j.SpeciesId)).Select(j => j.JuvenileId)
            .ToHashSet(StringComparer.Ordinal);
        static IReadOnlyList<(int, T)> Indexed<T>(IReadOnlyList<T> list, Func<T, bool> keep) =>
            Array.AsReadOnly(list.Select((item, i) => (i, item)).Where(pair => keep(pair.item)).ToArray());
        return new BirchAlderSaveParts(
            null,
            Array.AsReadOnly(phase2.TreeSpecies.Where(kv => BirchAlderLive.IsBirch(kv.Value)).Select(kv => kv.Key)
                .Order(StringComparer.Ordinal).ToArray()),
            Array.AsReadOnly(phase2.TreeSpecies.Where(kv => BirchAlderLive.IsAlder(kv.Value)).Select(kv => kv.Key)
                .Order(StringComparer.Ordinal).ToArray()),
            Array.AsReadOnly((root.Stage4?.Deadwood ?? Array.Empty<FallenDeadwoodRecord>())
                .Select((record, index) => (record, index)).Where(pair => BirchAlderLive.IsBirchAlder(pair.record.SpeciesId))
                .Select(pair => root.JayWindstorms is null ? pair.record.DeadwoodId : FallenDeadwoodRecord.IdFor(pair.index + 1)).ToArray()),
            Indexed(phase2.Juveniles, j => BirchAlderLive.IsBirchAlder(j.SpeciesId)),
            Indexed(phase2.Shelters, s => IsNativeShelter(s, nativeJuveniles)),
            Indexed(phase2.WorkLog, r => BirchAlderLive.IsBirchAlder(r.SpeciesId)),
            Array.AsReadOnly(phase2.PendingOrders.Select((o, i) => (i, o)).Where(p => IsNativeOrder(p.o))
                .Select(p => (p.i, (MultiAreaPlantOrder)p.o)).ToArray()),
            Array.AsReadOnly(phase2.ApprovedOrders.Select((o, i) => (i, o)).Where(p => IsNativeOrder(p.o))
                .Select(p => (p.i, (MultiAreaPlantOrder)p.o)).ToArray()),
            state.Recruits,
            state.NextRecruitNumber,
            state.Accounts);
    }

    /// <summary>
    /// Rebuilds the live root from a restored v2 root and the decoded parts, refusing anything inconsistent. Saved approved
    /// native broadleaf orders come back as Pending draft orders (owner load policy A: an approval is never restored).
    /// </summary>
    internal static MultiAreaRoot Apply(MultiAreaRoot restored, BirchAlderSaveParts parts)
    {
        var phase2 = restored.Phase2 ?? throw new P1Refusal("SaveInconsistent", "the birchAlder block needs a Phase 2 save");
        if (restored.BirchAlder is not null) throw new P1Refusal("SaveInconsistent", "the birchAlder block was applied twice");
        var treeArea = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var area in restored.Areas)
            foreach (var tree in area.State.Trees)
                treeArea[tree.TreeId] = area.AreaId;
        var areaIds = restored.Areas.Select(a => a.AreaId).ToHashSet(StringComparer.Ordinal);

        // Species map: every named tree is known and the v2 payload left it as Sitka.
        var species = new Dictionary<string, string>(phase2.TreeSpecies, StringComparer.Ordinal);
        RequireSortedUnique(parts.BirchTreeIds, "birchTreeIds");
        RequireSortedUnique(parts.AlderTreeIds, "alderTreeIds");
        if (parts.BirchTreeIds.Intersect(parts.AlderTreeIds, StringComparer.Ordinal).Any())
            throw new P1Refusal("SaveInconsistent", "birchAlder block: a tree cannot be both Downy birch and Common alder");
        foreach (var id in parts.BirchTreeIds)
        {
            Rule(treeArea.ContainsKey(id) && !species.ContainsKey(id), "a Downy birch names a known tree with no other species");
            species[id] = BirchAlderLive.BirchSpeciesId;
        }
        foreach (var id in parts.AlderTreeIds)
        {
            Rule(treeArea.ContainsKey(id) && !species.ContainsKey(id), "a Common alder names a known tree with no other species");
            species[id] = BirchAlderLive.AlderSpeciesId;
        }

        // Deadwood: each named record exists in the payload as Sitka and belongs to a native broadleaf tree.
        var stage4 = restored.Stage4;
        if (parts.NativeDeadwoodIds.Count > 0)
        {
            Rule(stage4 is not null, "native broadleaf deadwood needs Stage 4 state");
            var nativeDeadwood = new HashSet<string>(StringComparer.Ordinal);
            foreach (var id in parts.NativeDeadwoodIds) Rule(nativeDeadwood.Add(id), "native broadleaf deadwood IDs are unique");
            var records = stage4!.Deadwood.ToArray();
            int found = 0;
            for (int i = 0; i < records.Length; i++)
            {
                if (!nativeDeadwood.Contains(records[i].DeadwoodId)) continue;
                Rule(string.Equals(records[i].SpeciesId, Phase2Species.SitkaId, StringComparison.Ordinal) &&
                     species.TryGetValue(records[i].TreeId, out var sp) && BirchAlderLive.IsBirchAlder(sp),
                    "native broadleaf deadwood names a native broadleaf tree");
                records[i] = records[i] with { SpeciesId = species[records[i].TreeId] };
                found++;
            }
            Rule(found == nativeDeadwood.Count, "every native broadleaf deadwood ID names a deadwood record");
            stage4 = stage4 with { Deadwood = Array.AsReadOnly(records) };
        }

        // Planted juveniles, their shelters and work records, back in their live positions.
        var juveniles = MergeAt(phase2.Juveniles, parts.Juveniles, "juveniles");
        var juvenileIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var j in juveniles) Rule(juvenileIds.Add(j.JuvenileId), "planted juvenile IDs are unique");
        foreach (var (_, j) in parts.Juveniles)
        {
            Rule(BirchAlderLive.IsBirchAlder(j.SpeciesId) && areaIds.Contains(j.AreaId), "a native broadleaf juvenile belongs to a known area");
            Rule(ScotsPineSaveProjection.SequenceNumber(j.JuvenileId, "PJ") is int n && n < phase2.NextJuvenileNumber,
                "juvenile IDs are PJnnnn below the next juvenile number");
            Rule(j.PromotedTreeId is null || (species.TryGetValue(j.PromotedTreeId, out var sp) && string.Equals(sp, j.SpeciesId, StringComparison.Ordinal)),
                "a promoted native broadleaf juvenile names its own tree");
            Finite(j.XM, j.ZM, j.AgeYears, j.HeightM, j.LastBrowseProbability, j.LastVegetationLossProbability);
        }
        var nativeJuvenileIds = parts.Juveniles.Select(p => p.Item.JuvenileId).ToHashSet(StringComparer.Ordinal);
        var shelters = MergeAt(phase2.Shelters, parts.Shelters, "shelters");
        var shelterIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var s in shelters) Rule(shelterIds.Add(s.ShelterId), "shelter IDs are unique");
        foreach (var (_, s) in parts.Shelters)
        {
            Rule(nativeJuvenileIds.Contains(s.JuvenileId), "a native broadleaf shelter names a native broadleaf juvenile");
            Finite(s.XM, s.ZM);
        }
        var workLog = MergeAt(phase2.WorkLog, parts.WorkLog, "workLog");
        foreach (var (_, r) in parts.WorkLog)
        {
            Rule(r.Kind is "Plant" or "Shelter" && BirchAlderLive.IsBirchAlder(r.SpeciesId), "a native broadleaf work record is a Plant or Shelter");
            Rule(areaIds.Contains(r.AreaId) && restored.Executed.ContainsKey(r.ExecutionKey),
                "a native broadleaf work record names a known area and an executed key");
            Rule(ScotsPineSaveProjection.SequenceNumber(r.OrderId, "P2W") is int n && n < phase2.NextOrderNumber, "a native work record is numbered");
            Finite(r.XM, r.ZM);
        }
        var pending = MergeAt(phase2.PendingOrders, parts.PendingOrders.Select(p => (p.Index, (MultiAreaPlantingOrder)p.Item)).ToArray(),
            "pendingOrders").ToList();
        // Version 2 rebuilds the full approved list before load converts it to a draft. Keep the v1 draft order for old saves.
        var approved = parts.LegacySite is null
            ? MergeAt(phase2.ApprovedOrders, parts.ApprovedOrders.Select(p => (p.Index, (MultiAreaPlantingOrder)p.Item)).ToArray(),
                "approvedOrders")
            : phase2.ApprovedOrders;
        // A saved approval never comes back approved: approved orders re-enter as Pending drafts after the pending ones.
        if (parts.LegacySite is not null)
            pending.AddRange(parts.ApprovedOrders.OrderBy(p => p.Index).Select(p => (MultiAreaPlantingOrder)p.Item));
        var orderIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (var o in pending.Concat(approved)) Rule(orderIds.Add(o.OrderId), "planting order IDs are unique");
        foreach (var (_, o) in parts.PendingOrders.Concat(parts.ApprovedOrders))
        {
            Rule(BirchAlderLive.IsBirchAlder(o.SpeciesId) && areaIds.Contains(o.AreaId), "a native Plant order names a known area");
            Rule(ScotsPineSaveProjection.SequenceNumber(o.OrderId, "P2W") is int n && n < phase2.NextOrderNumber, "native order IDs are numbered");
            Finite(o.XM, o.ZM);
        }

        // Natural recruits and the annual accounts (Downy birch then Common alder in every list).
        var recruitIds = new HashSet<string>(StringComparer.Ordinal);
        Rule(parts.NextRecruitNumber >= 1, "the next recruit number starts at 1");
        foreach (var r in parts.Recruits)
        {
            Rule(recruitIds.Add(r.RecruitId) &&
                 ((BirchAlderLive.IsBirch(r.SpeciesId) && ScotsPineSaveProjection.SequenceNumber(r.RecruitId, "BR") is int b && b < parts.NextRecruitNumber) ||
                  (BirchAlderLive.IsAlder(r.SpeciesId) && ScotsPineSaveProjection.SequenceNumber(r.RecruitId, "AR") is int a && a < parts.NextRecruitNumber)),
                "recruit IDs are unique BRnnnn/ARnnnn below the next recruit number");
            Rule(areaIds.Contains(r.AreaId), "a recruit belongs to a known area");
            Rule(r.PromotedTreeId is null || (species.TryGetValue(r.PromotedTreeId, out var sp) && string.Equals(sp, r.SpeciesId, StringComparison.Ordinal)),
                "a promoted recruit names its own tree");
            Finite(r.XM, r.ZM, r.AgeYears, r.HeightM);
        }
        for (int i = 0; i < parts.Accounts.Count; i++)
        {
            var a = parts.Accounts[i];
            Rule(a.YearAfter == a.YearBefore + 1 && (i == 0 || a.YearBefore == parts.Accounts[i - 1].YearAfter) &&
                 a.YearAfter <= restored.EcologicalYear && a.YearBefore >= 0, "native broadleaf accounts are consecutive committed years");
            Rule(NonNegative(a), "native broadleaf account counts are non-negative");
        }
        Rule(parts.Accounts.Count == 0 || parts.Accounts[^1].YearAfter == restored.EcologicalYear,
            "the last native broadleaf account ends at the saved year");

        var state = new MultiAreaBirchAlderState(parts.Recruits, parts.NextRecruitNumber, parts.Accounts);
        return restored with
        {
            Stage4 = stage4,
            Phase2 = phase2 with
            {
                TreeSpecies = species,
                Juveniles = juveniles,
                Shelters = shelters,
                WorkLog = workLog,
                PendingOrders = pending.AsReadOnly(),
                ApprovedOrders = approved,
            },
            BirchAlder = state,
            SiteMoisture = parts.LegacySite ?? restored.SiteMoisture,
        };
    }

    /// <summary>
    /// Absent-block rule: a woodland whose regenerated recipe carries wet-valley genesis takes that genesis site and species;
    /// every other woodland stays neutral (no state at all). Never a refusal.
    /// </summary>
    internal static MultiAreaRoot ApplyGenesisDefaults(MultiAreaRoot restored, BirchAlderGenesis? genesis)
    {
        if (genesis is null || restored.Phase2 is null || restored.BirchAlder is not null || restored.ScotsPine is not null) return restored;
        var known = restored.Areas.SelectMany(a => a.State.Trees).Select(t => t.TreeId).ToHashSet(StringComparer.Ordinal);
        var species = new Dictionary<string, string>(restored.Phase2.TreeSpecies, StringComparer.Ordinal);
        foreach (var id in genesis.BirchTreeIds)
            if (known.Contains(id) && !species.ContainsKey(id)) species[id] = BirchAlderLive.BirchSpeciesId;
        foreach (var id in genesis.AlderTreeIds)
            if (known.Contains(id) && !species.ContainsKey(id)) species[id] = BirchAlderLive.AlderSpeciesId;
        var stage4 = restored.Stage4 is null ? null : restored.Stage4 with
        {
            Deadwood = Array.AsReadOnly(restored.Stage4.Deadwood.Select(d =>
                species.TryGetValue(d.TreeId, out var sp) && BirchAlderLive.IsBirchAlder(sp) ? d with { SpeciesId = sp } : d).ToArray()),
        };
        return restored with
        {
            Phase2 = restored.Phase2 with { TreeSpecies = species },
            Stage4 = stage4,
            BirchAlder = MultiAreaBirchAlderState.Create(),
        };
    }

    private static bool NonNegative(BirchAlderYearAccount a) =>
        a.BirchMatureSeedTrees >= 0 && a.AlderMatureSeedTrees >= 0 && a.BirchEligibleCells >= 0 && a.AlderEligibleCells >= 0 &&
        a.BirchRecruited >= 0 && a.AlderRecruited >= 0 && a.EstablishmentDeaths >= 0 && a.JuvenileDeaths >= 0 && a.Promoted >= 0 &&
        a.BirchAdultsGrowing >= 0 && a.BirchAdultsOutsideDomain >= 0 && a.AlderAdultsGrowing >= 0 && a.AlderAdultsOutsideDomain >= 0;

    private static IReadOnlyList<T> MergeAt<T>(IReadOnlyList<T> others, IReadOnlyList<(int Index, T Item)> placed, string what)
    {
        int total = others.Count + placed.Count;
        var result = new T[total];
        var filled = new bool[total];
        int previous = -1;
        foreach (var (index, item) in placed)
        {
            Rule(index > previous && index < total, "birchAlder." + what + " indices are strictly increasing and inside the list");
            previous = index;
            result[index] = item;
            filled[index] = true;
        }
        int next = 0;
        for (int i = 0; i < total; i++)
        {
            if (filled[i]) continue;
            result[i] = others[next++];
        }
        return Array.AsReadOnly(result);
    }

    private static void RequireSortedUnique(IReadOnlyList<string> ids, string what)
    {
        for (int i = 1; i < ids.Count; i++)
            if (string.CompareOrdinal(ids[i - 1], ids[i]) >= 0)
                throw new P1Refusal("SaveNotCanonical", "birchAlder." + what + " must be unique and ordinal-sorted");
    }

    private static void Finite(params float[] values)
    {
        foreach (float v in values) Rule(float.IsFinite(v), "native broadleaf save values are finite");
    }

    private static void Rule(bool ok, string what)
    {
        if (!ok) throw new P1Refusal("SaveInconsistent", "birchAlder block: " + what);
    }
}

/// <summary>
/// Save v3 feature-block codec for <c>blocks.birchAlder</c> (C-V3 envelope; SPEC-multi-2d-birch-alder-v1, T-07).
/// Fail-closed canonical JSON with exact keys, a version gate and an inner <c>contentHash</c> (SHA-256 of the block body
/// without that field, 64 lowercase hex). An absent block means the woodland has no native broadleaf / wet-valley state,
/// which is NeutralLegacy (old Version 2 and Version 3 saves load unchanged).
/// </summary>
internal sealed class BirchAlderFeatureBlockCodec : IFeatureBlockCodec
{
    private static readonly string[] TopKeys =
    {
        "birchTreeIds", "alderTreeIds", "nativeDeadwoodIds", "juveniles", "shelters", "workLog",
        "pendingOrders", "approvedOrders", "recruits", "nextRecruitNumber", "accounts", "contentHash",
    };

    private static readonly string[] LegacyTopKeys = new[] { "site" }.Concat(TopKeys).ToArray();
    private static readonly string[] JuvenileKeys =
    {
        "index", "juvenileId", "areaId", "speciesId", "xM", "zM", "plantingYear", "ageYears", "heightM", "alive", "promotedTreeId",
        "deathYear", "deathCause", "lastYearBrowsed", "lastBrowseProbability", "lastVegetationLossProbability", "lastAssessmentYear",
    };
    private static readonly string[] ShelterKeys = { "index", "shelterId", "juvenileId", "xM", "zM", "installedYear", "effectiveYears", "failedYear" };
    private static readonly string[] WorkKeys =
    {
        "index", "orderId", "kind", "areaId", "xM", "zM", "speciesId", "juvenileId", "shelterId", "patchId", "ecologicalYear",
        "workRevision", "executionKey", "planId",
    };
    private static readonly string[] OrderKeys = { "index", "orderId", "areaId", "speciesId", "xM", "zM" };
    private static readonly string[] RecruitKeys =
    {
        "recruitId", "speciesId", "areaId", "xM", "zM", "establishYear", "ageYears", "heightM", "alive", "promotedTreeId", "deathYear",
        "deathCause", "lastAssessmentYear",
    };
    private static readonly string[] AccountKeys =
    {
        "yearBefore", "yearAfter", "birchGoodSeedYear", "alderGoodSeedYear", "birchMatureSeedTrees", "alderMatureSeedTrees",
        "birchEligibleCells", "alderEligibleCells", "birchRecruited", "alderRecruited", "establishmentDeaths", "juvenileDeaths",
        "promoted", "birchAdultsGrowing", "birchAdultsOutsideDomain", "alderAdultsGrowing", "alderAdultsOutsideDomain",
    };

    public string BlockKey => SaveV3Format.BirchAlderBlockKey;

    public int CurrentBlockVersion => 2;

    public bool CanRead(int blockVersion) => blockVersion == 1 || blockVersion == CurrentBlockVersion;

    public string Encode(MultiAreaRoot root)
    {
        ArgumentNullException.ThrowIfNull(root);
        // Reverse the v2 projection one layer at a time. These indices are relative to the list without pine.
        return EncodeParts(BirchAlderSaveProjection.Extract(ScotsPineSaveProjection.ForV2(root)));
    }

    public MultiAreaRoot Decode(string canonicalBlockJson, int blockVersion, MultiAreaRoot restoredSoFar)
    {
        ArgumentNullException.ThrowIfNull(canonicalBlockJson);
        ArgumentNullException.ThrowIfNull(restoredSoFar);
        return BirchAlderSaveProjection.Apply(restoredSoFar, DecodeParts(canonicalBlockJson, blockVersion));
    }

    internal BirchAlderSaveParts DecodeParts(string canonicalBlockJson, int blockVersion)
    {
        if (!CanRead(blockVersion))
            throw new P1Refusal("SaveBlockVersionUnsupported", $"birchAlder block version {blockVersion} is not supported by this build");
        var node = StrictJson.Parse(Encoding.UTF8.GetBytes(canonicalBlockJson));
        var map = J.Keys(node, "blocks.birchAlder.data", blockVersion == 1 ? LegacyTopKeys : TopKeys);

        string storedHash = J.Str(map["contentHash"], "blocks.birchAlder.data.contentHash");
        if (storedHash.Length != 64 || storedHash.Any(c => c is not ((>= '0' and <= '9') or (>= 'a' and <= 'f'))))
            throw new P1Refusal("SaveBirchAlderHashInvalid", "blocks.birchAlder.data.contentHash must be 64 lowercase hex digits");

        var legacySite = blockVersion == 1 ? WoodlandSiteFeatureBlockCodec.ReadSetting(map["site"], "birchAlder.site") : null;

        var parts = new BirchAlderSaveParts(
            legacySite,
            Strings(map["birchTreeIds"], "birchTreeIds"),
            Strings(map["alderTreeIds"], "alderTreeIds"),
            Strings(map["nativeDeadwoodIds"], "nativeDeadwoodIds"),
            List(map["juveniles"], "juveniles", JuvenileKeys, m => (I32(m["index"], "index"), new PlantedJuvenile(
                Str(m["juvenileId"]), Str(m["areaId"]), Str(m["speciesId"]), F(m["xM"], "xM"), F(m["zM"], "zM"),
                I32(m["plantingYear"], "plantingYear"), F(m["ageYears"], "ageYears"), F(m["heightM"], "heightM"),
                Bool(m["alive"], "alive"), StrOrNull(m["promotedTreeId"]), I32(m["deathYear"], "deathYear"), StrOrNull(m["deathCause"]),
                Bool(m["lastYearBrowsed"], "lastYearBrowsed"), F(m["lastBrowseProbability"], "lastBrowseProbability"),
                F(m["lastVegetationLossProbability"], "lastVegetationLossProbability"), I32(m["lastAssessmentYear"], "lastAssessmentYear")))),
            List(map["shelters"], "shelters", ShelterKeys, m => (I32(m["index"], "index"), new BrowseShelter(
                Str(m["shelterId"]), Str(m["juvenileId"]), F(m["xM"], "xM"), F(m["zM"], "zM"), I32(m["installedYear"], "installedYear"),
                I32(m["effectiveYears"], "effectiveYears"), I32(m["failedYear"], "failedYear")))),
            List(map["workLog"], "workLog", WorkKeys, m => (I32(m["index"], "index"), new Phase2WorkRecord(
                Str(m["orderId"]), Str(m["kind"]), Str(m["areaId"]), F(m["xM"], "xM"), F(m["zM"], "zM"), StrOrNull(m["speciesId"]),
                StrOrNull(m["juvenileId"]), StrOrNull(m["shelterId"]), StrOrNull(m["patchId"]), I32(m["ecologicalYear"], "ecologicalYear"),
                I32(m["workRevision"], "workRevision"), Str(m["executionKey"]), Str(m["planId"])))),
            List(map["pendingOrders"], "pendingOrders", OrderKeys, Order),
            List(map["approvedOrders"], "approvedOrders", OrderKeys, Order),
            List(map["recruits"], "recruits", RecruitKeys, m => new BirchAlderRecruit(
                Str(m["recruitId"]), Str(m["speciesId"]), Str(m["areaId"]), F(m["xM"], "xM"), F(m["zM"], "zM"),
                I32(m["establishYear"], "establishYear"), F(m["ageYears"], "ageYears"), F(m["heightM"], "heightM"),
                Bool(m["alive"], "alive"), StrOrNull(m["promotedTreeId"]), I32(m["deathYear"], "deathYear"), StrOrNull(m["deathCause"]),
                I32(m["lastAssessmentYear"], "lastAssessmentYear"))),
            I32(map["nextRecruitNumber"], "nextRecruitNumber"),
            List(map["accounts"], "accounts", AccountKeys, m => new BirchAlderYearAccount(
                I32(m["yearBefore"], "yearBefore"), I32(m["yearAfter"], "yearAfter"),
                Bool(m["birchGoodSeedYear"], "birchGoodSeedYear"), Bool(m["alderGoodSeedYear"], "alderGoodSeedYear"),
                I32(m["birchMatureSeedTrees"], "birchMatureSeedTrees"), I32(m["alderMatureSeedTrees"], "alderMatureSeedTrees"),
                I32(m["birchEligibleCells"], "birchEligibleCells"), I32(m["alderEligibleCells"], "alderEligibleCells"),
                I32(m["birchRecruited"], "birchRecruited"), I32(m["alderRecruited"], "alderRecruited"),
                I32(m["establishmentDeaths"], "establishmentDeaths"), I32(m["juvenileDeaths"], "juvenileDeaths"),
                I32(m["promoted"], "promoted"), I32(m["birchAdultsGrowing"], "birchAdultsGrowing"),
                I32(m["birchAdultsOutsideDomain"], "birchAdultsOutsideDomain"), I32(m["alderAdultsGrowing"], "alderAdultsGrowing"),
                I32(m["alderAdultsOutsideDomain"], "alderAdultsOutsideDomain"))));

        string body = EncodeBody(parts);
        if (!string.Equals(Sha256Hex(body), storedHash, StringComparison.Ordinal))
            throw new P1Refusal("SaveBirchAlderHashMismatch", "blocks.birchAlder.data.contentHash does not match the block content");
        if (!string.Equals(WithHash(body), canonicalBlockJson, StringComparison.Ordinal))
            throw new P1Refusal("SaveNotCanonical", "blocks.birchAlder.data is not in canonical form");
        return parts;
    }

    internal static string EncodeParts(BirchAlderSaveParts parts) => WithHash(EncodeBody(parts));

    private static string WithHash(string body) => body[..^1] + ",\"contentHash\":\"" + Sha256Hex(body) + "\"}";

    private static string EncodeBody(BirchAlderSaveParts p)
    {
        var w = new CanonicalWriter().BeginObject();
        if (p.LegacySite is { } site)
            WoodlandSiteFeatureBlockCodec.WriteSetting(w.BeginObject("site"), site).EndObject();
        w.StrArray("birchTreeIds", p.BirchTreeIds).StrArray("alderTreeIds", p.AlderTreeIds).StrArray("nativeDeadwoodIds", p.NativeDeadwoodIds);
        w.BeginArray("juveniles");
        foreach (var (i, j) in p.Juveniles)
            w.BeginObject().Int("index", i).Str("juvenileId", j.JuvenileId).Str("areaId", j.AreaId).Str("speciesId", j.SpeciesId)
                .F32("xM", F32.Bits(j.XM)).F32("zM", F32.Bits(j.ZM)).Int("plantingYear", j.PlantingYear).F32("ageYears", F32.Bits(j.AgeYears))
                .F32("heightM", F32.Bits(j.HeightM)).Bool("alive", j.Alive).StrOrNull("promotedTreeId", j.PromotedTreeId)
                .Int("deathYear", j.DeathYear).StrOrNull("deathCause", j.DeathCause).Bool("lastYearBrowsed", j.LastYearBrowsed)
                .F32("lastBrowseProbability", F32.Bits(j.LastBrowseProbability))
                .F32("lastVegetationLossProbability", F32.Bits(j.LastVegetationLossProbability))
                .Int("lastAssessmentYear", j.LastAssessmentYear).EndObject();
        w.EndArray().BeginArray("shelters");
        foreach (var (i, s) in p.Shelters)
            w.BeginObject().Int("index", i).Str("shelterId", s.ShelterId).Str("juvenileId", s.JuvenileId).F32("xM", F32.Bits(s.XM))
                .F32("zM", F32.Bits(s.ZM)).Int("installedYear", s.InstalledYear).Int("effectiveYears", s.EffectiveYears)
                .Int("failedYear", s.FailedYear).EndObject();
        w.EndArray().BeginArray("workLog");
        foreach (var (i, r) in p.WorkLog)
            w.BeginObject().Int("index", i).Str("orderId", r.OrderId).Str("kind", r.Kind).Str("areaId", r.AreaId).F32("xM", F32.Bits(r.XM))
                .F32("zM", F32.Bits(r.ZM)).StrOrNull("speciesId", r.SpeciesId).StrOrNull("juvenileId", r.JuvenileId)
                .StrOrNull("shelterId", r.ShelterId).StrOrNull("patchId", r.PatchId).Int("ecologicalYear", r.EcologicalYear)
                .Int("workRevision", r.WorkRevision).Str("executionKey", r.ExecutionKey).Str("planId", r.PlanId).EndObject();
        w.EndArray();
        WriteOrders(w, "pendingOrders", p.PendingOrders);
        WriteOrders(w, "approvedOrders", p.ApprovedOrders);
        w.BeginArray("recruits");
        foreach (var r in p.Recruits)
            w.BeginObject().Str("recruitId", r.RecruitId).Str("speciesId", r.SpeciesId).Str("areaId", r.AreaId).F32("xM", F32.Bits(r.XM))
                .F32("zM", F32.Bits(r.ZM)).Int("establishYear", r.EstablishYear).F32("ageYears", F32.Bits(r.AgeYears))
                .F32("heightM", F32.Bits(r.HeightM)).Bool("alive", r.Alive).StrOrNull("promotedTreeId", r.PromotedTreeId)
                .Int("deathYear", r.DeathYear).StrOrNull("deathCause", r.DeathCause).Int("lastAssessmentYear", r.LastAssessmentYear).EndObject();
        w.EndArray().Int("nextRecruitNumber", p.NextRecruitNumber).BeginArray("accounts");
        foreach (var a in p.Accounts)
            w.BeginObject().Int("yearBefore", a.YearBefore).Int("yearAfter", a.YearAfter).Bool("birchGoodSeedYear", a.BirchGoodSeedYear)
                .Bool("alderGoodSeedYear", a.AlderGoodSeedYear).Int("birchMatureSeedTrees", a.BirchMatureSeedTrees)
                .Int("alderMatureSeedTrees", a.AlderMatureSeedTrees).Int("birchEligibleCells", a.BirchEligibleCells)
                .Int("alderEligibleCells", a.AlderEligibleCells).Int("birchRecruited", a.BirchRecruited)
                .Int("alderRecruited", a.AlderRecruited).Int("establishmentDeaths", a.EstablishmentDeaths)
                .Int("juvenileDeaths", a.JuvenileDeaths).Int("promoted", a.Promoted).Int("birchAdultsGrowing", a.BirchAdultsGrowing)
                .Int("birchAdultsOutsideDomain", a.BirchAdultsOutsideDomain).Int("alderAdultsGrowing", a.AlderAdultsGrowing)
                .Int("alderAdultsOutsideDomain", a.AlderAdultsOutsideDomain).EndObject();
        w.EndArray().EndObject();
        return w.ToString();
    }

    private static void WriteOrders(CanonicalWriter w, string key, IReadOnlyList<(int Index, MultiAreaPlantOrder Item)> orders)
    {
        w.BeginArray(key);
        foreach (var (i, o) in orders)
            w.BeginObject().Int("index", i).Str("orderId", o.OrderId).Str("areaId", o.AreaId).Str("speciesId", o.SpeciesId)
                .F32("xM", F32.Bits(o.XM)).F32("zM", F32.Bits(o.ZM)).EndObject();
        w.EndArray();
    }

    private static (int, MultiAreaPlantOrder) Order(Dictionary<string, JNode> m)
    {
        string species = Str(m["speciesId"]);
        if (!BirchAlderLive.IsBirchAlder(species))
            throw new P1Refusal("SaveInconsistent", "birchAlder block: a stored order must plant downy-birch or common-alder");
        return (I32(m["index"], "index"), new MultiAreaPlantOrder(Str(m["orderId"]), Str(m["areaId"]), species, F(m["xM"], "xM"), F(m["zM"], "zM")));
    }

    private static IReadOnlyList<T> List<T>(JNode node, string what, string[] keys, Func<Dictionary<string, JNode>, T> read) =>
        Array.AsReadOnly(J.Arr(node, "birchAlder." + what).Items.Select(item => read(J.Keys(item, "birchAlder." + what + "[]", keys))).ToArray());

    private static IReadOnlyList<string> Strings(JNode node, string what) =>
        Array.AsReadOnly(J.Arr(node, "birchAlder." + what).Items.Select(item => J.Str(item, "birchAlder." + what + "[]")).ToArray());

    private static string Str(JNode n) => J.Str(n, "birchAlder string");

    private static string? StrOrNull(JNode n) => J.StrOrNull(n, "birchAlder string");

    private static float F(JNode n, string what) => F32.FromBits(J.F32Bits(n, "birchAlder." + what));

    private static int I32(JNode n, string what)
    {
        long v = J.Int(n, "birchAlder." + what);
        if (v is < int.MinValue or > int.MaxValue) throw new P1Refusal("NumberOutOfRange", "birchAlder." + what + " is outside the 32-bit range");
        return (int)v;
    }

    private static bool Bool(JNode n, string what) =>
        n is JBool b ? b.Value : throw new P1Refusal("SchemaInvalid", "birchAlder." + what + " must be true or false");

    private static string Sha256Hex(string text) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();
}
