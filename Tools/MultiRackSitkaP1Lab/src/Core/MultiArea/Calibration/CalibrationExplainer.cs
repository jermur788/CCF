using System.Globalization;

namespace SitkaP1.Core.Calibration;

/// <summary>
/// Plain-English explanations of the production Crop, Habitat and competitor rules for one tree (<see cref="Explain"/>) or a
/// pair (<see cref="Compare"/>). Every verdict comes from the production rules through <see cref="CalibrationEvaluation"/>:
/// the checklist lines read the diagnostics production returned (base-eligible IDs, zone exclusions, pockets and their drop
/// reasons, stronger neighbours, each promotion's step, the rack-gap runs, choices and clearance blockers, the Habitat
/// shortlist's own decisions, release rivals), call production predicates (WithinMarkedFloor, IsFallbackEligible,
/// IsCovered, FeaturePoints, HasStrongFeatures) or re-run the real ReleaseRivals on a counterfactual input. The radial
/// fallback and the rack-gap step are explained separately: 7 m coverage never stops a rack-gap pick. Thresholds are read
/// from the production calibration classes, never retyped. Distances are for display only.
/// </summary>
internal static class CalibrationExplainer
{
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    internal static TreeExplanation Explain(CalibrationEvaluation eval, string treeId)
    {
        ArgumentNullException.ThrowIfNull(eval);
        string id = eval.Resolve(treeId);
        var facts = FactsOf(eval, id);
        var crop = ExplainCrop(eval, id);
        var habitat = ExplainHabitat(eval, id);
        var (links, summary) = CompetitorRole(eval, id);
        return new TreeExplanation(facts, crop.Gates, crop.Verdict, crop.Reason, crop.Explained, crop.Production,
            habitat.Gates, habitat.Verdict, habitat.Reason, habitat.Explained, habitat.Production, links, summary,
            Array.AsReadOnly(eval.Competition(id).TopFive.Select((c, i) => new CalibrationTopCompetitor(i + 1, c.TreeId,
                eval.Label(c.TreeId), c.DbhCm, c.DbhCm > facts.DbhCm)).ToArray()));
    }

    // ------------------------------------------------------------------------------------------------ facts

    internal static CalibrationTreeFacts FactsOf(CalibrationEvaluation eval, string id)
    {
        var row = eval.RawRow(id);
        var tree = eval.Living[id];
        string species = eval.SpeciesOf(id);
        return new CalibrationTreeFacts(id, eval.Label(id), row.AreaId, eval.RackLabel(row.AreaId), species,
            CalibrationEvaluation.SpeciesName(species), tree.XM, tree.ZM,
            tree.DbhCm, tree.HeightM, tree.CrownRadiusM, tree.IsLiving, row.DefectNote, QualityText(row.Quality),
            VigorText(row.Vigor), row.DbhRank, eval.Raw.LivingCount, row.RelativeHeight, eval.CropMarks.Contains(id),
            eval.HabitatMarks.Contains(id), eval.PendingFells.Contains(id));
    }

    internal static string QualityText(TimberQualityClass quality) => quality switch
    {
        TimberQualityClass.ClassA => "Class A (straight, clean bole)",
        TimberQualityClass.ClassB => "Class B (minor sweep or branching)",
        _ => "Class C (major defect)",
    };

    internal static string VigorText(CrownVigor vigor) => vigor switch
    {
        CrownVigor.Dominant => "Dominant",
        CrownVigor.CoDominant => "Co-dominant",
        CrownVigor.Subdominant => "Subdominant",
        _ => "Suppressed",
    };

    // ------------------------------------------------------------------------------------------------ Crop

    internal sealed record CropOutcome(IReadOnlyList<CalibrationGate> Gates, string Verdict, string Reason, bool Explained,
        bool Production);

