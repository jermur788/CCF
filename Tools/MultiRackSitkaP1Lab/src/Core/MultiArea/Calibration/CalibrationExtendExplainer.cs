using System.Globalization;
using SitkaP1.Core.Extrapolation;

namespace SitkaP1.Core.Calibration;

/// <summary>
/// The Extend Treatment recipe in plain English, read from the real Extrapolation engine result (the same
/// <c>ExtrapolationSessionAdapter.FromSession</c> + <c>ExtrapolationEngine.Build</c> call the live preview makes). Every figure
/// is a field of the engine's own profile, comparability or proposal; the DBH percentiles come from
/// <see cref="RackMeasures.DbhPercentiles"/> and the bands and factors from <see cref="ExtrapolationCalibration"/>.
/// </summary>
internal static class CalibrationExtendExplainer
{
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    internal static ExtendExplanation Explain(CalibrationEvaluation eval)
    {
        ArgumentNullException.ThrowIfNull(eval);
        string source = eval.ExtendSourceAreaId, target = eval.ExtendTargetAreaId;
        string sourceLabel = eval.RackLabel(source), targetLabel = target.Length == 0 ? "" : eval.RackLabel(target);
        var empty = Array.Empty<ExtendFigureRow>();
        if (eval.Extend is not { } result || eval.ExtendInput is not { } input)
            return new ExtendExplanation(source, sourceLabel, target, targetLabel, "Unavailable", eval.ExtendStatusText, empty,
                "Not assessed", empty, Array.Empty<string>(), Array.Empty<string>(), Array.Empty<ExtendProposalLine>(),
                Array.Empty<string>(), empty);
        if (result.Status == ExtrapolationStatus.NoCurrentYearTreatment || result.Profile is not { } profile)
            return new ExtendExplanation(source, sourceLabel, target, targetLabel, "No current-year treatment",
                result.StatusMessage + F($". Add at least one Pending Fell in {sourceLabel} to give the engine a sample treatment to copy."),
                empty, "Not assessed", empty, Array.Empty<string>(), Array.Empty<string>(), Array.Empty<ExtendProposalLine>(),
                Array.Empty<string>(), empty);

        var pattern = new List<ExtendFigureRow>
        {
            new("Crop Trees kept", F($"{profile.CropTreeCount} ({profile.CropTreesPerHa:0} per ha)"), ""),
            new("Mean Crop Tree spacing", F($"{profile.MeanCropSpacingM:0.0} m (nearest-neighbour)"), ""),
            new("Weakest Crop Tree DBH percentile", F($"{profile.WeakestCropDbhPercentile * 100:0}%"), ""),
            new("Habitat Trees kept", F($"{profile.HabitatTreeCount} ({profile.HabitatRetentionRate * 100:0.0}% of stems)"), ""),
            new("Release radius", F($"{profile.ReleaseRadiusM:0.0} m (farthest competitor removed beside a Crop Tree, up to {ExtrapolationCalibration.CompetitorAssociationMaxM:0} m)"), ""),
            new("Competitors removed", F($"{profile.CompetitorRemovalCount} ({profile.MeanCompetitorsRemovedPerCrop:0.00} per Crop Tree)"), ""),
            new("General removals", F($"{profile.GeneralRemovalCount} ({profile.GeneralRemovalRate * 100:0.0}% of stems)"), ""),
            new("Removed basal-area share", F($"{profile.RemovedBasalAreaShare * 100:0.0}% of basal area, {profile.RemovedStemShare * 100:0.0}% of stems"), ""),
            new("Thinning type", F($"{profile.Tendency} (B-ratio {profile.BRatio:0.00})"), ""),
            new("Target removal share", F($"{profile.TargetBasalAreaRemovalShare * 100:0.0}%") + (profile.SourceExceededCap ? F($" (the sample exceeded the {ExtrapolationCalibration.BasalAreaRemovalCap * 100:0}% safeguard)") : ""), ""),
            new("Sample read", profile.Window.ToString(), ""),
        };

        var targetResult = result.Targets.First(t => t.Comparability.TargetAreaId == target);
        var c = targetResult.Comparability;
        var s = profile.PreCut;
        var t = c.TargetPreCut;
        var figures = new List<ExtendFigureRow>
        {
            new("Stems (pre-cut)", s.PreCutStemCount.ToString(Inv), t.PreCutStemCount.ToString(Inv)),
            new("Stocking", F($"{s.StemsPerHa:0} /ha"), F($"{t.StemsPerHa:0} /ha ({Ratio(t.StemsPerHa, s.StemsPerHa)}; comparable within ±{ExtrapolationCalibration.StockingComparableBand * 100:0}%)")),
            new("Mean DBH", F($"{s.MeanDbhCm:0.0} cm"), F($"{t.MeanDbhCm:0.0} cm ({Ratio(t.MeanDbhCm, s.MeanDbhCm)}; comparable within ±{ExtrapolationCalibration.MeanDbhComparableBand * 100:0}%)")),
            new("Basal area", F($"{s.BasalAreaM2PerHa:0.0} m²/ha"), F($"{t.BasalAreaM2PerHa:0.0} m²/ha")),
            new("Conifer share of basal area", F($"{s.ConiferBasalAreaShare * 100:0}%"), F($"{t.ConiferBasalAreaShare * 100:0}%")),
            new("Dominant species", s.DominantSpeciesId, t.DominantSpeciesId),
            new("Soil moisture", s.DominantMoisture.ToString(), t.DominantMoisture.ToString()),
        };
        string comparability = c.Classification switch
        {
            ComparabilityClass.Comparable => "Comparable",
            ComparabilityClass.PartiallyComparable => "Partially comparable",
            _ => "Not comparable (no proposal)",
        };

        var lines = new List<ExtendProposalLine>();
        var shortfalls = new List<string>();
        var summaryRows = new List<ExtendFigureRow>();
        if (targetResult.Proposal is { } p)
        {
            var area = input.AreaOf(target);
            var percentiles = RackMeasures.DbhPercentiles(area.Stems);
            double minSpacing = profile.MeanCropSpacingM * ExtrapolationCalibration.CropSpacingMinimumFactor;
            double minPercentile = profile.WeakestCropDbhPercentile - ExtrapolationCalibration.CropPercentileTolerance;
            foreach (var crop in p.CropTrees)
                lines.Add(new("Crop", crop.TreeId, eval.Label(crop.TreeId), F(
                    $"Proposed Crop Tree: DBH {crop.DbhCm:0.0} cm at the {crop.DbhPercentile * 100:0}th percentile of {targetLabel} (needs at least {minPercentile * 100:0}%), ") +
                    F($"and at least {minSpacing:0.0} m from every other Crop Tree ({ExtrapolationCalibration.CropSpacingMinimumFactor:0.00} × the sample's {profile.MeanCropSpacingM:0.0} m spacing).")));
            double habitatClearance = Math.Max(MarteloscopeRules.HabitatClearanceM, profile.ReleaseRadiusM);
            for (int k = 0; k < p.HabitatTrees.Count; k++)
            {
                var habitat = p.HabitatTrees[k];
                lines.Add(new("Habitat", habitat.TreeId, eval.Label(habitat.TreeId), F(
                    $"Proposed Habitat Tree {k + 1} of {p.HabitatTrees.Count}: {habitat.Reason}, DBH percentile {habitat.DbhPercentile * 100:0}%. Habitat Trees are taken in order of closeness to the sample's retained-habitat mean ({profile.MeanHabitatDbhPercentile * 100:0}%), ") +
                    F($"more than {habitatClearance:0.0} m from every Crop Tree (the larger of the {profile.ReleaseRadiusM:0.0} m release radius and the {MarteloscopeRules.HabitatClearanceM:0.0} m habitat clearance) and at least {minSpacing:0.0} m apart.")));
            }
            foreach (var removal in p.Removals)
            {
                string why = removal.Kind == RemovalKind.CompetitorRelease
                    ? F($"Competitor release for Crop Tree {eval.Label(removal.ReleasedCropTreeId!)} at {removal.DistanceM:0.0} m (inside the {profile.ReleaseRadiusM:0.0} m release radius; {(profile.Tendency == ThinningTendency.Below ? "smallest first" : "strongest DBH / distance first")}).")
                    : F($"General thinning: DBH percentile {percentiles[removal.TreeId] * 100:0}% is close to the sample's general removals ({profile.MeanGeneralRemovalDbhPercentile * 100:0}%).");
                lines.Add(new("Removal", removal.TreeId, eval.Label(removal.TreeId), F($"Priority {removal.Priority + 1}. ") + why));
            }
            foreach (var skipped in p.Skipped)
                lines.Add(new("Skipped", skipped.TreeId, eval.Label(skipped.TreeId), skipped.Reason switch
                {
                    SkippedReason.BasalAreaCap => F($"Dropped to keep the rack within the {ExtrapolationCalibration.BasalAreaRemovalCap * 100:0}% basal-area safeguard."),
                    SkippedReason.SampleIntensityCeiling => F($"Dropped to stay within the sample's own intensity plus {ExtrapolationCalibration.SampleIntensityAllowance * 100:0} points ({p.Summary.RemovalCeilingShare * 100:0.0}% of basal area)."),
                    _ => "Dropped so the rack keeps at least one living tree.",
                }));

            int existingCrops = area.Stems.Count(st => st.IsCropMark && st.IsStanding);
            int cropWanted = p.Summary.ProposedCropTreeCount + p.Summary.CropShortfall;
            if (p.Summary.CropShortfall > 0)
                shortfalls.Add(F($"Crop Trees: {cropWanted} more wanted ({profile.CropTreesPerHa:0} per ha × {area.AreaHa:0.000} ha, less {existingCrops} already marked) but only {p.Summary.ProposedCropTreeCount} ") +
                    F($"stems passed the size check (DBH percentile at least {minPercentile * 100:0}%) and the {minSpacing:0.0} m spacing check."));
            int habitatWanted = p.Summary.ProposedHabitatTreeCount + p.Summary.HabitatShortfall;
            if (p.Summary.HabitatShortfall > 0)
                shortfalls.Add(F($"Habitat Trees: {habitatWanted} wanted but only {p.Summary.ProposedHabitatTreeCount} stems are Habitat candidates with a habitat structure, outside every Crop Tree's release radius and {minSpacing:0.0} m apart."));

            summaryRows.Add(new("Proposed", F($"{p.Summary.ProposedCropTreeCount} Crop, {p.Summary.ProposedHabitatTreeCount} Habitat, {p.Summary.ProposedRemovalCount} removals"), ""));
            summaryRows.Add(new("Projected basal-area removal", F($"{p.Summary.ProjectedBasalAreaRemovalShare * 100:0.0}% (ceiling {p.Summary.RemovalCeilingShare * 100:0.0}%)"), ""));
            summaryRows.Add(new("Residual basal area", F($"{p.Summary.ResidualBasalAreaM2PerHa:0.0} m²/ha of {p.Summary.PreCutBasalAreaM2PerHa:0.0} m²/ha"), ""));
            summaryRows.Add(new("Protected stems", F($"{p.Summary.ProtectedStemCount}") + (p.Protected.Count > 0 ? " (" + string.Join(", ",
                p.Protected.GroupBy(x => x.Reason).Select(g => F($"{g.Count()} {g.Key}"))) + ")" : ""), ""));
            if (p.Summary.DeduplicatedNeighbourCount > 0)
                summaryRows.Add(new("Shared competitors", F($"{p.Summary.DeduplicatedNeighbourCount} counted once"), ""));
        }

        return new ExtendExplanation(source, sourceLabel, target, targetLabel, "Ready", result.StatusMessage,
            Array.AsReadOnly(pattern.ToArray()), comparability, Array.AsReadOnly(figures.ToArray()),
            Array.AsReadOnly(c.Warnings.Select(w => w.Message).ToArray()), Array.AsReadOnly(c.Reasons.Select(r => r.Message).ToArray()),
            Array.AsReadOnly(lines.ToArray()), Array.AsReadOnly(shortfalls.ToArray()), Array.AsReadOnly(summaryRows.ToArray()));
    }

    /// <summary>The engine's protection reason in words (why the proposal may not touch a stem).</summary>
    internal static string ProtectionText(ProtectedReason reason) => reason switch
    {
        ProtectedReason.PlayerCropMark => "protected: the player marked it as a Crop Tree",
        ProtectedReason.PlayerHabitatMark => "protected: the player marked it as a Habitat Tree",
        ProtectedReason.PendingFell => "protected: it is in the pending Fell plan",
        ProtectedReason.ApprovedFell => "protected: it is in the approved Fell plan",
        ProtectedReason.FelledThisYear => "protected: it was felled this year",
        ProtectedReason.ExtractionCorridor => "protected: it stands in an extraction corridor",
        ProtectedReason.PendingPrune => "protected: it has a pending Prune order",
        _ => "protected: it has an approved Prune order",
    };

    private static string Ratio(double target, double source) =>
        source > 0 ? ((target / source - 1.0) * 100).ToString("+0;-0;0", Inv) + "%" : "n/a";

    private static string F(FormattableString text) => text.ToString(Inv);
}
