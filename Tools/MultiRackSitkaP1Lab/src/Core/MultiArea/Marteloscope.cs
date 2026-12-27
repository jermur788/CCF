namespace SitkaP1.Core;

// MULTI-2D-ENGINE-FOUNDATION-V1 R1/R3: marteloscope-style decision support. Everything in this file is a pure, read-only
// derivation from the committed stand (positions, DBH, height, crown radius, age): no RNG, no clock, no I/O and no effect on
// growth, mortality, saves, tokens or fingerprints. Every threshold is a [GAMEPLAY CALIBRATION] chosen so that each class and
// tag occurs on the benchmark stands (MA-1 and the 0.64 ha Forest Maker presets); none is a measured timber-grading rule.
// Before checking for close release rivals, CropCandidateSpacing drops stems queued
// for felling or inside a designated Crop Tree's hard spacing floor, caps tight pockets of candidates, and then promotes the
// best eligible stem of any patch left uncovered (still pure and read-only).
// Habitat candidates are a short, spaced shortlist of the strongest habitat features (HabitatCandidateSelection). The Crop rules
// still exclude every stem with a habitat structure, so a stem that leaves the Habitat shortlist never becomes a Crop candidate.

/// <summary>Timber quality class of one living stem (marteloscope grading, simplified).</summary>
public enum TimberQualityClass
{
    /// <summary>Straight single bole, clean lower trunk: prime sawlog potential.</summary>
    ClassA = 0,

    /// <summary>Minor sweep or moderate branching: standard sawlog / palletwood.</summary>
    ClassB = 1,

    /// <summary>Major defect (fork/double leader, coarse wolf-tree limbs, rot/cavity pocket): low timber value.</summary>
    ClassC = 2,
}

/// <summary>Crown vigor (crown class) of one living stem, from its height relative to the stand's top height.</summary>
public enum CrownVigor
{
    Dominant = 0,
    CoDominant = 1,
    Subdominant = 2,
    Suppressed = 3,
}

/// <summary>The fixed defect-note vocabulary. Exactly one note is assigned to every living stem.</summary>
internal static class DefectNotes
{
    internal const string StraightBole = "Straight bole";
    internal const string MinorSweep = "Minor sweep";
    internal const string ForkedStem = "Forked stem";
    internal const string CoarseBranching = "Coarse branching";
    internal const string TrunkCavity = "Trunk cavity";

    internal static readonly IReadOnlyList<string> All =
        Array.AsReadOnly(new[] { StraightBole, MinorSweep, ForkedStem, CoarseBranching, TrunkCavity });

    /// <summary>The notes that describe significant ecological structure (habitat-candidate defects).</summary>
    internal static bool IsHabitatStructure(string note) =>
        note == ForkedStem || note == CoarseBranching || note == TrunkCavity;

    /// <summary>The quality class a note implies: Straight bole → A, Minor sweep → B, the three major defects → C.</summary>
    internal static TimberQualityClass ClassOf(string note) => note switch
    {
        StraightBole => TimberQualityClass.ClassA,
        MinorSweep => TimberQualityClass.ClassB,
        ForkedStem or CoarseBranching or TrunkCavity => TimberQualityClass.ClassC,
        _ => throw new P1Refusal("MarteloscopeDefectUnknown", "unknown defect note: " + note),
    };
}

/// <summary>
/// The marteloscope calibration. Every value is a [GAMEPLAY CALIBRATION] unless marked otherwise.
/// </summary>
internal static class MarteloscopeCalibration
{
    /// <summary>
    /// [FORESTRY CONVENTION] Top height is the mean height of the 100 largest-DBH stems per hectare (rounded, at least 1 and at
    /// most every living stem; DBH ties broken by ordinal tree ID).
    /// </summary>
    internal const double TopHeightStemsPerHa = 100.0;

    // Crown vigor from relative height h / top height. [GAMEPLAY CALIBRATION]
    internal const double DominantMinRelativeHeight = 0.95;
    internal const double CoDominantMinRelativeHeight = 0.85;
    internal const double SubdominantMinRelativeHeight = 0.70;

