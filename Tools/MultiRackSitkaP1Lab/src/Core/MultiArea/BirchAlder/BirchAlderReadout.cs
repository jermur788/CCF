using System.Globalization;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.SpeciesWave2.BirchAlder;

namespace SitkaP1.Core;

/// <summary>One native broadleaf's live read-out: how many adults, saplings, deadwood and recruits it has, and its Part 1 values.</summary>
internal sealed record BirchAlderSpeciesEcology(
    string SpeciesId,
    string DisplayName,
    int LivingAdults,
    int ActivePlanted,
    int Deadwood,
    int ActiveRecruits,
    bool NextYearIsGoodSeedYear,
    bool IsGoodSeedYearNow,
    decimal SaplingMaterialEurPerTree,
    decimal BulkPriceEurPerTonne,
    decimal GreenDensityTPerM3,
    double QualityStemMinimumDbhCm,
    int MatureAgeYears,
    string Note);

/// <summary>One active natural recruit as a map mark (engine and map coordinates).</summary>
internal sealed record BirchAlderRecruitMark(string RecruitId, string SpeciesId, string AreaId, float XM, float ZM, double U, double V,
    int EstablishYear, float HeightM);

/// <summary>
/// The compact Downy birch / Common alder section of the ecology DTO (Forest Maker woodlands only). Adults are already named in
/// <c>speciesByTreeId</c> and planted saplings in <c>planted</c>; this adds the site, the two species' live values, local recruits
/// and the year's account.
/// </summary>
internal sealed record MultiAreaBirchAlderEcology(
    SiteMoistureView Site,
    IReadOnlyList<BirchAlderSpeciesEcology> Species,
    IReadOnlyList<BirchAlderRecruitMark> Recruits,
    IReadOnlyList<BirchAlderYearAccount> Accounts,
    string QualityStemNote,
    string TimberRule,
    int HeartRotOnsetYears,
    string Evidence);

/// <summary>One tree's site context and, for a native broadleaf, its growth, pruning and timber read-out (inspector).</summary>
internal sealed record BirchAlderTreeView(string TreeId, string AreaId, string SpeciesId, string DisplayName, string MoistureClass,
    string MoistureLabel, double EstablishmentModifier, double GrowthModifier, bool ModifierIsNeutral, bool HabitatCaution,
    bool IsNativeBroadleaf, bool? WithinTeachingDomain, double? PotentialDbhIncrementCm, double? SiteAdjustedDbhIncrementCm,
    string? GrowthNote, int? PruningLifts, double? PrunedHeightM, double? NextLiftTargetM, string? TimberSortment,
    double? TimberPriceEurPerTonne, double? TimberVolumeM3, double? TimberGreenTonnes, double? TimberValueEur,
    bool? QualityStemUnpriced, bool? HeartRotDowngrade, string? BuyerNote, string? TimberReason, string Evidence)
{
    /// <summary>True when the model's smooth late-life continuation is active for this tree (past the teaching window), so the page
    /// shows <see cref="GrowthNote"/> instead of the in-window sentence. Computed by the engine; the page draws no growth maths.</summary>
    public bool LateLifeContinuation { get; init; }
}

