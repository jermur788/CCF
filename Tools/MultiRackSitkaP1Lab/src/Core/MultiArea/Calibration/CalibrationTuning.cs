using System.Globalization;

namespace SitkaP1.Core.Calibration;

// Silviculture Calibration Workbench, Phase 2: the What-If sliders. Each slider is bound to one production calibration value
// through CandidateRuleTuning. Ranges, steps, units, labels and live defaults are defined here (the page only draws them), and
// every request is validated here: an unknown slider, a value that is not a finite number, off its step or outside its range is
// refused and nothing changes. The Extend preview is not affected by any slider: it always runs the live rules.

/// <summary>One What-If slider: what it binds to, its live value, range and step (in the unit shown on the page).</summary>
internal sealed record CalibrationSliderSpec(string Key, string Label, string Unit, double Live, double Min, double Max, double Step,
    string Binds, string Effect, bool AffectsExtend);

/// <summary>One slider with its current value.</summary>
internal sealed record CalibrationSliderState(string Key, string Label, string Unit, double Live, double Min, double Max,
    double Step, string Binds, string Effect, bool AffectsExtend, double Value, bool Moved, string ValueText, string LiveText);

/// <summary>The What-If state for the page, the chat context and every export.</summary>
internal sealed record CalibrationTuningState(bool Active, IReadOnlyList<CalibrationSliderState> Sliders,
    IReadOnlyList<string> MovedTexts, string Banner, string ExtendNote);

/// <summary>The four sliders, their validation and their plain-English descriptions.</summary>
internal static class CalibrationTuningCatalog
{
    internal const string CropTopDbhPercent = "cropTopDbhPercent";
    internal const string CoverageRadiusM = "coverageRadiusM";
    internal const string StrongerNeighbourRadiusM = "strongerNeighbourRadiusM";
    internal const string HabitatMaxPerRack = "habitatMaxPerRack";

    internal const string Banner = "What-If Sandbox active — live game rules are unchanged";

    internal const string ExtendNote =
        "The Extend preview always uses the live game rules: none of the What-If sliders changes it.";

    // The stronger-neighbour reach never exceeds the coverage radius anywhere in these ranges (4.0 m <= 4.0 m). Production relies
    // on that: a stem's stronger neighbour then always lies inside the stem's own coverage radius, as it does with 3.2 m and 7 m.
    internal static readonly IReadOnlyList<CalibrationSliderSpec> Specs = Array.AsReadOnly(new[]
    {
        new CalibrationSliderSpec(CoverageRadiusM, "Crop Tree spacing: radial fallback coverage radius", "m",
            CropCandidateSpacingCalibration.CoverageRadiusM, 4.0, 10.0, 0.5,
            "CropCandidateSpacingCalibration.CoverageRadiusM",
            "A stem with no Crop Tree or candidate within this distance gets one from the radial fallback (and the unsafe-stem step " +
            "uses the same reach). Smaller means more fallback candidates.", false),
        new CalibrationSliderSpec(CropTopDbhPercent, "Crop Tree minimum trunk size: base rule DBH cut-off (top % of stems)", "%",
            MarteloscopeCalibration.CropCandidateTopDbhFraction * 100.0, 5.0, 50.0, 1.0,
            "MarteloscopeCalibration.CropCandidateTopDbhFraction",
            "Only stems in this top share by DBH pass the base rule's size check. A larger share lowers the DBH cut.", false),
        new CalibrationSliderSpec(StrongerNeighbourRadiusM, "Competitor reach: stronger-neighbour radius", "m",
            CropCandidateSpacingCalibration.LocalRadiusM, 1.0, 4.0, 0.1,
            "CropCandidateSpacingCalibration.LocalRadiusM",
            "A stem with a clean, vigorous neighbour at least 15% thicker within this distance is out-competed: it is never offered " +
            "itself. A larger reach removes more stems from the pockets and the fallback.", false),
        new CalibrationSliderSpec(HabitatMaxPerRack, "Habitat Tree strictness: per-rack cap", "trees",
            HabitatCandidateCalibration.MaxPerRack, 1.0, 6.0, 1.0,
            "HabitatCandidateCalibration.MaxPerRack",
            "The Habitat shortlist stops adding candidates to a rack once it holds this many (designated Habitat Trees count). " +
            "Smaller is stricter.", false),
    });

    private static CalibrationSliderSpec Spec(string key) => Specs.First(s => s.Key == key);