    /// <summary>[GAMEPLAY CALIBRATION] One-step vigor demotion when Hegyi CI ≥ 1.5 × the stand median CI (crowded crown).</summary>
    internal const double CrowdedCiRatio = 1.5;

    /// <summary>[GAMEPLAY CALIBRATION] One-step vigor demotion when crown diameter / height &lt; 0.15 (squeezed crown).</summary>
    internal const double NarrowCrownSpreadRatio = 0.15;

    // Defect notes, first match wins (cavity, fork, coarse branching, minor sweep, else straight bole). [GAMEPLAY CALIBRATION]
    /// <summary>Trunk cavity: a veteran stem of at least this age …</summary>
    internal const int CavityMinAgeYears = 60;
    /// <summary>… and at least this DBH (decay-pocket proxy for large old trees).</summary>
    internal const float CavityMinDbhCm = 40f;
    /// <summary>Forked stem: DBH rank in the top 25 % of the stand …</summary>
    internal const double ForkMaxDbhRankFraction = 0.25;
    /// <summary>… with slenderness (height/DBH) below 0.80 × the stand median (height lagging a large diameter).</summary>
    internal const double ForkMaxSlendernessRatio = 0.80;
    /// <summary>Coarse branching: Hegyi CI below 0.5 × the stand median (open-grown) …</summary>
    internal const double CoarseMaxCiRatio = 0.5;
    /// <summary>… crown diameter / height at least 0.22 (wide crown) …</summary>
    internal const double CoarseMinCrownSpreadRatio = 0.22;
    /// <summary>… and slenderness below the stand median (stocky wolf-tree form).</summary>
    internal const double CoarseMaxSlendernessRatio = 1.0;
    /// <summary>Minor sweep: Hegyi CI ≥ 1.25 × median (crowded, leaning crown) …</summary>
    internal const double SweepMinCiRatio = 1.25;
    /// <summary>… or slenderness ≥ 1.15 × median (whippy stem) …</summary>
    internal const double SweepMinSlendernessRatio = 1.15;
    /// <summary>… or slenderness &lt; 0.90 × median (stocky, heavier branching) …</summary>
    internal const double SweepMaxSlendernessRatio = 0.90;
    /// <summary>… or crown diameter / height ≥ 1.15 × the stand median (moderate branching).</summary>
    internal const double SweepMinCrownSpreadMedianRatio = 1.15;

    /// <summary>
    /// [GAMEPLAY CALIBRATION] Crop candidates come from the top 20 % of living stems by DBH: the stems ranked 1 … ceil(0.20·n)
    /// (DBH descending, ties by ordinal ID) set the cut, and every stem with DBH ≥ the DBH at that rank is included (ties at
    /// the cut are inclusive). This is the base eligibility only; <see cref="CropCandidateSpacing"/> then removes flags.
    /// </summary>
    internal const double CropCandidateTopDbhFraction = 0.20;
}

/// <summary>Optional authored override of one tree's derived marteloscope values (test fixtures only; never saved).</summary>
internal sealed record MarteloscopeOverride(TimberQualityClass? Quality = null, string? DefectNote = null, CrownVigor? Vigor = null);

/// <summary>
/// One area's input to the assessment: its roster, its Crop and Habitat marks and (optionally) the tree IDs in its pending or
/// approved Fell plan, which are never offered as Crop or Habitat candidates. <paramref name="TreeSpecies"/> (optional; a
/// missing tree is Sitka spruce) only lets the Habitat shortlist recognise broadleaves.
/// </summary>
internal sealed record MarteloscopeAreaInput(string AreaId, float AreaHa, IReadOnlyList<AnnualTree> Trees,
    IReadOnlyCollection<string> CropTreeIds, IReadOnlyCollection<string> HabitatTreeIds,
    IReadOnlyCollection<string>? FellQueuedTreeIds = null,
    IReadOnlyDictionary<string, string>? StartingForms = null,
    IReadOnlyDictionary<string, string>? TreeSpecies = null);

