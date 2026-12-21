namespace SitkaP1.Core.Extrapolation;

/// <summary>
/// Builds the read-only proposal for one Comparable or Partially Comparable target rack from the sample profile, in four
/// deterministic steps: Crop Trees, Habitat Trees, competitor releases, general thinning; then the basal-area ceiling and the
/// no-clearfell guard trim removals from the lowest priority up. Every ranking ends in an ordinal TreeId tie-break, so the
/// result never depends on input order or hash iteration. Stems the player already marked or scheduled are never selected.
/// </summary>
internal static class ProposalGenerator
{
    internal static ExtrapolationProposal Generate(SampleTreatmentProfile profile, ExtrapolationAreaSnapshot target,
        ExtrapolationComparability comparability, IReadOnlyList<ExtrapolationStem> cropAnchors)
    {
        var stems = target.Stems;
        var percentiles = RackMeasures.DbhPercentiles(stems);
        var protectedStems = stems.Select(stem => ProtectionOf(stem) is { } reason ? new ProtectedStem(stem.TreeId, reason) : null)
            .Where(entry => entry is not null).Select(entry => entry!).ToArray();
        var available = stems.Where(stem => ProtectionOf(stem) is null).ToArray();
        var existingCrops = stems.Where(stem => stem.IsCropMark && stem.IsStanding).ToArray();
        var existingHabitat = stems.Where(stem => stem.IsHabitatMark && stem.IsStanding).ToArray();
        double minSpacing = profile.MeanCropSpacingM * ExtrapolationCalibration.CropSpacingMinimumFactor;

        // 1. Crop Trees: the most vigorous stems (DBH, then height) of a species the sample used for Crop Trees, at least as
        //    dominant as the weakest sample Crop Tree (less the tolerance), spaced from every existing or proposed Crop Tree.
        int cropWanted = Math.Max(0, Round(profile.CropTreesPerHa * target.AreaHa) - existingCrops.Length);
        double minCropPercentile = profile.WeakestCropDbhPercentile - ExtrapolationCalibration.CropPercentileTolerance;
        var cropTrees = new List<ExtrapolationStem>();
        var spacingAnchors = new List<ExtrapolationStem>(existingCrops);
        foreach (var stem in available
                     .Where(stem => stem.Assessment?.Quality != TimberQualityClass.ClassC)
                     .Where(stem => profile.CropSpeciesIds.Contains(stem.SpeciesId, StringComparer.Ordinal))
                     .OrderByDescending(stem => stem.DbhCm).ThenByDescending(stem => stem.HeightM)
                     .ThenBy(stem => stem.TreeId, StringComparer.Ordinal))
        {
            if (cropTrees.Count >= cropWanted) break;
            if (percentiles[stem.TreeId] < minCropPercentile) continue;
            if (spacingAnchors.Any(anchor => RackMeasures.Distance(anchor, stem) < minSpacing)) continue;
            cropTrees.Add(stem);
            spacingAnchors.Add(stem);
        }
        var allCrops = existingCrops.Concat(cropTrees).ToArray();

        // 2. Habitat Trees: stems whose DBH percentile is closest to the sample's retained habitat stems, outside every Crop
        //    Tree's release radius (so a Habitat Tree is never a competitor), spaced like Crop Trees from each other.
        int habitatWanted = Math.Max(0, Round(profile.HabitatRetentionRate * stems.Count) - existingHabitat.Length);
        double releaseClearance = Math.Max(MarteloscopeRules.HabitatClearanceM, profile.ReleaseRadiusM);
        var habitatTrees = new List<ExtrapolationStem>();
        var habitatAnchors = new List<ExtrapolationStem>(existingHabitat);
        if (habitatWanted > 0)
            foreach (var stem in available
                         .Where(stem => stem.Assessment is { IsHabitatCandidate: true } row &&
                             DefectNotes.IsHabitatStructure(row.DefectNote))
                         .Where(stem => cropAnchors.All(crop => RackMeasures.Distance(crop, stem) > MarteloscopeRules.HabitatClearanceM))
                         .Where(stem => allCrops.All(crop => RackMeasures.Distance(crop, stem) > releaseClearance))
                         .OrderBy(stem => Math.Abs(percentiles[stem.TreeId] - profile.MeanHabitatDbhPercentile))
                         .ThenByDescending(stem => stem.DbhCm).ThenBy(stem => stem.TreeId, StringComparer.Ordinal))
            {
                if (habitatTrees.Count >= habitatWanted) break;
                if (habitatAnchors.Any(anchor => RackMeasures.Distance(anchor, stem) < minSpacing)) continue;
                habitatTrees.Add(stem);
                habitatAnchors.Add(stem);
            }

        // 3. First thinning keeps the original proposal order and releases only new Crop Trees. Later,
        //    sort all centres together so accepting a new mark cannot move its fractional quota on the next preview.
        var centres = target.HasEarlierFell
            ? allCrops.OrderBy(crop => crop.TreeId, StringComparer.Ordinal).ToArray()
            : cropTrees.ToArray();
        var rivals = target.HasEarlierFell && centres.Length > 0 && profile.ReleaseRadiusM > 0
            ? LaterRivals(stems, centres, profile.ReleaseRadiusM)
            : null;
        int uncreditedCuts = target.HasEarlierFell ? stems.Count(stem => stem.IsRemovedOrScheduled) : 0;
        var reserved = new HashSet<string>(cropTrees.Concat(habitatTrees).Select(stem => stem.TreeId), StringComparer.Ordinal);
        var chosen = new HashSet<string>(StringComparer.Ordinal);
        var removals = new List<ProposedRemoval>();
        int deduplicated = 0;
        for (int i = 0; i < centres.Length; i++)
        {
            var crop = centres[i];
            int quota = Round((i + 1) * profile.MeanCompetitorsRemovedPerCrop) - Round(i * profile.MeanCompetitorsRemovedPerCrop);
            IEnumerable<ExtrapolationStem> candidates = available;
            int taken = 0;
            if (rivals is not null)
            {
                var neighbours = rivals[crop.TreeId];
                taken = Math.Min(quota, neighbours.Count(stem => stem.IsRemovedOrScheduled));
                uncreditedCuts -= taken;
                candidates = neighbours.Where(stem => ProtectionOf(stem) is null);
            }
            if (taken >= quota) continue;
            foreach (var (stem, distance) in RankCompetitors(crop, candidates, reserved, profile))
            {
                if (taken >= quota) break;
                if (chosen.Contains(stem.TreeId))
                {
                    deduplicated++; // already released for an earlier Crop Tree: never counted twice
                    continue;
                }
                chosen.Add(stem.TreeId);
                removals.Add(new ProposedRemoval(stem.TreeId, RemovalKind.CompetitorRelease, removals.Count, stem.DbhCm,
                    stem.BasalAreaM2, crop.TreeId, distance));
                taken++;
            }
        }

        // 4. General thinning: stems whose DBH percentile is closest to the sample's general removals (ties: larger first for
        //    a crown thinning, smaller first otherwise), never a reserved, protected or already chosen stem.
        // Any cut not used for a release counts once toward general thinning, including extra cuts near a centre.
        int generalWanted = Math.Max(0, Round(profile.GeneralRemovalRate * stems.Count) - uncreditedCuts);
        var generalPool = available.Where(stem => !reserved.Contains(stem.TreeId) && !chosen.Contains(stem.TreeId))
            .OrderBy(stem => Math.Abs(percentiles[stem.TreeId] - profile.MeanGeneralRemovalDbhPercentile))
            .ThenBy(stem => profile.Tendency == ThinningTendency.Crown ? -stem.DbhCm : stem.DbhCm)
            .ThenBy(stem => stem.TreeId, StringComparer.Ordinal)
            .Take(generalWanted);
        foreach (var stem in generalPool)
        {
            chosen.Add(stem.TreeId);
            removals.Add(new ProposedRemoval(stem.TreeId, RemovalKind.GeneralThinning, removals.Count, stem.DbhCm,
                stem.BasalAreaM2, null, null));
        }

        // 5. Safeguards. Already scheduled or felled stems count toward the ceiling; removals are dropped from the last
        //    priority back until the projection fits, then until at least one living tree is left.
        var budget = RackRemovalBudget.Of(stems);
        var (preCutBa, scheduledBa) = budget;
        double sampleCeiling = profile.TargetBasalAreaRemovalShare + ExtrapolationCalibration.SampleIntensityAllowance;
        bool capIsCeiling = ExtrapolationCalibration.BasalAreaRemovalCap <= sampleCeiling;
        double ceiling = Math.Min(ExtrapolationCalibration.BasalAreaRemovalCap, sampleCeiling);
        var skipped = new List<SkippedStem>();
        while (removals.Count > 0 && budget.Exceeds(removals.Sum(removal => removal.BasalAreaM2), ceiling))
        {
            skipped.Add(new SkippedStem(removals[^1].TreeId,
                capIsCeiling ? SkippedReason.BasalAreaCap : SkippedReason.SampleIntensityCeiling));
            removals.RemoveAt(removals.Count - 1);
        }
        int unscheduledLiving = stems.Count(stem => stem.State == ExtrapolationStemState.Living);
        while (removals.Count > 0 && unscheduledLiving - removals.Count < 1)
        {
            skipped.Add(new SkippedStem(removals[^1].TreeId, SkippedReason.NoClearfellGuard));
            removals.RemoveAt(removals.Count - 1);
        }

        double removalBa = removals.Sum(removal => removal.BasalAreaM2);
        double areaHa = target.AreaHa;
        int removedStems = stems.Count(stem => stem.IsRemovedOrScheduled) + removals.Count;
        double projectedShare = budget.Share(removalBa);
        double? projectedB = removedStems == 0 || projectedShare <= 0 ? null
            : removedStems / (double)stems.Count / projectedShare;
        int capReduced = skipped.Count(entry => entry.Reason == SkippedReason.BasalAreaCap);
        var summary = new ProposalSummary(
            cropTrees.Count, habitatTrees.Count, removals.Count, protectedStems.Length, skipped.Count, deduplicated,
            cropWanted - cropTrees.Count, habitatWanted - habitatTrees.Count,
            PerHa(preCutBa, areaHa), PerHa(scheduledBa, areaHa), PerHa(removalBa, areaHa), projectedShare,
            PerHa(preCutBa - scheduledBa - removalBa, areaHa), ceiling, capReduced > 0, capReduced, projectedB);

        return new ExtrapolationProposal(target.AreaId, comparability.Warnings,
            Array.AsReadOnly(cropTrees.Select(stem => new ProposedCropTree(stem.TreeId, stem.DbhCm, stem.HeightM,
                percentiles[stem.TreeId])).ToArray()),
            Array.AsReadOnly(habitatTrees.Select(stem => new ProposedHabitatTree(stem.TreeId, stem.DbhCm,
                percentiles[stem.TreeId], stem.Assessment!.DefectNote)).ToArray()),
            Array.AsReadOnly(removals.ToArray()),
            Array.AsReadOnly(protectedStems),
            Array.AsReadOnly(skipped.ToArray()),
            summary);
    }