/// <summary>Builds the native broadleaf views (pure; the UI renders these strings and numbers and computes nothing).</summary>
internal static class BirchAlderReadouts
{
    public static MultiAreaBirchAlderEcology Ecology(MultiAreaRoot root, SiteMoistureField field, ulong woodlandSeed,
        MultiAreaSessionView view)
    {
        var phase2 = root.Phase2;
        var extentOf = view.Areas.ToDictionary(a => a.AreaId, a => a.Extent, StringComparer.Ordinal);
        var state = root.BirchAlder;
        var species = new[]
        {
            Species(root, field, phase2, woodlandSeed, BirchAlderLive.BirchSpeciesId),
            Species(root, field, phase2, woodlandSeed, BirchAlderLive.AlderSpeciesId),
        };
        var recruits = (state?.Recruits ?? Array.Empty<BirchAlderRecruit>()).Where(r => r.IsActive && extentOf.ContainsKey(r.AreaId))
            .Select(r => new BirchAlderRecruitMark(r.RecruitId, r.SpeciesId, r.AreaId, r.XM, r.ZM,
                MultiAreaUiReadouts.MapU(extentOf[r.AreaId], r.XM), MultiAreaUiReadouts.MapV(extentOf[r.AreaId], r.ZM),
                r.EstablishYear, r.HeightM)).ToArray();
        return new MultiAreaBirchAlderEcology(
            ScotsPineReadouts.Site(field),
            Array.AsReadOnly(species),
            Array.AsReadOnly(recruits),
            state?.Accounts ?? Array.Empty<BirchAlderYearAccount>(),
            BirchAlderEngine.QualityStemBuyerNote,
            TimberRule(),
            BirchAlderEngine.AlderHeartRotOnsetYears,
            BirchAlderLive.Evidence);
    }

    /// <summary>
    /// The timber rule, built from the Part 1 constants so the sentence can never drift from the numbers it describes.
    /// </summary>
    private static string TimberRule()
    {
        var birch = BirchAlderEngine.Profile(BirchAlderLive.BirchSpeciesId);
        var alder = BirchAlderEngine.Profile(BirchAlderLive.AlderSpeciesId);
        return string.Format(CultureInfo.InvariantCulture,
            "One provisional bulk figure of €{0:0} per green tonne for both species, at the card's own green density ({1} {2:0.###} t/m3, " +
            "{3} {4:0.###} t/m3). A mature straight or sound birch stem from {5:0} cm DBH, or a mature well-released alder clean bole " +
            "from {6:0} cm DBH, is a quality stem that earns bulk money only and says so. {3} is inspected for heart rot from age {7}; " +
            "a downgraded stem is reported as bulk firewood/pulp at the same price. No premium or specialist market is modelled.",
            BirchAlderEngine.BulkPriceEurPerTonne, birch.DisplayName, BirchAlderEngine.GreenDensityTPerM3(BirchAlderLive.BirchSpeciesId),
            alder.DisplayName, BirchAlderEngine.GreenDensityTPerM3(BirchAlderLive.AlderSpeciesId),
            BirchAlderEngine.BirchQualityStemMinimumDbhCm, BirchAlderEngine.AlderQualityStemMinimumDbhCm,
            BirchAlderEngine.AlderHeartRotOnsetYears);
    }

    private static BirchAlderSpeciesEcology Species(MultiAreaRoot root, SiteMoistureField field, MultiAreaPhase2State? phase2,
        ulong woodlandSeed, string speciesId)
    {
        int living = root.Areas.Sum(a => a.State.Trees.Count(t => t.IsLiving && phase2 is not null &&
            string.Equals(phase2.SpeciesIdOf(t.TreeId), speciesId, StringComparison.Ordinal)));
        int planted = phase2?.Juveniles.Count(j => j.IsActive && string.Equals(j.SpeciesId, speciesId, StringComparison.Ordinal)) ?? 0;
        int deadwood = root.Stage4?.Deadwood.Count(d => string.Equals(d.SpeciesId, speciesId, StringComparison.Ordinal)) ?? 0;
        int recruits = root.BirchAlder?.Recruits.Count(r => r.IsActive && string.Equals(r.SpeciesId, speciesId, StringComparison.Ordinal)) ?? 0;
        bool now = BirchAlderEngine.IsGoodSeedYear(speciesId, woodlandSeed, root.EcologicalYear);
        bool next = BirchAlderEngine.IsGoodSeedYear(speciesId, woodlandSeed, root.EcologicalYear + 1);
        var card = BirchAlderEngine.Profile(speciesId);
        string qualityTrigger = card.Timber.QualityStemInspectionTriggerDbhCm is { } band
            ? $"Quality-stem inspection from {band.Low:0}-{band.High:0} cm DBH."
            : $"Quality-stem inspection from {BirchAlderEngine.AlderQualityStemMinimumDbhCm:0} cm DBH (the card leaves the band open).";
        string note = speciesId == BirchAlderLive.BirchSpeciesId
            ? "Fast pioneer that loses diameter quickly when crowded. " + qualityTrigger
            : "Very fast early growth that slows sharply on wet sites. " + qualityTrigger + " Heart-rot inspection from age " +
              BirchAlderEngine.AlderHeartRotOnsetYears + ", and a downgrade only — never a death rule. Self-pruning, so thinning " +
              "matters more than pruning.";
        return new BirchAlderSpeciesEcology(speciesId, BirchAlderLive.DisplayName(speciesId), living, planted, deadwood, recruits, next, now,
            BirchAlderEngine.SaplingMaterialCostEurPerTree(speciesId), BirchAlderEngine.BulkPriceEurPerTonne,
            BirchAlderEngine.GreenDensityTPerM3(speciesId), card.Timber.QualityStemInspectionTriggerDbhCm?.Low
                ?? BirchAlderEngine.AlderQualityStemMinimumDbhCm, BirchAlderLive.MatureAgeYears(speciesId), note);
    }

