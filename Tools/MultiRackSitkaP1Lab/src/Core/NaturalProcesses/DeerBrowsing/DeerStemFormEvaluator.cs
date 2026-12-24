namespace SitkaP1.Core.NaturalProcesses.DeerBrowsing;

/// <summary>
/// The deer stem-form evaluator. Pure: the same input always gives the same result, no random number is drawn and nothing
/// is stored.
///
/// The existing <see cref="BrowseFormDamageRules"/> decides every history, so this evaluator can never disagree with the live
/// run about a fork:
///   * live PersistentFork: forked, chance 1, for every species;
///   * live MinorRecoverable: never forked; kinked with the species' chance, otherwise straight;
///   * live None (never bitten, or grown out): straight, chance 1.
/// So species sensitivity changes the kink, not the fork.
/// </summary>
internal static class DeerStemFormEvaluator
{
    /// <summary>Applies one year to each young tree. Results come back in tree ID order.</summary>
    public static IReadOnlyList<YoungTreeStemForm> EvaluateYear(StemFormYearRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentOutOfRangeException.ThrowIfLessThan(request.Year, 1);
        ArgumentNullException.ThrowIfNull(request.Trees);
        if (!Enum.IsDefined(request.Enclosure))
            throw new ArgumentOutOfRangeException(nameof(request), request.Enclosure, "Unknown deer enclosure status.");

        var seenIds = new HashSet<string>(StringComparer.Ordinal);
        foreach (YoungTreeYear tree in request.Trees)
        {
            if (tree is null) throw new ArgumentException("A tree in the request is null.", nameof(request));
            if (string.IsNullOrWhiteSpace(tree.TreeId)) throw new ArgumentException("Every tree needs an ID.", nameof(request));
            if (!seenIds.Add(tree.TreeId)) throw new ArgumentException($"Duplicate tree ID '{tree.TreeId}'.", nameof(request));
        }

        var results = new List<YoungTreeStemForm>();
        foreach (YoungTreeYear tree in request.Trees.OrderBy(t => t.TreeId, StringComparer.Ordinal))
        {
            LeaderExposure exposure = DeerExposure.Of(tree.SpeciesId, tree.HeightM, tree.ShelterEffective, request.Enclosure);
            RequireValidHistory(tree.SpeciesId, tree.History);
            RequireHistoryReaches(tree.History, request.Year - 1);
            bool biteCounted = tree.LeaderBitten && exposure == LeaderExposure.Exposed;
            JuvenileBrowseHistory after = BrowseFormDamageRules.Advance(tree.History, biteCounted, request.Year, tree.HeightM);
            results.Add(new YoungTreeStemForm(tree.TreeId, tree.SpeciesId, exposure, biteCounted, after,
                ChancesOf(tree.SpeciesId, after), StemFormTimberOutlook.For(tree.SpeciesId, after.FormDamageHeightM)));
        }
        return ContractSnapshot.Of(results);
    }

    /// <summary>The stem form a recorded history stands for today.</summary>
    public static StemFormChances ChancesOf(string speciesId, JuvenileBrowseHistory history)
    {
        double kinkChance = StemFormSensitivity.For(speciesId).KinkChance;
        RequireValidHistory(speciesId, history);
        return history.FormDamage switch
        {
            StemFormDamage.PersistentFork => new StemFormChances(0.0, 0.0, 1.0),
            StemFormDamage.MinorRecoverable => new StemFormChances(1.0 - kinkChance, kinkChance, 0.0),
            _ => new StemFormChances(1.0, 0.0, 0.0),
        };
    }

    /// <summary>
    /// The chances at the end of the given years. Each year splits every possible history into "bitten" and "not bitten" and
    /// passes both through the existing yearly rule, so the result is exact and needs no random draw. Years are treated as
    /// independent, as the existing browse rolls are.
    /// </summary>
    public static StemFormForecast Forecast(StemFormForecastRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(request.Years);
        if (request.Years.Count == 0) throw new ArgumentException("A forecast needs at least one year.", nameof(request));
        if (request.Years.Any(y => y is null)) throw new ArgumentException("A forecast year is null.", nameof(request));

        ForecastYear[] years = request.Years.OrderBy(y => y.Year).ToArray();
        ArgumentOutOfRangeException.ThrowIfLessThan(years[0].Year, 1, nameof(request));
        for (int i = 1; i < years.Length; i++)
            if (years[i].Year != years[i - 1].Year + 1)
                throw new ArgumentException("Forecast years must follow each other without gaps or repeats.", nameof(request));
        RequireValidHistory(request.SpeciesId, request.History);
        RequireHistoryReaches(request.History, years[0].Year - 1);

        var exposures = new List<ForecastYearExposure>();
        var chanceOf = new Dictionary<JuvenileBrowseHistory, double> { [request.History] = 1.0 };
        foreach (ForecastYear year in years)
        {
            LeaderExposure exposure = DeerExposure.Of(request.SpeciesId, year.HeightM, year.ShelterEffective, year.Enclosure);
            double biteChance = DeerExposure.BiteChance(request.SpeciesId, year.HeightM, request.BrowsePressure);
            if (exposure != LeaderExposure.Exposed) biteChance = 0.0;
            exposures.Add(new ForecastYearExposure(year.Year, exposure, biteChance));

            var next = new Dictionary<JuvenileBrowseHistory, double>();
            foreach (var (history, chance) in chanceOf)
            {
                // A fork never heals, so later years cannot change its outcome. Stopping here keeps the number of histories small.
                if (history.HasPersistentFork)
                {
                    AddChance(next, history, chance);
                    continue;
                }
                if (biteChance > 0.0)
                    AddChance(next, BrowseFormDamageRules.Advance(history, true, year.Year, year.HeightM), chance * biteChance);
                if (biteChance < 1.0)
                    AddChance(next, BrowseFormDamageRules.Advance(history, false, year.Year, year.HeightM), chance * (1.0 - biteChance));
            }
            chanceOf = next;
        }

        double straight = 0.0, kinked = 0.0, forked = 0.0;
        foreach (var (history, chance) in chanceOf)
        {
            StemFormChances form = ChancesOf(request.SpeciesId, history);
            straight += chance * form.Straight;
            kinked += chance * form.Kinked;
            forked += chance * form.Forked;
        }
        // Every bite height lies below the escape height, so any fork the forecast can produce is low in the butt log. The lowest
        // forecast height therefore stands in for its position.
        float forkHeightM = request.History.FormDamageHeightM ?? Math.Min(years.Min(y => y.HeightM), DeerExposure.EscapeHeightM(request.SpeciesId));
        StemFormTimberOutlook timber = StemFormTimberOutlook.For(request.SpeciesId, forkHeightM);
        double gradeLossChance = timber.Effect == TimberGradeEffect.GradesLost ? forked : 0.0;
        return new StemFormForecast(request.SpeciesId, exposures, new StemFormChances(straight, kinked, forked), timber, gradeLossChance,
            Explain(request.History, exposures, forked, timber));
    }