    // As in the sample, associate each rival with its nearest Crop Tree. Centres are ordinal, so
    // MinBy takes the first ID on a tie. Use the same assignment before and after Accept, even
    // where release circles overlap, so a cut cannot fill two quotas or change centres on preview.
    private static ILookup<string, ExtrapolationStem> LaterRivals(IReadOnlyList<ExtrapolationStem> stems,
        ExtrapolationStem[] centres, double radius)
    {
        return stems.Where(stem => stem.IsRemovedOrScheduled || ProtectionOf(stem) is null)
            .Select(stem => (Stem: stem, Crop: centres.MinBy(crop => RackMeasures.Distance(crop, stem))!))
            .Where(pair =>
            {
                double distance = RackMeasures.Distance(pair.Crop, pair.Stem);
                return distance > 0 && distance <= radius;
            })
            .ToLookup(pair => pair.Crop.TreeId, pair => pair.Stem, StringComparer.Ordinal);
    }

    // Neighbours of one Crop Tree inside the release radius, most important first. Crown thinning (and Neutral) takes the
    // strongest rival first by the Hegyi-style pressure DBH / distance; thinning from below takes the smallest stem first.
    private static IEnumerable<(ExtrapolationStem Stem, double Distance)> RankCompetitors(ExtrapolationStem crop,
        IEnumerable<ExtrapolationStem> available, HashSet<string> reserved, SampleTreatmentProfile profile)
    {
        var neighbours = available
            .Where(stem => !reserved.Contains(stem.TreeId))
            .Select(stem => (Stem: stem, Distance: RackMeasures.Distance(crop, stem)))
            .Where(entry => entry.Distance > 0 && entry.Distance <= profile.ReleaseRadiusM);
        return profile.Tendency == ThinningTendency.Below
            ? neighbours.OrderBy(entry => entry.Stem.DbhCm).ThenBy(entry => entry.Distance)
                .ThenBy(entry => entry.Stem.TreeId, StringComparer.Ordinal)
            : neighbours.OrderByDescending(entry => entry.Stem.DbhCm / entry.Distance).ThenBy(entry => entry.Distance)
                .ThenBy(entry => entry.Stem.TreeId, StringComparer.Ordinal);
    }

