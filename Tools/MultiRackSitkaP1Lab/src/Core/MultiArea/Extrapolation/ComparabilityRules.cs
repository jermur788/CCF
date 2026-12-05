using System.Globalization;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.Extrapolation;

/// <summary>
/// Compares one target rack's pre-cut stand with the source rack's reconstructed pre-cut stand on four observable criteria:
/// species mix, stocking, mean DBH and soil moisture. Any reason makes the target Not Comparable (zero proposed cuts); with
/// no reason, any warning makes it Partially Comparable. Bands are in <see cref="ExtrapolationCalibration"/> (gameplay
/// calibration, not measured thresholds).
/// </summary>
internal static class ComparabilityRules
{
    internal static ExtrapolationComparability Evaluate(RackStandFigures source, ExtrapolationAreaSnapshot target)
    {
        var figures = RackMeasures.Figures(target);
        var warnings = new List<ComparabilityFinding>();
        var reasons = new List<ComparabilityFinding>();

        if (figures.PreCutStemCount == 0 || !target.Stems.Any(stem => stem.IsStanding))
        {
            reasons.Add(new("TargetNoLivingStems", "The target rack has no living trees to manage."));
            return new ExtrapolationComparability(target.AreaId, ComparabilityClass.NotComparable, figures,
                Array.AsReadOnly(warnings.ToArray()), Array.AsReadOnly(reasons.ToArray()));
        }

        Species(source, figures, warnings, reasons);
        Ratio("Stocking", "stocking", "stems/ha", source.StemsPerHa, figures.StemsPerHa,
            ExtrapolationCalibration.StockingComparableBand, ExtrapolationCalibration.StockingPartialBand, warnings, reasons);
        Ratio("MeanDbh", "mean DBH", "cm", source.MeanDbhCm, figures.MeanDbhCm,
            ExtrapolationCalibration.MeanDbhComparableBand, ExtrapolationCalibration.MeanDbhPartialBand, warnings, reasons);
        Moisture(source.DominantMoisture, figures.DominantMoisture, warnings, reasons);
        if (target.Stems.Any(stem => stem.IsRemovedOrScheduled))
            warnings.Add(new("TargetAlreadyTreated",
                "The target rack already has trees scheduled or felled this year; they are left untouched and count toward the 40% basal-area safeguard."));

        var classification = reasons.Count > 0 ? ComparabilityClass.NotComparable
            : warnings.Count > 0 ? ComparabilityClass.PartiallyComparable : ComparabilityClass.Comparable;
        return new ExtrapolationComparability(target.AreaId, classification, figures,
            Array.AsReadOnly(warnings.ToArray()), Array.AsReadOnly(reasons.ToArray()));
    }

    private static void Species(RackStandFigures source, RackStandFigures target, List<ComparabilityFinding> warnings,
        List<ComparabilityFinding> reasons)
    {
        bool sourceConifer = source.ConiferBasalAreaShare >= 0.5;
        bool targetConifer = target.ConiferBasalAreaShare >= 0.5;
        if (sourceConifer != targetConifer)
        {
            reasons.Add(new("SpeciesGroupMismatch", sourceConifer
                ? "The sample rack is conifer-dominated but the target rack is broadleaf-dominated; a conifer treatment is not transferred to broadleaves."
                : "The sample rack is broadleaf-dominated but the target rack is conifer-dominated; a broadleaf treatment is not transferred to conifers."));
            return;
        }
        double difference = Math.Abs(source.ConiferBasalAreaShare - target.ConiferBasalAreaShare);
        if (difference > ExtrapolationCalibration.SpeciesMixWarningDifference)
            warnings.Add(new("SpeciesMixDiffers", string.Format(CultureInfo.InvariantCulture,
                "Conifer share of basal area differs by {0:0} percentage points ({1:0}% sample vs {2:0}% target).",
                difference * 100, source.ConiferBasalAreaShare * 100, target.ConiferBasalAreaShare * 100)));
        if (!string.Equals(source.DominantSpeciesId, target.DominantSpeciesId, StringComparison.Ordinal))
            warnings.Add(new("DominantSpeciesDiffers",
                "The dominant species differs (" + source.DominantSpeciesId + " in the sample, " + target.DominantSpeciesId + " in the target)."));
    }

    // Target/source ratio of one figure: inside the comparable band nothing is said; inside the partial band it is a warning;
    // beyond it is a reason.
    private static void Ratio(string code, string name, string unit, double source, double target, double comparableBand,
        double partialBand, List<ComparabilityFinding> warnings, List<ComparabilityFinding> reasons)
    {
        if (source <= 0)
        {
            reasons.Add(new(code + "SampleMissing", "The sample rack has no " + name + " to compare."));
            return;
        }
        double ratio = target / source;
        string detail = string.Format(CultureInfo.InvariantCulture, "{0:0.#} {1} in the target vs {2:0.#} {1} in the sample ({3:+0;-0;0}%)",
            target, unit, source, (ratio - 1.0) * 100);
        if (Math.Abs(ratio - 1.0) <= comparableBand) return;
        if (Math.Abs(ratio - 1.0) <= partialBand)
            warnings.Add(new(code + "Differs", "The " + name + " differs noticeably: " + detail + "."));
        else
            reasons.Add(new(code + "TooDifferent", "The " + name + " is too different: " + detail + "."));
    }

    private static void Moisture(SiteMoistureClass source, SiteMoistureClass target, List<ComparabilityFinding> warnings,
        List<ComparabilityFinding> reasons)
    {
        if (source == target) return;
        if (source == SiteMoistureClass.NeutralLegacy || target == SiteMoistureClass.NeutralLegacy)
        {
            warnings.Add(new("MoistureUnknown",
                "Soil moisture is classified on only one of the two racks (" + source + " sample, " + target + " target), so it cannot be compared."));
            return;
        }
        int steps = Math.Abs(Wetness(source) - Wetness(target));
        string detail = source + " in the sample vs " + target + " in the target";
        if (steps >= ExtrapolationCalibration.MoistureMajorMismatchSteps)
            reasons.Add(new("MoistureMajorMismatch", "Major wet/dry soil mismatch: " + detail + "."));
        else
            warnings.Add(new("MoistureDiffers", "Soil moisture differs by one class: " + detail + "."));
    }

    // Ordinal wetness of the existing site-moisture classes, driest first. NeutralLegacy (no class) is handled before this.
    private static int Wetness(SiteMoistureClass moisture) => moisture switch
    {
        SiteMoistureClass.DryFreeDraining => 0,
        SiteMoistureClass.FreshMoistMineral => 1,
        SiteMoistureClass.SeasonallyWetAerated => 2,
        SiteMoistureClass.WetMovingAlluvial => 3,
        SiteMoistureClass.StagnantPoorBog => 4,
        _ => throw new P1Refusal("ExtrapolationMoistureUnknown", "unknown site-moisture class " + moisture),
    };
}
