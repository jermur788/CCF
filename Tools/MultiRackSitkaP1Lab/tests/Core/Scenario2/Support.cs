using System.Globalization;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core.Scenario2.Tests;

// The helpers below are copied verbatim from tests/Core.Tests (Stage5Support.cs, Phase2Support.cs, Model0FingerprintTests.cs
// at base d3e8ec86) so this standalone runner needs no reference to the Core.Tests project. The only edits are the writer's
// type name (it is the nested Model0FingerprintTests.Fingerprint in Core.Tests, a top-level class here) and one doc-comment
// cref to a helper that was not copied. The S2-01 pinned 30-year fingerprint, captured with the original helpers, proves the
// copy writes exactly the same text.

/// <summary>Reads the committed root of a session, as Stage5Support.Root / Phase2Support.Phase2Of do in Core.Tests.</summary>
internal static class Support
{
    internal static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.NonPublic | BindingFlags.Instance)!;

    internal static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;

    internal static MultiAreaPhase2State Phase2Of(MultiAreaContinuation c) => Root(c).Phase2!;
}

/// <summary>A canonical, line-based writer whose SHA-256 is the fingerprint.</summary>
internal sealed class Fingerprint
{
    private readonly StringBuilder text = new();

    internal void Text(string value) => text.Append(value).Append('\n');

    private static string F(float value) => F32.Hex(F32.Bits(value));
    private static string D(double value) => BitConverter.DoubleToUInt64Bits(value).ToString("x16", CultureInfo.InvariantCulture);
    private static string N(double? value) => value is double d ? D(d) : "null";
    private static string I(int value) => value.ToString(CultureInfo.InvariantCulture);

    internal void Tree(AnnualTree t) => Text(string.Join("|", t.TreeId, F(t.XM), F(t.ZM), I(t.AgeYears), F(t.DbhCm), F(t.HeightM),
        F(t.CrownRadiusM), t.Death is null ? "living" : t.Death.EcologicalYear + "/" + t.Death.Cause + "/" + t.Death.Mechanism));

    internal void Trees(IEnumerable<AnnualTree> trees)
    {
        foreach (var t in trees) Tree(t);
    }

    internal void State(AnnualState state)
    {
        Text("year " + I(state.EcologicalYear));
        Trees(state.Trees);
    }

    internal void Stand(AnnualStand s) =>
        Text(string.Join("|", I(s.LivingCount), D(s.StemsPerHa), D(s.BasalAreaM2PerHa), D(s.QuadraticMeanDbhCm), D(s.RelativeDensity)));

    internal void Report(AnnualReport r)
    {
        Text("report " + I(r.YearBefore) + "->" + I(r.YearAfter));
        Stand(r.Before);
        Stand(r.PostGrowth);
        Stand(r.After);
        Text(D(r.PostGrowthDensityPressure) + "|" + N(r.MeanVulnerability));
        foreach (var row in r.Trees)
        {
            Tree(row.Before);
            Tree(row.After);
            Text(string.Join("|", I(row.Neighbours), F(row.PreGrowthCi), N(row.Suppression), N(row.DeathProbability),
                row.MortalityRoll is float roll ? F(roll) : "null"));
        }
        foreach (var d in r.Deaths) Text(d.TreeId + "|" + I(d.EcologicalYear) + "|" + d.Cause + "|" + d.Mechanism);
    }

    internal string Hash() => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text.ToString()))).ToLowerInvariant();
}

/// <summary>The Stage 5 read-out fingerprint (Core.Tests Stage5Support.Write).</summary>
internal static class Stage5Fingerprint
{
    private static string F(float v) => F32.Hex(F32.Bits(v));
    private static string D(double v) => BitConverter.DoubleToUInt64Bits(v).ToString("x16", CultureInfo.InvariantCulture);

    /// <summary>
    /// The first-pass Stage 5 fingerprint of a read-out. Its text is unchanged from cb739cbd, so the 5.0 m purity pin
    /// (S5-07A) compares like with like; the Option A amendment fields (Core.Tests WriteAmendment) are not part of it.
    /// </summary>
    internal static void Write(Fingerprint w, MultiAreaStage5View s5)
    {
        w.Text("stage5 year " + s5.EcologicalYear + " grid " + D(s5.Options.GridCellM) + " pressure " + F(s5.Options.BackgroundBrowsePressure) +
            " mastSeed " + s5.MastSeed + " token " + s5.Source.AreaModelVersion);
        WriteCore(w, s5.Areas, s5.PendingClears.Concat(s5.ApprovedClears), s5.ClearLog, s5.Accounts);
    }

