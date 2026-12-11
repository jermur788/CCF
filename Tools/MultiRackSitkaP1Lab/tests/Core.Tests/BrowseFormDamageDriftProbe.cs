using System.Globalization;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using SitkaP1.Core;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Zero-drift probe for deer stem-form damage. It reads only state and save bytes that already existed on the base commit
/// (66d0efe3), so the very same file compiles and runs against the base code: the digests it prints there are the frozen
/// expectations the stem-form damage tests compare against. Save bytes are normalised only by replacing the wall-clock
/// <c>savedUtc</c> stamp and dropping the checksum that covers it.
/// </summary>
internal static class BrowseFormDamageDriftProbe
{
    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    internal static MultiAreaRoot RootOf(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;

    internal static MultiAreaFence FenceOf(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);

    /// <summary>
    /// The Scots pine two-zone preset with Economy on and the given background browse pressure. Every living stem within
    /// 10 m of the centre of rack MA-E is felled (a planting gap, so the juveniles get light), then two Scots pine and two
    /// Sessile oak are planted in the gap, each with a spot clearance (the second of each also sheltered), and
    /// <paramref name="years"/> years are advanced.
    /// </summary>
    internal static MultiAreaContinuation PlantedWoodland(float pressure, int years)
    {
        const string rack = "MA-E";
        const float gapRadiusM = 10f;
        var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.ScotsPineTwoZone064, MultiAreaModelSelection.Phase2WithEconomy,
            stage5: Stage5Options.Default with { BackgroundBrowsePressure = pressure });
        var v = c.ReadView();
        var area = v.Areas.Single(a => a.AreaId == rack);
        float cx = (float)area.Polygon.Average(p => p.XM), cz = (float)area.Polygon.Average(p => p.ZM);
        foreach (var tree in area.Trees.Where(t => t.IsLiving && (t.XM - cx) * (t.XM - cx) + (t.ZM - cz) * (t.ZM - cz) <= gapRadiusM * gapRadiusM)
                     .OrderBy(t => t.TreeId, StringComparer.Ordinal))
            v = c.AddPending(FenceOf(v), rack, tree.TreeId, "planting gap").View;
        v = c.Approve(FenceOf(v)).View;
        var felled = c.Execute(FenceOf(v), v.Approved!.PlanId, v.Approved.ExecutionKey);
        if (felled.RefusalCode is not null) throw new Exception("gap felling refused: " + felled.RefusalCode);

        v = c.ReadView();
        var plan = new (string Species, bool Shelter)[]
        {
            (ScotsPineLive.SpeciesId, false), (ScotsPineLive.SpeciesId, true), (Phase2Species.OakId, false), (Phase2Species.OakId, true),
        };
        var used = new List<(float X, float Z)>();
        foreach (var (species, shelter) in plan)
        {
            var (x, z) = OpenPoint(c, rack, cx, cz, used);
            used.Add((x, z));
            v = c.AddSpotClear(FenceOf(v), rack, x, z).View;
            v = c.AddPlant(FenceOf(v), rack, species, x, z).View;
            if (shelter) v = c.AddShelter(FenceOf(v), rack, x, z).View;
        }
        v = c.Approve(FenceOf(v)).View;
        var executed = c.Execute(FenceOf(v), v.Approved!.PlanId, v.Approved.ExecutionKey);
        if (executed.RefusalCode is not null) throw new Exception("planting refused: " + executed.RefusalCode);
        for (int y = 0; y < years; y++) c.Advance(FenceOf(c.ReadView()), consentToCancelWork: true);
        return c;
    }

