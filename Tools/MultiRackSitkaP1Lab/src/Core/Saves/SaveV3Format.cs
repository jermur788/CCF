namespace SitkaP1.Core.Saves;

using SitkaP1.Core;
using SitkaP1.Core.Phase1;

/// <summary>
/// Fixed format markers and block keys for Save Schema v3 under frozen S0b contract C-V3
/// (<c>specs/multi-2d-s0-seam-extraction-v1/frozen-contracts-s0b.md</c> §1).
/// Frozen v2 (<c>src/Core/Phase1/**</c>) stays untouched at <c>SchemaVersion = 2</c>.
/// </summary>
internal static class SaveV3Format
{
    /// <summary>Shared format marker matching v2.</summary>
    internal const string Format = Phase1SaveFormat.Format;

    /// <summary>Save v3 schema version integer (C-V3).</summary>
    internal const int SchemaVersionV3 = 3;

    /// <summary>Outer v3 checksum covers every canonical UTF-8 byte of the envelope before the checksum object.</summary>
    internal const string ChecksumAlgorithm = "sha256(canonical-without-checksum)";

    /// <summary>Fixed generator note carried in the Phase 2A <c>genesisRecipe</c> feature block.</summary>
    internal const string RecipeGeneratorNote = "ccf-2d-forest-maker v1";

    /// <summary>Phase 2A feature block key inside top-level ordinal-sorted <c>blocks</c>.</summary>
    internal const string GenesisRecipeBlockKey = "genesisRecipe";

    /// <summary>Reserved Phase 2B feature block key inside <c>blocks</c> (registered slot, absent until Phase 2B-2b).</summary>
    internal const string EconomyBlockKey = "economy";

    internal const string JayWindstormsBlockKey = "jayWindstorms";
    internal const string ScotsPineBlockKey = "scotsPine";
    internal const string BirchAlderBlockKey = "birchAlder";
    internal const string SiteMoistureBlockKey = "siteMoisture";

    /// <summary>
    /// Standing deadwood &amp; gradual decay (SPEC-multi-2d-standing-snags-decay-v1 Part 2), written only when the woodland records
    /// it. Blocks decode in ordinal key order and this key sorts after every block its checks read (economy, jayWindstorms,
    /// scotsPine, birchAlder and siteMoisture), so the deadwood records it is checked against are already complete.
    /// </summary>
    internal const string DeadwoodLifecycleBlockKey = "standingDeadwood";

    /// <summary>
    /// Deer stem-form damage: juvenile browse histories and the browse forks adults inherited. Written only when some juvenile
    /// has been browsed or some adult carries a fork, so every other save is byte-identical. The key sorts after every block
    /// that restores juveniles or recruits (birchAlder, scotsPine) and after standingDeadwood, so the records it names exist.
    /// </summary>
    internal const string StemFormDamageBlockKey = "stemFormDamage";

    /// <summary>
    /// Habitat Tree marks per area. Written only when at least one tree is marked, so every other save is byte-identical.
    /// Its legality is checked after every block has decoded (species blocks restore their own trees), not in key order.
    /// </summary>
    internal const string HabitatTreesBlockKey = "habitatTrees";

    /// <summary>
    /// Built-in stand identity (MA-1, MA-1-MIXED), written in place of <see cref="GenesisRecipeBlockKey"/> for a built-in
    /// stand: a save names either a recipe or a built-in stand, never both. Absent from every Forest Maker save, so those
    /// bytes are unchanged. The key sorts before every state block; it restores no state.
    /// </summary>
    internal const string BuiltInStandBlockKey = "builtInStand";

    /// <summary>
    /// The ground shape of a hilly Forest Maker woodland (presentation only; <see cref="TerrainFeatureBlockCodec"/>). Written
    /// only when the woodland is not flat, so every other save is byte-identical. It sorts after <c>genesisRecipe</c>, whose
    /// recipe it attaches to, and restores no simulation state.
    /// </summary>
    internal const string TerrainBlockKey = "terrain";

    /// <summary>Species blocks from this version onwards refer to the one woodland site block.</summary>
    internal const int SpeciesBlockVersionWithoutSite = 2;

    /// <summary>Maximum v3 save file size (same 64 MiB cap as v2).</summary>
    internal const int MaxSaveBytes = Phase1SaveFormat.MaxSaveBytes;
}

/// <summary>
/// Immutable Forest Maker genesis metadata attached to <see cref="MultiAreaRoot.GenesisRecipe"/> for generated stands.
/// Null on every non-Forest-Maker stand (<c>MA-1</c>, <c>MA-1-MIXED</c>) so all 9/9 frozen anchors remain byte-identical.
/// </summary>
internal sealed record ForestMakerGenesisState(
    ForestMakerRecipe Recipe,
    string RecipeHash,
    string GeneratorNote,
    bool EconomyEnabled);

/// <summary>One decoded feature block entry inside a Save v3 <c>blocks</c> object.</summary>
internal sealed record SaveV3Block(int BlockVersion, string CanonicalDataJson);

/// <summary>Complete Save v3 envelope (v2 header + v2 payload + ordinal-sorted feature blocks).</summary>
internal sealed record SaveV3Envelope(
    Phase1SaveHeader Header,
    Phase1SaveState State,
    IReadOnlyDictionary<string, SaveV3Block> Blocks);

/// <summary>Verified Save v3 decode outcome (all structural, canonical, checksum, validator and block gates passed).</summary>
internal sealed record SaveV3Decoded(
    SaveV3Envelope Envelope,
    ForestMakerGenesisState? GenesisRecipe,
    string Checksum,
    int ByteLength,
    BuiltInStandIdentity? BuiltInStand = null);

/// <summary>Unified v2 or v3 decoded save result.</summary>
internal sealed record MultiDecodedSave(
    int SchemaVersion,
    Phase1DecodedSave? V2,
    SaveV3Decoded? V3)
{
    internal Phase1SaveHeader Header => SchemaVersion == SaveV3Format.SchemaVersionV3
        ? V3!.Envelope.Header
        : V2!.Envelope.Header;

    internal string Checksum => SchemaVersion == SaveV3Format.SchemaVersionV3
        ? V3!.Checksum
        : V2!.Checksum;

    internal int ByteLength => SchemaVersion == SaveV3Format.SchemaVersionV3
        ? V3!.ByteLength
        : V2!.ByteLength;

    internal ForestMakerGenesisState? GenesisRecipe => V3?.GenesisRecipe;

    /// <summary>The built-in stand a Save v3 file belongs to (null for v2 files and Forest Maker v3 files).</summary>
    internal BuiltInStandIdentity? BuiltInStand => V3?.BuiltInStand;
}