/// <summary>The derived marteloscope read-out of one living stem, with the measures the rules used.</summary>
internal sealed record MarteloscopeTreeAssessment(
    string AreaId,
    string TreeId,
    float DbhCm,
    float HeightM,
    int AgeYears,
    double RelativeHeight,
    double CrownSpreadRatio,
    double SlendernessRatio,
    float CompetitionIndex,
    int DbhRank,
    CrownVigor Vigor,
    TimberQualityClass Quality,
    string DefectNote,
    bool IsCropTree,
    bool IsHabitatTree,
    bool IsCropCandidate,
    bool IsHabitatCandidate);

/// <summary>The whole-woodland assessment: stand reference values and one row per living stem, ordinal by tree ID.</summary>
internal sealed record MarteloscopeStandAssessment(
    int LivingCount,
    double TopHeightM,
    int TopHeightStemCount,
    double MedianCompetitionIndex,
    double MedianSlendernessRatio,
    double MedianCrownSpreadRatio,
    float CropCandidateMinDbhCm,
    IReadOnlyList<MarteloscopeTreeAssessment> Trees)
{
    private Dictionary<string, MarteloscopeTreeAssessment>? byId;

    internal MarteloscopeTreeAssessment? Find(string treeId)
    {
        byId ??= Trees.ToDictionary(row => row.TreeId, StringComparer.Ordinal);
        return byId.TryGetValue(treeId, out var row) ? row : null;
    }

    /// <summary>R3 crop candidates after fell-queue and floor clearing, pocket capping and coverage fallback (ordinal by tree ID).</summary>
    internal IReadOnlyList<MarteloscopeTreeAssessment> CropCandidates =>
        Array.AsReadOnly(Trees.Where(row => row.IsCropCandidate).ToArray());

    /// <summary>Habitat candidates: designated Habitat Trees with a habitat structure plus the automatic shortlist (ordinal by tree ID).</summary>
    internal IReadOnlyList<MarteloscopeTreeAssessment> HabitatCandidates =>
        Array.AsReadOnly(Trees.Where(row => row.IsHabitatCandidate).ToArray());
}

/// <summary>
/// The R1 quality/vigor rules and the R3 candidate filters (spaced Crop candidates and close release rivals).
/// Pure: the same stand always gives the same result, whatever the call order, area order or time of call.
/// </summary>
internal static class MarteloscopeRules
{
    /// <summary>
    /// Assess every living stem of the whole woodland (all areas pooled; no player selection or lane filter is used to
    /// choose stems). Positions enter through the Hegyi competition index and through the Crop candidate spacing step.
    /// <list type="bullet">
    /// <item>Top height H<sub>top</sub>: mean height of the round(100 × total ha) largest-DBH living stems (≥ 1, ≤ n).</item>
    /// <item>Relative height h / H<sub>top</sub>; crown spread 2r / h; slenderness 100·h / DBH (m/m); Hegyi CI over the
    /// connected woodland (8 m, the growth model's own <see cref="AnnualRules.Competition"/>), read-only.</item>
    /// <item>Vigor: relH ≥ 0.95 Dominant, ≥ 0.85 CoDominant, ≥ 0.70 Subdominant, else Suppressed; then one step lower
    /// (never below Suppressed) when CI ≥ 1.5 × median CI or crown spread &lt; 0.15.</item>
    /// <item>Defect, first match: Trunk cavity (age ≥ 60 and DBH ≥ 40 cm); Forked stem (DBH rank in the top 25 % and
    /// slenderness &lt; 0.80 × median); Coarse branching (CI &lt; 0.5 × median, crown spread ≥ 0.22 and slenderness &lt;
    /// median); Minor sweep (CI ≥ 1.25 × median, or slenderness ≥ 1.15 × or &lt; 0.90 × median, or crown spread ≥ 1.15 ×
    /// median); else Straight bole. Quality: Straight bole → ClassA, Minor sweep → ClassB, the other three → ClassC.</item>
    /// <item>Crop candidate, base eligibility: DBH ≥ the DBH of the ceil(0.20·n)-th largest stem (inclusive), vigor Dominant
    /// or CoDominant and ClassA. The final flag then goes through <see cref="CropCandidateSpacing.Select"/>: a designated Crop
    /// Tree keeps its base flag. Exclude Fell and Habitat stems, protect marked spacing and prefer stronger local stems.
    /// Cap the best pockets, then cover radial gaps and empty runs along each rack.</item>
    /// <item>Habitat candidate: a designated Habitat Tree with ClassC or a structural defect (unchanged), or a stem on the
    /// automatic shortlist of <see cref="HabitatCandidateSelection.Select"/>: strong habitat features, not a close release
    /// rival, at most three per rack (designated Habitat Trees included) and at least 8 m apart across all racks.</item>
    /// </list>
    /// All thresholds are [GAMEPLAY CALIBRATION] (see <see cref="MarteloscopeCalibration"/> and
    /// <see cref="CropCandidateSpacingCalibration"/>). Medians are of the living stems (mean of the two middle values for an
    /// even count).
    /// </summary>
    internal static MarteloscopeStandAssessment Assess(IReadOnlyList<MarteloscopeAreaInput> areas,
        IReadOnlyDictionary<string, MarteloscopeOverride>? overrides = null) =>
        AssessWithCropSelection(areas, overrides).Assessment;

