using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Core.Saves;

/// <summary>
/// Scenario 2 version 2 only: every saved block must belong to the same moment as the rest of the save. A block copied from an
/// earlier save, or left out, would otherwise load and quietly drop payments, Scots pine years or jay years.
/// <para>
/// Each rule compares a block with the saved year or the completed work, in the way the engine writes them. Version 2 has no
/// older saves, so nothing here has to allow for a missing record. Other woodlands do have them and are not checked.
/// </para>
/// </summary>
internal static class ScenarioTwoHillsideSaveRules
{
    /// <summary>Checks a decoded save once every block has been applied to <paramref name="root"/>.</summary>
    internal static void Require(MultiAreaRoot root, IReadOnlyDictionary<string, SaveV3Block> blocks)
    {
        if (!ScenarioTwo.IsHillside(root.GenesisRecipe?.Recipe)) return;
        // The other blocks every version 2 save needs (terrain, money and standing deadwood) are required by SaveV3Codec.
        foreach (string key in new[] { SaveV3Format.ScotsPineBlockKey, SaveV3Format.SiteMoistureBlockKey })
            if (!blocks.ContainsKey(key))
                throw new P1Refusal("SaveRequiredBlockMissing", "this Scenario 2 save is missing its required '" + key + "' block");

        RequireSpecies(root);
        RequireBrowseHistory(root);
        if (root.Economy is { } economy) RequireMoney(root, economy);
        if (root.JayWindstorms is { } natural) RequireJaysAndStorms(root, natural);
        if (root.JayWindstorms?.Options.JayAcornDispersal != true) RequireNoJaySeedlings(root);
    }

    private static void RequireSpecies(MultiAreaRoot root)
    {
        var phase2 = root.Phase2!;
        // Scots pine is there from the start, so it has one account for every year.
        Rule(root.ScotsPine!.Accounts.Count == root.EcologicalYear, "the Scots pine records must cover every year up to the saved year");

        // Planted trees are numbered 1, 2, 3 and never leave the list, but each species block holds its own.
        Rule(phase2.Juveniles.Count == phase2.NextJuvenileNumber - 1, "every planted tree must be in the saved species records");
        Rule(root.Stage4!.Deadwood.All(wood => wood.SpeciesId == phase2.SpeciesIdOf(wood.TreeId)),
            "dead stems must keep the species of their tree");
    }

    // Deer browse history is saved apart from the young trees it belongs to.
    private static void RequireBrowseHistory(MultiAreaRoot root)
    {
        foreach (var tree in root.Phase2!.Juveniles.Where(tree => tree.Alive))
            Rule(tree.LastYearBrowsed == (tree.BrowseHistory.ConsecutiveBrowseYears > 0) &&
                (!tree.LastYearBrowsed || tree.BrowseHistory.LastBrowseYear == tree.LastAssessmentYear),
                "deer browse history must match the last year of each planted tree");

        // Natural recruits have no shelter, so deer browse them every year until they are tall enough to escape.
        var recruits = root.ScotsPine!.Recruits.Where(r => r.Alive)
            .Select(r => (r.HeightM, Years: r.LastAssessmentYear - r.EstablishYear, r.BrowseHistory.YearsBrowsed))
            .Concat((root.BirchAlder?.Recruits ?? Array.Empty<BirchAlderRecruit>()).Where(r => r.Alive)
                .Select(r => (r.HeightM, Years: r.LastAssessmentYear - r.EstablishYear, r.BrowseHistory.YearsBrowsed)));
        foreach (var (height, years, browsed) in recruits)
            Rule(height < LiveLoopGlue.BrowseEscapeHeightM ? browsed == years : browsed > 0,
                "deer browse history must match the age of each natural recruit");
    }

    private static void RequireMoney(MultiAreaRoot root, MultiAreaEconomyState economy)
    {
        Rule(economy.YearEndSummaries.Select(end => (end.YearBefore, end.YearAfter))
                .SequenceEqual(Enumerable.Range(0, root.EcologicalYear).Select(year => (year, year + 1))),
            "the money records must have one summary for every year up to the saved year");
        // Every completed plan is paid for as it is carried out.
        Rule(economy.Settlements.Select(paid => (paid.ExecutionKey, paid.PlanId, paid.EcologicalYear, paid.WorkRevision))
                .SequenceEqual(root.Events.Select(work => (work.ExecutionKey, work.PlanId, work.EcologicalYear, work.WorkRevision))),
            "the money records must have one payment for every completed plan");
    }