    internal static CropOutcome ExplainCrop(CalibrationEvaluation eval, string id)
    {
        var row = eval.RawRow(id);
        var stem = eval.CropStem(id);
        var sel = eval.CropSelection;
        var gates = new List<CalibrationGate>();
        var why = new List<string>();
        string label = eval.Label(id);
        var rules = eval.Tuning;
        if (WhatIfGate(eval) is { } whatIf) gates.Add(whatIf);

        // 1-3. The base rule: straight Class A bole, Dominant or Co-dominant crown, DBH in the top share (the live rule: a fifth).
        bool formOk = row.Quality == TimberQualityClass.ClassA;
        gates.Add(new("form", "Stem form", formOk ? GateOutcome.Pass : GateOutcome.Fail,
            CalibrationEvaluation.SpeciesName(eval.SpeciesOf(id)) + ": " + row.DefectNote + " → " + QualityText(row.Quality) +
            (formOk ? "." : "; a Crop Tree needs a Class A bole.")));
        bool vigorOk = row.Vigor is CrownVigor.Dominant or CrownVigor.CoDominant;
        gates.Add(new("vigour", "Crown vigour", vigorOk ? GateOutcome.Pass : GateOutcome.Fail, F(
            $"{VigorText(row.Vigor)}: {row.HeightM:0.0} m tall, {row.RelativeHeight * 100:0}% of the {eval.Raw.TopHeightM:0.0} m top height{(vigorOk ? "." : "; a Crop Tree needs a Dominant or Co-dominant crown.")}")));
        int n = eval.Raw.LivingCount;
        bool dbhOk = row.DbhCm >= eval.Raw.CropCandidateMinDbhCm;
        gates.Add(new("dbh", "DBH threshold", dbhOk ? GateOutcome.Pass : GateOutcome.Fail, F(
            $"DBH {row.DbhCm:0.0} cm, rank {row.DbhRank} of {n}. The top {rules.CropTopDbhFraction * 100:0}% of stems by DBH sets the cut at {eval.Raw.CropCandidateMinDbhCm:0.0} cm{(dbhOk ? "." : "; this stem is below it.")}")));
        bool baseEligible = sel.BaseEligibleIds.Contains(id, StringComparer.Ordinal);
        if (baseEligible != (formOk && vigorOk && dbhOk))
            throw new InvalidOperationException("calibration drift: the base-rule checklist disagrees with production for " + id);
        gates.Add(new("base", "Base rule (form + vigour + DBH)", baseEligible ? GateOutcome.Pass : GateOutcome.Fail, baseEligible
            ? "Passes all three base checks, so it enters the candidate pool."
            : "Fails the base rule, so it can only be offered by the gap/coverage fallback."));

        bool designated = stem.IsDesignated;
        if (designated)
            gates.Add(new("retained", "Retained Crop Tree", GateOutcome.Info, baseEligible
                ? "Marked as a Crop Tree by the player; it passes the base rule, so the engine counts it as a candidate."
                : "Marked as a Crop Tree by the player; it fails the base rule, so the engine keeps the mark but does not count it as a candidate."));

        // 4-5. Habitat and Fell exclusions.
        string habitatDetail = row.IsHabitatTree ? "Marked as a Habitat Tree; the Crop rules leave it alone."
            : stem.IsHabitat ? row.DefectNote + " is a habitat structure (" + QualityText(row.Quality) + "); the Crop rules leave it for the Habitat shortlist."
            : "No Habitat mark and no habitat structure.";
        gates.Add(new("habitat-reserved", "Not reserved for habitat", stem.IsHabitat ? GateOutcome.Fail : GateOutcome.Pass, habitatDetail));
        gates.Add(new("fell", "Not queued for felling", stem.IsQueuedForFell ? GateOutcome.Fail : GateOutcome.Pass,
            stem.IsQueuedForFell ? "It is in the Fell plan, so it is never offered." : "Not in the Fell plan."));
        if (stem.IsHabitat && !designated) why.Add(habitatDetail);
        if (stem.IsQueuedForFell) why.Add("It is in the Fell plan, so it is never offered.");

        // 6. The 5.5 m hard floor around every retained Crop Tree (production predicate WithinMarkedFloor).
        double floorM = CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM;
        var floorBlockers = eval.CropStems.Where(d => d.IsDesignated && d.TreeId != id &&
                CropCandidateSpacing.WithinMarkedFloor(stem.XM, stem.ZM, d.XM, d.ZM))
            .Select(d => (d.TreeId, Distance: CropCandidateSpacing.DistanceM(stem, d))).OrderBy(b => b.Distance).ToArray();
        if (designated)
            gates.Add(new("floor", F($"{floorM:0.0} m spacing from retained Crop Trees"), GateOutcome.NotApplicable,
                F($"It is itself a retained Crop Tree; other candidates must stay more than {floorM:0.0} m away from it.")));
        else if (floorBlockers.Length > 0)
        {
            string text = F($"Inside the {floorM:0.0} m spacing floor of retained Crop Tree {eval.Label(floorBlockers[0].TreeId)} ({floorBlockers[0].Distance:0.0} m away)") +
                (floorBlockers.Length > 1 ? F($" and {floorBlockers.Length - 1} more") : "") + ".";
            gates.Add(new("floor", F($"{floorM:0.0} m spacing from retained Crop Trees"), GateOutcome.Fail, text));
            why.Add(text);
        }
        else
            gates.Add(new("floor", F($"{floorM:0.0} m spacing from retained Crop Trees"), GateOutcome.Pass,
                F($"No retained Crop Tree within {floorM:0.0} m.")));

        int hardReasons = why.Count;

        // 7. The stronger-neighbour rule (production's own map). A stem with a stronger neighbour is never offered itself;
        //    whether the neighbour is offered depends on its own checks, so its real status is stated, not assumed.
        bool available = CropCandidateSpacing.IsFallbackEligible(stem) && floorBlockers.Length == 0;
        bool hasStronger = sel.StrongerNeighbourIds.TryGetValue(id, out var strongerId);
        if (hasStronger)
        {
            var strong = eval.CropStem(strongerId!);
            string sl = eval.Label(strongerId!);
            string text = F($"{sl} (DBH {strong.DbhCm:0.0} cm, {CropCandidateSpacing.DistanceM(stem, strong):0.0} m away) is a clean, vigorous neighbour at least ") +
                F($"{(1 - CropCandidateSpacingCalibration.WeakerDbhRatio) * 100:0}% thicker within {rules.StrongerNeighbourRadiusM:0.0} m, so this stem is never offered itself; ") +
                (eval.DisplayRow(strongerId!).IsCropCandidate ? sl + " is a Crop candidate."
                    : sel.IsCandidate(strongerId!) ? sl + " is an engine Crop candidate that the display guide hides on the map."
                    : sl + " is not a Crop candidate either.");
            gates.Add(new("stronger", "Stronger-neighbour rule", GateOutcome.Fail, text));
            why.Add(text);
        }
        else
            gates.Add(new("stronger", "Stronger-neighbour rule", available ? GateOutcome.Pass : GateOutcome.NotApplicable, available
                ? F($"No clean, vigorous neighbour at least {(1 - CropCandidateSpacingCalibration.WeakerDbhRatio) * 100:0}% thicker within {rules.StrongerNeighbourRadiusM:0.0} m.")
                : "Not compared: only stems that could be offered are compared with their neighbours."));

        // 8. Pocket capping (production's pockets and its own drop reasons).
        var pocket = sel.Pockets.FirstOrDefault(p => p.KeptIds.Contains(id) || p.DroppedIds.Contains(id));
        bool kept = pocket is not null && pocket.KeptIds.Contains(id);
        bool zoneExcluded = sel.ZoneExcludedIds.Contains(id, StringComparer.Ordinal);
        bool inPool = baseEligible && !designated && !stem.IsQueuedForFell && !stem.IsHabitat && !zoneExcluded;
        string pocketTitle = F($"Pocket cap ({CropCandidateSpacingCalibration.PocketRadiusM:0} m, at most {CropCandidateSpacingCalibration.MaxContendersPerPocket} kept)");
        if (pocket is not null && pocket.LeaderId == id)
            gates.Add(new("pocket", pocketTitle, GateOutcome.Pass, "Leads its pocket" +
                (pocket.KeptIds.Count > 1 ? "; also kept: " + Labels(eval, pocket.KeptIds.Skip(1)) : "") +
                (pocket.DroppedIds.Count > 0 ? "; dropped: " + Labels(eval, pocket.DroppedIds) : "") + "."));
        else if (pocket is not null)
        {
            var leader = eval.CropStem(pocket.LeaderId);
            double d = CropCandidateSpacing.DistanceM(stem, leader);
            if (kept)
                gates.Add(new("pocket", pocketTitle, GateOutcome.Pass, F(
                    $"Kept as a closely matched contender of {eval.Label(pocket.LeaderId)} ({d:0.0} m away): DBH at least {CropCandidateSpacingCalibration.CloseMatchMinDbhRatio * 100:0}% of {leader.DbhCm:0.0} cm and vigour no worse.")));
            else
            {
                bool dbhShort = stem.DbhCm < CropCandidateSpacingCalibration.CloseMatchMinDbhRatio * leader.DbhCm;
                bool crownWeaker = stem.Vigor > leader.Vigor;
                string dropReason = sel.PocketDropReasons[id] switch
                {
                    CropPocketDropReason.StrongerNeighbour => "it has a stronger neighbour",
                    CropPocketDropReason.PocketFull => F($"the pocket had already kept {pocket.KeptIds.Count} stronger stems ({Labels(eval, pocket.KeptIds)}), its maximum"),
                    _ => "it is not closely matched: " + string.Join(" and ", new[]
                    {
                        dbhShort ? F($"DBH {stem.DbhCm:0.0} cm is {100.0 * stem.DbhCm / leader.DbhCm:0}% of the leader's {leader.DbhCm:0.0} cm (needs at least {CropCandidateSpacingCalibration.CloseMatchMinDbhRatio * 100:0}%)") : null,
                        crownWeaker ? "its crown (" + VigorText(stem.Vigor) + ") is weaker than the leader's (" + VigorText(leader.Vigor) + ")" : null,
                    }.Where(p => p is not null)),
                };
                string text = F($"Dropped from the pocket led by {eval.Label(pocket.LeaderId)} (DBH {leader.DbhCm:0.0} cm, {d:0.0} m away): {dropReason}.");
                gates.Add(new("pocket", pocketTitle, GateOutcome.Fail, text));
                why.Add(text);
            }
        }
        else
            gates.Add(new("pocket", pocketTitle, GateOutcome.NotApplicable, inPool
                ? "Not a pocket leader or contender (it has a stronger neighbour)."
                : designated ? "Retained Crop Trees are not capped." : "Not in the candidate pool."));

        // 9-10. Stage B has two separate steps, read from production's own promotion record:
        //   the radial fallback (7 m coverage) and the rack-gap step (long unrepresented runs along a rack, 8 m from marks).
        //   Radial coverage never stops a rack-gap pick, so each step is explained on its own.
        bool production = sel.IsCandidate(id);
        var promotion = sel.Promotions.FirstOrDefault(p => p.TreeId == id);
        bool promoted = promotion is not null;
        double coverM = rules.CoverageRadiusM;
        double clearM = CropCandidateSpacingCalibration.RackGapClearanceM;
        int runLength = CropCandidateSpacingCalibration.EmptyRunLength;
        string radialTitle = F($"Radial fallback ({coverM:0.#} m coverage)");
        string gapTitle = F($"Rack-gap step (runs of {runLength}+ stems, {clearM:0} m from Crop Trees)");
        string? radialWhy = null, gapWhy = null;
        if (promotion is { Stage: not CropPromotionStage.RackGap })
        {
            string step = F($"promotion {sel.CoveragePromotedIds.ToList().IndexOf(id) + 1} of {sel.CoveragePromotedIds.Count}");
            string trigger = promotion.TriggerId is { } t && t != id
                ? F($"{eval.Label(t)} ({eval.Distance(id, t):0.0} m away)") : "";
            gates.Add(new("radial", radialTitle, GateOutcome.Pass, promotion.Stage switch
            {
                CropPromotionStage.RadialCover => F($"Promoted by the radial fallback ({step}): no Crop Tree or candidate stood within {coverM:0.#} m of it when its turn came."),
                CropPromotionStage.RadialStrongerNeighbour => F($"Promoted by the radial fallback ({step}): its weaker neighbour {trigger} had no Crop Tree or candidate within {coverM:0.#} m, and this stem is that neighbour's stronger neighbour, so it was offered in its place."),
                _ => F($"Promoted by the unsafe-stem step that follows the radial fallback ({step}): {trigger} cannot be offered itself and still had no Crop Tree or candidate within {coverM:0.#} m after the radial fallback; this was the best eligible stem within {coverM:0.#} m of it, clear of the {floorM:0.0} m floor of every chosen stem."),
            }));
            gates.Add(new("rack-gap", gapTitle, GateOutcome.NotApplicable, promotion.Stage == CropPromotionStage.UnsafeStemCover
                ? "Not used: the unsafe-stem step already chose it." : "Not used: the radial fallback already chose it."));
        }
        else if (promotion is not null)
        {
            var run = sel.RackGapRuns.First(r => r.PickedId == id);
            int position = run.StemIds.ToList().IndexOf(id) + 1;
            gates.Add(new("radial", radialTitle, GateOutcome.NotApplicable, "Not used: the rack-gap step chose it."));
            gates.Add(new("rack-gap", gapTitle, GateOutcome.Pass, F(
                $"Picked by the rack-gap step: it split a run of {run.StemIds.Count} unrepresented stems along {eval.RackLabel(stem.RackId)} (position {position}; a run of {runLength} or more needs a choice), ") +
                F($"and no retained Crop Tree is within {clearM:0} m.")));
        }
        else if (production)
        {
            gates.Add(new("radial", radialTitle, GateOutcome.NotApplicable, "Not needed: it is already a candidate."));
            gates.Add(new("rack-gap", gapTitle, GateOutcome.NotApplicable, "Not needed: it is already a candidate."));
        }
        else if (!available)
        {
            var not = new List<string>();
            if (designated) not.Add("marked as a Crop Tree, which counts only if it passes the base rule");
            if (stem.Quality == TimberQualityClass.ClassC) not.Add("Class C");
            if (stem.Vigor == CrownVigor.Suppressed) not.Add("suppressed");
            if (stem.IsHabitat) not.Add("reserved for habitat");
            if (stem.IsQueuedForFell) not.Add("in the Fell plan");
            if (floorBlockers.Length > 0) not.Add("inside a retained Crop Tree's floor");
            // A Fail, not n/a: this is what keeps it out of both steps (a comparison may need to name it).
            string text = "Not eligible for either fallback step (" + string.Join(", ", not) + ").";
            gates.Add(new("radial", radialTitle, GateOutcome.Fail, text));
            gates.Add(new("rack-gap", gapTitle, GateOutcome.Fail, text));
        }
        else
        {
            // Radial step, as it stood at THIS stem's own turn (never the final set: later steps add cover). Cover at that turn,
            // from production's records: retained Crop Trees and pocket-kept stems (cover before the fallback began), and
            // radial promotions whose trigger came earlier in the radial step's walk (production's own FallbackOrder comparer).
            // Rack-gap and unsafe-stem promotions come from later steps and are never cited here.
            var turnCover = eval.CropStems.Where(c => c.TreeId != id && (c.IsDesignated || eval.PocketKept.Contains(c.TreeId)))
                .Select(c => (Stem: c, Earlier: false))
                .Concat(sel.Promotions.Where(p => p.Stage is CropPromotionStage.RadialCover or CropPromotionStage.RadialStrongerNeighbour &&
                        p.TriggerId is { } t && t != id && CropCandidateSpacing.FallbackOrder.Compare(eval.CropStem(t), stem) < 0)
                    .Select(p => (Stem: eval.CropStem(p.TreeId), Earlier: true)))
                .ToArray();
            var covering = turnCover.Where(c => CropCandidateSpacing.IsCovered(stem, new[] { c.Stem }, coverM))
                .OrderBy(c => CropCandidateSpacing.DistanceM(stem, c.Stem)).ThenBy(c => c.Stem.TreeId, StringComparer.Ordinal).ToArray();
            var ownGap = sel.Promotions.FirstOrDefault(p => p.TriggerId == id && p.Stage == CropPromotionStage.RadialStrongerNeighbour);
            var unsafeStep = sel.Promotions.FirstOrDefault(p => p.TriggerId == id && p.Stage == CropPromotionStage.UnsafeStemCover);
            string Away(string other) => F($"{eval.Label(other)} ({eval.Distance(id, other):0.0} m away)");
            if (covering.Length > 0)
            {
                var c = covering[0];
                radialWhy = c.Stem.IsDesignated
                    ? F($"Covered within {coverM:0.#} m by retained Crop Tree {Away(c.Stem.TreeId)} when its turn came, so the radial fallback passed it over.")
                    : c.Earlier
                        ? F($"Covered within {coverM:0.#} m by Crop candidate {Away(c.Stem.TreeId)}, which the radial fallback had promoted earlier in the same step, so it passed this stem over.") + Hidden(eval, c.Stem.TreeId)
                        : F($"Covered within {coverM:0.#} m by Crop candidate {Away(c.Stem.TreeId)}, kept by its pocket before the fallback began, so the radial fallback passed it over.") + Hidden(eval, c.Stem.TreeId);
            }
            else if (ownGap is not null)
                radialWhy = F($"When its turn came no Crop Tree or candidate stood within {coverM:0.#} m, so the radial fallback offered its stronger neighbour {Away(ownGap.TreeId)} in its place.") + Hidden(eval, ownGap.TreeId);
            else if (hasStronger && sel.StrongerNeighbourIds.ContainsKey(strongerId!))
                radialWhy = F($"When its turn came no Crop Tree or candidate stood within {coverM:0.#} m, but its stronger neighbour {Away(strongerId!)} has a stronger neighbour of its own, so the radial fallback could offer neither and offered nothing for it.") +
                    (unsafeStep is not null ? F($" The unsafe-stem step that follows then offered {Away(unsafeStep.TreeId)} for it.") + Hidden(eval, unsafeStep.TreeId) : "");
            else
                throw new InvalidOperationException("calibration drift: the radial-step explanation disagrees with production for " + id);
            gates.Add(new("radial", radialTitle, GateOutcome.Fail, radialWhy));

            // Rack-gap step: production's choices, clearance blockers and the runs it examined.
            string rack = eval.RackLabel(stem.RackId);
            if (sel.RackGapClearanceBlockers.TryGetValue(id, out var blockers) && blockers.Count > 0)
            {
                gapWhy = F($"The rack-gap step may not pick it: retained Crop Tree {eval.Label(blockers[0])} ({eval.Distance(id, blockers[0]):0.0} m away) is within the {clearM:0} m rack-gap clearance") +
                    (blockers.Count > 1 ? F($" (and {blockers.Count - 1} more)") : "") + ".";
                gates.Add(new("rack-gap", gapTitle, GateOutcome.Fail, gapWhy));
            }
            else if (sel.RackGapChoiceIds.Contains(id, StringComparer.Ordinal))
            {
                var runs = sel.RackGapRuns.Where(r => r.StemIds.Contains(id, StringComparer.Ordinal)).ToArray();
                var deepest = runs[^1];
                var split = runs.LastOrDefault(r => r.PickedId is not null);
                string left = F($"{deepest.StemIds.Count} unrepresented stem{(deepest.StemIds.Count == 1 ? "" : "s")} along {rack} (a run needs {runLength})");
                gapWhy = split is not null
                    ? F($"Not picked by the rack-gap step: its run of {split.StemIds.Count} unrepresented stems was split at {eval.Label(split.PickedId!)} instead, leaving a stretch of only ") + left + "."
                    : "Not picked by the rack-gap step: it sits in a stretch of only " + left + ".";
                gates.Add(new("rack-gap", gapTitle, GateOutcome.Fail, gapWhy));
            }
            else
                gates.Add(new("rack-gap", gapTitle, GateOutcome.NotApplicable, hasStronger
                    ? "Not a rack-gap choice: it has a stronger neighbour."
                    : stem.Quality != TimberQualityClass.ClassA ? "Not a rack-gap choice: the rack-gap step only picks Class A stems."
                    : "Not a rack-gap choice."));
        }
        // The rack-gap clearance is the one Stage B rule a new mark can trip directly, so it leads when it applies.
        bool clearanceLeads = gapWhy is not null && sel.RackGapClearanceBlockers.ContainsKey(id);
        foreach (var text in clearanceLeads ? new[] { gapWhy, radialWhy } : new[] { radialWhy, gapWhy })
            if (text is not null) why.Add(text);

        bool explained = (designated && baseEligible) || kept || promoted;
        if (explained != production)
            throw new InvalidOperationException("calibration drift: the Crop explanation disagrees with production for " + id);

        // 11. The display guide (Working Mixed Forest only; it changes nothing on other stands).
        bool shown = eval.DisplayRow(id).IsCropCandidate;
        string? displayText = null;
        if (production && !shown)
        {
            var over = DisplayOvershadowers(eval, id);
            if (over.Count == 0)
                throw new InvalidOperationException("calibration drift: the display guide hid " + id + " but no clean thicker stem was found");
            string text = F($"Hidden by the Working Mixed Forest display guide: clean stem {eval.Label(over[0])} (DBH {eval.Living[over[0]].DbhCm:0.0} cm, {eval.Distance(id, over[0]):0.0} m away) is at least {(CropCandidateDisplay.DbhFactor - 1) * 100:0}% thicker within {CropCandidateDisplay.RadiusM:0} m") +
                (over.Count > 1 ? F($" (and {over.Count - 1} more)") : "") + ". The engine still counts it as a candidate (it covers its neighbours), but the game does not show it.";
            gates.Add(new("display", "Display guide", GateOutcome.Fail, text));
            displayText = text;
        }
        bool final = explained && shown;
        // Hard exclusions (habitat, Fell plan, a retained Crop Tree's floor) lead the reason, then the base rule, then the rest.
        if (!baseEligible && !promoted && !designated) why.Insert(hardReasons, DbhOrFormReason(eval, row, formOk, vigorOk, dbhOk));

        // How the engine admitted it: a shown candidate's reason, and what a hidden one still has behind the display guide.
        string engineRoute = promoted ? gates.First(g => g.Outcome == GateOutcome.Pass && g.Key is "radial" or "rack-gap").Detail
            : pocket?.LeaderId == id ? "It passes the base rule and leads its pocket."
            : "It passes the base rule and is kept as a close contender in its pocket.";
        string verdict = designated
            ? baseEligible
                ? displayText is null ? "Retained Crop Tree (counted as a candidate)" : "Retained Crop Tree (counted as a candidate; the display guide does not show it as one)"
                : "Retained Crop Tree (mark only: it fails the base rule)"
            : final ? "Crop candidate" : "Not a Crop candidate";
        // A hidden engine candidate: the display guide is the only thing that keeps it off the map, so it leads.
        string reason = designated
            ? (baseEligible ? "The player marked it as a retained Crop Tree and it passes the base rule." + (displayText is null ? "" : " " + displayText)
                : "The player marked it as a retained Crop Tree, but it fails the base rule, so the engine does not count it as a candidate.")
            : final ? engineRoute
            : displayText is not null ? displayText + " How the engine chose it: " + engineRoute
            : string.Join(" ", why.Distinct().Take(4));
        gates.Add(new("verdict", "Final verdict (production)", final || (designated && baseEligible) ? GateOutcome.Pass : GateOutcome.Fail, verdict + "."));
        return new CropOutcome(gates, verdict, reason.Length > 0 ? reason : verdict + ".", final, shown);
    }