    public static BirchAlderTreeView Tree(MultiAreaRoot root, SiteMoistureField field, string areaId, AnnualTree tree, float areaHa,
        NaturalProcesses.Senescence.SenescenceModelVersion senescenceModel = NaturalProcesses.Senescence.SenescenceModelVersion.Disabled)
    {
        string species = root.Phase2?.SpeciesIdOf(tree.TreeId) ?? Phase2Species.SitkaId;
        var moisture = field.At(tree.XM, tree.ZM);
        var cell = SpeciesMoistureTable.Cell(SiteMoistureLabels.TableSpeciesId(species), moisture);
        bool isNative = BirchAlderLive.IsBirchAlder(species);
        bool? inDomain = null, qualityUnpriced = null, heartRot = null;
        double? potential = null, adjusted = null, next = null, pruned = null, price = null, volume = null, tonnes = null, value = null;
        int? lifts = null;
        string? note = null, sortment = null, buyerNote = null, reason = null;
        bool lateLife = false;
        if (isNative)
        {
            var area = root.Areas.First(a => a.AreaId == areaId);
            var living = area.State.Trees.Where(t => t.IsLiving).ToArray();
            var stand = WorkRules.Summarize(area.State.Trees, areaHa);
            double top = living.Length == 0 ? 0.0 : living.Max(t => (double)t.HeightM);
            // The same start-of-year rack request the next annual step will make for this stem.
            var growth = BirchAlderAdult.Evaluate(tree, species, stand, top, field, senescenceModel);
            var domain = BirchAlderEngine.GrowthDomain(species);
            inDomain = growth.IsWithinTeachingDomain;
            potential = growth.PotentialDbhIncrementCm;
            adjusted = growth.SiteAdjustedDbhIncrementCm;
            lateLife = senescenceModel != NaturalProcesses.Senescence.SenescenceModelVersion.Disabled &&
                tree.AgeYears > NaturalProcesses.Senescence.LateLifeGrowth.CutoffAgeYears(species);            note = lateLife
                ? inDomain == true
                    ? "Mature " + BirchAlderLive.DisplayName(species) + " beyond the teaching age window: diameter growth continues at a " +
                      "gently slowing rate (DBH +" + adjusted!.Value.ToString("0.###", CultureInfo.InvariantCulture) + " cm this year)."
                    : "Mature " + BirchAlderLive.DisplayName(species) + " beyond the teaching age window: no diameter growth this year " +
                      "because the stand's stocking, basal area or top height is outside the supported range."
                : inDomain == true
                    ? "Inside the declared growth window (age " + domain.AgeYears.Low + "-" + domain.AgeYears.High + ", stocking " +
                      domain.StemsPerHectare.Low + "-" + domain.StemsPerHectare.High + " stems/ha, basal area " +
                      domain.BasalAreaM2PerHa.Low + "-" + domain.BasalAreaM2PerHa.High + " m2/ha, top height >= " +
                      domain.MinimumTopHeightM + " m)."
                    : "Outside the declared growth window: no DBH growth is modelled this year (age " + domain.AgeYears.Low + "-" +
                      domain.AgeYears.High + ", stocking " + domain.StemsPerHectare.Low + "-" + domain.StemsPerHectare.High +
                      " stems/ha, basal area " + domain.BasalAreaM2PerHa.Low + "-" + domain.BasalAreaM2PerHa.High + " m2/ha, top height >= " +
                      domain.MinimumTopHeightM + " m).";
            var pruning = root.Stage4?.PruningOf(tree.TreeId) ?? TreePruningState.Unpruned;
            lifts = pruning.Lifts;
            pruned = pruning.Lifts > 0 ? pruning.CrownBaseHeightM : 0.0;
            float nextLift = Phase2Pruning.NextLiftTargetM(pruning.Lifts, null);
            next = float.IsNaN(nextLift) ? null : nextLift;
            float stemVolM3 = FallenDeadwoodRecord.StemVolumeM3(tree.DbhCm, tree.HeightM);
            decimal vol = stemVolM3 <= 0f ? 0m : decimal.Floor((decimal)stemVolM3 * 1_000_000m) / 1_000_000m;
            float ci = CrownModel.WoodlandCompetition(tree,
                CrownModel.Woodland(root.Areas.SelectMany(a => a.State.Trees))).Ci;
            var grade = BirchAlderGrading.Grade(species, tree, vol, pruning, ci);
            sortment = grade.Sortment.ToString();
            price = (double)grade.UnitPriceEurPerTonne;
            volume = (double)grade.VolumeM3;
            tonnes = (double)grade.GreenTonnes;
            value = (double)grade.GrossValueEur;
            qualityUnpriced = grade.QualityStemUnpriced;
            heartRot = grade.HeartRotDowngrade;
            buyerNote = grade.BuyerNote;
            reason = grade.Reason;
        }
        return new BirchAlderTreeView(tree.TreeId, areaId, species, BirchAlderLive.DisplayName(species), moisture.ToString(),
            SiteMoistureLabels.ClassLabel(moisture), cell.Response.EstablishmentMultiplier, cell.Response.GrowthMultiplier,
            moisture == SiteMoistureClass.NeutralLegacy, SpeciesMoistureTable.HabitatProtectionCaution(moisture), isNative, inDomain,
            potential, adjusted, note, lifts, pruned, next, sortment, price, volume, tonnes, value, qualityUnpriced, heartRot, buyerNote,
            reason, isNative ? BirchAlderLive.Evidence : SiteMoistureLabels.EvidenceFor(field))
        { LateLifeContinuation = lateLife };
    }
}