    private static void AddChance(Dictionary<JuvenileBrowseHistory, double> chanceOf, JuvenileBrowseHistory history, double chance) =>
        chanceOf[history] = chanceOf.GetValueOrDefault(history) + chance;

    private static string Explain(JuvenileBrowseHistory start, IReadOnlyList<ForecastYearExposure> years, double forked, StemFormTimberOutlook timber)
    {
        if (start.HasPersistentFork)
            return "This tree already has a permanent fork. Protection stops new bites but cannot heal it. " + timber.Explanation;
        int atRisk = years.Count(y => y.BiteChance > 0.0);
        if (atRisk == 0)
            return "Deer cannot bite the leading shoot in any of these years, so no new damage is expected.";
        string exposed = "Deer can bite the leading shoot in " + CountText(atRisk) + " of " + CountText(years.Count) + " years. ";
        return forked > 0.0
            ? exposed + "Repeated bites can leave a permanent fork. If that happens: " + timber.Explanation
            : exposed + "That is not enough to leave a permanent fork, but the leading shoot may be kinked until it grows out.";
    }

    private static string CountText(int count) => count.ToString(System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>Refuses a history the existing yearly rule could never have produced for this species.</summary>
    private static void RequireValidHistory(string speciesId, JuvenileBrowseHistory history)
    {
        ArgumentNullException.ThrowIfNull(history);
        float escapeHeightM = DeerExposure.EscapeHeightM(speciesId);
        if (history.IsUnbrowsed) return;

        Require(Enum.IsDefined(history.FormDamage), "it has an unknown form damage");
        Require(history.YearsBrowsed >= 1 && history.LastBrowseYear is >= 1, "a damaged or bitten tree needs its bite count and last bite year");
        Require(history.ConsecutiveBrowseYears >= 0 && history.ConsecutiveBrowseYears <= history.YearsBrowsed,
            "the run of bitten years must be between 0 and the total");
        // Simulation years are counted from 0 and the first yearly step ends in year 1, with at most one counted bite a year.
        Require(history.YearsBrowsed <= history.LastBrowseYear, "it has more bitten years than years up to the last bite");
        if (history.HasPersistentFork)
        {
            Require(history.YearsBrowsed >= BrowseFormDamageRules.ForkConsecutiveBrowseYears, "a fork needs repeated bites");
            Require(history.FormDamageHeightM is float height && height > 0f && height < escapeHeightM,
                "a fork needs a height within the reach of deer");
            return;
        }
        Require(history.FormDamageHeightM is null, "only a fork has a fork height");
        Require(history.YearsBrowsed < BrowseFormDamageRules.ForkTotalBrowseYears &&
            history.ConsecutiveBrowseYears < BrowseFormDamageRules.ForkConsecutiveBrowseYears, "this many bites would already have left a fork");
        Require(history.FormDamage == StemFormDamage.MinorRecoverable || history.ConsecutiveBrowseYears == 0,
            "a tree bitten in its latest year cannot be undamaged");
    }

    /// <summary>
    /// Refuses a history that is not complete up to <paramref name="lastYear"/>. With years missing, the existing rule would
    /// read two bites that were years apart as two in a row and embed a false fork.
    /// </summary>
    private static void RequireHistoryReaches(JuvenileBrowseHistory history, int lastYear)
    {
        if (history.LastBrowseYear is not int lastBite) return;
        int cleanYears = lastYear - lastBite;
        Require(cleanYears >= 0, "it already contains a bite in or after the year being evaluated");
        Require((history.ConsecutiveBrowseYears > 0) == (cleanYears == 0), "its run of bitten years does not match its last bite year");
        if (!history.HasPersistentFork)
            Require((history.FormDamage == StemFormDamage.None) == (cleanYears >= BrowseFormDamageRules.RecoveryCleanYears),
                "its recovery does not match its last bite year");
    }

    private static void Require(bool ok, string problem)
    {
        if (!ok) throw new ArgumentException("The browse history is not possible: " + problem + ".", "history");
    }
}