    private static string DbhOrFormReason(CalibrationEvaluation eval, MarteloscopeTreeAssessment row, bool formOk, bool vigorOk, bool dbhOk)
    {
        var parts = new List<string>();
        if (!formOk) parts.Add(row.DefectNote + " (" + QualityText(row.Quality) + ")");
        if (!vigorOk) parts.Add(VigorText(row.Vigor) + " crown");
        if (!dbhOk) parts.Add(F($"DBH {row.DbhCm:0.0} cm is below the {eval.Raw.CropCandidateMinDbhCm:0.0} cm cut (rank {row.DbhRank} of {eval.Raw.LivingCount})"));
        return "Fails the base rule: " + string.Join(", ", parts) + ".";
    }

    // ------------------------------------------------------------------------------------------------ Habitat

    internal sealed record HabitatOutcome(IReadOnlyList<CalibrationGate> Gates, string Verdict, string Reason, bool Explained,
        bool Production);

    internal static HabitatOutcome ExplainHabitat(CalibrationEvaluation eval, string id)
    {
        var row = eval.RawRow(id);
        var hs = eval.HabitatStem(id);
        var gates = new List<CalibrationGate>();
        int points = HabitatCandidateSelection.FeaturePoints(hs);
        bool structure = row.Quality == TimberQualityClass.ClassC || DefectNotes.IsHabitatStructure(row.DefectNote);
        if (WhatIfGate(eval) is { } whatIf) gates.Add(whatIf);
        string speciesName = CalibrationEvaluation.SpeciesName(eval.SpeciesOf(id));

        gates.Add(new("features", "Ecological features", points > 0 ? GateOutcome.Pass : GateOutcome.Fail, points > 0
            ? F($"{row.DefectNote}: {points} feature point{(points == 1 ? "" : "s")} (cavity {HabitatCandidateCalibration.CavityPoints}, fork or coarse branching {HabitatCandidateCalibration.ForkOrCoarsePoints}).")
            : row.DefectNote + ": no habitat structure (0 feature points)."));
        gates.Add(new("broadleaf", "Broadleaf / defect signal", GateOutcome.Info, hs.IsBroadleaf
            ? F($"{speciesName}, a broadleaf: +{HabitatCandidateCalibration.BroadleafPoints} point when it has a feature.")
            : speciesName + ", a conifer: no broadleaf bonus." + (structure ? " Its defect (" + row.DefectNote + ") is the habitat signal." : "")));
        bool strong = HabitatCandidateSelection.HasStrongFeatures(hs);
        double rankFraction = (double)(hs.DbhRank - 1) / Math.Max(1, hs.LivingCount);
        if (points <= 0)
            gates.Add(new("size", "Size check", GateOutcome.NotApplicable, "Not needed: no features to weigh."));
        else if (points >= HabitatCandidateCalibration.StrongPoints)
            gates.Add(new("size", "Size check", GateOutcome.Pass, F($"Not needed: {points} points is at least {HabitatCandidateCalibration.StrongPoints}.")));
        else
            gates.Add(new("size", "Size check", strong ? GateOutcome.Pass : GateOutcome.Fail, F(
                $"Only {points} points, so it must not be among the smallest {(1 - HabitatCandidateCalibration.SmallStemRankFraction) * 100:0}% by DBH: ") +
                F($"rank {hs.DbhRank} of {hs.LivingCount} is {rankFraction * 100:0}% down the list (must be below {HabitatCandidateCalibration.SmallStemRankFraction * 100:0}%).")));

        string marks = hs.IsDesignatedHabitat ? "The player marked it as a retained Habitat Tree."
            : hs.IsDesignatedCrop ? "Retained Crop Tree: never on the Habitat shortlist."
            : hs.IsQueuedForFell ? "In the Fell plan: never on the Habitat shortlist."
            : "No mark that rules it out.";
        gates.Add(new("marks", "Player marks", hs.IsDesignatedCrop || hs.IsQueuedForFell ? GateOutcome.Fail
            : hs.IsDesignatedHabitat ? GateOutcome.Info : GateOutcome.Pass, marks));

        // The release-rival rule: production's own set, and the Crop Tree it is a rival of by counterfactual runs.
        if (hs.IsReleaseRival)
        {
            var focals = RivalFocals(eval, id);
            string focalText = focals.Count == 0 ? "a Crop Tree or candidate"
                : string.Join(", ", focals.Select(f => F($"{eval.Label(f)} ({eval.Distance(id, f):0.0} m away)")));
            gates.Add(new("rival", "Release-rival rule", GateOutcome.Fail, F(
                $"A level {row.DefectNote.ToLowerInvariant()} rival of {focalText}: within {MarteloscopeRules.HabitatClearanceM:0.0} m, ") +
                F($"no more than {MarteloscopeRules.ReleaseRivalMaxHeightDeficitM:0} m shorter and among its {MarteloscopeRules.ReleaseRivalStrongestNeighbours} strongest neighbours, so it is left as a competitor to release, not shortlisted.")));
        }
        else
            gates.Add(new("rival", "Release-rival rule", GateOutcome.Pass, "Not a level fork or wolf-tree rival right beside a Crop Tree or candidate."));

        // The shortlist's own decisions (HabitatCandidateSelection.Decide): the cap is checked before the spacing, and the
        // rack members and near trees are the ones production saw when this stem's turn came.
        double sepM = HabitatCandidateCalibration.MinSeparationM;
        int cap = eval.Tuning.HabitatMaxPerRack;
        var decision = eval.HabitatDecisions.FirstOrDefault(d => d.TreeId == id);
        int rank = RankInRack(eval, id);
        bool selected = decision?.Kind == HabitatDecisionKind.Accepted;
        string rackLabel = eval.RackLabel(hs.AreaId);
        string NearList(IEnumerable<string> ids) => string.Join(", ", ids.Select(a => F($"{eval.Label(a)} ({eval.Distance(id, a):0.0} m away)")));
        if (decision is null)
        {
            gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.NotApplicable, "Not reached: the stem is not eligible."));
            gates.Add(new("cap", F($"Per-rack cap ({cap})"), GateOutcome.NotApplicable, "Not reached: the stem is not eligible."));
        }
        else if (decision.Kind == HabitatDecisionKind.RackFull)
        {
            gates.Add(new("spacing", F($"{sepM:0} m spacing"), decision.NearAnchorIds.Count > 0 ? GateOutcome.Info : GateOutcome.NotApplicable,
                decision.NearAnchorIds.Count > 0
                    ? F($"Not checked, because the per-rack cap comes first. For reference, within {sepM:0} m of ") + NearList(decision.NearAnchorIds) + "."
                    : "Not checked, because the per-rack cap comes first."));
            gates.Add(new("cap", F($"Per-rack cap ({cap})"), GateOutcome.Fail, F(
                $"Ranked {rank} among eligible stems in {rackLabel} (feature points, then DBH rank); the rack already held {decision.RackMemberIds.Count} of {cap} ") +
                "(" + Labels(eval, decision.RackMemberIds) + ") when its turn came."));
        }
        else if (decision.Kind == HabitatDecisionKind.TooClose)
        {
            gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.Fail, F($"Within {sepM:0} m of ") + NearList(decision.NearAnchorIds) +
                F($", accepted ahead of it; candidates must be at least {sepM:0} m apart.")));
            gates.Add(new("cap", F($"Per-rack cap ({cap})"), GateOutcome.Pass, F(
                $"Ranked {rank} among eligible stems in {rackLabel} (feature points, then DBH rank); the rack held {decision.RackMemberIds.Count} of {cap} when its turn came, so it had room.")));
        }
        else
        {
            gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.Pass, F($"No accepted Habitat candidate or Habitat Tree was within {sepM:0} m when its turn came.")));
            gates.Add(new("cap", F($"Per-rack cap ({cap})"), GateOutcome.Pass, F(
                $"Ranked {rank} among eligible stems in {rackLabel} (feature points, then DBH rank); the rack held {decision.RackMemberIds.Count} of {cap} when its turn came.")));
        }

        bool production = eval.DisplayRow(id).IsHabitatCandidate;
        bool explained = (hs.IsDesignatedHabitat && structure) || selected;
        if (explained != production)
            throw new InvalidOperationException("calibration drift: the Habitat explanation disagrees with production for " + id);

        string verdict = hs.IsDesignatedHabitat
            ? structure ? "Retained Habitat Tree (counted as a candidate)" : "Retained Habitat Tree (mark only: no habitat structure)"
            : production ? "Habitat candidate" : "Not a Habitat candidate";
        var firstFail = gates.FirstOrDefault(g => g.Outcome == GateOutcome.Fail);
        string reason = hs.IsDesignatedHabitat ? marks
            : production ? F($"Accepted by the shortlist: {row.DefectNote} with {points} feature points, ranked {rank} in its rack and at least {sepM:0} m from every other choice.")
            : firstFail?.Detail ?? "Not selected.";
        gates.Add(new("verdict", "Final verdict (production)", production ? GateOutcome.Pass : GateOutcome.Fail, verdict + "."));
        return new HabitatOutcome(gates, verdict, reason, explained, production);
    }

    // 1-based place of a stem among its rack's eligible stems, in the order the production shortlist took them.
    private static int RankInRack(CalibrationEvaluation eval, string id)
    {
        var decision = eval.HabitatDecisions.FirstOrDefault(d => d.TreeId == id);
        if (decision is null) return 0;
        return eval.HabitatDecisions.Where(d => d.AreaId == decision.AreaId).Select(d => d.TreeId).ToList().IndexOf(id) + 1;
    }

    // The Crop Trees or candidates that make a stem a release rival: production's ReleaseRivals re-run with only one focal.
    internal static IReadOnlyList<string> RivalFocals(CalibrationEvaluation eval, string id)
    {
        var rows = eval.Raw.Trees;
        int target = eval.IndexOf(id);
        string area = rows[target].AreaId;
        var focals = new List<string>();
        for (int i = 0; i < rows.Count; i++)
        {
            var focal = rows[i];
            if (i == target || focal.AreaId != area || !(focal.IsCropTree || focal.IsCropCandidate)) continue;
            if (eval.Distance(id, focal.TreeId) > MarteloscopeRules.ReleaseRivalNeighbourRadiusM) continue;
            var only = rows.Select((r, j) => j == i || r.AreaId != area || !(r.IsCropTree || r.IsCropCandidate)
                ? r : r with { IsCropTree = false, IsCropCandidate = false }).ToArray();
            if (MarteloscopeRules.ReleaseRivals(only, eval.CropStems).Contains(target)) focals.Add(focal.TreeId);
        }
        return focals;
    }

    // ------------------------------------------------------------------------------------------------ competitor role

    internal static (IReadOnlyList<CompetitorLink> Links, string Summary) CompetitorRole(CalibrationEvaluation eval, string id)
    {
        string area = eval.AreaOfTree[id];
        var shownCrop = eval.CropCandidateIds.ToHashSet(StringComparer.Ordinal);
        var links = new List<CompetitorLink>();
        foreach (var focal in eval.Raw.Trees.Where(r => r.AreaId == area && r.TreeId != id &&
                     (eval.CropMarks.Contains(r.TreeId) || shownCrop.Contains(r.TreeId))))
        {
            var report = eval.Competition(focal.TreeId);
            var ranked = report.Neighbours.OrderByDescending(n => n.Contribution).ThenBy(n => n.TreeId, StringComparer.Ordinal).ToList();
            int index = ranked.FindIndex(n => n.TreeId == id);
            if (index < 0) continue;
            var me = ranked[index];
            links.Add(new CompetitorLink(focal.TreeId, eval.Label(focal.TreeId), eval.CropMarks.Contains(focal.TreeId), me.DistanceM,
                me.SharePercent, me.Strength, index + 1, ranked.Count));
        }
        var ordered = links.OrderByDescending(l => l.SharePercent).ThenBy(l => l.CropTreeId, StringComparer.Ordinal).ToArray();
        string summary = ordered.Length == 0
            ? F($"It crowds no Crop Tree or Crop candidate within {eval.Competition(id).CutoffM:0} m in its rack.")
            : "Crowds " + string.Join("; ", ordered.Select(l => F(
                $"{(l.CropIsRetained ? "Crop Tree" : "candidate")} {l.CropTreeLabel} at {l.DistanceM:0.0} m ({l.SharePercent:0.0}% of its crowding, {l.Strength}, rank {l.Rank} of {l.NeighbourCount})"))) + ".";
        return (ordered, summary);
    }

    // ------------------------------------------------------------------------------------------------ compare

    internal static TreeComparison Compare(CalibrationEvaluation eval, string a, string b)
    {
        string ia = eval.Resolve(a), ib = eval.Resolve(b);
        if (ia == ib) throw new P1Refusal("CalibrationCompareSame", "choose two different trees to compare");
        return Compare(eval, Explain(eval, ia), Explain(eval, ib));
    }

    /// <summary>The comparison of two trees already explained on <paramref name="eval"/> (tests reuse explanations).</summary>
    internal static TreeComparison Compare(CalibrationEvaluation eval, TreeExplanation ea, TreeExplanation eb)
    {
        string ia = ea.Facts.TreeId, ib = eb.Facts.TreeId;
        double distance = eval.Distance(ia, ib);
        var fa = ea.Facts;
        var fb = eb.Facts;
        var rows = new List<ComparisonRow>
        {
            new("Tree", fa.Label, fb.Label),
            new("Rack", fa.RackLabel, fb.RackLabel),
            new("Species", fa.SpeciesName, fb.SpeciesName),
            new("DBH", F($"{fa.DbhCm:0.0} cm (rank {fa.DbhRank} of {fa.LivingCount})"), F($"{fb.DbhCm:0.0} cm (rank {fb.DbhRank} of {fb.LivingCount})")),
            new("Height", F($"{fa.HeightM:0.0} m ({fa.RelativeHeight * 100:0}% of top height)"), F($"{fb.HeightM:0.0} m ({fb.RelativeHeight * 100:0}% of top height)")),
            new("Crown radius", F($"{fa.CrownRadiusM:0.00} m"), F($"{fb.CrownRadiusM:0.00} m")),
            new("Stem form", fa.StemForm + " · " + fa.QualityClass, fb.StemForm + " · " + fb.QualityClass),
            new("Crown class", fa.CrownClass, fb.CrownClass),
            new("Marks", fa.MarksText, fb.MarksText),
            new("Crop verdict", ea.CropVerdict, eb.CropVerdict),
            new("Crop reason", ea.CropReason, eb.CropReason),
            new("Habitat verdict", ea.HabitatVerdict, eb.HabitatVerdict),
            new("Competitor role", ea.CompetitorSummary, eb.CompetitorSummary),
            new("Distance apart", F($"{distance:0.00} m"), F($"{distance:0.00} m")),
        };
        return new TreeComparison(ea, eb, distance, rows, CompareCrop(eval, ea, eb, distance), CompareHabitat(ea, eb));
    }

    private static ComparisonVerdict CompareCrop(CalibrationEvaluation eval, TreeExplanation ea, TreeExplanation eb, double distance)
    {
        string la = ea.Facts.Label, lb = eb.Facts.Label;
        bool ca = ea.ProductionCropCandidate, cb = eb.ProductionCropCandidate;
        var sel = eval.CropSelection;
        string floorText = F($"{CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM:0.0} m");
        string strongerText = F($"within {eval.Tuning.StrongerNeighbourRadiusM:0.0} m and at least {(1 - CropCandidateSpacingCalibration.WeakerDbhRatio) * 100:0}% thicker");

        // A Working Mixed Forest engine candidate that the display guide hides: production selected it, so the display guide
        // is the only thing that keeps it off the map and no earlier check may be named against it.
        bool HiddenByGuide(TreeExplanation x) => sel.IsCandidate(x.Facts.TreeId) && !x.ProductionCropCandidate;
        CalibrationGate DisplayGate(TreeExplanation x) => x.CropGates.First(g => g.Key == "display");

        // A direct relation between the two stems that works against the second one: the floor, the stronger-neighbour
        // rule, or a shared pocket that kept the first and dropped the second. None applies when production selected the
        // second stem anyway (a pocket-dropped stem can still be promoted by a fallback step).
        string? Relation(TreeExplanation first, TreeExplanation second)
        {
            var s1 = eval.CropStem(first.Facts.TreeId);
            var s2 = eval.CropStem(second.Facts.TreeId);
            string l1 = first.Facts.Label, l2 = second.Facts.Label;
            if (sel.IsCandidate(s2.TreeId)) return null;
            if (s1.IsDesignated && !s2.IsDesignated && CropCandidateSpacing.WithinMarkedFloor(s2.XM, s2.ZM, s1.XM, s1.ZM))
                return "floor|" + F($"{l2} is {distance:0.0} m from retained Crop Tree {l1}, inside the {floorText} spacing floor.");
            if (sel.StrongerNeighbourIds.GetValueOrDefault(s2.TreeId) == s1.TreeId)
                return "stronger|" + F($"{l1} is the stronger neighbour of {l2}: DBH {s1.DbhCm:0.0} vs {s2.DbhCm:0.0} cm, {distance:0.0} m apart ({strongerText}), so {l2} is never offered itself.");
            if (sel.Pockets.FirstOrDefault(p => p.KeptIds.Contains(s1.TreeId) && p.DroppedIds.Contains(s2.TreeId)) is { } shared)
                return "pocket|" + F($"Both are in the pocket led by {eval.Label(shared.LeaderId)}, which kept {l1} and dropped {l2}: ") +
                    second.CropGates.First(g => g.Key == "pocket").Detail;
            return null;
        }

        string order = "habitat-reserved fell floor form vigour dbh stronger pocket radial rack-gap display";
        string? winner = ca == cb ? null : ca ? ea.Facts.TreeId : eb.Facts.TreeId;
        string key, summary;
        if (winner is not null)
        {
            // What admitted the winner, and the first check that stopped the loser but not the winner.
            var (w, l) = ca ? (ea, eb) : (eb, ea);
            string? relation = Relation(w, l);
            string because;
            if (HiddenByGuide(l))
            {
                key = "display";
                because = DisplayGate(l).Title + " — " + DisplayGate(l).Detail;
            }
            else if (relation is not null)
            {
                key = relation[..relation.IndexOf('|')];
                because = relation[(relation.IndexOf('|') + 1)..];
            }
            else
            {
                var stop = order.Split(' ').Select(k => (W: w.CropGates.FirstOrDefault(g => g.Key == k), L: l.CropGates.FirstOrDefault(g => g.Key == k)))
                    .FirstOrDefault(p => p.W is not null && p.L is not null && p.L.Outcome == GateOutcome.Fail && p.W.Outcome != GateOutcome.Fail).L
                    ?? l.CropGates.First(g => g.Outcome == GateOutcome.Fail);
                key = stop.Key;
                because = stop.Title + " — " + stop.Detail;
            }
            summary = $"{w.Facts.Label} is a Crop candidate and {l.Facts.Label} is not. What admits {w.Facts.Label}: {w.CropReason} " +
                $"What stops {l.Facts.Label}: {because}";
        }
        else
        {
            // No winner: the main difference between them, relations first, then the first differing checklist line.
            string? relation = Relation(ea, eb) ?? Relation(eb, ea);
            string? difference = null;
            key = "dbh-rank";
            if (!ca && (HiddenByGuide(ea) || HiddenByGuide(eb)))
            {
                key = "display";
                difference = HiddenByGuide(ea) && HiddenByGuide(eb)
                    ? $"both are engine Crop candidates that the Working Mixed Forest display guide does not show ({la}: {DisplayGate(ea).Detail} {lb}: {DisplayGate(eb).Detail})"
                    : HiddenByGuide(ea) ? $"{la} is an engine Crop candidate that the Working Mixed Forest display guide does not show; {lb} is not an engine candidate. {DisplayGate(ea).Detail}"
                    : $"{lb} is an engine Crop candidate that the Working Mixed Forest display guide does not show; {la} is not an engine candidate. {DisplayGate(eb).Detail}";
            }
            else if (relation is not null)
            {
                key = relation[..relation.IndexOf('|')];
                difference = relation[(relation.IndexOf('|') + 1)..];
            }
            else
                foreach (string gate in ("form vigour dbh " + order).Split(' ').Distinct())
                {
                    var ga = ea.CropGates.FirstOrDefault(g => g.Key == gate);
                    var gb = eb.CropGates.FirstOrDefault(g => g.Key == gate);
                    if (ga is null || gb is null || ga.Outcome == gb.Outcome) continue;
                    (key, difference) = (gate, ga.Title + " — " + la + ": " + ga.Detail + " " + lb + ": " + gb.Detail);
                    break;
                }
            difference ??= F($"Every checklist line agrees; the ranking metric is DBH rank: {la} is rank {ea.Facts.DbhRank}, {lb} is rank {eb.Facts.DbhRank}.");
            summary = (ca ? "Both are Crop candidates. " : $"Neither is a Crop candidate. {la}: {ea.CropReason} {lb}: {eb.CropReason} ") +
                "Main difference: " + difference;
        }
        return new ComparisonVerdict("Crop", winner, key, summary);
    }

    private static ComparisonVerdict CompareHabitat(TreeExplanation ea, TreeExplanation eb)
    {
        string la = ea.Facts.Label, lb = eb.Facts.Label;
        bool ha = ea.ProductionHabitatCandidate, hb = eb.ProductionHabitatCandidate;
        string order = "marks rival features size spacing cap";
        string? winner = ha == hb ? null : ha ? ea.Facts.TreeId : eb.Facts.TreeId;
        string key, summary;
        if (winner is not null)
        {
            var (w, l) = ha ? (ea, eb) : (eb, ea);
            var stop = order.Split(' ').Select(k => (W: w.HabitatGates.FirstOrDefault(g => g.Key == k), L: l.HabitatGates.FirstOrDefault(g => g.Key == k)))
                .FirstOrDefault(p => p.W is not null && p.L is not null && p.L.Outcome == GateOutcome.Fail && p.W.Outcome != GateOutcome.Fail).L
                ?? l.HabitatGates.First(g => g.Outcome == GateOutcome.Fail);
            key = stop.Key;
            summary = $"{w.Facts.Label} is a Habitat candidate and {l.Facts.Label} is not. What admits {w.Facts.Label}: {w.HabitatReason} " +
                $"What stops {l.Facts.Label}: {stop.Title} — {stop.Detail}";
        }
        else
        {
            string? difference = null;
            key = "none";
            foreach (string gate in "features size marks rival spacing cap".Split(' '))
            {
                var ga = ea.HabitatGates.FirstOrDefault(g => g.Key == gate);
                var gb = eb.HabitatGates.FirstOrDefault(g => g.Key == gate);
                if (ga is null || gb is null || ga.Outcome == gb.Outcome) continue;
                (key, difference) = (gate, ga.Title + " — " + la + ": " + ga.Detail + " " + lb + ": " + gb.Detail);
                break;
            }
            summary = (ha ? "Both are Habitat candidates. " : "Neither is a Habitat candidate. ") +
                (difference is null ? "Every Habitat checklist line agrees." : "Main difference: " + difference);
        }
        return new ComparisonVerdict("Habitat", winner, key, summary);
    }

    // ------------------------------------------------------------------------------------------------ helpers

    // The first checklist line whenever What-If values produced this read: which values moved and from what live value.
    private static CalibrationGate? WhatIfGate(CalibrationEvaluation eval) => eval.IsWhatIf
        ? new CalibrationGate("what-if", "What-If rules", GateOutcome.Info, "What-If Sandbox values (the live game rules are unchanged): " +
            string.Join("; ", CalibrationTuningCatalog.MovedTexts(eval.Tuning)) + ".")
        : null;

    // A production candidate that the Working Mixed Forest display guide hides still counts as cover; say so where it is named.
    private static string Hidden(CalibrationEvaluation eval, string id) =>
        eval.CropSelection.IsCandidate(id) && !eval.DisplayRow(id).IsCropCandidate
            ? " (" + eval.Label(id) + " is an engine candidate that the display guide hides on the map; it still counts as cover.)"
            : "";

    /// <summary>
    /// The clean stems that make the Working Mixed Forest display guide hide a candidate, nearest first: the guide's own test
    /// (CropCandidateDisplay.Filter: not Class C, a straight bole, not a Habitat Tree or candidate, DBH at least the factor times
    /// this stem's, within its radius). Empty on every other stand.
    /// </summary>
    internal static IReadOnlyList<string> DisplayOvershadowers(CalibrationEvaluation eval, string id)
    {
        if (!ScenarioTwo.IsExperiment(eval.View.Experiment.ExperimentId)) return Array.Empty<string>();
        var tree = eval.Living[id];
        return eval.Raw.Trees.Where(r => r.TreeId != id && r.Quality != TimberQualityClass.ClassC &&
                r.DefectNote == DefectNotes.StraightBole && !r.IsHabitatCandidate && !r.IsHabitatTree)
            .Select(r => eval.Living[r.TreeId])
            .Where(n => n.DbhCm >= CropCandidateDisplay.DbhFactor * tree.DbhCm &&
                Math.Pow(n.XM - tree.XM, 2) + Math.Pow(n.ZM - tree.ZM, 2) <= CropCandidateDisplay.RadiusM * CropCandidateDisplay.RadiusM)
            .OrderBy(n => eval.Distance(id, n.TreeId)).ThenBy(n => n.TreeId, StringComparer.Ordinal).Select(n => n.TreeId).ToArray();
    }

    private static string Labels(CalibrationEvaluation eval, IEnumerable<string> ids) => string.Join(", ", ids.Select(eval.Label));

    private static string F(FormattableString text) => text.ToString(Inv);
}
