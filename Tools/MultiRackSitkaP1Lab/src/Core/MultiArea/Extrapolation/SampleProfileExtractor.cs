namespace SitkaP1.Core.Extrapolation;

/// <summary>
/// Reads the source (sample) rack's current-year management intent into a <see cref="SampleTreatmentProfile"/>. It reads
/// counts, spacings, shares and DBH percentiles only; no coordinate or tree ID is ever copied into a target.
/// </summary>
internal static class SampleProfileExtractor
{
    /// <summary>
    /// The profile of the source rack, or null when it has no current-year removal (no pending or approved Fell order and no
    /// stem felled by the Work Plan this year). Crop and Habitat marks alone are not a current-year treatment: marks persist
    /// across years, so counting them would let a past year's sample leak into a later year.
    /// </summary>
    internal static SampleTreatmentProfile? Extract(ExtrapolationAreaSnapshot source, int ecologicalYear)
    {
        var stems = source.Stems;
        var removed = stems.Where(stem => stem.IsRemovedOrScheduled).ToArray();
        if (removed.Length == 0) return null;

        bool scheduled = removed.Any(stem => stem.State != ExtrapolationStemState.FelledThisYear);
        bool felled = removed.Any(stem => stem.State == ExtrapolationStemState.FelledThisYear);
        var window = scheduled && felled ? SampleTreatmentWindow.Mixed
            : felled ? SampleTreatmentWindow.AfterFelling : SampleTreatmentWindow.BeforeFelling;

        var figures = RackMeasures.Figures(source);
        var percentiles = RackMeasures.DbhPercentiles(stems);
        double areaHa = source.AreaHa;

        // Crop Trees: marks on stems still standing (a Crop Tree is never felled by the Work Plan).
        var crops = stems.Where(stem => stem.IsCropMark && stem.IsStanding).ToArray();
        double cropsPerHa = areaHa > 0 ? crops.Length / areaHa : 0.0;
        double meanSpacing = MeanCropSpacing(crops, cropsPerHa);
        double weakestCrop = crops.Length == 0 ? 0.0 : crops.Min(stem => percentiles[stem.TreeId]);

        var habitat = stems.Where(stem => stem.IsHabitatMark && stem.IsStanding).ToArray();
        double habitatRate = stems.Count > 0 ? habitat.Length / (double)stems.Count : 0.0;
        double habitatPercentile = habitat.Length == 0 ? 0.0 : habitat.Average(stem => percentiles[stem.TreeId]);

        // Each removed stem is a competitor of its nearest Crop Tree when that Crop Tree is within the association radius;
        // otherwise it is a general removal. The release radius is the farthest such competitor from its Crop Tree.
        int competitors = 0;
        double releaseRadius = 0.0;
        var general = new List<ExtrapolationStem>();
        foreach (var stem in removed)
        {
            double? nearest = NearestCropDistance(stem, crops);
            if (nearest is double d && d <= ExtrapolationCalibration.CompetitorAssociationMaxM)
            {
                competitors++;
                releaseRadius = Math.Max(releaseRadius, d);
            }
            else
            {
                general.Add(stem);
            }
        }

        double removedBa = removed.Sum(stem => stem.BasalAreaM2);
        double totalBa = stems.Sum(stem => stem.BasalAreaM2);
        double stemShare = removed.Length / (double)stems.Count;
        double baShare = totalBa > 0 ? removedBa / totalBa : 0.0;
        double bRatio = baShare > 0 ? stemShare / baShare : 1.0;
        // Locked rule: B < 1 is crown thinning, B > 1 is thinning from below; only exactly 1 is Neutral (no band).
        var tendency = bRatio < 1.0 ? ThinningTendency.Crown
            : bRatio > 1.0 ? ThinningTendency.Below
            : ThinningTendency.Neutral;

        return new SampleTreatmentProfile(
            source.AreaId, ecologicalYear, window, figures,
            crops.Length,
            Array.AsReadOnly(crops.Select(stem => stem.SpeciesId).Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal).ToArray()),
            cropsPerHa, meanSpacing, weakestCrop,
            habitat.Length, habitatRate, habitatPercentile,
            removed.Length, competitors, general.Count,
            crops.Length > 0 ? competitors / (double)crops.Length : 0.0,
            releaseRadius,
            general.Count / (double)stems.Count,
            general.Count == 0 ? 0.0 : general.Average(stem => percentiles[stem.TreeId]),
            stemShare, baShare, bRatio, tendency,
            Math.Min(baShare, ExtrapolationCalibration.BasalAreaRemovalCap),
            baShare > ExtrapolationCalibration.BasalAreaRemovalCap);
    }

    // Mean nearest-neighbour distance between Crop Trees. With fewer than two Crop Trees there is no neighbour, so the square-grid
    // equivalent spacing sqrt(10000 / crops per ha) of the same density is used instead (0 when there are no Crop Trees).
    private static double MeanCropSpacing(IReadOnlyList<ExtrapolationStem> crops, double cropsPerHa)
    {
        if (crops.Count >= 2)
            return crops.Average(crop => crops.Where(other => !ReferenceEquals(other, crop))
                .Min(other => RackMeasures.Distance(crop, other)));
        return cropsPerHa > 0 ? Math.Sqrt(10_000.0 / cropsPerHa) : 0.0;
    }

    private static double? NearestCropDistance(ExtrapolationStem stem, IReadOnlyList<ExtrapolationStem> crops)
    {
        double? best = null;
        foreach (var crop in crops)
        {
            double d = RackMeasures.Distance(stem, crop);
            if (best is null || d < best) best = d;
        }
        return best;
    }
}
