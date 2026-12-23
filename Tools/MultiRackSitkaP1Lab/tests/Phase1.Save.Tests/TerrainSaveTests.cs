using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.Saves;
using SitkaP1.Core.Terrain;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Save v3 <c>terrain</c> block (presentation only): a hilly Forest Maker woodland saves its ground shape and gets it back
/// exactly; a flat woodland's save is unchanged (no block); a save without the block loads as flat ground; and every
/// malformed block is refused with nothing loaded.
/// </summary>
internal static class TerrainSaveTests
{
    private static MultiAreaFence Fence(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    private static ForestMakerRecipe Hilly(TerrainPreset preset)
    {
        var recipe = ForestMakerPresets.SitkaEdgeBroadleaves064;
        return recipe with { Terrain = WoodlandTerrainChoice.ForNewWoodland(preset.ToString(), recipe.Seed) };
    }

    // Re-signs an edited v3 envelope: sha256 over every byte before the checksum object.
    private static byte[] ResealV3(string json)
    {
        const string c = ",\"checksum\":{";
        int ci = json.LastIndexOf(c, StringComparison.Ordinal);
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json[..ci]))).ToLowerInvariant();
        const string v = "\"value\":\"";
        int vi = json.IndexOf(v, ci, StringComparison.Ordinal) + v.Length;
        return Encoding.UTF8.GetBytes(json[..vi] + sum + json[(vi + 64)..]);
    }

    private static string RemoveTerrainBlock(string json)
    {
        int start = json.IndexOf(",\"terrain\":{", StringComparison.Ordinal);
        if (start < 0) throw new Exception("terrain block not found");
        int depth = 0, i = json.IndexOf('{', start);
        for (; i < json.Length; i++)
        {
            if (json[i] == '{') depth++;
            else if (json[i] == '}' && --depth == 0) break;
        }
        return json[..start] + json[(i + 1)..];
    }

    internal static void Register()
    {
        T.Add("TERRAIN-S1: every hilly shape round-trips exactly; the re-save keeps the same block", () =>
        {
            foreach (var preset in WoodlandTerrainChoice.Presets.Where(p => p != TerrainPreset.Flat))
            {
                var recipe = Hilly(preset);
                var (_, session) = ForestMakerGenerator.CreateSession(recipe);
                session.Advance(Fence(session), consentToCancelWork: true);
                var (version, bytes) = session.CaptureSaveBytes(Fence(session), "hills", 1);
                T.Eq(3, version, "Save v3 " + preset);
                var decoded = SaveV3Codec.Decode(bytes);
                T.Eq("{\"preset\":\"" + preset + "\",\"seed\":" + recipe.Seed + "}",
                    decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson, "canonical block " + preset);
                T.Eq(1, decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].BlockVersion, "block version " + preset);
                string head = Encoding.UTF8.GetString(bytes).Split("\"blocks\":")[0];
                int ti = head.IndexOf("terrain", StringComparison.OrdinalIgnoreCase);
                T.True(ti < 0, "the header and payload never carry terrain " + preset + ": " + (ti < 0 ? "" : head[Math.Max(0, ti - 80)..Math.Min(head.Length, ti + 40)]));
                var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
                T.True(result.RefusalCode is null, "restored " + preset + ": " + result.RefusalCode);
                T.Eq(recipe.Terrain, loaded.ReadView().Terrain?.Choice, "terrain restored " + preset);
                var (_, resaved) = loaded.CaptureSaveBytes(Fence(loaded), "hills", 1);
                var lv = loaded.ReadView();
                T.Eq(decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson,
                    SaveV3Codec.Decode(resaved).Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson, "re-save block " + preset);
                loaded.Advance(Fence(loaded), consentToCancelWork: true);
                T.Eq(recipe.Terrain, loaded.ReadView().Terrain?.Choice, "terrain kept after the next year " + preset);
                T.True(lv.Terrain is not null, "view has terrain " + preset);
            }
        });

        T.Add("TERRAIN-S2: a flat woodland's save bytes are unchanged and carry no terrain block", () =>
        {
            var flat = ForestMakerPresets.SitkaEdgeBroadleaves064;
            var (_, a) = ForestMakerGenerator.CreateSession(flat);
            var (_, b) = ForestMakerGenerator.CreateSession(flat with { Terrain = WoodlandTerrainChoice.ForNewWoodland("Flat", flat.Seed) });
            var (_, aBytes) = a.CaptureSaveBytes(Fence(a), "flat", 1);
            var (_, bBytes) = b.CaptureSaveBytes(Fence(b), "flat", 1);
            T.True(!Encoding.UTF8.GetString(aBytes).Contains("\"terrain\"", StringComparison.Ordinal), "no terrain block");
            // Session ids differ per session, so compare the blocks and the payload rather than the raw file.
            var da = SaveV3Codec.Decode(aBytes);
            var db = SaveV3Codec.Decode(bBytes);
            T.Eq(string.Join(",", da.Envelope.Blocks.Keys), string.Join(",", db.Envelope.Blocks.Keys), "same block set");
            foreach (var key in da.Envelope.Blocks.Keys)
                T.Eq(da.Envelope.Blocks[key].CanonicalDataJson, db.Envelope.Blocks[key].CanonicalDataJson, "block " + key);
        });

        T.Add("TERRAIN-S3: a hilly save with its terrain block removed loads as flat ground with the same stand", () =>
        {
            var (_, session) = ForestMakerGenerator.CreateSession(Hilly(TerrainPreset.RollingHills));
            var (_, bytes) = session.CaptureSaveBytes(Fence(session), "old", 1);
            var stripped = SaveV3Codec.Decode(ResealV3(RemoveTerrainBlock(Encoding.UTF8.GetString(bytes))));
            T.True(!stripped.Envelope.Blocks.ContainsKey(SaveV3Format.TerrainBlockKey), "older layout");
            T.True(stripped.GenesisRecipe!.Recipe.Terrain is null, "no terrain on the recipe");
            var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(stripped);
            T.True(result.RefusalCode is null, "restored: " + result.RefusalCode);
            T.True(loaded.ReadView().Terrain is null, "flat ground");
            var before = session.ReadView().Areas.SelectMany(a => a.Trees).ToArray();
            var after = loaded.ReadView().Areas.SelectMany(a => a.Trees).ToArray();
            T.Eq(before.Length, after.Length, "same trees");
            for (int i = 0; i < before.Length; i++) T.Eq(before[i], after[i], "tree " + i);
        });

        T.Add("TERRAIN-S4 refuse: malformed, unknown, Flat, out-of-range, extra/missing key, key order, version and recipe-less blocks", () =>
        {
            var recipe = Hilly(TerrainPreset.GentleSlope);
            var (_, session) = ForestMakerGenerator.CreateSession(recipe);
            var (_, bytes) = session.CaptureSaveBytes(Fence(session), "tamper", 1);
            string json = Encoding.UTF8.GetString(bytes);
            string block = SaveV3Codec.Decode(bytes).Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson;
            byte[] With(string replacement) => ResealV3(json.Replace(block, replacement, StringComparison.Ordinal));
            string seed = recipe.Seed.ToString(System.Globalization.CultureInfo.InvariantCulture);

            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"Mountains\",\"seed\":" + seed + "}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"gentleslope\",\"seed\":" + seed + "}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"Flat\",\"seed\":" + seed + "}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"\",\"seed\":" + seed + "}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":0}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":-4}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":2147483648}")));
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(With("{\"extra\":1,\"preset\":\"GentleSlope\",\"seed\":" + seed + "}")));
            T.Refuses("MissingKey", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\"}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"seed\":" + seed + ",\"preset\":\"GentleSlope\"}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":\"" + seed + "\"}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"preset\":7,\"seed\":" + seed + "}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"preset\": \"GentleSlope\",\"seed\":" + seed + "}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("[]")));
            T.Refuses("SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(ResealV3(json.Replace(
                "\"terrain\":{\"blockVersion\":1", "\"terrain\":{\"blockVersion\":2", StringComparison.Ordinal))));

            // A terrain block on a save with no Forest Maker recipe (a built-in stand) has nothing to belong to.
            var builtIn = BuiltInSaveScenario.Ma1();
            var (_, builtInBytes) = builtIn.CaptureSaveBytes(BuiltInSaveScenario.FenceOf(builtIn), "built-in", 1);
            string bj = Encoding.UTF8.GetString(builtInBytes);
            int ci = bj.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
            T.True(bj[ci - 1] == '}', "blocks object closes before the checksum");
            string withTerrain = bj[..(ci - 1)] + ",\"terrain\":{\"blockVersion\":1,\"data\":" + block + "}" + bj[(ci - 1)..];
            T.RefusesAny(() => SaveV3Codec.Decode(ResealV3(withTerrain)));
            T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(ResealV3(withTerrain)));

            // Unchanged block but an edited byte without a reseal: the envelope checksum refuses.
            T.Refuses("SaveChecksumMismatch", () => SaveV3Codec.Decode(Encoding.UTF8.GetBytes(json.Replace("\"tamper\"", "\"tampeX\"",
                StringComparison.Ordinal))));
        });
    }
}