    /// <summary>The pure Sitka preset (no juveniles planted) with Economy on at the default pressure, advanced.</summary>
    internal static MultiAreaContinuation PureSitka(int years)
    {
        var (_, c) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064, MultiAreaModelSelection.Phase2WithEconomy);
        for (int y = 0; y < years; y++) c.Advance(FenceOf(c.ReadView()), consentToCancelWork: true);
        return c;
    }

    /// <summary>SHA-256 of the session's normalised save text (see <see cref="NormalisedSaveText"/>).</summary>
    internal static string NormalisedSaveDigest(MultiAreaContinuation c)
    {
        var (schema, text) = NormalisedSaveText(c);
        return schema.ToString(CultureInfo.InvariantCulture) + ":" + Sha(text);
    }

    /// <summary>
    /// The session's save text with only the per-run values normalised: the wall-clock <c>savedUtc</c> stamp, the random
    /// engine-minted execution keys and plan IDs (and the content hashes and checksum that cover them).
    /// </summary>
    internal static (int Schema, string Text) NormalisedSaveText(MultiAreaContinuation c)
    {
        var (schema, bytes) = c.CaptureSaveBytes(FenceOf(c.ReadView()), "stem-form drift probe", 1);
        string text = Encoding.UTF8.GetString(bytes);
        text = Regex.Replace(text, "\"savedUtc\":\"[^\"]*\"", "\"savedUtc\":\"-\"");
        text = Regex.Replace(text, "\"(executionKey|planId|key|plan)\":\"[^\"]*\"", "\"$1\":\"-\"");
        text = Regex.Replace(text, "\"(contentHash|value)\":\"[0-9a-f]{64}\"", "\"$1\":\"-\"");
        return (schema, text);
    }

    /// <summary>
    /// SHA-256 over every tree, Stage 5 cell and band, Phase 2 band, planted juvenile, Scots pine recruit and the species map,
    /// floats as exact bits: the ecology a run produced, without any stem-form damage field.
    /// </summary>
    internal static string EcologyDigest(MultiAreaContinuation c)
    {
        var r = RootOf(c);
        var sb = new StringBuilder();
        static string B(float f) => F32.Bits(f).ToString("x8", CultureInfo.InvariantCulture);
        foreach (var area in r.Areas)
            foreach (var t in area.State.Trees)
                sb.Append(t.TreeId).Append(':').Append(t.AgeYears).Append(B(t.XM)).Append(B(t.ZM)).Append(B(t.DbhCm)).Append(B(t.HeightM))
                    .Append(B(t.CrownRadiusM)).Append(t.Death?.Cause ?? "-").Append(';');
        foreach (var area in r.Stage5!.Areas)
            foreach (var cell in area.Cells)
            {
                sb.Append(cell.Column).Append(',').Append(cell.Row).Append(B(cell.Light)).Append(B(cell.Bramble)).Append(B(cell.Bracken));
                foreach (var band in cell.Bands) sb.Append(B(band.Density)).Append(B(band.Height)).Append(band.EstablishYear);
            }
        foreach (var area in r.Phase2!.Areas)
            foreach (var cell in area.Cells)
                foreach (var band in cell.Bands) sb.Append(band.SpeciesId).Append(B(band.Density)).Append(B(band.Height));
        foreach (var j in r.Phase2.Juveniles)
            sb.Append(j.JuvenileId).Append(j.SpeciesId).Append(B(j.AgeYears)).Append(B(j.HeightM)).Append(j.Alive).Append(j.PromotedTreeId ?? "-")
                .Append(j.DeathYear).Append(j.DeathCause ?? "-").Append(j.LastYearBrowsed).Append(B(j.LastBrowseProbability))
                .Append(j.LastAssessmentYear).Append(';');
        foreach (var rec in r.ScotsPine?.Recruits ?? Array.Empty<ScotsPineRecruit>())
            sb.Append(rec.RecruitId).Append(B(rec.HeightM)).Append(rec.Alive).Append(rec.PromotedTreeId ?? "-").Append(';');
        foreach (var (id, sp) in r.Phase2.TreeSpecies.OrderBy(kv => kv.Key, StringComparer.Ordinal)) sb.Append(id).Append('=').Append(sp);
        return Sha(sb.ToString());
    }

    /// <summary>The three digests, in the order the tests freeze them.</summary>
    internal static (string ZeroBrowseSave, string PureSitkaSave, string BrowsedEcology) Run() =>
        (NormalisedSaveDigest(PlantedWoodland(0f, 10)), NormalisedSaveDigest(PureSitka(4)), EcologyDigest(PlantedWoodland(0.2f, 10)));

    // The open point (0.25 m scan) of the area nearest the given centre (ties: scan order) that is at least 1.5 m from every
    // living adult and every point already used.
    private static (float X, float Z) OpenPoint(MultiAreaContinuation c, string areaId, float cx, float cz, IReadOnlyList<(float X, float Z)> used)
    {
        var v = c.ReadView();
        var area = v.Areas.Single(a => a.AreaId == areaId);
        var adults = v.Areas.SelectMany(a => a.Trees).Where(t => t.IsLiving).ToArray();
        var locate = Phase2Annual.Locator(RootOf(c).Stage5!);
        double minX = area.Polygon.Min(p => p.XM), maxX = area.Polygon.Max(p => p.XM);
        double minZ = area.Polygon.Min(p => p.ZM), maxZ = area.Polygon.Max(p => p.ZM);
        const float gap = 1.5f;
        (float X, float Z)? best = null;
        float bestDistance = float.MaxValue;
        for (double z = Math.Ceiling(minZ) + 0.125; z < maxZ; z += 0.25)
            for (double x = Math.Ceiling(minX) + 0.125; x < maxX; x += 0.25)
            {
                float fx = (float)x, fz = (float)z;
                if (!Stage5Promotion.StrictlyInside(area.Polygon, fx, fz) || locate(fx, fz) is null) continue;
                if (adults.Any(t => (t.XM - fx) * (t.XM - fx) + (t.ZM - fz) * (t.ZM - fz) < gap * gap)) continue;
                if (used.Any(p => (p.X - fx) * (p.X - fx) + (p.Z - fz) * (p.Z - fz) < gap * gap)) continue;
                float distance = (fx - cx) * (fx - cx) + (fz - cz) * (fz - cz);
                if (distance < bestDistance) (best, bestDistance) = ((fx, fz), distance);
            }
        return best ?? throw new Exception("no open planting point in " + areaId);
    }

    private static string Sha(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text))).ToLowerInvariant();
}