    private static void WriteCore(Fingerprint w, IReadOnlyList<Stage5AreaCells> areas,
        IEnumerable<MultiAreaClearUndergrowthOrder> orders, IReadOnlyList<MultiAreaClearUndergrowthRecord> clearLog, IReadOnlyList<Stage5YearAccount> accounts)
    {
        foreach (var area in areas)
        {
            w.Text(area.AreaId + " cells " + area.Cells.Count);
            foreach (var cell in area.Cells)
            {
                w.Text(string.Join("|", cell.Column, cell.Row, F(cell.CentreXM), F(cell.CentreZM), D(cell.ClippedAreaM2), F(cell.Light),
                    F(cell.Bramble), F(cell.Bracken), cell.Bands.Count));
                foreach (var b in cell.Bands)
                    w.Text(string.Join("|", F(b.Density), F(b.Height), b.EstablishYear, b.OriginYear, F(b.LastBrowsedFraction), b.LastBrowseAssessmentYear));
            }
        }
        foreach (var o in orders) w.Text("order " + o.AreaId + "|" + o.Column + "|" + o.Row);
        foreach (var r in clearLog)
            w.Text(string.Join("|", "clear", r.AreaId, r.Column, r.Row, r.EcologicalYear, r.WorkRevision, F(r.BrambleBefore), F(r.BrackenBefore),
                r.BandsKept, D(r.AbundanceKept)));
        foreach (var y in accounts)
        {
            w.Text(string.Join("|", "year", y.YearBefore, y.YearAfter, D(y.MastRoll), y.MastLabel, F(y.MastMultiplier)));
            foreach (var a in y.Areas)
            {
                w.Text(string.Join("|", a.AreaId, a.Cells, D(a.SeedArrival), D(a.StartingAbundance), D(a.VegetationLoss), D(a.LightLoss),
                    D(a.BrowseLoss), D(a.EstablishmentRequested), D(a.EstablishmentAccepted), D(a.CapacityRejected), a.BandsCreated,
                    a.BandMerges, a.ThresholdCrossings, a.QualifyingCells, a.BlockCapDeferredCells, D(a.PromotionExported),
                    D(a.EndingAbundance), D(a.MeanRelativeOccupancy), D(a.MeanBramble), D(a.MeanBracken), D(a.MeanLight)));
                foreach (var p in a.Promotions)
                    w.Text(string.Join("|", p.TreeId, p.AreaId, p.Column, p.Row, p.BlockX, p.BlockZ, p.EstablishYear, p.AgeYears, F(p.HeightM),
                        F(p.DbhCm), F(p.CrownRadiusM), F(p.WoodlandCi), F(p.XM), F(p.ZM), p.CentreFallback, F(p.ExportedDensity)));
            }
        }
    }
}

/// <summary>The Phase 2 and Stage 4 fingerprints (Core.Tests Phase2Support.WritePhase2 / WriteStage4).</summary>
internal static class Phase2Fingerprint
{
    private static string F(float v) => F32.Hex(F32.Bits(v));
    private static string D(double v) => BitConverter.DoubleToUInt64Bits(v).ToString("x16", CultureInfo.InvariantCulture);

