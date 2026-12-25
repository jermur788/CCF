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
    }

    private static void RequireSpecies(MultiAreaRoot root)
    {
        var phase2 = root.Phase2!;
        // Scots pine is there from the start, so it has one account for every year.
        Rule(root.ScotsPine!.Accounts.Count == root.EcologicalYear, "the Scots pine records must cover every year up to the saved year");
        // Birch and alder accounts start no later than the first one planted.
        int? firstPlanted = phase2.WorkLog.Where(work => BirchAlderLive.IsBirchAlder(work.SpeciesId))
            .Select(work => (int?)work.EcologicalYear).Min();
        if (firstPlanted is { } year)
            Rule(root.BirchAlder is { } native && native.Accounts.Count >= root.EcologicalYear - year,
                "the birch and alder records must cover every year since the first was planted");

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
        // Planting, shelters and spot clearing are paid for one by one, and the planting log names each of them.
        Rule(economy.Settlements.SelectMany(paid => paid.NonHarvestLines
                    .Where(line => line.OrderKey.Kind is EconomyOrderKind.Plant or EconomyOrderKind.Shelter or EconomyOrderKind.SpotClear)
                    .Select(_ => paid.ExecutionKey))
                .SequenceEqual(root.Phase2!.WorkLog.Select(work => work.ExecutionKey)),
            "the money records must have one line for every planting job done");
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

    private static void Rule(bool ok, string what)
    {
        if (!ok) throw new P1Refusal("SaveInconsistent", "this Scenario 2 save mixes records from different moments: " + what);
    }
}