internal sealed partial class MultiAreaContinuation
{
    /// <summary>The native broadleaf read-out of the committed root under one lock. Changes nothing.</summary>
    internal MultiAreaBirchAlderEcology ReadBirchAlderView()
    {
        lock (sync)
            return BirchAlderReadouts.Ecology(root,
                SiteFieldOf(root), woodlandSeed, ViewOf(root));
    }

    /// <summary>Read-only site and native broadleaf detail of one exact tree (inspector). A stale fence refuses; nothing changes.</summary>
    internal BirchAlderTreeView ReadBirchAlderTree(MultiAreaFence fence, string areaId, string treeId)
    {
        lock (sync)
        {
            RequireFence(fence);
            int index = AreaIndex(areaId);
            var tree = FindTree(index, treeId ?? string.Empty);
            if (tree is null)
            {
                if (!string.IsNullOrEmpty(treeId) && OwnerOf(treeId) is string owner)
                    throw new P1Refusal("MultiAreaWrongArea", "tree " + treeId + " belongs to " + owner + ", not " + areaId);
                throw new P1Refusal("UnknownTreeId", "no tree of this area has that exact ID");
            }
            var field = SiteFieldOf(root);
            return BirchAlderReadouts.Tree(root, field, areaId, tree, areas[index].AreaHa, senescenceModel);
        }
    }
}