    /// <summary>
    /// <see cref="Assess"/> plus the Crop candidate spacing diagnostics (base-eligible IDs, zone exclusions and pockets) that
    /// produced the final <see cref="MarteloscopeTreeAssessment.IsCropCandidate"/> flags. Read-only; for tests and hand-offs.
    /// <paramref name="tuning"/> is for the Calibration Workbench only (its What-If values): the live game passes none, and null
    /// (or <see cref="CandidateRuleTuning.Live"/>) uses the calibration constants unchanged.
    /// </summary>
    internal static (MarteloscopeStandAssessment Assessment, CropCandidateSelection CropSelection) AssessWithCropSelection(
        IReadOnlyList<MarteloscopeAreaInput> areas, IReadOnlyDictionary<string, MarteloscopeOverride>? overrides = null,
        CandidateRuleTuning? tuning = null)
    {
        ArgumentNullException.ThrowIfNull(areas);
        var rules = tuning ?? CandidateRuleTuning.Live;
        double areaHa = 0.0;
        var rows = new List<(string AreaId, AnnualTree Tree, bool Crop, bool Habitat, string? Form, bool Broadleaf)>();
        var fellQueued = new HashSet<string>(StringComparer.Ordinal);
        foreach (var area in areas)
        {
            areaHa += area.AreaHa;
            var crop = area.CropTreeIds as ISet<string> ?? area.CropTreeIds.ToHashSet(StringComparer.Ordinal);
            var habitat = area.HabitatTreeIds as ISet<string> ?? area.HabitatTreeIds.ToHashSet(StringComparer.Ordinal);
            foreach (var tree in area.Trees)
            {
                if (!tree.IsLiving) continue;
                rows.Add((area.AreaId, tree, crop.Contains(tree.TreeId), habitat.Contains(tree.TreeId),
                    area.StartingForms?.GetValueOrDefault(tree.TreeId),
                    HabitatCandidateSelection.IsBroadleafSpecies(area.TreeSpecies?.GetValueOrDefault(tree.TreeId))));
            }
            if (area.FellQueuedTreeIds is not null) fellQueued.UnionWith(area.FellQueuedTreeIds);
        }
        rows.Sort((a, b) => string.CompareOrdinal(a.Tree.TreeId, b.Tree.TreeId));
        int n = rows.Count;
        if (n == 0)
            return (new MarteloscopeStandAssessment(0, 0.0, 0, 0.0, 0.0, 0.0, float.NaN,
                Array.Empty<MarteloscopeTreeAssessment>()), CropCandidateSpacing.Select(Array.Empty<CropCandidateStem>()));

        // DBH rank (0 = largest), ties by ordinal tree ID, so ranks are a total order independent of area order.
        var byDbh = Enumerable.Range(0, n)
            .OrderByDescending(i => rows[i].Tree.DbhCm).ThenBy(i => rows[i].Tree.TreeId, StringComparer.Ordinal).ToArray();
        var rank = new int[n];
        for (int r = 0; r < n; r++) rank[byDbh[r]] = r;

        int topCount = (int)Math.Clamp(Math.Round(MarteloscopeCalibration.TopHeightStemsPerHa * areaHa, MidpointRounding.AwayFromZero), 1, n);
        double topSum = 0.0;
        for (int r = 0; r < topCount; r++) topSum += rows[byDbh[r]].Tree.HeightM;
        double topHeight = topSum / topCount;

        int cropCut = Math.Max(1, (int)Math.Ceiling(rules.CropTopDbhFraction * n)) - 1;
        float cropMinDbh = rows[byDbh[cropCut]].Tree.DbhCm;

        var woodland = CrownModel.Woodland(rows.Select(row => row.Tree));
        var woodlandGrid = new CompetitionSpatialGrid(woodland);
        int[] competitionScratch = Array.Empty<int>();
        var ci = new float[n];
        var spread = new double[n];
        var slender = new double[n];
        for (int i = 0; i < n; i++)
        {
            var tree = rows[i].Tree;
            ci[i] = woodlandGrid.Competition(tree, ref competitionScratch).Ci;
            spread[i] = tree.HeightM > 0f ? 2.0 * tree.CrownRadiusM / tree.HeightM : 0.0;
            slender[i] = tree.DbhCm > 0f ? 100.0 * tree.HeightM / tree.DbhCm : 0.0;
        }
        double medianCi = Median(ci.Select(v => (double)v));
        double medianSlender = Median(slender);
        double medianSpread = Median(spread);

        var result = new MarteloscopeTreeAssessment[n];
        var cropStems = new CropCandidateStem[n];
        var habitatStructure = new bool[n];
        for (int i = 0; i < n; i++)
        {
            var (areaId, tree, isCrop, isHabitat, startingForm, _) = rows[i];
            double relH = topHeight > 0.0 ? tree.HeightM / topHeight : 0.0;
            double ciRatio = medianCi > 0.0 ? ci[i] / medianCi : 0.0;
            double slenderRatio = medianSlender > 0.0 ? slender[i] / medianSlender : 0.0;
            double rankFraction = (double)rank[i] / n;

            var vigor = VigorOf(relH, ciRatio, spread[i]);
            string note = startingForm ?? DefectOf(tree, rankFraction, slenderRatio, ciRatio, spread[i], medianSpread);
            var quality = DefectNotes.ClassOf(note);
            if (overrides is not null && overrides.TryGetValue(tree.TreeId, out var authored))
            {
                if (authored.DefectNote is { } n2)
                {
                    note = DefectNotes.All.Contains(n2) ? n2
                        : throw new P1Refusal("MarteloscopeDefectUnknown", "unknown defect note: " + n2);
                    quality = DefectNotes.ClassOf(note);
                }
                quality = authored.Quality ?? quality;
                vigor = authored.Vigor ?? vigor;
            }
            bool cropEligible = tree.DbhCm >= cropMinDbh &&
                (vigor == CrownVigor.Dominant || vigor == CrownVigor.CoDominant) && quality == TimberQualityClass.ClassA;
            // A habitat structure keeps a stem out of Crop advice whether or not it makes the shortlist below.
            habitatStructure[i] = quality == TimberQualityClass.ClassC || DefectNotes.IsHabitatStructure(note);
            result[i] = new MarteloscopeTreeAssessment(areaId, tree.TreeId, tree.DbhCm, tree.HeightM, tree.AgeYears, relH,
                spread[i], slender[i], ci[i], rank[i] + 1, vigor, quality, note, isCrop, isHabitat, cropEligible,
                isHabitat && habitatStructure[i]);
            cropStems[i] = new CropCandidateStem(tree.TreeId, tree.XM, tree.ZM, tree.DbhCm, vigor, cropEligible, isCrop,
                quality, fellQueued.Contains(tree.TreeId), isHabitat || habitatStructure[i], areaId);
        }

        // Store the final Core advice on each row. The Working Mixed Forest guide also filters for display.
        var selection = CropCandidateSpacing.Select(cropStems, tuning);
        for (int i = 0; i < n; i++)
        {
            bool isCandidate = selection.IsCandidate(result[i].TreeId);
            if (result[i].IsCropCandidate != isCandidate)
                result[i] = result[i] with { IsCropCandidate = isCandidate };
        }
        var rivals = ReleaseRivals(result, cropStems);
        var shortlist = HabitatCandidateSelection.Select(Enumerable.Range(0, n).Select(i => new HabitatCandidateStem(
            result[i].TreeId, result[i].AreaId, rows[i].Tree.XM, rows[i].Tree.ZM, result[i].DefectNote, result[i].DbhRank, n,
            rows[i].Broadleaf, result[i].IsHabitatTree, result[i].IsCropTree, cropStems[i].IsQueuedForFell,
            rivals.Contains(i))).ToArray(), tuning).ToHashSet(StringComparer.Ordinal);
        for (int i = 0; i < n; i++)
            if (shortlist.Contains(result[i].TreeId))
                result[i] = result[i] with { IsHabitatCandidate = true };
        return (new MarteloscopeStandAssessment(n, topHeight, topCount, medianCi, medianSlender, medianSpread, cropMinDbh,
            Array.AsReadOnly(result)), selection);
    }