    /// <summary>
    /// Builds the tuning for a complete set of slider values (an omitted slider takes its live value). Refuses an unknown slider,
    /// a value that is not finite, off its step or outside its range; nothing changes on a refusal.
    /// </summary>
    internal static CandidateRuleTuning FromValues(IReadOnlyDictionary<string, double> values)
    {
        ArgumentNullException.ThrowIfNull(values);
        foreach (var key in values.Keys)
            if (!Specs.Any(s => s.Key == key))
                throw new P1Refusal("CalibrationTuningUnknown", "unknown What-If slider: " + key + "; nothing changed");
        double Value(string key)
        {
            var spec = Spec(key);
            if (!values.TryGetValue(key, out double v)) return spec.Live;
            if (!double.IsFinite(v))
                throw new P1Refusal("CalibrationTuningInvalid", spec.Label + " must be a finite number; nothing changed");
            if (v < spec.Min - 1e-9 || v > spec.Max + 1e-9)
                throw new P1Refusal("CalibrationTuningOutOfRange", F($"{spec.Label} must be between {spec.Min:0.###} and {spec.Max:0.###} {spec.Unit}; nothing changed"));
            double steps = v / spec.Step;
            if (Math.Abs(steps - Math.Round(steps)) > 1e-6)
                throw new P1Refusal("CalibrationTuningOffStep", F($"{spec.Label} moves in steps of {spec.Step:0.###} {spec.Unit}; nothing changed"));
            // Canonical value on the step grid: the live value is always returned exactly as the production constant.
            double canonical = Math.Round(steps) * spec.Step;
            canonical = Math.Round(canonical, 6);
            return Math.Abs(canonical - spec.Live) < 1e-9 ? spec.Live : canonical;
        }
        double percent = Value(CropTopDbhPercent);
        var tuning = new CandidateRuleTuning
        {
            CropTopDbhFraction = percent == Spec(CropTopDbhPercent).Live ? MarteloscopeCalibration.CropCandidateTopDbhFraction : percent / 100.0,
            CoverageRadiusM = Value(CoverageRadiusM),
            StrongerNeighbourRadiusM = Value(StrongerNeighbourRadiusM),
            HabitatMaxPerRack = (int)Math.Round(Value(HabitatMaxPerRack)),
        };
        // Equal to the live constants: return the live record itself, so the live path is taken.
        return tuning.IsLive ? CandidateRuleTuning.Live : tuning;
    }

    /// <summary>The value of one slider for a tuning, in the slider's unit.</summary>
    internal static double ValueOf(CandidateRuleTuning tuning, string key) => key switch
    {
        CropTopDbhPercent => tuning.CropTopDbhFraction == MarteloscopeCalibration.CropCandidateTopDbhFraction
            ? Spec(key).Live : Math.Round(tuning.CropTopDbhFraction * 100.0, 6),
        CoverageRadiusM => tuning.CoverageRadiusM,
        StrongerNeighbourRadiusM => tuning.StrongerNeighbourRadiusM,
        HabitatMaxPerRack => tuning.HabitatMaxPerRack,
        _ => throw new P1Refusal("CalibrationTuningUnknown", "unknown What-If slider: " + key),
    };

    /// <summary>A slider value in words, with its unit ("25%", "5.5 m", "2 trees").</summary>
    internal static string Text(string key, double value) => key switch
    {
        CropTopDbhPercent => F($"top {value:0.#}%"),
        HabitatMaxPerRack => F($"{value:0} tree{(Math.Abs(value - 1) < 1e-9 ? "" : "s")}"),
        _ => F($"{value:0.0#} m"),
    };

    internal static CalibrationTuningState Describe(CandidateRuleTuning tuning)
    {
        ArgumentNullException.ThrowIfNull(tuning);
        var sliders = Specs.Select(s =>
        {
            double v = ValueOf(tuning, s.Key);
            return new CalibrationSliderState(s.Key, s.Label, s.Unit, s.Live, s.Min, s.Max, s.Step, s.Binds, s.Effect, s.AffectsExtend,
                v, Math.Abs(v - s.Live) > 1e-9, Text(s.Key, v), Text(s.Key, s.Live));
        }).ToArray();
        return new CalibrationTuningState(!tuning.IsLive, Array.AsReadOnly(sliders), MovedTexts(tuning),
            tuning.IsLive ? "" : Banner, ExtendNote);
    }

    /// <summary>One line per moved slider: "Crop Tree spacing: radial fallback coverage radius 5.5 m (live rule 7.0 m)".</summary>
    internal static IReadOnlyList<string> MovedTexts(CandidateRuleTuning tuning) =>
        Array.AsReadOnly(Specs.Where(s => Math.Abs(ValueOf(tuning, s.Key) - s.Live) > 1e-9)
            .Select(s => s.Label + " " + Text(s.Key, ValueOf(tuning, s.Key)) + " (live rule " + Text(s.Key, s.Live) + ")").ToArray());

    private static string F(FormattableString text) => text.ToString(CultureInfo.InvariantCulture);
}
