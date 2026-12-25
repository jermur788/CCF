using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.Saves;
using SitkaP1.Core.Terrain;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Save v3 <c>terrain</c> block: a hilly Forest Maker woodland saves its ground shape and terrain rules and gets them back
/// exactly (v2, terrain ecology; v1, display only for ever); a flat woodland's save is unchanged (no block); a save without
/// the block loads as flat ground; and every malformed block is refused with nothing loaded.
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

    // The same ground as an older build wrote it: display only, terrain block v1.
    private static ForestMakerRecipe DisplayOnlyHilly(TerrainPreset preset)
    {
        var recipe = ForestMakerPresets.SitkaEdgeBroadleaves064;
        return recipe with { Terrain = new WoodlandTerrainChoice(preset, recipe.Seed) };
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
                T.Eq("{\"preset\":\"" + preset + "\",\"seed\":" + recipe.Seed + ",\"ecologyModel\":1}",
                    decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson, "canonical block " + preset);
                T.Eq(2, decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].BlockVersion, "block version " + preset);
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

        T.Add("TERRAIN-S5: a v1 terrain save loads display-only, lives years exactly like flat ground and saves again as the same v1 block", () =>
        {
            foreach (var preset in WoodlandTerrainChoice.Presets.Where(p => p != TerrainPreset.Flat))
            {
                var recipe = DisplayOnlyHilly(preset);
                var (_, session) = ForestMakerGenerator.CreateSession(recipe);
                var (_, bytes) = session.CaptureSaveBytes(Fence(session), "older", 1);
                var saved = SaveV3Codec.Decode(bytes).Envelope.Blocks[SaveV3Format.TerrainBlockKey];
                T.Eq(1, saved.BlockVersion, "v1 " + preset);
                T.Eq("{\"preset\":\"" + preset + "\",\"seed\":" + recipe.Seed + "}", saved.CanonicalDataJson, "v1 data " + preset);

                var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes));
                T.True(result.RefusalCode is null, "restored " + preset + ": " + result.RefusalCode);
                T.True(loaded.ReadView().Terrain is { Ecology: null }, "still display-only " + preset);
                var (_, flat) = ForestMakerGenerator.CreateSession(ForestMakerPresets.SitkaEdgeBroadleaves064);
                for (int year = 0; year < 3; year++)
                {
                    loaded.Advance(Fence(loaded), consentToCancelWork: true);
                    flat.Advance(Fence(flat), consentToCancelWork: true);
                }
                var hillyTrees = loaded.ReadView().Areas.SelectMany(a => a.Trees).ToArray();
                var flatTrees = flat.ReadView().Areas.SelectMany(a => a.Trees).ToArray();
                T.Eq(flatTrees.Length, hillyTrees.Length, "tree count " + preset);
                for (int i = 0; i < flatTrees.Length; i++) T.Eq(flatTrees[i], hillyTrees[i], "tree " + i + " " + preset);

                var hillyBlocks = SaveV3Codec.Decode(loaded.CaptureSaveBytes(Fence(loaded), "older", 2).Bytes).Envelope.Blocks;
                var flatBlocks = SaveV3Codec.Decode(flat.CaptureSaveBytes(Fence(flat), "flat", 2).Bytes).Envelope.Blocks;
                T.Eq(1, hillyBlocks[SaveV3Format.TerrainBlockKey].BlockVersion, "re-saved as v1 " + preset);
                T.Eq(saved.CanonicalDataJson, hillyBlocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson, "same v1 data " + preset);
                T.Eq(string.Join(",", flatBlocks.Keys), string.Join(",", hillyBlocks.Keys.Where(k => k != SaveV3Format.TerrainBlockKey)), "same other blocks " + preset);
                foreach (var key in flatBlocks.Keys)
                    T.Eq(flatBlocks[key].CanonicalDataJson, hillyBlocks[key].CanonicalDataJson, "block " + key + " " + preset);
            }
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

            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"Mountains\",\"seed\":" + seed + ",\"ecologyModel\":1}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"gentleslope\",\"seed\":" + seed + ",\"ecologyModel\":1}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"Flat\",\"seed\":" + seed + ",\"ecologyModel\":1}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"\",\"seed\":" + seed + ",\"ecologyModel\":1}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":0,\"ecologyModel\":1}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":-4,\"ecologyModel\":1}")));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":2147483648,\"ecologyModel\":1}")));
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(With("{\"extra\":1,\"preset\":\"GentleSlope\",\"seed\":" + seed + ",\"ecologyModel\":1}")));
            T.Refuses("MissingKey", () => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\"}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"seed\":" + seed + ",\"preset\":\"GentleSlope\",\"ecologyModel\":1}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"preset\":\"GentleSlope\",\"seed\":\"" + seed + "\",\"ecologyModel\":1}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"preset\":7,\"seed\":" + seed + ",\"ecologyModel\":1}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"preset\": \"GentleSlope\",\"seed\":" + seed + ",\"ecologyModel\":1}")));
            T.RefusesAny(() => SaveV3Codec.Decode(With("[]")));
            // The terrain rules: only model 1, spelled out; a v2 block without it, or a v1 block with it, is refused.
            string Data(string ecology) => "{\"preset\":\"GentleSlope\",\"seed\":" + seed + ecology + "}";
            T.Eq(Data(",\"ecologyModel\":1"), block, "the block these edits start from");
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With(Data(",\"ecologyModel\":0"))));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With(Data(",\"ecologyModel\":2"))));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(With(Data(",\"ecologyModel\":4294967297"))));
            T.RefusesAny(() => SaveV3Codec.Decode(With(Data(",\"ecologyModel\":\"1\""))));
            T.RefusesAny(() => SaveV3Codec.Decode(With("{\"ecologyModel\":1,\"preset\":\"GentleSlope\",\"seed\":" + seed + "}")));
            T.Refuses("MissingKey", () => SaveV3Codec.Decode(With(Data(""))));
            string AsVersion(int version) => json.Replace("\"terrain\":{\"blockVersion\":2", "\"terrain\":{\"blockVersion\":" + version, StringComparison.Ordinal);
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(ResealV3(AsVersion(1))));
            T.Refuses("SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(ResealV3(AsVersion(3))));
            T.RefusesAny(() => SaveV3Codec.Decode(ResealV3(AsVersion(0))));

            // A terrain block on a save with no Forest Maker recipe (a built-in stand) has nothing to belong to.
            var builtIn = BuiltInSaveScenario.Ma1();
            var (_, builtInBytes) = builtIn.CaptureSaveBytes(BuiltInSaveScenario.FenceOf(builtIn), "built-in", 1);
            string bj = Encoding.UTF8.GetString(builtInBytes);
            int ci = bj.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
            T.True(bj[ci - 1] == '}', "blocks object closes before the checksum");
            string withTerrain = bj[..(ci - 1)] + ",\"terrain\":{\"blockVersion\":2,\"data\":" + block + "}" + bj[(ci - 1)..];
            T.RefusesAny(() => SaveV3Codec.Decode(ResealV3(withTerrain)));
            T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(ResealV3(withTerrain)));

            // Unchanged block but an edited byte without a reseal: the envelope checksum refuses.
            T.Refuses("SaveChecksumMismatch", () => SaveV3Codec.Decode(Encoding.UTF8.GetBytes(json.Replace("\"tamper\"", "\"tampeX\"",
                StringComparison.Ordinal))));
        });
    }
}
