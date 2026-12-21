namespace SitkaP1.Core.Extrapolation;

/// <summary>
/// Sample-Rack Treatment Extrapolation, Part 1: the single entry point. It reads the source rack's current-year treatment,
/// checks every target rack's comparability, and proposes Crop Trees, Habitat Trees and removals for the comparable ones. It
/// is a pure function of its input: it never changes a session, a mark, a Work Plan or a save, and it approves nothing.
/// </summary>
internal static class ExtrapolationEngine
{
    internal static ExtrapolationResult Build(ExtrapolationInput input)
    {
        ArgumentNullException.ThrowIfNull(input);
        RequireValid(input);
        var source = input.AreaOf(input.SourceAreaId);
        var profile = SampleProfileExtractor.Extract(source, input.EcologicalYear);
        if (profile is null)
            return new ExtrapolationResult(ExtrapolationStatus.NoCurrentYearTreatment,
                ExtrapolationResult.NoCurrentYearTreatmentMessage, input.SourceAreaId, input.EcologicalYear, null,
                Array.Empty<ExtrapolationTargetResult>());

        // A rack boundary does not separate adjacent crowns. Check the whole stand for nearby Crop choices.
        var cropAnchors = input.Areas.SelectMany(area => area.Stems)
            .Where(s => s.IsStanding && (s.IsCropMark || s.Assessment?.IsCropCandidate == true)).ToArray();
        var targets = input.TargetAreaIds.Order(StringComparer.Ordinal).Select(id =>
        {
            var target = input.AreaOf(id);
            var comparability = ComparabilityRules.Evaluate(profile.PreCut, target);
            var proposal = comparability.Classification == ComparabilityClass.NotComparable
                ? null
                : ProposalGenerator.Generate(profile, target, comparability, cropAnchors);
            return new ExtrapolationTargetResult(comparability, proposal);
        }).ToArray();
        return new ExtrapolationResult(ExtrapolationStatus.Ready, ExtrapolationResult.ReadyMessage, input.SourceAreaId,
            input.EcologicalYear, profile, Array.AsReadOnly(targets));
    }

    // The request must name a known source, at least one distinct known target other than the source, and every rack's
    // stems must be in ordinal TreeId order with no repeated ID (the order every output list is built from).
    private static void RequireValid(ExtrapolationInput input)
    {
        if (input.Areas is null || input.TargetAreaIds is null)
            throw new P1Refusal("ExtrapolationInputInvalid", "an extrapolation request needs its racks and target IDs");
        if (input.TargetAreaIds.Count == 0)
            throw new P1Refusal("ExtrapolationNoTargets", "name at least one target rack");
        if (input.TargetAreaIds.Distinct(StringComparer.Ordinal).Count() != input.TargetAreaIds.Count)
            throw new P1Refusal("ExtrapolationDuplicateTarget", "a target rack is named more than once");
        if (input.TargetAreaIds.Contains(input.SourceAreaId, StringComparer.Ordinal))
            throw new P1Refusal("ExtrapolationTargetIsSource", "the sample rack cannot also be a target");
        input.AreaOf(input.SourceAreaId);
        foreach (var id in input.TargetAreaIds) input.AreaOf(id);
        foreach (var area in input.Areas)
        {
            if (!(area.AreaHa > 0) || !double.IsFinite(area.AreaHa))
                throw new P1Refusal("ExtrapolationInputInvalid", "rack " + area.AreaId + " has no positive area");
            for (int i = 1; i < area.Stems.Count; i++)
                if (string.CompareOrdinal(area.Stems[i - 1].TreeId, area.Stems[i].TreeId) >= 0)
                    throw new P1Refusal("ExtrapolationInputUnordered",
                        "rack " + area.AreaId + " stems must be in ordinal TreeId order with no repeated ID");
        }
    }
}
