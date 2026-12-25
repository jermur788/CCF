using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.Saves;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Save v3 of Scenario 2 version 2 (the hillside woodland): it comes back exactly, a reloaded woodland lives on byte for byte
/// like one that was never saved, and a save whose ground and woodland do not belong together is refused.
/// </summary>
internal static class ScenarioTwoHillsideSaveTests
{
    internal static MultiAreaFence Fence(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    internal static byte[] Save(MultiAreaContinuation c) => c.CaptureSaveBytes(Fence(c), "hillside", 1).Bytes;

    // Every byte of the save except the clock, session IDs and the checksum over them. A reload starts a new session, and a
    // finished plan keeps the ID of the session that made it ("<session>:ma-plan:37"), so those IDs are masked too.
    internal static string Text(MultiAreaContinuation c) => Text(Save(c), c);

    internal static string Text(byte[] save, MultiAreaContinuation c)
    {
        string json = Encoding.UTF8.GetString(save);
        json = json[..json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal)].Replace(c.ReadView().SessionId, "SID", StringComparison.Ordinal);
        json = InPlanOrder(Regex.Replace(json, "\"[0-9a-f]{32}:ma-plan:", "\"SID:ma-plan:"));
        return Regex.Replace(json, "\"savedUtc\":\"[^\"]*\"", "\"savedUtc\":\"T\"");
    }

    // The save lists finished plans in key order, and a key starts with its session's random ID, so after a reload that order
    // is chance. The entries themselves are compared in full, in one fixed order.
    private static string InPlanOrder(string json)
    {
        const string open = "\"executed\":[";
        int start = json.IndexOf(open, StringComparison.Ordinal);
        T.True(start >= 0 && json.IndexOf(open, start + 1, StringComparison.Ordinal) < 0, "one list of finished plans");
        start += open.Length;
        var entries = new List<string>();
        int depth = 0, from = start, i = start;
        for (; json[i] != ']' || depth > 0; i++)
        {
            if (json[i] is '{' or '[') depth++;
            else if (json[i] is '}' or ']') depth--;
            else if (json[i] == ',' && depth == 0)
            {
                entries.Add(json[from..i]);
                from = i + 1;
            }
        }
        if (i > start) entries.Add(json[from..i]);
        return json[..start] + string.Join(",", entries.Order(StringComparer.Ordinal)) + json[i..];
    }

    internal static void Same(string expected, string actual, string what)
    {
        if (string.Equals(expected, actual, StringComparison.Ordinal)) return;
        int at = expected.Zip(actual).TakeWhile(p => p.First == p.Second).Count();
        string Near(string s) => s[Math.Max(0, at - 100)..Math.Min(s.Length, at + 60)];
        throw new Exception(what + ": first difference at " + at + ": expected ..." + Near(expected) + "... got ..." + Near(actual));
    }

