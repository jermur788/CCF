using SitkaP1.Core.NaturalProcesses.Senescence;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.SpeciesWave2.BirchAlder;

namespace SitkaP1.Core;

// Downy birch and Common alder Part 2 live wiring (SPEC-multi-2d-birch-alder-v1, T-07). The Part 1 module owns both profile
// cards, the moisture-table reads, the growth shapes and domains, the local-regeneration gates and seed-year schedule, the
// alder heart-rot inspection and the timber grading (EUR 42/t bulk, EUR 0.95 sapling, the honest quality-stem note); this
// file only connects them to map state. The few values declared below are the live-loop glue Part 1 deliberately left to
// Part 2 (seed search radius, recruit odds, juvenile growth, promotion size, maturity). Every one is a provisional
// gameplay teaching value, not an Irish measurement (D-059).

/// <summary>Live-loop identity and glue values for the two native wet-site broadleaves.</summary>
internal static class BirchAlderLive
{
    /// <summary>Live species IDs: the same strings as the Part 1 moisture table and profile cards.</summary>
    public const string BirchSpeciesId = SpeciesMoistureTable.DownyBirch;

    public const string AlderSpeciesId = SpeciesMoistureTable.CommonAlder;

    public static SpeciesProfileCard BirchProfile => BirchAlderEngine.BirchProfile;

    public static SpeciesProfileCard AlderProfile => BirchAlderEngine.AlderProfile;

    // ---- Local seed and natural recruitment [Calibration] ----
    /// <summary>A mature on-map stem of the same species within this distance of a gap cell centre counts as local seed.</summary>
    public const double SeedTreeSearchRadiusM = LiveLoopGlue.SeedTreeSearchRadiusM;

    /// <summary>Chance that one eligible gap cell gains one recruit in a good seed year, before the site establishment modifier.</summary>
    public const float BaseRecruitProbability = LiveLoopGlue.BaseRecruitProbability;

    public const float RecruitInitialHeightM = LiveLoopGlue.RecruitInitialHeightM;

    /// <summary>
    /// [Calibration] Bare/exposed mineral ground for the alder gate: a cell counts as exposed where the ground is effectively
    /// bare, or where a SpotClear patch overlaps the cell (<see cref="PatchOverlapsCell"/>). Part 1 takes this flag from the
    /// caller and models no soil.
    /// </summary>
    public const float BareGroundExposureThreshold = 0.10f;

    // ---- Juveniles (planted and natural) [Calibration] ----
    public const float JuvenileHeightGrowthMPerYear = LiveLoopGlue.JuvenileHeightGrowthMPerYear;

    /// <summary>Both species are light demanders: a juvenile dies in a cell darker than this.</summary>
    public const float JuvenileMinimumLight = LiveLoopGlue.JuvenileMinimumLight;

    public const float BrowseEscapeHeightM = LiveLoopGlue.BrowseEscapeHeightM;
    public const float SmotheringHeightM = LiveLoopGlue.SmotheringHeightM;
    public const float SmotheringExposure = LiveLoopGlue.SmotheringExposure;
    public const float PromotionHeightM = LiveLoopGlue.PromotionHeightM;

    // ---- Adults [Calibration] ----
    /// <summary>Generic-occupancy growing-space weight; neither card authors an ordinal class, so the reference weight is used.</summary>
    public const double GrowingSpaceWeight = LiveLoopGlue.GrowingSpaceWeight;

    /// <summary>Harvest maturity for the quality-stem path. Alder waits for the heart-rot onset so the lesson can be seen.</summary>
    public const int BirchMatureAgeYears = 40;

    public const int AlderMatureAgeYears = 45;

    public static string Evidence =>
        "Downy birch and Common alder: cards, moisture gates, growth shapes and domains, seed-year schedule, gap thresholds, " +
        "EUR 42/t bulk price, EUR 0.95 sapling and the alder heart-rot inspection are Part 1 values; the 30 m seed search, " +
        "25 % recruit odds, 0.40 m/yr juvenile growth, 3.0 m promotion, 40/45-year maturity and the bare-ground alder gate " +
        "are live-loop glue. All are provisional teaching estimates, not Irish yield predictions.";

    public static bool IsBirch(string? speciesId) => string.Equals(speciesId, BirchSpeciesId, StringComparison.Ordinal);

    public static bool IsAlder(string? speciesId) => string.Equals(speciesId, AlderSpeciesId, StringComparison.Ordinal);