    private static void RequireJaysAndStorms(MultiAreaRoot root, MultiAreaJayWindstormsState natural)
    {
        // Every good acorn year is recorded, even when no oak is old enough to bear acorns.
        if (natural.Options.JayAcornDispersal)
            Rule(natural.JayMastYears.Select(mast => mast.Year).SequenceEqual(root.Phase2!.Accounts
                    .Where(account => account.Mast.Any(mast => mast.SpeciesId == Phase2Species.OakId && mast.Label == "good"))
                    .Select(account => account.YearAfter)),
                "the jay records must have every good acorn year up to the saved year");

        // Felling opens the canopy to the wind: a tree felled this year leaves an opening of at least 1 until the year ends.
        if (natural.Options.StormModel == StormModelVersion.WindthrowV1)
        {
            double grid = root.Stage5!.Options.GridCellM;
            Rule(root.Areas.SelectMany(area => area.State.Trees)
                    .Where(tree => tree.Death is { Cause: FellCause.Harvest } death && death.EcologicalYear == root.EcologicalYear)
                    .All(tree => natural.RecentOpenings.GetValueOrDefault(WindstormStep.CellAt(tree.XM, tree.ZM, grid)) >= 1f),
                "the storm records must have an opening for every tree felled this year");
        }

        // A storm-felled stem is only ever paid for when it is salvaged.
        var stormStems = root.Stage4!.Deadwood.Where(wood => wood.Cause == StormAdapter.WindthrowCause)
            .ToDictionary(wood => wood.TreeId, wood => StormAdapter.DeadwoodIdFor(wood.TreeId, wood.DeathYear), StringComparer.Ordinal);
        Rule((root.Economy?.Settlements ?? Array.Empty<EconomySettlementReceipt>())
                .SelectMany(paid => paid.HarvestJob?.StemDispositions ?? Array.Empty<FelledStemDispositionLine>())
                .All(line => !stormStems.TryGetValue(line.TreeId, out string? id) || natural.ExtractedDeadwoodIds.Contains(id)),
            "the storm records must list every salvaged stem that was paid for");
    }

    // Without jays, every acorn falls near an oak that is still in the save, standing or not. This adds up the most seed a
    // place could have had by each year. Oak seedlings where that is too little to start any were planted by jays.
    private static void RequireNoJaySeedlings(MultiAreaRoot root)
    {
        var oak = Phase2Species.Oak;
        // The least seed that starts a seedling (Phase2Juvenile.RequestedEstablishment), less a tenth to allow for rounding.
        double least = -oak.SeedSaturationS50 * Math.Log(1.0 - Stage5Constants.MinimumEstablishment) * 0.9;
        // Seed near one oak: no oak is older than the starting trees, and its crown can at most count in full.
        int startAge = root.GenesisRecipe!.Recipe.StartAgeYears;
        var seedByYear = root.Phase2!.Accounts.Select(account => (Year: account.YearAfter,
            Seed: Phase2SeedRain.Maturity(oak, startAge + account.YearAfter) * account.Mast.Single(mast => mast.SpeciesId == oak.SpeciesId).Multiplier)).ToArray();
        var oaks = root.Areas.SelectMany(area => area.State.Trees)
            .Where(tree => root.Phase2.SpeciesIdOf(tree.TreeId) == oak.SpeciesId)
            .Select(tree => new Stage5SeedSource(tree.XM, tree.ZM, Stage5Constants.SeedPotentialPerMatureTree)).ToArray();
        foreach (var (ground, seedlings) in root.Stage5!.Areas.SelectMany(area => area.Cells)
                     .Zip(root.Phase2.Areas.SelectMany(area => area.Cells)))
            // Merged seedlings take an average year, which is never before the first of them.
            foreach (var band in seedlings.Bands.Where(band => band.SpeciesId == oak.SpeciesId))
                Rule(Phase2SeedRain.SeedRainAt(oak, ground.CentreXM, ground.CentreZM, oaks) *
                        seedByYear.Where(year => year.Year <= band.EstablishYear).Select(year => year.Seed).DefaultIfEmpty().Max() >= least,
                    "oak seedlings only jays could have planted need the jay records");
    }

    private static void Rule(bool ok, string what)
    {
        if (!ok) throw new P1Refusal("SaveInconsistent", "this Scenario 2 save mixes records from different moments: " + what);
    }
}