    internal const double HabitatClearanceM = 3.5;

    // The release-rival literals, named (same types, same values) so the Calibration Workbench can read them, not retype them.
    internal const float ReleaseRivalNeighbourRadiusM = 8f;
    internal const double ReleaseRivalFocalAdvantage = 1.05;
    internal const int ReleaseRivalStrongestNeighbours = 3;
    internal const float ReleaseRivalMaxHeightDeficitM = 1f;

    // [GAMEPLAY CALIBRATION] Match the inspector's rack-local 8 m report and its float Hegyi ranking.
    // Only the automatic recommendation changes: a rival is never shortlisted. A player designation always takes precedence.
    // Internal (not private) only so the Calibration Workbench can call this exact rule; behaviour is unchanged.
    internal static HashSet<int> ReleaseRivals(MarteloscopeTreeAssessment[] rows, CropCandidateStem[] stems)
    {
        var cleared = new HashSet<int>();
        var xs = new float[stems.Length];
        var zs = new float[stems.Length];
        for (int k = 0; k < stems.Length; k++) { xs[k] = stems[k].XM; zs[k] = stems[k].ZM; }
        int[] candidateScratch = Array.Empty<int>();
        foreach (var rackGroup in Enumerable.Range(0, rows.Length).GroupBy(i => rows[i].AreaId))
        {
            var rack = rackGroup.ToArray();
            var rivals = rack.Where(i => rows[i] is
            {
                IsHabitatTree: false, DefectNote: DefectNotes.CoarseBranching or DefectNotes.ForkedStem,
                Vigor: CrownVigor.Dominant or CrownVigor.CoDominant,
            }).ToHashSet();
            if (rivals.Count == 0) continue;
            var rackGrid = CompetitionSpatialGrid.FromPositions(rack, xs, zs);
            foreach (int i in rack)
            {
                var focal = rows[i];
                if (!focal.IsCropTree && !focal.IsCropCandidate) continue;
                var neighbours = new List<(int Index, float Pressure, float Distance)>();
                rackGrid.CollectCandidateIndices(stems[i].XM, stems[i].ZM, ref candidateScratch, out int candidateCount, out bool scanAll);
                if (scanAll)
                {
                    foreach (int j in rack)
                    {
                        if (i == j) continue;
                        float dx = stems[i].XM - stems[j].XM, dz = stems[i].ZM - stems[j].ZM;
                        float distance = (float)Math.Sqrt(dx * dx + dz * dz);
                        if (distance > ReleaseRivalNeighbourRadiusM) continue;
                        float pressure = (rows[j].DbhCm / MathF.Max(1f, focal.DbhCm)) / MathF.Max(0.5f, distance);
                        neighbours.Add((j, pressure, distance));
                    }
                }
                else
                {
                    for (int k = 0; k < candidateCount; k++)
                    {
                        int j = candidateScratch[k];
                        if (i == j) continue;
                        float dx = stems[i].XM - stems[j].XM, dz = stems[i].ZM - stems[j].ZM;
                        float distance = (float)Math.Sqrt(dx * dx + dz * dz);
                        if (distance > ReleaseRivalNeighbourRadiusM) continue;
                        float pressure = (rows[j].DbhCm / MathF.Max(1f, focal.DbhCm)) / MathF.Max(0.5f, distance);
                        neighbours.Add((j, pressure, distance));
                    }
                }
                // A marked Crop is already a player choice. Automatic focal trees need the tutorial's
                // 5% advantage over every living neighbour in the report, including those outside the top five.
                if (!focal.IsCropTree && neighbours.Any(n => focal.DbhCm < ReleaseRivalFocalAdvantage * rows[n.Index].DbhCm)) continue;
                foreach (var n in neighbours.OrderByDescending(n => n.Pressure).ThenBy(n => n.Index).Take(ReleaseRivalStrongestNeighbours))
                {
                    int j = n.Index; // rows are ordinal by tree ID
                    if (rivals.Contains(j) && n.Distance <= HabitatClearanceM && rows[j].HeightM >= focal.HeightM - ReleaseRivalMaxHeightDeficitM)
                        cleared.Add(j);
                }
            }
        }
        return cleared;
    }