    public static bool IsBirchAlder(string? speciesId) => IsBirch(speciesId) || IsAlder(speciesId);

    public static string DisplayName(string speciesId) =>
        IsBirch(speciesId) ? "Downy birch" : IsAlder(speciesId) ? "Common alder" : speciesId;

    public static int MatureAgeYears(string speciesId) => IsBirch(speciesId) ? BirchMatureAgeYears : AlderMatureAgeYears;

    public static string RecruitIdFor(string speciesId, int number) =>
        (IsBirch(speciesId) ? "BR" : "AR") + number.ToString("0000", System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>The bare-ground flag the alder regeneration gate needs at one cell.</summary>
    public static bool ExposedMineralGround(bool hasSpotPatch, float exposure) =>
        hasSpotPatch || exposure < BareGroundExposureThreshold;

    /// <summary>
    /// [Calibration] True when a spot-cleared circle shares some area with one square ground cell. Any shared area counts, however
    /// small: this is a simple game rule, not a measured amount of seedbed. Touching an edge or corner at a single point shares no
    /// area, so it does not count. The whole square is used, even where a lane line or the woodland edge cuts through the cell,
    /// because light and undergrowth are also stored for the whole cell. The patch's lane does not matter: a lane line is no
    /// barrier on the ground. A patch on a shared edge or corner therefore counts for every cell it reaches into.
    /// </summary>
    public static bool PatchOverlapsCell(SpotPatch patch, int cellColumn, int cellRow, double cellSizeM)
    {
        // The point of the cell nearest to the circle's centre (the centre itself when it lies inside the cell).
        double nearestX = Math.Clamp((double)patch.XM, cellColumn * cellSizeM, (cellColumn + 1) * cellSizeM);
        double nearestZ = Math.Clamp((double)patch.ZM, cellRow * cellSizeM, (cellRow + 1) * cellSizeM);
        double dx = patch.XM - nearestX, dz = patch.ZM - nearestZ;
        double radius = patch.RadiusM;
        return dx * dx + dz * dz < radius * radius;
    }
}

/// <summary>One natural local-seed recruit of either species (an individual, like a planted juvenile). Dead or promoted ones stay listed.</summary>
internal sealed record BirchAlderRecruit(string RecruitId, string SpeciesId, string AreaId, float XM, float ZM, int EstablishYear,
    float AgeYears, float HeightM, bool Alive, string? PromotedTreeId, int DeathYear, string? DeathCause, int LastAssessmentYear)
{
    public bool IsActive => Alive && PromotedTreeId is null;

    /// <summary>Deer browse history of the leading shoot; never browsed by default (see <see cref="JuvenileBrowseHistory"/>).</summary>
    public JuvenileBrowseHistory BrowseHistory { get; init; } = JuvenileBrowseHistory.Unbrowsed;
}

/// <summary>
/// One year of the two native broadleaves: the separate seed-year status, recruitment and promotion counts per species, plus
/// the shared establishment and juvenile tallies and each species' adult growth-domain counts (diagnostics).
/// </summary>
internal sealed record BirchAlderYearAccount(int YearBefore, int YearAfter,
    bool BirchGoodSeedYear, bool AlderGoodSeedYear,
    int BirchMatureSeedTrees, int AlderMatureSeedTrees,
    int BirchEligibleCells, int AlderEligibleCells,
    int BirchRecruited, int AlderRecruited,
    int EstablishmentDeaths, int JuvenileDeaths, int Promoted,
    int BirchAdultsGrowing, int BirchAdultsOutsideDomain,
    int AlderAdultsGrowing, int AlderAdultsOutsideDomain);

/// <summary>
/// The Downy birch / Common alder part of the one commit root (optional; null on every woodland that never chose the
/// wet-valley layout or planted either species, so their roots, tokens and saves are unchanged). Adults are named in the
/// Phase 2 species map and planted juveniles live in the Phase 2 juvenile list with the species IDs above; this record holds
/// the local-seed recruits and the yearly accounts Phase 2 does not.
/// </summary>
internal sealed record MultiAreaBirchAlderState(
    IReadOnlyList<BirchAlderRecruit> Recruits,
    int NextRecruitNumber,
    IReadOnlyList<BirchAlderYearAccount> Accounts)
{
    public static MultiAreaBirchAlderState Create() =>
        new(Array.Empty<BirchAlderRecruit>(), 1, Array.Empty<BirchAlderYearAccount>());

    public bool HasActiveRecruits => Recruits.Any(recruit => recruit.IsActive);
}

/// <summary>The tree IDs that start as Downy birch or Common alder in the Wet Valley &amp; Slope preset.</summary>
internal sealed record BirchAlderGenesis(IReadOnlyList<string> BirchTreeIds, IReadOnlyList<string> AlderTreeIds);

/// <summary>Running adult growth-domain counts of one species in one year (diagnostics only).</summary>
internal sealed class BirchAlderAdultTally
{
    public int Growing, OutsideDomain;
}

/// <summary>Per-rack context handed to the Phase 2 adult step when a woodland has native broadleaf state.</summary>
internal sealed class BirchAlderRackContext
{
    private readonly Func<string, string> speciesOf;

