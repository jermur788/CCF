using System.Globalization;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Phase1Save.Tests;

using FallenDeadwoodRecord = SitkaP1.Core.FallenDeadwoodRecord;

/// <summary>
/// Natural old-age tree death Part 2 (SPEC-multi-2d-senescence-late-growth-v1): the persisted model marker in the Save v3 engine
/// lineage, a real old-age death round-trip through deadwood records and the standing-deadwood lifecycle, and the fail-closed
/// boundary that leaves Version 2 untouched.
/// </summary>
internal static class SenescenceSaveTests
{
    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    private static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;

    private static MultiAreaFence Fence(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    private static void Advance(MultiAreaContinuation c) => c.Advance(Fence(c), consentToCancelWork: true);

    private static ForestMakerRecipe AgedWetValley(int startAgeYears) =>
        ForestMakerPresets.WetValleyBirchAlder064 with { PresetId = null, StartAgeYears = startAgeYears };

    /// <summary>The Sitka + edge broadleaf preset without its canonical preset id, at a chosen start age and lower stocking.</summary>
    private static ForestMakerRecipe AgedPrimary(int startAgeYears) =>
        ForestMakerPresets.SitkaEdgeBroadleaves064 with { PresetId = null, StartAgeYears = startAgeYears, StemsPerHa = 600 };

    private static MultiAreaContinuation Open(ForestMakerRecipe recipe, SenescenceModelVersion senescence) =>
        ForestMakerGenerator.CreateSession(recipe, MultiAreaModelSelection.Phase2,
            deadwoodModel: DeadwoodModelVersion.SnagDecayV1, senescenceModel: senescence).Session;

    private static int OldAgeDeaths(MultiAreaContinuation c) =>
        (Root(c).Stage4?.Deadwood ?? Array.Empty<FallenDeadwoodRecord>())
        .Count(record => string.Equals(record.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal));

    private static byte[] ResealV3(string json)
    {
        const string c = ",\"checksum\":{";
        int ci = json.LastIndexOf(c, StringComparison.Ordinal);
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json[..ci]))).ToLowerInvariant();
        const string v = "\"value\":\"";
        int vi = json.IndexOf(v, ci, StringComparison.Ordinal) + v.Length;
        return Encoding.UTF8.GetBytes(json[..vi] + sum + json[(vi + 64)..]);
    }

    private static byte[] FixedHeaderBytes(MultiAreaContinuation session, Phase1SaveHeader header)
    {
        var capture = session.CaptureSave(Fence(session), header.Label, header.SaveGeneration);
        return SaveV3Codec.Encode(new Phase1SaveEnvelope(header, capture.State), Root(session));
    }

    internal static void Register()
    {
        T.Add("SEN-SAVE-01 Save v3 records old-age in the lineage and round-trips a real old-age death with its deadwood", () =>
        {
            var session = Open(AgedWetValley(60), SenescenceModelVersion.OldAgeV1);
            for (int year = 0; year < 60 && OldAgeDeaths(session) == 0; year++) Advance(session);
            T.True(OldAgeDeaths(session) > 0, "the live run produced at least one old-age death");
            var before = Root(session);
            var beforeRecords = before.Stage4!.Deadwood
                .Where(record => string.Equals(record.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal))
                .ToArray();
            T.True(session.ReadView().Source.AreaModelVersion.Contains(SenescenceIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "the live token records the old-age model");
            T.True(session.ReadView().Source.AreaModelVersion.EndsWith(DeadwoodLifecycleIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "the existing deadwood suffix stays last");

            var (schema, bytes) = session.CaptureSaveBytes(Fence(session), "old-age", 1);
            T.Eq(SaveV3Format.SchemaVersionV3, schema, "Save v3");
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(SenescenceIdentity.ModelOf(decoded.Envelope.Header.Lineage) == SenescenceModelVersion.OldAgeV1,
                "the header lineage records old-age");
            T.True(decoded.Envelope.Header.Lineage.AreaModelVersion.Contains(SenescenceIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "the exact marker is persisted");

            var (back, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "restore succeeds: " + result.RefusalCode);
            T.True(back.SenescenceModel == SenescenceModelVersion.OldAgeV1, "the restored session keeps the model");
            T.Eq(session.ReadView().Source.AreaModelVersion, back.ReadView().Source.AreaModelVersion, "the lineage survives");
            var after = Root(back);
            foreach (var record in beforeRecords)
            {
                var restored = after.Stage4!.Deadwood.SingleOrDefault(d => string.Equals(d.DeadwoodId, record.DeadwoodId, StringComparison.Ordinal));
                T.True(restored is not null && string.Equals(restored.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal) &&
                       string.Equals(restored.SpeciesId, record.SpeciesId, StringComparison.Ordinal),
                    "old-age deadwood " + record.DeadwoodId + " (" + record.SpeciesId + ") survives");
            }
            T.True(after.DeadwoodLifecycle is { Active.Count: > 0 }, "the restored standing-deadwood lifecycle is present");
            T.Bytes(bytes, FixedHeaderBytes(back, decoded.Envelope.Header), "the restored woodland re-saves byte-identically");
        });

        T.Add("SEN-SAVE-02 all six species are admitted by the Save v3 deadwood replay", () =>
        {
            T.Eq(6, DeadwoodHazard.SupportedSpecies.Count, "six species");
            foreach (string species in SpeciesMoistureTable.SpeciesIds)
            {
                var record = new FallenDeadwoodRecord(FallenDeadwoodRecord.IdFor(1), "T-" + species, "MA-A", species, 1f, 2f,
                    10, SenescenceText.CauseOldAge, 30f, 22f, FallenDeadwoodRecord.StemVolumeM3(30f, 22f));
                var stem = DeadwoodLifecycleRules.FreshStemFor(record);
                var result = DeadwoodEngine.Evaluate(new DeadwoodYearRequest(11, 7, DeadwoodModelVersion.SnagDecayV1,
                    new[] { stem }));
                T.True(result.Active.Count + result.Completed.Count == 1, species + " is evaluated exactly once");
            }
        });

        T.Add("SEN-SAVE-03 the three inner-payload species are admitted by a real Save v3 decode", () =>
        {
            // Old-age without the standing-deadwood lifecycle keeps the save's old-age records as plain Stage 4 records. The
            // inner v2 payload carries Sitka spruce, Sessile oak and European beech; Scots pine and the native broadleaves travel
            // in their own v3 blocks. This mutates the inner record to each of its three species, so the frozen v2 validator and
            // the v3 decode are both exercised.
            var session = ForestMakerGenerator.CreateSession(AgedPrimary(60), MultiAreaModelSelection.Phase2,
                deadwoodModel: DeadwoodModelVersion.Disabled, senescenceModel: SenescenceModelVersion.OldAgeV1).Session;
            for (int year = 0; year < 80 && OldAgeDeaths(session) == 0; year++) Advance(session);
            T.True(OldAgeDeaths(session) > 0, "the live run produced an old-age record");
            var (_, bytes) = session.CaptureSaveBytes(Fence(session), "three-species", 1);
            string json = Mut.Text(bytes);
            var match = Regex.Match(json,
                "\\{\"deadwoodId\":\"(?<id>[^\"]+)\",\"treeId\":\"[^\"]+\",\"areaId\":\"[^\"]+\",\"speciesId\":\"(?<sp>[^\"]+)\"" +
                ".*?\"cause\":\"old-age\"", RegexOptions.Singleline);
            T.True(match.Success, "the save contains an old-age deadwood record");
            string original = match.Value;
            foreach (string species in new[]
                     {
                         SpeciesMoistureTable.SitkaSpruce, SpeciesMoistureTable.SessileOak, "beech",
                     })
            {
                string token = original.Replace("\"speciesId\":\"" + match.Groups["sp"].Value + "\"",
                    "\"speciesId\":\"" + species + "\"", StringComparison.Ordinal);
                var decoded = SaveV3Codec.Decode(ResealV3(Mut.ReplaceFirst(json, original, token)));
                T.True(decoded.Envelope.State.Stage4!.Deadwood.Any(record =>
                        string.Equals(record.SpeciesId, species, StringComparison.Ordinal) &&
                        string.Equals(record.Cause, SenescenceText.CauseOldAge, StringComparison.Ordinal)),
                    species + " decodes as an old-age deadwood record");
            }
        });

        T.Add("SEN-SAVE-04 an old-age record without the lineage marker is refused, and the message names the rule", () =>        {
            var session = Open(AgedWetValley(60), SenescenceModelVersion.OldAgeV1);
            for (int year = 0; year < 60 && OldAgeDeaths(session) == 0; year++) Advance(session);
            T.True(OldAgeDeaths(session) > 0, "the live run produced an old-age record");
            var (_, bytes) = session.CaptureSaveBytes(Fence(session), "tamper", 1);
            string json = Mut.Text(bytes);
            string withoutMarker = Mut.ReplaceFirst(json, SenescenceIdentity.AreaModelSuffix, string.Empty);
            T.RefusesRule("old-age", () => SaveV3Codec.Decode(ResealV3(withoutMarker)));
        });

        T.Add("SEN-SAVE-05 an untouched woodland keeps the model off: no marker, no old-age record and no behaviour change", () =>
        {
            var recipe = AgedWetValley(20);
            var plain = ForestMakerGenerator.CreateSession(recipe).Session;
            T.True(plain.SenescenceModel == SenescenceModelVersion.Disabled, "off by default");
            for (int year = 0; year < 5; year++) Advance(plain);
            T.Eq(0, OldAgeDeaths(plain), "no old-age death");
            var (_, bytes) = plain.CaptureSaveBytes(Fence(plain), "plain", 1);
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(SenescenceIdentity.ModelOf(decoded.Envelope.Header.Lineage) == SenescenceModelVersion.Disabled,
                "an untouched save has no old-age marker");
            T.True(!decoded.Envelope.Header.Lineage.AreaModelVersion.Contains(SenescenceIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "no marker text appears");
        });
    }
}