    /// <summary>Every field of a Phase 2 state, floats as IEEE-754 bits.</summary>
    internal static void WritePhase2(Fingerprint w, MultiAreaPhase2State s)
    {
        w.Text("phase2 seeds " + s.OakMastSeed + "|" + s.BeechMastSeed + "|" + s.NextOrderNumber + "|" + s.NextJuvenileNumber + "|" + s.NextPatchNumber);
        foreach (var (tree, species) in s.TreeSpecies.OrderBy(p => p.Key, StringComparer.Ordinal)) w.Text("species|" + tree + "|" + species);
        foreach (var area in s.Areas)
        {
            w.Text(area.AreaId + " cells " + area.Cells.Count);
            foreach (var cell in area.Cells)
                foreach (var b in cell.Bands)
                    w.Text(string.Join("|", cell.Column, cell.Row, b.SpeciesId, b.Origin, F(b.Density), F(b.Height), b.EstablishYear, b.OriginYear,
                        F(b.LastBrowsedFraction), b.LastBrowseAssessmentYear));
        }
        foreach (var j in s.Juveniles)
            w.Text(string.Join("|", "pj", j.JuvenileId, j.AreaId, j.SpeciesId, F(j.XM), F(j.ZM), j.PlantingYear, F(j.AgeYears), F(j.HeightM), j.Alive,
                j.PromotedTreeId ?? "-", j.DeathYear, j.DeathCause ?? "-", j.LastYearBrowsed, F(j.LastBrowseProbability),
                F(j.LastVegetationLossProbability), j.LastAssessmentYear));
        foreach (var sh in s.Shelters)
            w.Text(string.Join("|", "shelter", sh.ShelterId, sh.JuvenileId, F(sh.XM), F(sh.ZM), sh.InstalledYear, sh.EffectiveYears, sh.FailedYear));
        foreach (var p in s.Patches)
            w.Text(string.Join("|", "patch", p.PatchId, p.AreaId, F(p.XM), F(p.ZM), F(p.RadiusM), p.CreatedYear, p.UpdatedYear, F(p.Bramble), F(p.Bracken)));
        foreach (var o in s.PendingOrders.Concat(s.ApprovedOrders))
            w.Text(string.Join("|", "order", o.GetType().Name, o.OrderId, o.AreaId, F(o.XM), F(o.ZM), (o as MultiAreaPlantOrder)?.SpeciesId ?? "-"));
        foreach (var r in s.WorkLog)
            w.Text(string.Join("|", "work", r.OrderId, r.Kind, r.AreaId, F(r.XM), F(r.ZM), r.SpeciesId ?? "-", r.JuvenileId ?? "-", r.ShelterId ?? "-",
                r.PatchId ?? "-", r.EcologicalYear, r.WorkRevision));
        foreach (var y in s.Accounts)
        {
            w.Text("p2year|" + y.YearBefore + "|" + y.YearAfter);
            foreach (var m in y.Mast) w.Text(string.Join("|", "mast", m.SpeciesId, m.MastSeed, D(m.Roll), m.Label, F(m.Multiplier)));
            foreach (var a in y.Natural)
            {
                w.Text(string.Join("|", "natural", a.AreaId, a.SpeciesId, D(a.SeedArrival), D(a.StartingAbundance), D(a.VegetationLoss), D(a.LightLoss),
                    D(a.BrowseLoss), D(a.EstablishmentRequested), D(a.EstablishmentAccepted), D(a.CapacityRejected), a.BandsCreated, a.BandMerges,
                    a.ThresholdCrossings, a.QualifyingCells, a.BlockCapDeferredCells, D(a.PromotionExported), D(a.EndingAbundance),
                    a.CohortBandsExported, a.BudgetWithheldBlocks));
                foreach (var p in a.Promotions)
                    w.Text(string.Join("|", "promo", p.TreeId, p.Column, p.Row, p.BlockX, p.BlockZ, p.EstablishYear, p.AgeYears, F(p.HeightM), F(p.DbhCm),
                        F(p.CrownRadiusM), F(p.WoodlandCi), F(p.XM), F(p.ZM), p.CentreFallback, F(p.ExportedDensity), p.CohortBandsExported));
            }
            foreach (var p in y.Planted)
                w.Text(string.Join("|", "planted", p.SpeciesId, p.Starting, p.VegetationDeaths, p.LightDeaths, p.BrowseDeaths, p.Remaining, p.Promoted,
                    string.Join(",", p.PromotedTreeIds)));
            foreach (var d in y.Density)
                w.Text(string.Join("|", "density", d.AreaId, d.Mixed, d.Stems, d.SitkaSubset, d.SitkaHazardDeaths, d.SitkaBoundaryDeaths, D(d.Occupancy),
                    D(d.GenericResponse), D(d.NonReferenceShare), d.EligibleForGeneric, D(d.ExpectedGeneric), d.GenericQuota, D(d.QuotaRemainder),
                    d.QuotaRoll is double q ? D(q) : "null", d.GenericDeaths, d.BudgetPassedOver, d.SingleStemFallback, D(d.StandBasalAreaM2),
                    D(d.GenericBasalAreaM2), string.Join(",", d.GenericVictims)));
        }
    }

    /// <summary>Deadwood and per-tree Stage 4 states of a session.</summary>
    internal static void WriteStage4(Fingerprint w, MultiAreaStage4View s4)
    {
        foreach (var area in s4.Areas)
        {
            w.Text(area.AreaId + "|" + D(area.RelativeDensity) + "|" + area.AnnualNaturalDeaths + "|" + area.CumulativeNaturalDeaths);
            foreach (var d in area.Deadwood)
                w.Text(string.Join("|", d.DeadwoodId, d.TreeId, d.AreaId, d.SpeciesId, F(d.XM), F(d.ZM), d.DeathYear, d.Cause, F(d.DbhCm), F(d.HeightM),
                    F(d.EstimatedVolumeM3)));
            foreach (var t in area.Trees)
                w.Text(string.Join("|", t.TreeId, t.LifeState, t.DeathCause ?? "-", t.DeathYear?.ToString(CultureInfo.InvariantCulture) ?? "-",
                    t.PruningLifts, F(t.CrownBaseHeightM), t.LastPruningYear, F(t.CrownRadiusM)));
        }
        foreach (var p in s4.PruneLog)
            w.Text(string.Join("|", p.AreaId, p.TreeId, F(p.TargetCrownBaseHeightM), p.EcologicalYear, F(p.CrownRadiusBeforeM), F(p.CrownRadiusAfterM),
                p.LiftsAfter));
    }
}
