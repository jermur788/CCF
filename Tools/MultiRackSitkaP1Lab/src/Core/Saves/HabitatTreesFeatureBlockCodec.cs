using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;

namespace SitkaP1.Core.Saves;

/// <summary>
/// Save v3 feature-block codec for <c>blocks.habitatTrees</c>: the trees the player has retained as Habitat Trees, per area.
/// The block is written only when at least one tree is marked, so a save with no Habitat Tree is byte-identical to one written
/// before this block existed, and an older Version 3 save (no block) loads with no Habitat Tree. Version 2 saves cannot carry
/// Habitat marks (the frozen v2 payload has no field for them) and are untouched.
/// <para>
/// Canonical data: <c>{"areas":[{"areaId":"…","treeIds":["…",…]},…]}</c>. Areas are ordinal-sorted by ID and each list of
/// tree IDs is ordinal-sorted with no repeats; an area with no mark and an empty <c>areas</c> list are never written, so
/// either is refused as non-canonical. The outer v3 checksum already covers these bytes.
/// </para>
/// <para>
/// Decoding only attaches the marks. Whether each mark is legal (known area, known living tree of that area, not also a Crop
/// Tree, not in a saved Fell or Prune order) is checked by <see cref="RequireConsistent"/> after every block has restored its
/// trees, because the species blocks (Scots pine, native broadleaves) add their own trees back after this block decodes.
/// </para>
/// </summary>
internal sealed class HabitatTreesFeatureBlockCodec : IFeatureBlockCodec
{
    private static readonly string[] TopKeys = { "areas" };
    private static readonly string[] AreaKeys = { "areaId", "treeIds" };

    public string BlockKey => SaveV3Format.HabitatTreesBlockKey;

    public int CurrentBlockVersion => 1;

    public bool CanRead(int blockVersion) => blockVersion == CurrentBlockVersion;

    /// <summary>True when the root has at least one Habitat Tree mark (the block is written only then).</summary>
    internal static bool HasState(MultiAreaRoot root) => root.Records.HabitatCount > 0;

    public string Encode(MultiAreaRoot root)
    {
        ArgumentNullException.ThrowIfNull(root);
        return EncodeAreas(root.Records.HabitatTreeIdsByArea
            .Where(pair => pair.Value.Count > 0)
            .Select(pair => (pair.Key, (IReadOnlyList<string>)pair.Value.Order(StringComparer.Ordinal).ToArray())));
    }

    public MultiAreaRoot Decode(string canonicalBlockJson, int blockVersion, MultiAreaRoot restoredSoFar)
    {
        ArgumentNullException.ThrowIfNull(canonicalBlockJson);
        ArgumentNullException.ThrowIfNull(restoredSoFar);
        if (!CanRead(blockVersion))
            throw new P1Refusal("SaveBlockVersionUnsupported", $"habitatTrees block version {blockVersion} is not supported by this build");

        var node = StrictJson.Parse(Encoding.UTF8.GetBytes(canonicalBlockJson));
        var top = J.Keys(node, "blocks.habitatTrees.data", TopKeys);
        var areas = J.Arr(top["areas"], "habitatTrees.areas").Items.Select(item =>
        {
            var area = J.Keys(item, "habitatTrees.areas[]", AreaKeys);
            string areaId = J.Str(area["areaId"], "habitatTrees.areaId");
            IReadOnlyList<string> treeIds = J.Arr(area["treeIds"], "habitatTrees.treeIds").Items
                .Select(id => J.Str(id, "habitatTrees.treeIds[]")).ToArray();
            return (AreaId: areaId, TreeIds: treeIds);
        }).ToArray();

        // Exactly one canonical spelling: non-empty, both levels strictly ordinal-sorted (so no repeats), and byte-equal.
        if (areas.Length == 0)
            throw new P1Refusal("SaveNotCanonical", "an empty habitatTrees block is never written; omit the block instead");
        for (int i = 0; i < areas.Length; i++)
        {
            if (i > 0 && string.CompareOrdinal(areas[i - 1].AreaId, areas[i].AreaId) >= 0)
                throw new P1Refusal("SaveNotCanonical", "habitatTrees areas must be unique and ordinal-sorted by area ID");
            var ids = areas[i].TreeIds;
            if (ids.Count == 0)
                throw new P1Refusal("SaveNotCanonical", "a habitatTrees area with no marked tree is never written");
            for (int j = 1; j < ids.Count; j++)
                if (string.CompareOrdinal(ids[j - 1], ids[j]) >= 0)
                    throw new P1Refusal("SaveNotCanonical", "habitatTrees tree IDs must be unique and ordinal-sorted");
        }
        if (!string.Equals(EncodeAreas(areas), canonicalBlockJson, StringComparison.Ordinal))
            throw new P1Refusal("SaveNotCanonical", "blocks.habitatTrees.data is not in canonical form");

        var map = new Dictionary<string, IReadOnlyList<string>>(StringComparer.Ordinal);
        foreach (var (areaId, treeIds) in areas) map[areaId] = Array.AsReadOnly(treeIds.ToArray());
        return restoredSoFar with
        {
            StandRecords = restoredSoFar.Records with { HabitatTreeIdsByArea = map },
        };
    }

