using System.Globalization;

namespace SitkaP1.Core.Calibration;

/// <summary>
/// Plain-English explanations of the production Crop, Habitat and competitor rules for one tree (<see cref="Explain"/>) or a
/// pair (<see cref="Compare"/>). Every verdict comes from the production rules through <see cref="CalibrationEvaluation"/>:
/// the checklist lines read the diagnostics production returned (base-eligible IDs, zone exclusions, pockets, stronger
/// neighbours, coverage promotions, release rivals), call production predicates (WithinMarkedFloor, IsCloseMatch,
/// IsFallbackEligible, IsCovered, FeaturePoints, HasStrongFeatures) or re-run the real Select on a counterfactual input.
/// Thresholds are read from the production calibration classes, never retyped. Distances are for display only.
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
            habitat.Gates, habitat.Verdict, habitat.Reason, habitat.Explained, habitat.Production, links, summary);
    }

    // ------------------------------------------------------------------------------------------------ facts

    internal static CalibrationTreeFacts FactsOf(CalibrationEvaluation eval, string id)
    {
        var row = eval.RawRow(id);
        var tree = eval.Living[id];
        string species = eval.View.TreeSpecies?.GetValueOrDefault(id) ?? Phase2Species.SitkaId;
        return new CalibrationTreeFacts(id, eval.Label(id), row.AreaId, eval.RackLabel(row.AreaId), species, tree.XM, tree.ZM,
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

        // 1-3. The base rule: straight Class A bole, Dominant or Co-dominant crown, DBH in the top fifth.
        bool formOk = row.Quality == TimberQualityClass.ClassA;
        gates.Add(new("form", "Stem form", formOk ? GateOutcome.Pass : GateOutcome.Fail,
            row.DefectNote + " → " + QualityText(row.Quality) + (formOk ? "." : "; a Crop Tree needs a Class A bole.")));
        bool vigorOk = row.Vigor is CrownVigor.Dominant or CrownVigor.CoDominant;
        gates.Add(new("vigour", "Crown vigour", vigorOk ? GateOutcome.Pass : GateOutcome.Fail, F(
            $"{VigorText(row.Vigor)}: {row.HeightM:0.0} m tall, {row.RelativeHeight * 100:0}% of the {eval.Raw.TopHeightM:0.0} m top height{(vigorOk ? "." : "; a Crop Tree needs a Dominant or Co-dominant crown.")}")));
        int n = eval.Raw.LivingCount;
        int cutRank = Math.Max(1, (int)Math.Ceiling(MarteloscopeCalibration.CropCandidateTopDbhFraction * n));
        bool dbhOk = row.DbhCm >= eval.Raw.CropCandidateMinDbhCm;
        gates.Add(new("dbh", "DBH threshold", dbhOk ? GateOutcome.Pass : GateOutcome.Fail, F(
            $"DBH {row.DbhCm:0.0} cm, rank {row.DbhRank} of {n}. The top {MarteloscopeCalibration.CropCandidateTopDbhFraction * 100:0}% (rank {cutRank} and above) sets the cut at {eval.Raw.CropCandidateMinDbhCm:0.0} cm{(dbhOk ? "." : "; this stem is below it.")}")));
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

        // 7. The stronger-neighbour rule (production's own map).
        bool available = CropCandidateSpacing.IsFallbackEligible(stem) && floorBlockers.Length == 0;
        if (sel.StrongerNeighbourIds.TryGetValue(id, out var strongerId))
        {
            var strong = eval.CropStem(strongerId);
            string text = F($"{eval.Label(strongerId)} (DBH {strong.DbhCm:0.0} cm, {CropCandidateSpacing.DistanceM(stem, strong):0.0} m away) is a clean, vigorous neighbour at least ") +
                F($"{(1 - CropCandidateSpacingCalibration.WeakerDbhRatio) * 100:0}% thicker within {CropCandidateSpacingCalibration.LocalRadiusM:0.0} m, so the engine offers it instead.");
            gates.Add(new("stronger", "Stronger-neighbour rule", GateOutcome.Fail, text));
            why.Add(text);
        }
        else
            gates.Add(new("stronger", "Stronger-neighbour rule", available ? GateOutcome.Pass : GateOutcome.NotApplicable, available
                ? F($"No clean, vigorous neighbour at least {(1 - CropCandidateSpacingCalibration.WeakerDbhRatio) * 100:0}% thicker within {CropCandidateSpacingCalibration.LocalRadiusM:0.0} m.")
                : "Not compared: only stems that could be offered are compared with their neighbours."));

        // 8. Pocket capping (production's pockets).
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
                int keptBefore = pocket.KeptIds.Select(eval.CropStem)
                    .Count(k => k.DbhCm > stem.DbhCm || (k.DbhCm == stem.DbhCm && string.CompareOrdinal(k.TreeId, id) < 0));
                string dropReason = sel.StrongerNeighbourIds.ContainsKey(id) ? "it has a stronger neighbour"
                    : keptBefore >= CropCandidateSpacingCalibration.MaxContendersPerPocket
                        ? F($"the pocket had already kept {CropCandidateSpacingCalibration.MaxContendersPerPocket} stronger stems")
                    : !CropCandidateSpacing.IsCloseMatch(stem, leader)
                        ? (stem.DbhCm < CropCandidateSpacingCalibration.CloseMatchMinDbhRatio * leader.DbhCm
                            ? F($"it is not closely matched: DBH {stem.DbhCm:0.0} cm is {100.0 * stem.DbhCm / leader.DbhCm:0}% of the leader's {leader.DbhCm:0.0} cm (needs at least {CropCandidateSpacingCalibration.CloseMatchMinDbhRatio * 100:0}%)")
                            : "it is not closely matched: its crown (" + VigorText(stem.Vigor) + ") is weaker than the leader's (" + VigorText(leader.Vigor) + ")")
                    : "the pocket rule dropped it";
                string text = F($"Dropped from the pocket led by {eval.Label(pocket.LeaderId)} (DBH {leader.DbhCm:0.0} cm, {d:0.0} m away): {dropReason}.");
                gates.Add(new("pocket", pocketTitle, GateOutcome.Fail, text));
                why.Add(text);
            }
        }
        else
            gates.Add(new("pocket", pocketTitle, GateOutcome.NotApplicable, inPool
                ? "Not a pocket leader or contender (it has a stronger neighbour)."
                : designated ? "Retained Crop Trees are not capped." : "Not in the candidate pool."));

        // 9. Stage B: the gap/coverage fallback (production's promotion list and IsCovered predicate).
        bool promoted = sel.CoveragePromotedIds.Contains(id, StringComparer.Ordinal);
        bool production = sel.IsCandidate(id);
        double coverM = CropCandidateSpacingCalibration.CoverageRadiusM;
        if (promoted)
        {
            int step = sel.CoveragePromotedIds.ToList().IndexOf(id) + 1;
            gates.Add(new("fallback", "Gap/coverage fallback", GateOutcome.Pass, F(
                $"Promoted by the fallback (promotion {step} of {sel.CoveragePromotedIds.Count}): its patch had no Crop Tree or candidate within {coverM:0} m, ") +
                F($"or a run of {CropCandidateSpacingCalibration.EmptyRunLength}+ unrepresented stems along the rack needed a choice.")));
        }
        else if (!production && available)
        {
            var cover = eval.CropStems.Where(c => c.IsDesignated || sel.IsCandidate(c.TreeId)).ToArray();
            var nearest = cover.Where(c => c.TreeId != id).OrderBy(c => CropCandidateSpacing.DistanceM(stem, c))
                .ThenBy(c => c.TreeId, StringComparer.Ordinal).FirstOrDefault();
            if (CropCandidateSpacing.IsCovered(stem, cover) && nearest is not null)
            {
                string kind = nearest.IsDesignated ? "retained Crop Tree" : "Crop candidate";
                string text = F($"Not needed by the fallback: {kind} {eval.Label(nearest.TreeId)} is {CropCandidateSpacing.DistanceM(stem, nearest):0.0} m away, inside the {coverM:0} m coverage radius.");
                gates.Add(new("fallback", "Gap/coverage fallback", GateOutcome.Info, text));
                why.Add(text);
            }
            else
            {
                gates.Add(new("fallback", "Gap/coverage fallback", GateOutcome.Info, "Not chosen by the gap fill (a better or more central stem was chosen)."));
                why.Add("Not chosen by the gap fill.");
            }
        }
        else
            gates.Add(new("fallback", "Gap/coverage fallback", GateOutcome.NotApplicable, production
                ? "Not needed: it is already a candidate."
                : "Not eligible for the fallback (Class C, suppressed, marked, queued for felling or inside a Crop Tree's floor)."));

        bool explained = (designated && baseEligible) || kept || promoted;
        if (explained != production)
            throw new InvalidOperationException("calibration drift: the Crop explanation disagrees with production for " + id);

        // 10. The display guide (Working Mixed Forest only; it changes nothing on other stands).
        bool shown = eval.DisplayRow(id).IsCropCandidate;
        if (production && !shown)
        {
            string text = F($"Hidden by the Working Mixed Forest display guide: a clean stem at least {(CropCandidateDisplay.DbhFactor - 1) * 100:0}% thicker stands within {CropCandidateDisplay.RadiusM:0} m.");
            gates.Add(new("display", "Display guide", GateOutcome.Fail, text));
            why.Add(text);
        }
        bool final = explained && shown;
        // Hard exclusions (habitat, Fell plan, a retained Crop Tree's floor) lead the reason, then the base rule, then the rest.
        if (!baseEligible && !promoted && !designated) why.Insert(hardReasons, DbhOrFormReason(eval, row, formOk, vigorOk, dbhOk));

        string verdict = designated
            ? baseEligible ? "Retained Crop Tree (counted as a candidate)" : "Retained Crop Tree (mark only: it fails the base rule)"
            : final ? "Crop candidate" : "Not a Crop candidate";
        string reason = designated ? (baseEligible ? "The player marked it and it passes the base rule." : "The player marked it, but it fails the base rule.")
            : final ? (promoted ? "Promoted by the gap/coverage fallback."
                : pocket?.LeaderId == id ? "It passes the base rule and leads its pocket."
                : "It passes the base rule and is kept as a close contender in its pocket.")
            : string.Join(" ", why.Distinct().Take(3));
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

        gates.Add(new("features", "Ecological features", points > 0 ? GateOutcome.Pass : GateOutcome.Fail, points > 0
            ? F($"{row.DefectNote}: {points} feature point{(points == 1 ? "" : "s")} (cavity {HabitatCandidateCalibration.CavityPoints}, fork or coarse branching {HabitatCandidateCalibration.ForkOrCoarsePoints}).")
            : row.DefectNote + ": no habitat structure (0 feature points)."));
        gates.Add(new("broadleaf", "Broadleaf / defect signal", GateOutcome.Info, hs.IsBroadleaf
            ? F($"A broadleaf: +{HabitatCandidateCalibration.BroadleafPoints} point when it has a feature.")
            : "A conifer: no broadleaf bonus." + (structure ? " Its defect (" + row.DefectNote + ") is the habitat signal." : "")));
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

        string marks = hs.IsDesignatedHabitat ? "Retained Habitat Tree (player mark)."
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
                : string.Join(", ", focals.Select(f => F($"{eval.Label(f)} ({eval.Distance(id, f):0.0} m)")));
            gates.Add(new("rival", "Release-rival rule", GateOutcome.Fail, F(
                $"A level {row.DefectNote.ToLowerInvariant()} rival of {focalText}: within {MarteloscopeRules.HabitatClearanceM:0.0} m, ") +
                "no more than 1 m shorter and among its three strongest neighbours, so it is left as a competitor to release, not shortlisted."));
        }
        else
            gates.Add(new("rival", "Release-rival rule", GateOutcome.Pass, "Not a level fork or wolf-tree rival right beside a Crop Tree or candidate."));

        bool eligible = !hs.IsDesignatedHabitat && !hs.IsDesignatedCrop && !hs.IsQueuedForFell && !hs.IsReleaseRival && strong;
        bool selected = eval.Shortlist.Contains(id);
        double sepM = HabitatCandidateCalibration.MinSeparationM;
        int cap = HabitatCandidateCalibration.MaxPerRack;
        var accepted = eval.HabitatStems.Where(s => s.IsDesignatedHabitat || eval.Shortlist.Contains(s.TreeId)).ToArray();
        var rackAccepted = accepted.Where(s => s.AreaId == hs.AreaId).ToArray();
        int rank = RankInRack(eval, hs);
        if (!eligible)
        {
            gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.NotApplicable, "Not reached: the stem is not eligible."));
            gates.Add(new("cap", F($"Per-rack cap ({cap})"), GateOutcome.NotApplicable, "Not reached: the stem is not eligible."));
        }
        else if (selected)
        {
            gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.Pass, F($"No accepted Habitat candidate or Habitat Tree was within {sepM:0} m when its turn came.")));
            gates.Add(new("cap", F($"Per-rack cap ({cap})"), GateOutcome.Pass, F(
                $"Ranked {rank} among eligible stems in {eval.RackLabel(hs.AreaId)} (feature points, then DBH rank); the rack now holds {rackAccepted.Length} of {cap}.")));
        }
        else
        {
            var blockers = SpacingBlockers(eval, hs, accepted);
            var near = accepted.Where(a => a.TreeId != id && eval.Distance(id, a.TreeId) < sepM)
                .OrderBy(a => eval.Distance(id, a.TreeId)).ToArray();
            if (blockers.Count > 0)
                gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.Fail, F(
                    $"Blocked by {string.Join(", ", blockers.Select(b => F($"{eval.Label(b)} ({eval.Distance(id, b):0.0} m away)")))}, accepted ahead of it; candidates must be at least {sepM:0} m apart.")));
            else if (near.Length > 0)
                gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.Fail, F(
                    $"Within {sepM:0} m of several accepted trees ({string.Join(", ", near.Select(a => F($"{eval.Label(a.TreeId)} {eval.Distance(id, a.TreeId):0.0} m")))}); removing any one alone would not let it in.")));
            else
                gates.Add(new("spacing", F($"{sepM:0} m spacing"), GateOutcome.Pass, F($"No accepted tree within {sepM:0} m.")));
            bool capped = blockers.Count == 0 && near.Length == 0 && rackAccepted.Length >= cap;
            gates.Add(new("cap", F($"Per-rack cap ({cap})"), capped ? GateOutcome.Fail : GateOutcome.Info, F(
                $"Ranked {rank} among eligible stems in {eval.RackLabel(hs.AreaId)}; the rack holds {rackAccepted.Length} of {cap}") +
                (rackAccepted.Length > 0 ? " (" + Labels(eval, rackAccepted.Select(a => a.TreeId)) + ")" : "") +
                (capped ? "; the rack was full when its turn came." : ".")));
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
            : production ? F($"{row.DefectNote} with {points} feature points, ranked {rank} in its rack and spaced at least {sepM:0} m from other choices.")
            : firstFail?.Detail ?? "Not selected.";
        gates.Add(new("verdict", "Final verdict (production)", production ? GateOutcome.Pass : GateOutcome.Fail, verdict + "."));
        return new HabitatOutcome(gates, verdict, reason, explained, production);
    }

    // 1-based rank of a stem among the eligible stems of its rack, in the shortlist's documented order (feature points
    // descending, then DBH rank, then ordinal ID). Display only: the verdict comes from the production Select.
    private static int RankInRack(CalibrationEvaluation eval, HabitatCandidateStem stem)
    {
        var order = eval.HabitatStems
            .Where(s => s.AreaId == stem.AreaId && !s.IsDesignatedHabitat && !s.IsDesignatedCrop && !s.IsQueuedForFell &&
                !s.IsReleaseRival && HabitatCandidateSelection.HasStrongFeatures(s))
            .OrderByDescending(HabitatCandidateSelection.FeaturePoints).ThenBy(s => s.DbhRank)
            .ThenBy(s => s.TreeId, StringComparer.Ordinal).Select(s => s.TreeId).ToList();
        int index = order.IndexOf(stem.TreeId);
        return index < 0 ? 0 : index + 1;
    }

    // An accepted anchor is a blocker when removing it alone from the production Select input lets the stem in.
    private static IReadOnlyList<string> SpacingBlockers(CalibrationEvaluation eval, HabitatCandidateStem stem,
        IReadOnlyList<HabitatCandidateStem> accepted)
    {
        var blockers = new List<string>();
        foreach (var anchor in accepted.Where(a => a.TreeId != stem.TreeId &&
                     eval.Distance(stem.TreeId, a.TreeId) < HabitatCandidateCalibration.MinSeparationM)
                     .OrderBy(a => eval.Distance(stem.TreeId, a.TreeId)))
        {
            var without = eval.HabitatStems.Where(s => s.TreeId != anchor.TreeId).ToArray();
            if (HabitatCandidateSelection.Select(without).Contains(stem.TreeId, StringComparer.Ordinal))
                blockers.Add(anchor.TreeId);
        }
        return blockers;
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
            if (eval.Distance(id, focal.TreeId) > 8.0) continue;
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
            if (eval.Distance(id, focal.TreeId) > 8.0) continue;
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
            ? "It crowds no Crop Tree or Crop candidate within 8 m in its rack."
            : "Crowds " + string.Join("; ", ordered.Select(l => F(
                $"{(l.CropIsRetained ? "Crop Tree" : "candidate")} {l.CropTreeLabel} at {l.DistanceM:0.0} m ({l.SharePercent:0.0}% of its crowding, {l.Strength}, rank {l.Rank} of {l.NeighbourCount})"))) + ".";
        return (ordered, summary);
    }

    // ------------------------------------------------------------------------------------------------ compare

    internal static TreeComparison Compare(CalibrationEvaluation eval, string a, string b)
    {
        string ia = eval.Resolve(a), ib = eval.Resolve(b);
        if (ia == ib) throw new P1Refusal("CalibrationCompareSame", "choose two different trees to compare");
        var ea = Explain(eval, ia);
        var eb = Explain(eval, ib);
        double distance = eval.Distance(ia, ib);
        var fa = ea.Facts;
        var fb = eb.Facts;
        var rows = new List<ComparisonRow>
        {
            new("Tree", fa.Label, fb.Label),
            new("Rack", fa.RackLabel, fb.RackLabel),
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
        bool ca = ea.ExplainedCropCandidate || (ea.Facts.IsCropMark && ea.ProductionCropCandidate);
        bool cb = eb.ExplainedCropCandidate || (eb.Facts.IsCropMark && eb.ProductionCropCandidate);
        var sa = eval.CropStem(ea.Facts.TreeId);
        var sb = eval.CropStem(eb.Facts.TreeId);
        var sel = eval.CropSelection;

        // Direct relations between the two stems first: the floor, the stronger-neighbour rule, a shared pocket.
        string? relation = null, key = null;
        if (sa.IsDesignated && !sb.IsDesignated && CropCandidateSpacing.WithinMarkedFloor(sb.XM, sb.ZM, sa.XM, sa.ZM))
            (key, relation) = ("floor", F($"{lb} is {distance:0.0} m from retained Crop Tree {la}, inside the {CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM:0.0} m spacing floor."));
        else if (sb.IsDesignated && !sa.IsDesignated && CropCandidateSpacing.WithinMarkedFloor(sa.XM, sa.ZM, sb.XM, sb.ZM))
            (key, relation) = ("floor", F($"{la} is {distance:0.0} m from retained Crop Tree {lb}, inside the {CropCandidateSpacingCalibration.MarkedCropExclusionRadiusM:0.0} m spacing floor."));
        else if (sel.StrongerNeighbourIds.TryGetValue(sb.TreeId, out var sbStronger) && sbStronger == sa.TreeId)
            (key, relation) = ("stronger", F($"{la} is the stronger neighbour of {lb}: DBH {sa.DbhCm:0.0} vs {sb.DbhCm:0.0} cm, {distance:0.0} m apart (within {CropCandidateSpacingCalibration.LocalRadiusM:0.0} m and at least {(1 - CropCandidateSpacingCalibration.WeakerDbhRatio) * 100:0}% thicker)."));
        else if (sel.StrongerNeighbourIds.TryGetValue(sa.TreeId, out var saStronger) && saStronger == sb.TreeId)
            (key, relation) = ("stronger", F($"{lb} is the stronger neighbour of {la}: DBH {sb.DbhCm:0.0} vs {sa.DbhCm:0.0} cm, {distance:0.0} m apart (within {CropCandidateSpacingCalibration.LocalRadiusM:0.0} m and at least {(1 - CropCandidateSpacingCalibration.WeakerDbhRatio) * 100:0}% thicker)."));
        else if (sel.Pockets.FirstOrDefault(p => (p.KeptIds.Contains(sa.TreeId) || p.DroppedIds.Contains(sa.TreeId)) &&
                     (p.KeptIds.Contains(sb.TreeId) || p.DroppedIds.Contains(sb.TreeId))) is { } shared)
        {
            string Gate(TreeExplanation e) => e.CropGates.First(g => g.Key == "pocket").Detail;
            (key, relation) = ("pocket", F($"Both are in the pocket led by {eval.Label(shared.LeaderId)}. {la}: {Gate(ea)} {lb}: {Gate(eb)}"));
        }

        // Otherwise the first checklist line where they differ, else the ranking metric (DBH rank).
        string order = "form vigour dbh habitat-reserved fell floor stronger pocket fallback display";
        if (key is null)
            foreach (string gate in order.Split(' '))
            {
                var ga = ea.CropGates.FirstOrDefault(g => g.Key == gate);
                var gb = eb.CropGates.FirstOrDefault(g => g.Key == gate);
                if (ga is null || gb is null || ga.Outcome == gb.Outcome) continue;
                (key, relation) = (gate, ga.Title + " — " + la + ": " + ga.Detail + " " + lb + ": " + gb.Detail);
                break;
            }
        if (key is null)
            (key, relation) = ("dbh-rank", F($"Every checklist line agrees; the ranking metric is DBH rank: {la} is rank {ea.Facts.DbhRank}, {lb} is rank {eb.Facts.DbhRank}."));

        string? winner = ca == cb ? null : ca ? ea.Facts.TreeId : eb.Facts.TreeId;
        string summary = winner is null
            ? (ca ? $"Both are Crop candidates. " : $"Neither is a Crop candidate. {la}: {ea.CropReason} {lb}: {eb.CropReason} ") +
              "Deciding difference: " + relation
            : $"{(winner == ea.Facts.TreeId ? la : lb)} is a Crop candidate and {(winner == ea.Facts.TreeId ? lb : la)} is not. Deciding factor: " + relation;
        return new ComparisonVerdict("Crop", winner, key, summary);
    }

    private static ComparisonVerdict CompareHabitat(TreeExplanation ea, TreeExplanation eb)
    {
        string la = ea.Facts.Label, lb = eb.Facts.Label;
        bool ha = ea.ProductionHabitatCandidate, hb = eb.ProductionHabitatCandidate;
        string? key = null, relation = null;
        foreach (string gate in "features size marks rival spacing cap".Split(' '))
        {
            var ga = ea.HabitatGates.FirstOrDefault(g => g.Key == gate);
            var gb = eb.HabitatGates.FirstOrDefault(g => g.Key == gate);
            if (ga is null || gb is null || ga.Outcome == gb.Outcome) continue;
            (key, relation) = (gate, ga.Title + " — " + la + ": " + ga.Detail + " " + lb + ": " + gb.Detail);
            break;
        }
        key ??= "none";
        relation ??= "Every Habitat checklist line agrees.";
        string? winner = ha == hb ? null : ha ? ea.Facts.TreeId : eb.Facts.TreeId;
        string summary = winner is null
            ? (ha ? "Both are Habitat candidates. " : "Neither is a Habitat candidate. ") + relation
            : $"{(ha ? la : lb)} is a Habitat candidate and {(ha ? lb : la)} is not. Deciding factor: " + relation;
        return new ComparisonVerdict("Habitat", winner, key, summary);
    }

    // ------------------------------------------------------------------------------------------------ helpers

    private static string Labels(CalibrationEvaluation eval, IEnumerable<string> ids) => string.Join(", ", ids.Select(eval.Label));

    private static string F(FormattableString text) => text.ToString(Inv);
}
