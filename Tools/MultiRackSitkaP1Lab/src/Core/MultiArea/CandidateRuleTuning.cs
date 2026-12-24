namespace SitkaP1.Core;

/// <summary>
/// Optional What-If values for four candidate-rule calibrations, used only by the Silviculture Calibration Workbench
/// (src/Core/MultiArea/Calibration). It is an immutable record: nothing in it can change after it is built, and there is no
/// static mutable state. The live game never builds one, so every live call passes no tuning and the rules read their own
/// constants. <see cref="Live"/> holds exactly those constants, so passing it (or null) gives the live result.
/// <list type="bullet">
/// <item><see cref="CropTopDbhFraction"/>: <see cref="MarteloscopeCalibration.CropCandidateTopDbhFraction"/> (Crop base rule DBH cut).</item>
/// <item><see cref="CoverageRadiusM"/>: <see cref="CropCandidateSpacingCalibration.CoverageRadiusM"/> (radial fallback and unsafe-stem reach).</item>
/// <item><see cref="StrongerNeighbourRadiusM"/>: <see cref="CropCandidateSpacingCalibration.LocalRadiusM"/> (stronger-neighbour reach).</item>
/// <item><see cref="HabitatMaxPerRack"/>: <see cref="HabitatCandidateCalibration.MaxPerRack"/> (Habitat shortlist per-rack cap).</item>
/// </list>
/// </summary>
internal sealed record CandidateRuleTuning
{
    /// <summary>The live constants, unchanged.</summary>
    internal static readonly CandidateRuleTuning Live = new();

    internal double CropTopDbhFraction { get; init; } = MarteloscopeCalibration.CropCandidateTopDbhFraction;

    internal double CoverageRadiusM { get; init; } = CropCandidateSpacingCalibration.CoverageRadiusM;

    internal double StrongerNeighbourRadiusM { get; init; } = CropCandidateSpacingCalibration.LocalRadiusM;

    internal int HabitatMaxPerRack { get; init; } = HabitatCandidateCalibration.MaxPerRack;

    /// <summary>True when every value equals the live constant.</summary>
    internal bool IsLive => Equals(Live);
}