    /// <summary>The R1 vigor rule (see <see cref="Assess"/>).</summary>
    internal static CrownVigor VigorOf(double relativeHeight, double ciRatio, double crownSpreadRatio)
    {
        var vigor = relativeHeight >= MarteloscopeCalibration.DominantMinRelativeHeight ? CrownVigor.Dominant
            : relativeHeight >= MarteloscopeCalibration.CoDominantMinRelativeHeight ? CrownVigor.CoDominant
            : relativeHeight >= MarteloscopeCalibration.SubdominantMinRelativeHeight ? CrownVigor.Subdominant
            : CrownVigor.Suppressed;
        bool demote = ciRatio >= MarteloscopeCalibration.CrowdedCiRatio ||
            crownSpreadRatio < MarteloscopeCalibration.NarrowCrownSpreadRatio;
        return demote && vigor != CrownVigor.Suppressed ? vigor + 1 : vigor;
    }

    /// <summary>The R1 defect rule (see <see cref="Assess"/>); first match wins.</summary>
    internal static string DefectOf(AnnualTree tree, double dbhRankFraction, double slendernessRatio, double ciRatio,
        double crownSpreadRatio, double medianCrownSpreadRatio)
    {
        if (tree.AgeYears >= MarteloscopeCalibration.CavityMinAgeYears && tree.DbhCm >= MarteloscopeCalibration.CavityMinDbhCm)
            return DefectNotes.TrunkCavity;
        if (dbhRankFraction < MarteloscopeCalibration.ForkMaxDbhRankFraction &&
            slendernessRatio < MarteloscopeCalibration.ForkMaxSlendernessRatio)
            return DefectNotes.ForkedStem;
        if (ciRatio < MarteloscopeCalibration.CoarseMaxCiRatio &&
            crownSpreadRatio >= MarteloscopeCalibration.CoarseMinCrownSpreadRatio &&
            slendernessRatio < MarteloscopeCalibration.CoarseMaxSlendernessRatio)
            return DefectNotes.CoarseBranching;
        if (ciRatio >= MarteloscopeCalibration.SweepMinCiRatio ||
            slendernessRatio >= MarteloscopeCalibration.SweepMinSlendernessRatio ||
            slendernessRatio < MarteloscopeCalibration.SweepMaxSlendernessRatio ||
            crownSpreadRatio >= MarteloscopeCalibration.SweepMinCrownSpreadMedianRatio * medianCrownSpreadRatio)
            return DefectNotes.MinorSweep;
        return DefectNotes.StraightBole;
    }

    private static double Median(IEnumerable<double> values)
    {
        var sorted = values.OrderBy(v => v).ToArray();
        if (sorted.Length == 0) return 0.0;
        int mid = sorted.Length / 2;
        return sorted.Length % 2 == 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2.0;
    }
}