    // The one reason a stem is unavailable, in precedence order: this year's Fell work, then Prune orders (a pruned stem is
    // neither felled nor retained as a Habitat Tree, as the session's own Fell/Habitat guards require), then the player's
    // marks, then corridors.
    internal static ProtectedReason? ProtectionOf(ExtrapolationStem stem) => stem.State switch
    {
        ExtrapolationStemState.FelledThisYear => ProtectedReason.FelledThisYear,
        ExtrapolationStemState.ApprovedFell => ProtectedReason.ApprovedFell,
        ExtrapolationStemState.PendingFell => ProtectedReason.PendingFell,
        _ when stem.PruneOrder == ExtrapolationPruneOrder.Approved => ProtectedReason.ApprovedPrune,
        _ when stem.PruneOrder == ExtrapolationPruneOrder.Pending => ProtectedReason.PendingPrune,
        _ when stem.IsCropMark => ProtectedReason.PlayerCropMark,
        _ when stem.IsHabitatMark => ProtectedReason.PlayerHabitatMark,
        _ when stem.InExtractionCorridor => ProtectedReason.ExtractionCorridor,
        _ => null,
    };

    private static double PerHa(double value, double areaHa) => areaHa > 0 ? value / areaHa : 0.0;

    // Half away from zero, so 2.5 is 3 on every platform.
    private static int Round(double value) => (int)Math.Round(value, MidpointRounding.AwayFromZero);
}

/// <summary>Both proposal tools count this year's harvest and outstanding Fell orders against the pre-cut rack.</summary>
internal readonly record struct RackRemovalBudget(double PreCut, double Scheduled)
{
    internal static RackRemovalBudget Of(IReadOnlyList<ExtrapolationStem> stems) =>
        new(stems.Sum(s => s.BasalAreaM2), stems.Where(s => s.IsRemovedOrScheduled).Sum(s => s.BasalAreaM2));

    internal bool Exceeds(double additional, double ceiling = ExtrapolationCalibration.BasalAreaRemovalCap) =>
        Scheduled + additional > ceiling * PreCut;

    internal double Share(double additional) => PreCut > 0 ? (Scheduled + additional) / PreCut : 0.0;
}
