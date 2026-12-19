namespace SitkaP1.Core;

/// <summary>Read-only Crop Tree guidance for Working Mixed Forest. Manual marks and Quick-Mark use their own rules.</summary>
internal static class CropCandidateDisplay
{
    // [GAMEPLAY CALIBRATION] A clean stem at least 10% thicker within 3 m takes visual priority.
    internal const double RadiusM = 3.0;
    internal const float DbhFactor = 1.10f;

    internal static MarteloscopeStandAssessment Filter(MultiAreaSessionView view, MarteloscopeStandAssessment assessment)
    {
        if (view.Experiment.ExperimentId != WorkingMixedForestPreset.ExperimentId) return assessment;

        var living = view.Areas.SelectMany(area => area.Trees).Where(t => t.IsLiving).ToDictionary(t => t.TreeId);
        // Every living tree has a note, including straight stems. Keep clean neighbours from every rack and species,
        // even when they are candidates themselves.
        var clean = assessment.Trees.Where(row => row.Quality != TimberQualityClass.ClassC &&
            row.DefectNote == DefectNotes.StraightBole && !row.IsHabitatCandidate && !row.IsHabitatTree)
            .Select(row => living[row.TreeId]).ToArray();

        bool Overshadowed(AnnualTree tree) => clean.Any(n => n.DbhCm >= DbhFactor * tree.DbhCm &&
            Math.Pow(n.XM - tree.XM, 2) + Math.Pow(n.ZM - tree.ZM, 2) <= RadiusM * RadiusM);

        var rows = assessment.Trees.Select(row => row.IsCropCandidate && Overshadowed(living[row.TreeId])
            ? row with { IsCropCandidate = false } : row).ToArray();
        // A fresh assessment gives Find its own index over the displayed rows.
        return new MarteloscopeStandAssessment(assessment.LivingCount, assessment.TopHeightM, assessment.TopHeightStemCount,
            assessment.MedianCompetitionIndex, assessment.MedianSlendernessRatio, assessment.MedianCrownSpreadRatio,
            assessment.CropCandidateMinDbhCm, Array.AsReadOnly(rows));
    }
}