    internal static MultiAreaContinuation Load(byte[] bytes)
    {
        var (loaded, _, result) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes));
        T.True(result.RefusalCode is null, "restored: " + result.RefusalCode);
        return loaded;
    }

    internal static void Stage(MultiAreaContinuation c)
    {
        foreach (var area in c.ReadView().Areas)
        {
            var free = area.Trees.Where(t => t.IsLiving && !area.CropTreeIds.Contains(t.TreeId)).OrderByDescending(t => t.DbhCm)
                .ThenBy(t => t.TreeId, StringComparer.Ordinal).ToArray();
            foreach (var crop in free.Take(2)) c.MarkCrop(Fence(c), area.AreaId, crop.TreeId);
            foreach (var tree in free.Skip(2).Take(10)) c.AddPending(Fence(c), area.AreaId, tree.TreeId, "Thinning");
        }
    }

    internal static void Execute(MultiAreaContinuation c)
    {
        var plan = c.Approve(Fence(c)).View.Approved!;
        c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
    }

    internal static void Years(MultiAreaContinuation c, int count)
    {
        for (int i = 0; i < count; i++) c.Advance(Fence(c), true);
    }

    // Re-signs an edited v3 envelope: sha256 over every byte before the checksum object.
    internal static byte[] Reseal(string json)
    {
        int ci = json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json[..ci]))).ToLowerInvariant();
        const string v = "\"value\":\"";
        int vi = json.IndexOf(v, ci, StringComparison.Ordinal) + v.Length;
        return Encoding.UTF8.GetBytes(json[..vi] + sum + json[(vi + 64)..]);
    }

    private const string Ground = "{\"preset\":\"ScenarioTwoHillside\",\"seed\":20261202,\"ecologyModel\":1}";
    private const string GroundBlock = ",\"terrain\":{\"blockVersion\":2,\"data\":" + Ground + "}";

    internal static void Register()
    {
        T.Add("S2-HILL-S1: a new hillside woodland comes back exactly, with its ground, racks and systems", () =>
        {
            var (_, c) = WorkingMixedForestHillsidePreset.CreateSession(StormModelVersion.WindthrowV1);
            var bytes = Save(c);
            var decoded = SaveV3Codec.Decode(bytes);
            T.Eq(Ground, decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].CanonicalDataJson, "terrain block");
            T.Eq(2, decoded.Envelope.Blocks[SaveV3Format.TerrainBlockKey].BlockVersion, "terrain block version");
            T.True(decoded.GenesisRecipe!.Recipe is { PresetId: "working-mixed-forest-v2", ClearExtractionRackCorridors: true }, "recipe");
            var loaded = Load(bytes);
            Same(Text(c), Text(loaded), "saved again");
            var before = c.ReadScenarioTwo()!;
            var after = loaded.ReadScenarioTwo()!;
            T.Eq(before.Systems, after.Systems, "systems, 0.25 browse pressure and storms");
            T.Eq(before.Ground!.Moisture, after.Ground!.Moisture, "moisture");
            T.Eq(string.Join(",", before.Ground.ExposurePercent), string.Join(",", after.Ground.ExposurePercent), "exposure");
            T.Eq("20,40", string.Join(",", loaded.ReadCreationExtractionRacks().Select(r => r.CentreXM)), "racks");
            T.True(loaded.IsWorkingMixedForest, "still Scenario 2");
        });

        foreach (var storm in new[] { StormModelVersion.StormFree, StormModelVersion.WindthrowV1 })
            // Thirty more years, because this seed's first storm comes in year 33.
            T.Add("S2-HILL-S2: saved in the middle of a plan at year 10 and reloaded, the next 30 years match an unbroken run byte for byte, " + storm, () =>
            {
                var (_, unbroken) = WorkingMixedForestHillsidePreset.CreateSession(storm);
                Stage(unbroken);
                Execute(unbroken);
                Years(unbroken, 10);
                Stage(unbroken);
                T.Eq(30, unbroken.ReadView().Pending.Count, "orders waiting in the plan");
                var reloaded = Load(Save(unbroken));
                Same(Text(unbroken), Text(reloaded), "at the reload");
                for (int cycle = 2; cycle <= 4; cycle++)
                {
                    foreach (var c in new[] { unbroken, reloaded })
                    {
                        if (cycle > 2) Stage(c);
                        Execute(c);
                        Years(c, 10);
                    }
                    Same(Text(unbroken), Text(reloaded), "year " + cycle * 10);
                }
                T.Eq(40, reloaded.ReadView().Source.EcologicalYear, "forty years");
                T.Eq(4, reloaded.ReadView().Events.Count, "four thinnings");
                T.Eq(storm == StormModelVersion.WindthrowV1, Text(reloaded).Contains("\"year\":33", StringComparison.Ordinal) &&
                    reloaded.ReadView().Areas.SelectMany(a => a.Trees).Any(t => t.Death is { EcologicalYear: 33, Mechanism: "uprooted" }), "the storm of year 33");
            });

        T.Add("S2-HILL-S3: a player's own rack is still known after a reload, beside the two starting racks", () =>
        {
            var (_, c) = WorkingMixedForestHillsidePreset.CreateSession();
            c.QueueExtractionRack(Fence(c), 54);
            Execute(c);
            var loaded = Load(Save(c));
            T.Eq("54", string.Join(",", loaded.ReadExecutedExtractionRacks().Select(r => r.CentreXM)), "executed rack");
            T.Refuses("RackSpacingTooClose", () => loaded.AssessExtractionRack(Fence(loaded), 50));
            T.Refuses("RackSpacingTooClose", () => loaded.AssessExtractionRack(Fence(loaded), 30));
            T.Eq(14.0, loaded.AssessExtractionRack(Fence(loaded), 6).NearestRackSpacingM!.Value, "the other edge is still open");
        });

        T.Add("S2-HILL-S4 refuse: missing, swapped or altered ground, and the hillside on any other woodland", () =>
        {
            string json = Encoding.UTF8.GetString(Save(WorkingMixedForestHillsidePreset.CreateSession().Session));
            string Replace(string from, string to)
            {
                T.True(json.Contains(from, StringComparison.Ordinal), "found " + from);
                return json.Replace(from, to, StringComparison.Ordinal);
            }
            T.Refuses("SaveRequiredBlockMissing", () => SaveV3Codec.Decode(Reseal(Replace(GroundBlock, ""))));
            T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(Reseal(Replace("ScenarioTwoHillside", "RollingHills"))));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(Reseal(Replace(Ground, Ground.Replace("20261202", "20261203", StringComparison.Ordinal)))));
            T.Refuses("SaveTerrainInvalid", () => SaveV3Codec.Decode(Reseal(Replace(GroundBlock,
                ",\"terrain\":{\"blockVersion\":1,\"data\":{\"preset\":\"ScenarioTwoHillside\",\"seed\":20261202}}"))));

            // Version 1 on flat ground: adding the hillside to its save is refused, and its own save has no terrain at all.
            foreach (var other in new[] { WorkingMixedForestPreset.CreateSession().Session, ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064).Session })
            {
                string saved = Encoding.UTF8.GetString(Save(other));
                T.True(!saved.Contains("\"terrain\"", StringComparison.Ordinal), "no terrain block of its own");
                int end = saved.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
                T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(Reseal(saved[..(end - 1)] + GroundBlock + saved[(end - 1)..])));
            }
        });
    }
}
