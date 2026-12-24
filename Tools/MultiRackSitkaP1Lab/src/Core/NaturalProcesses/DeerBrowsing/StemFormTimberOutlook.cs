namespace SitkaP1.Core.NaturalProcesses.DeerBrowsing;

/// <summary>What the existing timber grader does with a stem of this form.</summary>
internal enum TimberGradeEffect
{
    /// <summary>The stem has no embedded fork, so nothing lowers its grade.</summary>
    NoRecordedDamage = 0,

    /// <summary>The fork closes at least one grade of this species.</summary>
    GradesLost = 1,

    /// <summary>The species is graded on stem quality, but none of its grades excludes a browse fork (European beech).</summary>
    NoGradeExcludesFork = 2,

    /// <summary>The grader of this species takes no stem-quality flag (Scots pine, Downy birch, Common alder).</summary>
    GraderDoesNotReadForks = 3,
}

/// <summary>
/// The effect of a stem's form on its future timber grades, read from the existing D-062 price book. Which grades are closed
/// is decided there; no grade rule or price lives here. The best grades are what the form allows: size, and pruning for oak
/// veneer, must still be right at felling.
/// </summary>
/// <param name="Flags">The flag the existing grading hook gives for this history.</param>
/// <param name="BestGradeIfStraight">Null when the species has no D-062 grade list.</param>
/// <param name="BestGradeWithThisForm">Null when the species has no D-062 grade list.</param>
/// <param name="LostGrades">The grades the form closes, best first.</param>
internal sealed record StemFormTimberOutlook(TimberGradeEffect Effect, StemQualityFlags Flags, TimberAssortmentKind? BestGradeIfStraight,
    TimberAssortmentKind? BestGradeWithThisForm, IReadOnlyList<TimberAssortmentKind> LostGrades, string Explanation)
{
    private readonly IReadOnlyList<TimberAssortmentKind> _lostGrades = ContractSnapshot.Of(LostGrades);
    public IReadOnlyList<TimberAssortmentKind> LostGrades { get => _lostGrades; init => _lostGrades = ContractSnapshot.Of(value); }

    /// <summary>The outlook for a stem whose fork, if any, was embedded at <paramref name="forkHeightM"/>.</summary>
    public static StemFormTimberOutlook For(string speciesId, float? forkHeightM)
    {
        string liveId = StemFormSensitivity.For(speciesId).SpeciesId;
        StemQualityFlags flags = BrowseFormDamageRules.GradingFlags(forkHeightM);
        var grades = D062TimberPriceBook.SpecificationsFor(liveId);
        var open = grades.Where(g => (g.ExcludedQuality & flags) == 0).Select(g => g.Assortment).ToArray();
        var lost = grades.Where(g => (g.ExcludedQuality & flags) != 0).Select(g => g.Assortment).ToArray();
        TimberAssortmentKind? bestIfStraight = grades.Count > 0 ? grades[0].Assortment : null;
        TimberAssortmentKind? bestWithForm = open.Length > 0 ? open[0] : null;

        TimberGradeEffect effect =
            flags == StemQualityFlags.None ? TimberGradeEffect.NoRecordedDamage :
            grades.Count == 0 ? TimberGradeEffect.GraderDoesNotReadForks :
            lost.Length > 0 ? TimberGradeEffect.GradesLost : TimberGradeEffect.NoGradeExcludesFork;
        return new StemFormTimberOutlook(effect, flags, bestIfStraight, bestWithForm, lost, Explain(effect, lost, bestWithForm));
    }

    private static string Explain(TimberGradeEffect effect, IReadOnlyList<TimberAssortmentKind> lost, TimberAssortmentKind? best) => effect switch
    {
        TimberGradeEffect.NoRecordedDamage => "No lasting deer damage is recorded, so the timber grade is not affected.",
        TimberGradeEffect.GradesLost => "The fork is in the butt log. This stem can no longer be sold as " +
            string.Join(", ", lost.Select(Name)) + ". " + (best is { } left ? "The best grade left is " + Name(left) + "." : "No grade is left."),
        TimberGradeEffect.NoGradeExcludesFork => "The fork is in the butt log, but no timber grade of this species excludes it. " +
            "The grade does not change.",
        TimberGradeEffect.GraderDoesNotReadForks => "The fork is in the butt log, but the timber grading of this species does not look at " +
            "forks yet. The grade does not change.",
        _ => throw new ArgumentOutOfRangeException(nameof(effect), effect, "Unknown timber effect."),
    };

    private static string Name(TimberAssortmentKind grade) => grade switch
    {
        TimberAssortmentKind.VeneerPlanking => "veneer or planking",
        TimberAssortmentKind.SecondPlanking => "second-quality planking",
        TimberAssortmentKind.SmallRoundwood => "small roundwood",
        TimberAssortmentKind.PulpChip => "pulp or chips",
        _ => grade.ToString().ToLowerInvariant(),
    };
}
