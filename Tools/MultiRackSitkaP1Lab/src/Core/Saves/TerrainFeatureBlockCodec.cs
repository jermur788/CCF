using System.Text;

namespace SitkaP1.Core.Saves;

/// <summary>
/// Save v3 <c>terrain</c> block: the ground shape a Forest Maker woodland was created with. It is written only when the
/// woodland is not flat, so every flat woodland's save is byte-identical to one written before terrain existed, and a save
/// without the block loads as flat ground. The block version says which rules the woodland runs under:
/// <list type="bullet">
/// <item>v1 <c>{"preset":"RollingHills","seed":123}</c>: display only. It loads, continues and saves again as v1 for ever.</item>
/// <item>v2 <c>{"preset":"RollingHills","seed":123,"ecologyModel":1}</c>: terrain ecology, naming its model.</item>
/// </list>
/// Anything else (another version or model, an unknown or Flat preset, a seed out of range, an extra or missing key,
/// another key order or spelling, or no recipe to attach it to) is refused and nothing is loaded.
/// </summary>
internal sealed class TerrainFeatureBlockCodec : IFeatureBlockCodec
{
    public string BlockKey => SaveV3Format.TerrainBlockKey;
    internal const int DisplayOnlyBlockVersion = 1;
    internal const int EcologyBlockVersion = 2;

    public int CurrentBlockVersion => EcologyBlockVersion;
    public bool CanRead(int blockVersion) => blockVersion is DisplayOnlyBlockVersion or EcologyBlockVersion;

    /// <summary>The version this root's block is written in: a display-only woodland keeps writing v1.</summary>
    internal static int BlockVersionOf(MultiAreaRoot root) =>
        root.GenesisRecipe?.Recipe.Terrain is { Ecology: not TerrainEcologyVersion.DisplayOnly } ? EcologyBlockVersion : DisplayOnlyBlockVersion;

    /// <summary>True when the root's woodland has a hilly terrain to save.</summary>
    internal static bool HasState(MultiAreaRoot root) => root.GenesisRecipe?.Recipe.Terrain is { IsFlat: false };

    public string Encode(MultiAreaRoot root)
    {
        var choice = root.GenesisRecipe?.Recipe.Terrain
            ?? throw new P1Refusal("SaveRequiredBlockMissing", "this woodland has no terrain to save");
        return EncodeChoice(choice.RequireValid());
    }

    internal static string EncodeChoice(WoodlandTerrainChoice choice)
    {
        var writer = new CanonicalWriter().BeginObject().Str("preset", choice.Wire).Int("seed", choice.Seed);
        if (choice.Ecology != TerrainEcologyVersion.DisplayOnly) writer.Int("ecologyModel", (int)choice.Ecology);
        return writer.EndObject().ToString();
    }

    public MultiAreaRoot Decode(string canonicalBlockJson, int blockVersion, MultiAreaRoot root)
    {
        var choice = DecodeChoice(canonicalBlockJson, blockVersion);
        if (root.GenesisRecipe is not { } genesis)
            throw new P1Refusal("SaveInconsistent", "a terrain block needs a Forest Maker recipe to belong to");
        return root with { GenesisRecipe = genesis with { Recipe = genesis.Recipe with { Terrain = choice } } };
    }

    internal WoodlandTerrainChoice DecodeChoice(string canonicalBlockJson, int blockVersion)
    {
        if (!CanRead(blockVersion))
            throw new P1Refusal("SaveBlockVersionUnsupported", $"terrain block version {blockVersion} is not supported by this build");
        var node = StrictJson.Parse(Encoding.UTF8.GetBytes(canonicalBlockJson));
        bool hasEcology = blockVersion == EcologyBlockVersion;
        var keys = hasEcology
            ? J.Keys(node, "blocks.terrain.data", "preset", "seed", "ecologyModel")
            : J.Keys(node, "blocks.terrain.data", "preset", "seed");
        string wire = J.Str(keys["preset"], "blocks.terrain.data.preset");
        long seed = J.Int(keys["seed"], "blocks.terrain.data.seed");
        long ecologyModel = hasEcology ? J.Int(keys["ecologyModel"], "blocks.terrain.data.ecologyModel") : 0;
        WoodlandTerrainChoice choice;
        try
        {
            var preset = WoodlandTerrainChoice.ParsePreset(wire);
            if (seed < WoodlandTerrainChoice.MinSeed || seed > WoodlandTerrainChoice.MaxSeed)
                throw new P1Refusal("TerrainInvalid", "terrain seed is out of range");
            if (hasEcology && ecologyModel != (int)TerrainEcologyVersion.V1)
                throw new P1Refusal("TerrainInvalid", "terrain ecology model " + ecologyModel + " is not supported by this build");
            choice = new WoodlandTerrainChoice(preset, (int)seed, (TerrainEcologyVersion)ecologyModel).RequireValid();
        }
        catch (P1Refusal refusal) when (refusal.Code == "TerrainInvalid")
        {
            throw new P1Refusal("SaveTerrainInvalid", "the terrain block is not valid: " + refusal.Message);
        }
        if (!string.Equals(EncodeChoice(choice), canonicalBlockJson, StringComparison.Ordinal))
            throw new P1Refusal("SaveNotCanonical", "the terrain block is not canonical");
        return choice;
    }
}