    public BirchAlderRackContext(SiteMoistureField field, Func<string, string> speciesOf, BirchAlderAdultTally birch,
        BirchAlderAdultTally alder)
    {
        Field = field;
        this.speciesOf = speciesOf;
        Birch = birch;
        Alder = alder;
    }

    public SiteMoistureField Field { get; }

    public BirchAlderAdultTally Birch { get; }

    public BirchAlderAdultTally Alder { get; }

    public bool IsNative(string treeId) => BirchAlderLive.IsBirchAlder(speciesOf(treeId));

    public string SpeciesOf(string treeId) => speciesOf(treeId);

    public BirchAlderAdultTally TallyFor(string liveSpeciesId) => BirchAlderLive.IsBirch(liveSpeciesId) ? Birch : Alder;
}

/// <summary>Downy birch and Common alder adult growth (Part 1 increment) and C2 crowns (Part 1 card crown fit).</summary>
internal static class BirchAlderAdult
{
    private static float Floor => (float)CrownProfile.MinimumRadiusM;

    /// <summary>[Calibration] C2 relaxation rate shared with the Sitka reference profile; neither broadleaf card authors one.</summary>
    public static float CrownRelaxation => SpeciesProfile.Sitka.CrownRelaxation;

    public static float Ci50(string liveSpeciesId) => (float)BirchAlderEngine.Profile(liveSpeciesId).Crown.Ci50Default;

    public static float PotentialRadiusM(string liveSpeciesId, float dbhCm) =>
        (float)BirchAlderEngine.Profile(liveSpeciesId).Crown.ComputePotentialCrownRadiusM(dbhCm);

    /// <summary>r_target = max(0.1, r_pot(DBH) / sqrt(1 + CI/Ci50) · 0.92^lifts), the C2 target with the card's own r_pot and Ci50.</summary>
    public static float TargetRadiusM(string liveSpeciesId, float dbhCm, float ci, int pruningLifts = 0) =>
        MathF.Max(Floor, PotentialRadiusM(liveSpeciesId, dbhCm) / MathF.Sqrt(1f + ci / Ci50(liveSpeciesId)) *
            PruningRules.TargetFactor(pruningLifts));

    public static float NextRadiusM(string liveSpeciesId, float radiusM, float dbhCm, float ci, int pruningLifts) =>
        MathF.Max(Floor, radiusM + (TargetRadiusM(liveSpeciesId, dbhCm, ci, pruningLifts) - radiusM) * CrownRelaxation);

    /// <summary>
    /// One year of a living Downy birch or Common alder. DBH: the Part 1 site-adjusted increment for the tree's age and its
    /// rack's stocking, basal area and top height (no DBH growth outside the declared teaching window). Height: the shared
    /// Stage 4 height step scaled by the moisture growth modifier ([Calibration]; Part 1 supplies DBH only). Crown: C2 relaxation.
    /// </summary>
    public static AnnualTree Grow(AnnualTree tree, string liveSpeciesId, float woodlandCi, AnnualStand rackStand, double topHeightM,
        SiteMoistureField field, Stage4Options options, int pruningLifts, BirchAlderAdultTally? tally,
        SenescenceModelVersion senescenceModel = SenescenceModelVersion.Disabled)
    {
        if (!tree.IsLiving) return tree;
        var growth = Evaluate(tree, liveSpeciesId, rackStand, topHeightM, field, senescenceModel);
        if (tally is not null)
        {
            if (growth.IsWithinTeachingDomain) tally.Growing++;
            else tally.OutsideDomain++;
        }
        var shared = AnnualRules.GrowStage4(tree, woodlandCi, options.SiteAt(tree), options.GrowthAgePhases, pruningLifts);
        float heightGain = (shared.HeightM - tree.HeightM) * (float)growth.Site.Response.GrowthMultiplier;
        float dbh = Math.Clamp(tree.DbhCm + (float)(growth.SiteAdjustedDbhIncrementCm ?? 0.0), 1f, 200f);
        float height = Math.Clamp(tree.HeightM + heightGain, 0.1f, 60f);
        float radius = NextRadiusM(liveSpeciesId, tree.CrownRadiusM, dbh, woodlandCi, pruningLifts);
        return tree with { AgeYears = checked(tree.AgeYears + 1), DbhCm = dbh, HeightM = height, CrownRadiusM = radius };
    }