    /// <summary>
    /// Fail-closed legality of the Habitat marks on a fully restored root, the same rules the live Mark Habitat command
    /// enforces: every mark names an area of this woodland and a living tree of that area, the tree is not also a Crop Tree,
    /// and no saved Fell or Prune order names it. Any breach refuses the whole save (<c>SaveInconsistent</c>); nothing is
    /// dropped or repaired. Run on decode (before any session exists), again on restore, and before a save is written.
    /// On decode the saved approved plan is still held apart from the root, so its orders are passed as
    /// <paramref name="savedApproval"/> and checked too.
    /// </summary>
    internal static void RequireConsistent(MultiAreaRoot root, Phase1SavedApprovalDraft? savedApproval = null)
    {
        ArgumentNullException.ThrowIfNull(root);
        foreach (var (areaId, treeIds) in root.Records.HabitatTreeIdsByArea)
        {
            if (treeIds.Count == 0) continue;
            var area = root.Areas.FirstOrDefault(a => string.Equals(a.AreaId, areaId, StringComparison.Ordinal));
            if (area is null)
                throw new P1Refusal("SaveInconsistent", $"a Habitat Tree mark names unknown area '{areaId}'");
            foreach (string treeId in treeIds)
            {
                var tree = area.State.Trees.FirstOrDefault(t => string.Equals(t.TreeId, treeId, StringComparison.Ordinal));
                if (tree is null)
                    throw new P1Refusal("SaveInconsistent", $"a Habitat Tree mark names unknown tree '{treeId}' in area '{areaId}'");
                if (!tree.IsLiving)
                    throw new P1Refusal("SaveInconsistent", $"a Habitat Tree mark names dead tree '{treeId}' in area '{areaId}'");
                if (area.CropTreeIds.Contains(treeId, StringComparer.Ordinal))
                    throw new P1Refusal("SaveInconsistent", $"tree '{treeId}' is marked as both a Crop Tree and a Habitat Tree");
                if (root.Pending.Any(order => order.TreeId == treeId) ||
                    (root.Approved?.Orders.Any(order => order.TreeId == treeId) ?? false) ||
                    (savedApproval?.Fells.Any(order => order.TreeId == treeId) ?? false))
                    throw new P1Refusal("SaveInconsistent", $"Habitat Tree '{treeId}' is named by a saved Fell order");
                if ((root.Stage4?.PendingPrunes.Any(order => order.TreeId == treeId) ?? false) ||
                    (root.Stage4?.ApprovedPrunes.Any(order => order.TreeId == treeId) ?? false) ||
                    (savedApproval?.Prunes.Any(order => order.TreeId == treeId) ?? false))
                    throw new P1Refusal("SaveInconsistent", $"Habitat Tree '{treeId}' is named by a saved Prune order");
            }
        }
    }

    private static string EncodeAreas(IEnumerable<(string AreaId, IReadOnlyList<string> TreeIds)> areas)
    {
        var w = new CanonicalWriter().BeginObject().BeginArray("areas");
        foreach (var (areaId, treeIds) in areas.OrderBy(a => a.AreaId, StringComparer.Ordinal))
            w.BeginObject().Str("areaId", areaId).StrArray("treeIds", treeIds).EndObject();
        return w.EndArray().EndObject().ToString();
    }
}