    /// <summary>The Part 1 growth evaluation for one stem in its rack (also used by the inspector).</summary>
    public static BirchAlderGrowthResult Evaluate(AnnualTree tree, string liveSpeciesId, AnnualStand rackStand, double topHeightM,
        SiteMoistureField field, SenescenceModelVersion senescenceModel = SenescenceModelVersion.Disabled)
    {
        SiteMoistureClass moisture = field.At(tree.XM, tree.ZM);
        var growth = BirchAlderEngine.EvaluateGrowth(new BirchAlderGrowthRequest(liveSpeciesId, tree.AgeYears, rackStand.StemsPerHa,
            rackStand.BasalAreaM2PerHa, topHeightM, moisture));
        if (growth.PotentialDbhIncrementCm is not null || senescenceModel == SenescenceModelVersion.Disabled ||
            tree.AgeYears <= LateLifeGrowth.CutoffAgeYears(liveSpeciesId))
            return growth;
        // Beyond the teaching window the Part 1 continuation keeps a gently tapering increment instead of stopping.
        LateLifeGrowthResult late = LateLifeGrowth.EvaluateGrowth(new LateLifeGrowthRequest(liveSpeciesId, tree.AgeYears,
            rackStand.StemsPerHa, rackStand.BasalAreaM2PerHa, topHeightM, moisture));
        return late.IsAvailable
            ? new BirchAlderGrowthResult(liveSpeciesId, BirchAlderEngine.Site(liveSpeciesId, moisture), late.PotentialDbhIncrementCm,
                late.SiteAdjustedDbhIncrementCm)
            : growth;
    }

    /// <summary>A new adult (natural or planted): DBH = clamp(1.5·H, 2, 20) cm (the shared promotion rule), r_0 = the card's C2 target.</summary>
    public static AnnualTree NewAdult(string liveSpeciesId, string treeId, float xM, float zM, int ageYears, float heightM,
        AnnualTree[] woodland)
    {
        float dbh = Math.Clamp(heightM * Stage5Constants.PromotionDbhCmPerMetreHeight, Stage5Constants.PromotionDbhMinCm,
            Stage5Constants.PromotionDbhMaxCm);
        var probe = new AnnualTree(treeId, xM, zM, ageYears, dbh, heightM, 0f);
        float ci = CrownModel.WoodlandCompetition(probe, woodland).Ci;
        return probe with { CrownRadiusM = TargetRadiusM(liveSpeciesId, dbh, ci) };
    }
}

/// <summary>The live inputs of one native broadleaf grade, read from map state and handed straight to the Part 1 engine.</summary>
internal static class BirchAlderGrading
{
    public static BirchAlderTimberResult Grade(string liveSpeciesId, AnnualTree tree, decimal volumeM3, TreePruningState pruning,
        float woodlandCi) =>
        // Part 1's StandAgeYears is documented as the stand age at felling and drives the heart-rot inspection; the live loop has
        // no stand clock for one stem, so a stem's own persisted age is passed. The Part 1 reason string therefore reads as the
        // stem's age, which is what the player sees on that tree.
        BirchAlderEngine.GradeTimber(new BirchAlderTimberRequest(liveSpeciesId, StableStemSeed(tree.TreeId), volumeM3,
            IsMature: tree.AgeYears >= BirchAlderLive.MatureAgeYears(liveSpeciesId),
            DbhCm: tree.DbhCm,
            HasQualityStemForm: HasQualityStemForm(liveSpeciesId, pruning, woodlandCi),
            StandAgeYears: tree.AgeYears));

    /// <summary>
    /// [Calibration] Part 1 takes stem form from the caller and models no defect or taper. Live proxy: a pruned stem is on the
    /// quality-stem path for either species; an unpruned alder also qualifies when it is well released (a finite Hegyi CI at or
    /// below its own Ci50), because the card describes a self-pruning clean bole. A missing competition index (NaN) is never
    /// "well released". Birch has no such shortcut.
    /// </summary>
    private static bool HasQualityStemForm(string liveSpeciesId, TreePruningState pruning, float woodlandCi) =>
        pruning.Lifts > 0 ||
        (BirchAlderLive.IsAlder(liveSpeciesId) && float.IsFinite(woodlandCi) && woodlandCi <= BirchAlderAdult.Ci50(liveSpeciesId));

    /// <summary>
    /// A stable per-stem identity for the alder heart-rot inspection: an FNV-1a hash of the persisted TreeId. The same tree
    /// always grades the same way, in any call order, and no RNG stream is consumed. Part 1's pure hash does the rest.
    /// </summary>
    internal static ulong StableStemSeed(string treeId)
    {
        ulong hash = 0xCBF29CE484222325UL;
        foreach (char c in treeId)
        {
            hash ^= c;
            hash *= 0x100000001B3UL;
        }
        return hash;
    }
}

/// <summary>The outcome of one birch/alder year.</summary>
internal sealed record BirchAlderAnnualResult(MultiAreaPhase2State NextPhase2, MultiAreaBirchAlderState NextState,
    IReadOnlyDictionary<string, IReadOnlyList<AnnualTree>> PromotedTrees, BirchAlderYearAccount Account);

/// <summary>
/// The native broadleaf regeneration year, run after the Phase 2 step on its next state: planted juvenile saplings of either
/// species and natural recruits grow, die or promote on this year's cell light and covers, then local seed fills eligible gap
/// cells. Downy birch is completed before Common alder, so neither species' rolls depend on the other's order.
/// </summary>
internal static class BirchAlderAnnual
{
    public static BirchAlderAnnualResult Step(MultiAreaBirchAlderState start, MultiAreaPhase2State phase2,
        MultiAreaStage5State stage5, IReadOnlyList<Stage5AreaInput> areas, SiteMoistureField field, ulong woodlandSeed,
        int yearAfter, BirchAlderAdultTally birchAdults, BirchAlderAdultTally alderAdults,
        IReadOnlyList<ScotsPineRecruit>? pineRecruits = null)
    {
        int year = checked(yearAfter - 1);
        float pressure = stage5.Options.BackgroundBrowsePressure;
        var locate = Phase2Annual.Locator(stage5);
        var byArea = areas.ToDictionary(area => area.AreaId, StringComparer.Ordinal);
        var woodland = CrownModel.Woodland(areas.SelectMany(area => area.Trees));
        var existingIds = areas.SelectMany(area => area.Trees).Select(tree => tree.TreeId).ToHashSet(StringComparer.Ordinal);
        var speciesMap = new Dictionary<string, string>(phase2.TreeSpecies, StringComparer.Ordinal);
        var promoted = areas.ToDictionary(area => area.AreaId, _ => new List<AnnualTree>(), StringComparer.Ordinal);
        var forkedTrees = new Dictionary<string, float>(phase2.BrowseForkedTrees, StringComparer.Ordinal);
        int establishmentDeaths = 0, juvenileDeaths = 0, promotedCount = 0;

        (Stage5Cell Cell, int Area, int Index)? CellAt(float x, float z) =>
            locate(x, z) is var (a, c) ? (stage5.Areas[a].Cells[c], a, c) : null;

        void Promote(string treeId, string liveSpeciesId, string areaId, float x, float z, float age, float height,
            JuvenileBrowseHistory browseHistory)
        {
            if (!existingIds.Add(treeId)) throw new P1Refusal("Stage5TreeIdNotUnique", "a promoted tree ID already exists: " + treeId);
            var tree = BirchAlderAdult.NewAdult(liveSpeciesId, treeId, x, z, Math.Max(1, (int)Math.Round(age, MidpointRounding.ToEven)),
                height, woodland);
            promoted[areaId].Add(tree);
            speciesMap[treeId] = liveSpeciesId;
            BrowseFormDamageRules.Inherit(forkedTrees, treeId, browseHistory);
            promotedCount++;
        }

        // 1. Planted juvenile saplings of either species (Phase 2 list), ordinal juvenile ID order.
        var juveniles = phase2.Juveniles.ToDictionary(j => j.JuvenileId, StringComparer.Ordinal);
        foreach (var juvenile in phase2.Juveniles.Where(j => j.IsActive && BirchAlderLive.IsBirchAlder(j.SpeciesId))
                     .OrderBy(j => j.JuvenileId, StringComparer.Ordinal))
        {
            if (CellAt(juvenile.XM, juvenile.ZM) is not var (cell, _, _)) continue;
            int seed = byArea[juvenile.AreaId].SimulationSeed;
            float age = juvenile.AgeYears + 1f;
            // First assessed year only: planting establishment on a site whose modifier is below 1 (no draw on a neutral site).
            float establishment = field.EstablishmentMultiplier(juvenile.SpeciesId, juvenile.XM, juvenile.ZM);
            if (juvenile.LastAssessmentYear < 0 && establishment < 1f &&
                Phase2Random.Roll(RngSalts.BirchAlderEstablishment + juvenile.JuvenileId, yearAfter, seed) >= establishment)
            {
                juveniles[juvenile.JuvenileId] = juvenile with
                {
                    AgeYears = age, Alive = false, DeathYear = yearAfter, DeathCause = "establishment", LastAssessmentYear = yearAfter,
                };
                establishmentDeaths++;
                continue;
            }
            bool sheltered = Phase2Annual.AccessAt(phase2.Shelters, juvenile.XM, juvenile.ZM, yearAfter) == 0f;
            float exposure = Phase2Annual.ExposureAt(phase2.Patches, juvenile.XM, juvenile.ZM, (cell.Bramble, cell.Bracken));
            var outcome = Juvenile(juvenile.HeightM, cell.Light, exposure, sheltered, pressure,
                field.GrowthMultiplier(juvenile.SpeciesId, juvenile.XM, juvenile.ZM));
            var updated = juvenile with
            {
                AgeYears = age, HeightM = outcome.Height, LastYearBrowsed = outcome.Browsed,
                LastBrowseProbability = outcome.Browsed ? pressure : 0f, LastVegetationLossProbability = exposure,
                LastAssessmentYear = yearAfter,
            };
            if (outcome.DeathCause is string cause)
            {
                juveniles[juvenile.JuvenileId] = updated with { Alive = false, DeathYear = yearAfter, DeathCause = cause };
                juvenileDeaths++;
                continue;
            }
            // Stem-form damage records the browse outcome decided above (no extra draw), at the pre-growth height.
            updated = updated with
            {
                BrowseHistory = BrowseFormDamageRules.Advance(juvenile.BrowseHistory, outcome.Browsed, yearAfter, juvenile.HeightM),
            };
            if (outcome.Height >= BirchAlderLive.PromotionHeightM)
            {
                string treeId = "PL-" + juvenile.JuvenileId;
                Promote(treeId, juvenile.SpeciesId, juvenile.AreaId, juvenile.XM, juvenile.ZM, age, outcome.Height, updated.BrowseHistory);
                updated = updated with { PromotedTreeId = treeId };
            }
            juveniles[juvenile.JuvenileId] = updated;
        }

        // 2. Natural recruits, ordinal recruit ID order (they are never browsed under a shelter: none exist for them). A recruit
        //    reads the vegetation exposure of the exact point, exactly as a planted sapling does, so a SpotClear helps both.
        var recruits = start.Recruits.ToList();
        for (int r = 0; r < recruits.Count; r++)
        {
            var recruit = recruits[r];
            if (!recruit.IsActive || CellAt(recruit.XM, recruit.ZM) is not var (cell, _, _)) continue;
            float age = recruit.AgeYears + 1f;
            float exposure = Phase2Annual.ExposureAt(phase2.Patches, recruit.XM, recruit.ZM, (cell.Bramble, cell.Bracken));
            var outcome = Juvenile(recruit.HeightM, cell.Light, exposure, sheltered: false, pressure,
                field.GrowthMultiplier(recruit.SpeciesId, recruit.XM, recruit.ZM));
            var updated = recruit with { AgeYears = age, HeightM = outcome.Height, LastAssessmentYear = yearAfter };
            if (outcome.DeathCause is string cause)
            {
                recruits[r] = updated with { Alive = false, DeathYear = yearAfter, DeathCause = cause };
                juvenileDeaths++;
                continue;
            }
            updated = updated with
            {
                BrowseHistory = BrowseFormDamageRules.Advance(recruit.BrowseHistory, outcome.Browsed, yearAfter, recruit.HeightM),
            };
            if (outcome.Height >= BirchAlderLive.PromotionHeightM)
            {
                string treeId = "PN-" + recruit.RecruitId;
                Promote(treeId, recruit.SpeciesId, recruit.AreaId, recruit.XM, recruit.ZM, age, outcome.Height, updated.BrowseHistory);
                updated = updated with { PromotedTreeId = treeId };
            }
            recruits[r] = updated;
        }

        // 3. Local-seed recruitment, one species at a time: Downy birch first, then Common alder.
        int nextRecruit = start.NextRecruitNumber;
        // Occupied cells: living adults, active saplings and active recruits. A recruit is never created in a cell that already
        // holds a living stem, so recruitment fills real gaps rather than doubling up under an existing crown.
        var occupancy = new HashSet<(int, int)>();
        foreach (var area in areas)
            foreach (var tree in area.Trees.Where(tree => tree.IsLiving))
                if (locate(tree.XM, tree.ZM) is var (a, c)) occupancy.Add((a, c));
        foreach (var j in juveniles.Values.Where(j => j.IsActive && BirchAlderLive.IsBirchAlder(j.SpeciesId)))
            if (locate(j.XM, j.ZM) is var (a, c)) occupancy.Add((a, c));
        foreach (var rec in recruits.Where(rec => rec.IsActive))
            if (locate(rec.XM, rec.ZM) is var (a, c)) occupancy.Add((a, c));
        if (pineRecruits is not null)
        {
            foreach (var j in juveniles.Values.Where(j => j.IsActive && ScotsPineLive.IsPine(j.SpeciesId)))
                if (locate(j.XM, j.ZM) is var (a, c)) occupancy.Add((a, c));
            foreach (var rec in pineRecruits.Where(rec => rec.IsActive))
                if (locate(rec.XM, rec.ZM) is var (a, c)) occupancy.Add((a, c));
        }
        // A stem promoted earlier in this same year has left its cell but is not yet in the merged rosters, so add it too.
        foreach (var promotedTree in promoted.Values.SelectMany(trees => trees))
            if (locate(promotedTree.XM, promotedTree.ZM) is var (a, c)) occupancy.Add((a, c));

        var eligible = new int[2];
        var recruited = new int[2];
        var matureSeedTrees = new int[2];
        var goodSeedYear = new bool[2];
        string[] speciesOrder = { BirchAlderLive.BirchSpeciesId, BirchAlderLive.AlderSpeciesId };
        for (int s = 0; s < speciesOrder.Length; s++)
        {
            string speciesId = speciesOrder[s];
            goodSeedYear[s] = BirchAlderEngine.IsGoodSeedYear(speciesId, woodlandSeed, year);
            var seedTrees = woodland.Where(tree => string.Equals(speciesMap.GetValueOrDefault(tree.TreeId), speciesId, StringComparison.Ordinal) &&
                tree.AgeYears >= BirchAlderEngine.MinimumSeedTreeAgeYears(speciesId)).ToArray();
            matureSeedTrees[s] = seedTrees.Length;
            if (!goodSeedYear[s] || seedTrees.Length == 0) continue;
            double radiusSq = BirchAlderLive.SeedTreeSearchRadiusM * BirchAlderLive.SeedTreeSearchRadiusM;
            for (int a = 0; a < stage5.Areas.Count; a++)
            {
                var input = byArea[stage5.Areas[a].AreaId];
                var cells = stage5.Areas[a].Cells;
                for (int c = 0; c < cells.Count; c++)
                {
                    var cell = cells[c];
                    if (occupancy.Contains((a, c)) || !Stage5Promotion.StrictlyInside(input.Polygon, cell.CentreXM, cell.CentreZM, input.CustomLane, input.AreaId)) continue;
                    int? oldest = null;
                    foreach (var tree in seedTrees)
                    {
                        double dx = tree.XM - cell.CentreXM, dz = tree.ZM - cell.CentreZM;
                        if (dx * dx + dz * dz <= radiusSq && (oldest is null || tree.AgeYears > oldest)) oldest = tree.AgeYears;
                    }
                    if (oldest is null) continue;
                    float exposure = Phase2Annual.ExposureAt(phase2.Patches, cell.CentreXM, cell.CentreZM, (cell.Bramble, cell.Bracken));
                    bool hasPatch = phase2.Patches.Any(patch =>
                        BirchAlderLive.PatchOverlapsCell(patch, cell.Column, cell.Row, stage5.Options.GridCellM));
                    var gate = BirchAlderEngine.EvaluateRegeneration(new BirchAlderRegenerationRequest(speciesId, woodlandSeed, year,
                        oldest, Math.Clamp((double)cell.Light, 0.0, 1.0), Math.Clamp((double)MathF.Max(cell.Bramble, cell.Bracken), 0.0, 1.0),
                        field.At(cell.CentreXM, cell.CentreZM), BirchAlderLive.ExposedMineralGround(hasPatch, exposure)));
                    if (!gate.CanRegenerate) continue;
                    eligible[s]++;
                    double chance = BirchAlderLive.BaseRecruitProbability * gate.EstablishmentMultiplier;
                    string key = RngSalts.BirchAlderRecruitment + speciesId + "-" + input.AreaId + "-" +
                        cell.Column.ToString(System.Globalization.CultureInfo.InvariantCulture) + "-" +
                        cell.Row.ToString(System.Globalization.CultureInfo.InvariantCulture);
                    if (Phase2Random.Roll(key, yearAfter, input.SimulationSeed) >= chance) continue;
                    recruits.Add(new BirchAlderRecruit(BirchAlderLive.RecruitIdFor(speciesId, nextRecruit++), speciesId, input.AreaId,
                        cell.CentreXM, cell.CentreZM, yearAfter, 1f, BirchAlderLive.RecruitInitialHeightM, true, null, -1, null, yearAfter));
                    occupancy.Add((a, c));
                    recruited[s]++;
                }
            }
        }

        var account = new BirchAlderYearAccount(year, yearAfter, goodSeedYear[0], goodSeedYear[1], matureSeedTrees[0], matureSeedTrees[1],
            eligible[0], eligible[1], recruited[0], recruited[1], establishmentDeaths, juvenileDeaths, promotedCount,
            birchAdults.Growing, birchAdults.OutsideDomain, alderAdults.Growing, alderAdults.OutsideDomain);
        var nextPhase2 = phase2 with
        {
            TreeSpecies = speciesMap,
            Juveniles = Array.AsReadOnly(phase2.Juveniles.Select(j => juveniles[j.JuvenileId]).ToArray()),
            BrowseForkedTrees = forkedTrees.Count == phase2.BrowseForkedTrees.Count ? phase2.BrowseForkedTrees : forkedTrees,
        };
        var nextState = start with
        {
            Recruits = recruits.AsReadOnly(),
            NextRecruitNumber = nextRecruit,
            Accounts = Array.AsReadOnly(start.Accounts.Append(account).ToArray()),
        };
        return new BirchAlderAnnualResult(nextPhase2, nextState,
            promoted.ToDictionary(pair => pair.Key, pair => (IReadOnlyList<AnnualTree>)pair.Value.OrderBy(t => t.TreeId, StringComparer.Ordinal)
                .ToArray(), StringComparer.Ordinal), account);
    }

    /// <summary>
    /// One deterministic juvenile year ([Calibration]): death in a cell darker than 0.20 or when smothered below 1.0 m; otherwise
    /// growth = 0.40 m · min(1, light / 0.60) · moisture growth modifier, reduced by the browse pressure when unsheltered below 1.5 m.
    /// </summary>
    internal static (float Height, bool Browsed, string? DeathCause) Juvenile(float height, float light, float exposure, bool sheltered,
        float pressure, float growthMultiplier)
    {
        if (light < BirchAlderLive.JuvenileMinimumLight) return (height, false, "light");
        if (height < BirchAlderLive.SmotheringHeightM && exposure >= BirchAlderLive.SmotheringExposure) return (height, false, "vegetation");
        bool browsed = !sheltered && pressure > 0f && height < BirchAlderLive.BrowseEscapeHeightM;
        float lightFactor = MathF.Min(1f, light / LiveLoopGlue.JuvenileLightHalfSaturation);
        float gain = BirchAlderLive.JuvenileHeightGrowthMPerYear * lightFactor * growthMultiplier * (browsed ? 1f - pressure : 1f);
        return (height + MathF.Max(0f, gain), browsed, null);
    }
}
