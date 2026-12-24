using System.Globalization;
using System.Text.RegularExpressions;
using SitkaP1.Core.Extrapolation;

namespace SitkaP1.Core.Calibration.Tests;

/// <summary>
/// Repair 1: the REASONS must be true, not only the verdicts. Every check reads production's own result (the Crop spacing
/// selection and its read-only diagnostics, the Habitat shortlist decisions, the inspector's competition report and the
/// Extrapolation proposal) and tests what the explanation text claims against it: named trees, distances, stages, counts.
/// The four review examples (F1-F4) are pinned first; the sweeps then cover the fresh stand, all 246 single Crop marks
/// and a mixed Habitat / Pending Fell / Clear sequence.
/// </summary>
internal static class CalibrationReasonTests
{
    private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
    private static readonly Regex Away = new(@"(R\d+-P?\d+) \([^()]*?(\d+\.\d+) m away\)", RegexOptions.Compiled);

    internal static void Register()
    {
        T.Add("Diagnostics: the new read-only production records agree with production's own results", () =>
        {
            var wb = Load();
            foreach (var step in new CalibrationMutation?[] { null, new(CalibrationMutationKind.Crop, "R1-2"), new(CalibrationMutationKind.PendingFell, "R2-31"),
                         new(CalibrationMutationKind.Habitat, "R1-96") })
            {
                if (step is not null) wb.EvaluateWithDelta(step);
                var e = wb.Current;
                var sel = e.CropSelection;
                T.True(sel.Promotions.Select(p => p.TreeId).SequenceEqual(sel.CoveragePromotedIds), "promotion records equal the promotion list");
                T.True(sel.Promotions.Where(p => p.Stage == CropPromotionStage.RackGap).Select(p => p.TreeId)
                    .SequenceEqual(sel.RackGapRuns.Where(r => r.PickedId is not null).Select(r => r.PickedId!)), "every rack-gap pick has its run");
                T.True(sel.RackGapRuns.Where(r => r.PickedId is not null).All(r => r.StemIds.Count >= CropCandidateSpacingCalibration.EmptyRunLength &&
                    sel.RackGapChoiceIds.Contains(r.PickedId!)), "picks come from long runs and the choice set");
                T.True(sel.RackGapChoiceIds.All(c => !sel.RackGapClearanceBlockers.ContainsKey(c)), "choices and clearance blockers are disjoint");
                var dropped = sel.Pockets.SelectMany(p => p.DroppedIds).ToHashSet(StringComparer.Ordinal);
                T.True(dropped.SetEquals(sel.PocketDropReasons.Keys), "every dropped contender has a reason");
                var decided = HabitatCandidateSelection.Decide(e.HabitatStems);
                T.True(decided.Where(d => d.Kind == HabitatDecisionKind.Accepted).Select(d => d.TreeId).Order(StringComparer.Ordinal)
                    .SequenceEqual(HabitatCandidateSelection.Select(e.HabitatStems)), "Select is exactly the accepted decisions");
                T.True(decided.Where(d => d.Kind == HabitatDecisionKind.RackFull).All(d => d.RackMemberIds.Count == HabitatCandidateCalibration.MaxPerRack),
                    "a full rack holds the cap");
                T.True(decided.Where(d => d.Kind == HabitatDecisionKind.TooClose).All(d => d.NearAnchorIds.Count > 0 &&
                    d.RackMemberIds.Count < HabitatCandidateCalibration.MaxPerRack), "too close means a near tree and room in the rack");
            }
        });

        T.Add("D1: a radial 'covered by X' reason only cites cover that existed at that stem's own turn (fresh, 246 marks, mixed)", () =>
        {
            var wb = Load();
            var total = new RadialTally();
            var fresh = RadialOrder(wb.Current);
            total.Add(fresh);
            Console.WriteLine("RADIAL-ORDER fresh " + fresh);
            var marks = new RadialTally();
            foreach (var id in wb.Current.Raw.Trees.Select(r => r.TreeId).ToArray())
            {
                try { wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, id)); }
                catch (P1Refusal) { continue; }
                marks.Add(RadialOrder(wb.Current));
                wb.EvaluateWithDelta(new(CalibrationMutationKind.Clear, id));
            }
            Console.WriteLine("RADIAL-ORDER single-crop-marks " + marks);
            total.Add(marks);
            var mixedWb = Load();
            var mixed = new RadialTally();
            foreach (var step in MixedSteps(mixedWb.Current))
            {
                try { mixedWb.EvaluateWithDelta(step); }
                catch (P1Refusal) { continue; }
                mixed.Add(RadialOrder(mixedWb.Current));
            }
            Console.WriteLine("RADIAL-ORDER mixed " + mixed);
            total.Add(mixed);
            T.True(total.Cited > 0 && total.OwnGap > 0, "the sweep reached cited cover and stems whose own gap was filled");
            T.Eq(0, total.Violations, "radial reasons citing cover that did not exist at the stem's turn; first: " + total.First);
        });

        T.Add("F1: marking R1-2 Crop, R1-15 leaves because of the 8 m rack-gap clearance, not 7 m coverage", () =>
        {
            var wb = Load();
            var before = wb.Current;
            string r15 = before.Resolve("R1-15");
            var promo = before.CropSelection.Promotions.Single(p => p.TreeId == r15);
            T.Eq(CropPromotionStage.RackGap, promo.Stage, "production: R1-15 is a rack-gap pick on the fresh stand");
            var fresh = wb.ExplainTree("R1-15");
            T.Eq(GateOutcome.Pass, Gate(fresh.CropGates, "rack-gap").Outcome, "the rack-gap gate admits it");
            T.True(fresh.CropReason.Contains("rack-gap step", StringComparison.Ordinal), "the promotion names the rack-gap step: " + fresh.CropReason);
            T.True(!fresh.CropReason.Contains("radial", StringComparison.Ordinal), "and not the radial step: " + fresh.CropReason);

            var d = wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, "R1-2"));
            var left = d.Entries.Single(e => e.Set == "Crop candidates" && e.Label == "R1-15");
            T.Eq("left", left.Change, "R1-15 leaves");
            T.True(left.Reason.Contains("rack-gap", StringComparison.Ordinal) && left.Reason.Contains("R1-2 (6.6 m away)", StringComparison.Ordinal),
                "the exit names the rack-gap clearance and R1-2 at 6.6 m: " + left.Reason);
            int clearance = left.Reason.IndexOf("rack-gap clearance", StringComparison.Ordinal);
            int coverage = left.Reason.IndexOf("R1-24", StringComparison.Ordinal);
            T.True(clearance >= 0 && (coverage < 0 || clearance < coverage) && !left.Reason.Contains("coverage radius", StringComparison.Ordinal),
                "the exit leads with the clearance; R1-24's coverage is only the radial step's own line: " + left.Reason);
            T.True(left.Reason.Contains("Before the change", StringComparison.Ordinal) && left.Reason.Contains("rack-gap step", StringComparison.Ordinal),
                "the exit names the route that admitted it before: " + left.Reason);
            var after = wb.ExplainTree("R1-15");
            T.Eq(GateOutcome.Fail, Gate(after.CropGates, "rack-gap").Outcome, "the rack-gap gate now fails");
        });

        T.Add("F2: R2-56 vs R1-111 names what admitted R2-56 and what stopped R1-111, never a gate that favours R1-111", () =>
        {
            var wb = Load();
            var c = wb.CompareTrees("R2-56", "R1-111");
            T.Eq(wb.Current.Resolve("R2-56"), c.Crop.WinnerTreeId, "R2-56 wins");
            T.True(c.Crop.DecidingKey != "dbh", "DBH favours the loser, so it cannot decide: " + c.Crop.Summary);
            CheckCompareCrop(wb.Current, c.A, c.B, c.Crop);
        });

        T.Add("F3: a stronger-neighbour reason never claims the neighbour is offered when it is not", () =>
        {
            var wb = Load();
            foreach (var (weak, strong) in new[] { ("R1-3", "R1-8"), ("R1-51", "R1-45"), ("R1-68", "R1-65"), ("R1-77", "R1-78") })
            {
                var x = wb.ExplainTree(weak);
                var gate = Gate(x.CropGates, "stronger");
                T.Eq(GateOutcome.Fail, gate.Outcome, weak + " has a stronger neighbour");
                T.True(gate.Detail.Contains(strong + " is not a Crop candidate", StringComparison.Ordinal), weak + ": " + gate.Detail);
                T.True(!(gate.Detail + x.CropReason).Contains("offers it instead", StringComparison.Ordinal), weak + ": " + gate.Detail);
            }
        });

        T.Add("F4: Habitat reasons show a full rack as the cap and never say 'several' for one tree", () =>
        {
            var wb = Load();
            var e = wb.Current;
            var decisions = HabitatCandidateSelection.Decide(e.HabitatStems);
            foreach (string label in new[] { "R1-83", "R1-101", "R2-62", "R2-125" })
            {
                string id = e.Resolve(label);
                var dec = decisions.Single(d => d.TreeId == id);
                T.Eq(HabitatDecisionKind.RackFull, dec.Kind, label + ": production found its rack full");
                var x = wb.ExplainTree(label);
                var cap = Gate(x.HabitatGates, "cap");
                T.Eq(GateOutcome.Fail, cap.Outcome, label + " cap gate: " + cap.Detail);
                foreach (var m in dec.RackMemberIds)
                    T.True(cap.Detail.Contains(e.Label(m), StringComparison.Ordinal), label + " cap names " + e.Label(m) + ": " + cap.Detail);
                T.True(!(Text(x.HabitatGates) + x.HabitatReason).Contains("several", StringComparison.Ordinal), label + ": " + x.HabitatReason);
                T.True(x.HabitatReason.Contains("already held", StringComparison.Ordinal), label + " reason names the full rack: " + x.HabitatReason);
            }
            var r101 = wb.ExplainTree("R1-101");
            T.True(Gate(r101.HabitatGates, "spacing").Detail.Contains("R1-96 (2.0 m away)", StringComparison.Ordinal),
                "R1-101's one near tree is named exactly: " + Gate(r101.HabitatGates, "spacing").Detail);
        });

        T.Add("Truth sweep: fresh stand — every Crop, Habitat and competitor reason, and every Crop/Habitat pair comparison", () =>
        {
            var wb = Load();
            var counts = new Counts();
            CheckAllTrees(wb, counts, habitat: true, competitor: true);
            var e = wb.Current;
            var all = e.Raw.Trees.Select(r => CalibrationExplainer.Explain(e, r.TreeId)).ToArray();
            for (int i = 0; i < all.Length; i++)
                for (int j = i + 1; j < all.Length; j++)
                {
                    var c = CalibrationExplainer.Compare(e, all[i], all[j]);
                    CheckCompareCrop(e, all[i], all[j], c.Crop);
                    CheckCompareHabitat(e, all[i], all[j], c.Habitat);
                    counts.Pairs++;
                    if (c.Crop.WinnerTreeId is not null) counts.CropWinnerPairs++;
                    if (c.Habitat.WinnerTreeId is not null) counts.HabitatWinnerPairs++;
                }
            CheckExtend(e, counts);
            Console.WriteLine("REASON-TRUTH fresh " + counts);
        });

        T.Add("Truth sweep: all 246 single Crop marks — every Crop, Habitat and competitor reason, the marked tree against every other, every delta, then Clear", () =>
        {
            var wb = Load();
            var counts = new Counts();
            foreach (var id in wb.Current.Raw.Trees.Select(r => r.TreeId).ToArray())
            {
                if (!Apply(wb, new(CalibrationMutationKind.Crop, id), counts)) continue;
                counts.Marks++;
                CheckAllTrees(wb, counts, habitat: true, competitor: true);
                // The marked tree against every other tree: the comparisons a player makes right after a mark.
                var e = wb.Current;
                var all = e.Raw.Trees.Select(r => CalibrationExplainer.Explain(e, r.TreeId)).ToArray();
                var marked = all.Single(x => x.Facts.TreeId == id);
                foreach (var other in all.Where(x => x.Facts.TreeId != id))
                {
                    var c = CalibrationExplainer.Compare(e, marked, other);
                    CheckCompareCrop(e, marked, other, c.Crop);
                    CheckCompareHabitat(e, marked, other, c.Habitat);
                    counts.Pairs++;
                    if (c.Crop.WinnerTreeId is not null) counts.CropWinnerPairs++;
                    if (c.Habitat.WinnerTreeId is not null) counts.HabitatWinnerPairs++;
                }
                Apply(wb, new(CalibrationMutationKind.Clear, id), counts);
            }
            T.Eq(246, counts.Marks + counts.Refused, "every tree tried");
            T.True(counts.Marks >= 200, "most single Crop marks are accepted (" + counts.Marks + ")");
            Console.WriteLine("REASON-TRUTH single-crop-marks " + counts);
        });

        T.Add("Truth sweep: Extend deltas — with a sample treatment, mark every Rack 2 tree Crop, Habitat or Pending Fell, then Clear", () =>
        {
            var wb = Load();
            var counts = new Counts();
            // A fuller sample in Rack 1: one Crop Tree, its two strongest competitors felled, one Habitat Tree.
            T.True(Apply(wb, new(CalibrationMutationKind.Crop, "R1-85"), counts), "sample Crop Tree");
            foreach (var n in wb.Current.Competition(wb.Current.Resolve("R1-85")).Neighbours.OrderByDescending(n => n.Contribution)
                         .ThenBy(n => n.TreeId, StringComparer.Ordinal).Take(2).ToArray())
                T.True(Apply(wb, new(CalibrationMutationKind.PendingFell, n.TreeId), counts), "sample competitor felled");
            T.True(Apply(wb, new(CalibrationMutationKind.Habitat, "R1-96"), counts), "sample Habitat Tree");
            T.Eq("Ready", wb.Current.ExtendStatusText, "Extend preview ready");
            var kinds = new[] { CalibrationMutationKind.Crop, CalibrationMutationKind.Habitat, CalibrationMutationKind.PendingFell };
            var rack2 = wb.Current.Raw.Trees.Where(r => r.AreaId == wb.Current.ExtendTargetAreaId).Select(r => r.TreeId).ToArray();
            for (int i = 0; i < rack2.Length; i++)
            {
                if (!Apply(wb, new(kinds[i % 3], rack2[i]), counts)) continue;
                counts.Marks++;
                CheckExtend(wb.Current, counts);
                Apply(wb, new(CalibrationMutationKind.Clear, rack2[i]), counts);
            }
            T.True(counts.DeltaExtend > 0 && counts.ExtendProtectedLeft > 0, "Extend proposal changes and protected exits were reached");
            Console.WriteLine("REASON-TRUTH extend-deltas " + counts);
        });

        T.Add("Truth sweep: mixed Habitat / Pending Fell / Crop / Clear states — all reasons, deltas, Extend and comparisons", () =>
        {
            var wb = Load();
            var counts = new Counts();
            var steps = MixedSteps(wb.Current);
            var rng = new Random(20261223);
            foreach (var step in steps)
            {
                if (!Apply(wb, step, counts)) continue;
                counts.Marks++;
                CheckAllTrees(wb, counts, habitat: true, competitor: true);
                CheckExtend(wb.Current, counts);
                var e = wb.Current;
                var all = e.Raw.Trees.Select(r => CalibrationExplainer.Explain(e, r.TreeId)).ToArray();
                for (int k = 0; k < 400; k++)
                {
                    int i = rng.Next(all.Length), j = rng.Next(all.Length);
                    if (i == j) continue;
                    var c = CalibrationExplainer.Compare(e, all[i], all[j]);
                    CheckCompareCrop(e, all[i], all[j], c.Crop);
                    CheckCompareHabitat(e, all[i], all[j], c.Habitat);
                    counts.Pairs++;
                    if (c.Crop.WinnerTreeId is not null) counts.CropWinnerPairs++;
                    if (c.Habitat.WinnerTreeId is not null) counts.HabitatWinnerPairs++;
                }
            }
            T.True(counts.ExtendLines > 0, "the Extend preview proposed trees in some states");
            T.True(counts.Designated > 0 && counts.HabitatRackFull > 0 && counts.HabitatTooClose > 0, "designated, rack-full and too-close cases were reached");
            Console.WriteLine("REASON-TRUTH mixed " + counts);
        });
    }

    // ------------------------------------------------------------------------------------------------ sweeps

    internal sealed class Counts
    {
        internal int Marks, Refused, Crop, Habitat, Competitor, Pairs, CropWinnerPairs, HabitatWinnerPairs, Deltas, DeltaCrop,
            DeltaHabitat, DeltaExtend, ExtendLines, Designated, Stronger, RackGapPromoted, RadialPromoted, RackGapClearance,
            RackGapShortRun, PocketDropped, HabitatRackFull, HabitatTooClose, CompetitorLinks, ExtendProtectedLeft, DisplayHidden;

        public override string ToString() => string.Create(CultureInfo.InvariantCulture,
            $"states={Marks} refused={Refused} crop={Crop} habitat={Habitat} competitor={Competitor} links={CompetitorLinks} pairs={Pairs} cropWinnerPairs={CropWinnerPairs} habitatWinnerPairs={HabitatWinnerPairs} deltas={Deltas} deltaCrop={DeltaCrop} deltaHabitat={DeltaHabitat} deltaExtend={DeltaExtend} extendLines={ExtendLines} designated={Designated} stronger={Stronger} rackGapPromoted={RackGapPromoted} radialPromoted={RadialPromoted} rackGapClearance={RackGapClearance} rackGapShortRun={RackGapShortRun} pocketDropped={PocketDropped} habitatRackFull={HabitatRackFull} habitatTooClose={HabitatTooClose} extendProtectedLeft={ExtendProtectedLeft} displayHidden={DisplayHidden}");
    }

    // The mixed sequence: Habitat, Pending Fell, Crop and Clear in both racks, then enough Habitat marks to fill racks.
    internal static List<CalibrationMutation> MixedSteps(CalibrationEvaluation fresh)
    {
            var rows = fresh.Raw.Trees;
        var habitatTrees = rows.Where(r => DefectNotes.IsHabitatStructure(r.DefectNote)).Select(r => r.TreeId).ToArray();
        var steps = new List<CalibrationMutation>
        {
            new(CalibrationMutationKind.PendingFell, "R1-84"),   // the first sample treatment: Extend becomes Ready
            new(CalibrationMutationKind.Crop, "R1-85"),
            new(CalibrationMutationKind.Habitat, habitatTrees[0]),
            new(CalibrationMutationKind.PendingFell, "R1-15"),
            new(CalibrationMutationKind.Habitat, "R1-96"),
            new(CalibrationMutationKind.Crop, "R1-2"),
            new(CalibrationMutationKind.Habitat, habitatTrees[^1]),
            new(CalibrationMutationKind.Crop, "R2-56"),
            new(CalibrationMutationKind.PendingFell, "R2-60"),
            new(CalibrationMutationKind.Habitat, "R1-78"),
            new(CalibrationMutationKind.Clear, "R1-96"),
            new(CalibrationMutationKind.Clear, "R1-84"),
            new(CalibrationMutationKind.Crop, "R1-92"),
            new(CalibrationMutationKind.Clear, "R1-85"),
            new(CalibrationMutationKind.Habitat, "R1-101"),
            new(CalibrationMutationKind.PendingFell, "R1-111"),
            new(CalibrationMutationKind.Clear, "R1-2"),
        };
        // A few habitat-structure trees in each rack, so a rack can fill with player marks.
        steps.AddRange(habitatTrees.Where((_, i) => i % 9 == 4).Take(4).Select(t => new CalibrationMutation(CalibrationMutationKind.Habitat, t)));
        return steps;
    }

    private static CalibrationWorkbench Load() => CalibrationWorkbench.Load(ScenarioOneCalibrationStand.Descriptor);

    // Applies one change, checks every delta reason against before/after production, and returns false on a refusal.
    internal static bool Apply(CalibrationWorkbench wb, CalibrationMutation m, Counts counts)
    {
        var before = wb.Current;
        DeltaSummary d;
        try { d = wb.EvaluateWithDelta(m); }
        catch (P1Refusal) { counts.Refused++; return false; }
        CheckDelta(before, wb.Current, d, counts);
        return true;
    }

    internal static void CheckAllTrees(CalibrationWorkbench wb, Counts counts, bool habitat, bool competitor)
    {
        var e = wb.Current;
        foreach (var row in e.Raw.Trees)
        {
            var crop = CalibrationExplainer.ExplainCrop(e, row.TreeId);
            CheckCrop(e, row.TreeId, crop.Gates, crop.Reason, crop.Production, counts);
            counts.Crop++;
            if (habitat)
            {
                var h = CalibrationExplainer.ExplainHabitat(e, row.TreeId);
                CheckHabitat(e, row.TreeId, h.Gates, h.Reason, h.Production, counts);
                counts.Habitat++;
            }
            if (competitor)
            {
                CheckCompetitor(e, row.TreeId, counts);
                counts.Competitor++;
            }
        }
    }

    // ------------------------------------------------------------------------------------------------ Crop

    internal static void CheckCrop(CalibrationEvaluation e, string id, IReadOnlyList<CalibrationGate> gates, string reason,
        bool production, Counts counts)
    {
        var sel = e.CropSelection;
        string label = e.Label(id);
        string all = Text(gates) + " " + reason;
        string where = label + ": ";
        CheckDistances(e, id, all, where);
        T.True(!all.Contains("offers it instead", StringComparison.Ordinal), where + "no 'offers it instead' claim");
        T.True(!all.Contains("Not needed by the fallback", StringComparison.Ordinal), where + "radial and rack-gap are told apart");
        var stem = e.CropStem(id);

        // Designated trees: the mark leads, and the spacing floor is not applied to the tree itself.
        if (stem.IsDesignated)
        {
            counts.Designated++;
            T.Eq(GateOutcome.NotApplicable, Gate(gates, "floor").Outcome, where + "floor n/a on a retained tree");
            T.True(reason.Contains("marked it", StringComparison.Ordinal), where + reason);
        }

        // The stronger-neighbour rule: production's own map, and the neighbour's real status.
        var strongerGate = Gate(gates, "stronger");
        if (sel.StrongerNeighbourIds.TryGetValue(id, out var strongId))
        {
            counts.Stronger++;
            T.Eq(GateOutcome.Fail, strongerGate.Outcome, where + "stronger gate fails");
            string sl = e.Label(strongId);
            bool offered = e.DisplayRow(strongId).IsCropCandidate;
            // Working Mixed Forest only: an engine candidate the display guide hides is neither "is" nor "is not" offered.
            bool hidden = !offered && sel.IsCandidate(strongId);
            T.True(strongerGate.Detail.Contains(sl + " (", StringComparison.Ordinal), where + "names " + sl);
            T.Eq(offered, strongerGate.Detail.Contains(sl + " is a Crop candidate", StringComparison.Ordinal), where + "says " + sl + " is offered only when it is");
            T.Eq(!offered && !hidden, strongerGate.Detail.Contains(sl + " is not a Crop candidate", StringComparison.Ordinal), where + "says " + sl + " is not offered only when it is not");
            T.Eq(hidden, strongerGate.Detail.Contains(sl + " is an engine Crop candidate that the display guide hides", StringComparison.Ordinal), where + "says " + sl + " is hidden by the display guide only when it is");
        }
        else
            T.True(strongerGate.Outcome != GateOutcome.Fail, where + "no stronger neighbour in production");

        // The spacing floor: production's predicate.
        if (!stem.IsDesignated)
        {
            var floor = e.CropStems.Where(d => d.IsDesignated && d.TreeId != id && CropCandidateSpacing.WithinMarkedFloor(stem.XM, stem.ZM, d.XM, d.ZM))
                .OrderBy(d => CropCandidateSpacing.DistanceM(stem, d)).ToArray();
            T.Eq(floor.Length > 0, Gate(gates, "floor").Outcome == GateOutcome.Fail, where + "floor gate matches production");
            if (floor.Length > 0)
                T.True(Gate(gates, "floor").Detail.Contains(e.Label(floor[0].TreeId) + " (", StringComparison.Ordinal), where + "floor names the nearest retained tree");
        }

        // Pocket drops: production's own reason.
        if (sel.PocketDropReasons.TryGetValue(id, out var drop))
        {
            counts.PocketDropped++;
            var pocket = Gate(gates, "pocket");
            T.Eq(GateOutcome.Fail, pocket.Outcome, where + "pocket gate fails");
            string expect = drop switch
            {
                CropPocketDropReason.StrongerNeighbour => "stronger neighbour",
                CropPocketDropReason.PocketFull => "already kept",
                _ => "not closely matched",
            };
            T.True(pocket.Detail.Contains(expect, StringComparison.Ordinal), where + "pocket says '" + expect + "': " + pocket.Detail);
        }

        // Stage B: the step that promoted it, or why neither step did.
        var radial = Gate(gates, "radial");
        var rackGap = Gate(gates, "rack-gap");
        var promo = sel.Promotions.FirstOrDefault(p => p.TreeId == id);
        if (promo is not null)
        {
            bool isGap = promo.Stage == CropPromotionStage.RackGap;
            if (isGap) counts.RackGapPromoted++; else counts.RadialPromoted++;
            T.Eq(GateOutcome.Pass, (isGap ? rackGap : radial).Outcome, where + "the promoting step passes");
            T.True((isGap ? radial : rackGap).Outcome != GateOutcome.Pass, where + "the other step does not claim it");
            if (production)
                T.True(reason.Contains(isGap ? "rack-gap step" : promo.Stage == CropPromotionStage.UnsafeStemCover ? "unsafe-stem step" : "radial fallback",
                    StringComparison.Ordinal), where + "reason names the step: " + reason);
            if (promo.TriggerId is { } trigger && trigger != id)
                T.True(radial.Detail.Contains(e.Label(trigger) + " (", StringComparison.Ordinal), where + "names the uncovered stem " + e.Label(trigger));
            if (isGap)
            {
                var run = sel.RackGapRuns.Single(r => r.PickedId == id);
                T.True(rackGap.Detail.Contains(F($"run of {run.StemIds.Count} unrepresented stems")), where + "states the run length: " + rackGap.Detail);
            }
        }
        else
            T.True(radial.Outcome != GateOutcome.Pass && rackGap.Outcome != GateOutcome.Pass, where + "no step claims an unpromoted stem");

        // Working Mixed Forest: an engine candidate the display guide hides. The display gate must name a real clean stem at least
        // 10% thicker within 3 m (CropCandidateDisplay's own predicate, rebuilt here from the assessment rows) and the true count.
        var displayGate = gates.FirstOrDefault(g => g.Key == "display");
        if (sel.IsCandidate(id) && !production)
        {
            counts.DisplayHidden++;
            var tree = e.Living[id];
            var over = e.Raw.Trees.Where(r => r.TreeId != id && r.Quality != TimberQualityClass.ClassC && r.DefectNote == DefectNotes.StraightBole &&
                    !r.IsHabitatCandidate && !r.IsHabitatTree)
                .Select(r => e.Living[r.TreeId])
                .Where(n => n.DbhCm >= CropCandidateDisplay.DbhFactor * tree.DbhCm &&
                    Math.Pow(n.XM - tree.XM, 2) + Math.Pow(n.ZM - tree.ZM, 2) <= CropCandidateDisplay.RadiusM * CropCandidateDisplay.RadiusM)
                .Select(n => n.TreeId).ToHashSet(StringComparer.Ordinal);
            T.True(displayGate is { Outcome: GateOutcome.Fail } && over.Count > 0, where + "a hidden engine candidate has a failing display gate");
            var named = System.Text.RegularExpressions.Regex.Match(displayGate!.Detail, @"clean stem (R\d+-P?\d+) \(");
            T.True(named.Success && over.Contains(e.Resolve(named.Groups[1].Value)), where + "the display gate names a real overshadowing stem: " + displayGate.Detail);
            T.Eq(over.Count > 1, displayGate.Detail.Contains(F($"(and {over.Count - 1} more)")), where + "the display gate's count is true: " + displayGate.Detail);
            // The display guide is the only thing that keeps it off the map, so the headline leads with it (a retained Crop
            // Tree keeps its mark, so its verdict and reason say it is hidden).
            if (stem.IsDesignated)
            {
                T.True(Gate(gates, "verdict").Detail.Contains("display guide", StringComparison.Ordinal), where + "a hidden retained Crop Tree's verdict names the display guide: " + Gate(gates, "verdict").Detail);
                T.True(reason.Contains("display guide", StringComparison.Ordinal), where + "a hidden retained Crop Tree's reason names the display guide: " + reason);
            }
            else
                T.True(reason.StartsWith(displayGate.Detail, StringComparison.Ordinal), where + "the headline leads with the display guide: " + reason);
        }
        else
            T.True(displayGate is null, where + "no display gate unless the display guide hid an engine candidate");

        if (!sel.IsCandidate(id) && !stem.IsDesignated)
        {
            if (sel.RackGapClearanceBlockers.TryGetValue(id, out var blockers) && blockers.Count > 0)
            {
                counts.RackGapClearance++;
                T.Eq(GateOutcome.Fail, rackGap.Outcome, where + "rack-gap gate fails on clearance");
                string bl = e.Label(blockers[0]);
                T.True(rackGap.Detail.Contains(bl + " (", StringComparison.Ordinal) &&
                    rackGap.Detail.Contains(F($"{CropCandidateSpacingCalibration.RackGapClearanceM:0} m")), where + "names the clearance and " + bl + ": " + rackGap.Detail);
                T.True(reason.Contains("rack-gap", StringComparison.Ordinal) && reason.Contains(bl, StringComparison.Ordinal), where + "the reason gives the clearance: " + reason);
            }
            else if (sel.RackGapChoiceIds.Contains(id, StringComparer.Ordinal))
            {
                counts.RackGapShortRun++;
                var deepest = sel.RackGapRuns.Last(r => r.StemIds.Contains(id, StringComparer.Ordinal));
                T.True(deepest.PickedId is null && deepest.StemIds.Count < CropCandidateSpacingCalibration.EmptyRunLength, where + "production: its last run was short");
                T.Eq(GateOutcome.Fail, rackGap.Outcome, where + "rack-gap gate fails on a short run");
                T.True(rackGap.Detail.Contains(F($"{deepest.StemIds.Count} unrepresented stem")), where + "states the run length: " + rackGap.Detail);
                T.True(reason.Contains("rack-gap", StringComparison.Ordinal), where + "the reason covers the rack-gap step: " + reason);
            }
            // A radial claim "covered by X" must name cover that existed at this stem's own turn (see RadialOrder).
            var tally = new RadialTally();
            CheckRadialText(e, id, Text(gates) + " " + reason, tally);
            T.Eq(0, tally.Violations, where + tally.First);
        }
    }

    // ------------------------------------------------------------------------------------------------ Habitat

    internal static void CheckHabitat(CalibrationEvaluation e, string id, IReadOnlyList<CalibrationGate> gates, string reason,
        bool production, Counts counts)
    {
        string label = e.Label(id), where = label + " (habitat): ";
        string all = Text(gates) + " " + reason;
        CheckDistances(e, id, all, where);
        T.True(!all.Contains("several", StringComparison.Ordinal), where + "no 'several'");
        var decisions = HabitatCandidateSelection.Decide(e.HabitatStems, e.IsWhatIf ? e.Tuning : null);
        var dec = decisions.FirstOrDefault(d => d.TreeId == id);
        var spacing = Gate(gates, "spacing");
        var cap = Gate(gates, "cap");
        if (dec is null)
        {
            T.Eq(GateOutcome.NotApplicable, spacing.Outcome, where + "spacing not reached");
            T.Eq(GateOutcome.NotApplicable, cap.Outcome, where + "cap not reached");
            return;
        }
        int rank = decisions.Where(d => d.AreaId == dec.AreaId).Select(d => d.TreeId).ToList().IndexOf(id) + 1;
        T.True(cap.Detail.Contains(F($"Ranked {rank} "), StringComparison.Ordinal), where + "rank from production order: " + cap.Detail);
        var nearLabels = Away.Matches(spacing.Detail).Select(m => m.Groups[1].Value).ToHashSet(StringComparer.Ordinal);
        switch (dec.Kind)
        {
            case HabitatDecisionKind.Accepted:
                T.Eq(GateOutcome.Pass, spacing.Outcome, where + "spacing pass");
                T.Eq(GateOutcome.Pass, cap.Outcome, where + "cap pass");
                T.True(reason.Contains(F($"ranked {rank} "), StringComparison.Ordinal), where + reason);
                break;
            case HabitatDecisionKind.RackFull:
                counts.HabitatRackFull++;
                T.Eq(GateOutcome.Fail, cap.Outcome, where + "cap fails: " + cap.Detail);
                T.True(spacing.Outcome != GateOutcome.Fail, where + "spacing is not the deciding check");
                foreach (var m in dec.RackMemberIds) T.True(cap.Detail.Contains(e.Label(m), StringComparison.Ordinal), where + "cap names " + e.Label(m));
                T.True(nearLabels.SetEquals(dec.NearAnchorIds.Select(e.Label)), where + "near trees exact: " + spacing.Detail);
                T.True(reason.Contains("already held", StringComparison.Ordinal), where + reason);
                break;
            case HabitatDecisionKind.TooClose:
                counts.HabitatTooClose++;
                T.Eq(GateOutcome.Fail, spacing.Outcome, where + "spacing fails");
                T.Eq(GateOutcome.Pass, cap.Outcome, where + "the rack had room");
                T.True(nearLabels.SetEquals(dec.NearAnchorIds.Select(e.Label)), where + "near trees exact: " + spacing.Detail);
                T.True(reason.Contains(e.Label(dec.NearAnchorIds[0]), StringComparison.Ordinal), where + reason);
                break;
        }
        T.Eq(dec.Kind == HabitatDecisionKind.Accepted, production, where + "decision equals the production flag");
    }

    // ------------------------------------------------------------------------------------------------ competitor role

    internal static void CheckCompetitor(CalibrationEvaluation e, string id, Counts counts)
    {
        var (links, summary) = CalibrationExplainer.CompetitorRole(e, id);
        string area = e.AreaOfTree[id];
        var shown = e.CropCandidateIds.ToHashSet(StringComparer.Ordinal);
        var expected = e.Raw.Trees.Where(r => r.AreaId == area && r.TreeId != id && (e.CropMarks.Contains(r.TreeId) || shown.Contains(r.TreeId)))
            .Select(r => r.TreeId).Where(f => e.Competition(f).Neighbours.Any(n => n.TreeId == id)).ToHashSet(StringComparer.Ordinal);
        T.True(expected.SetEquals(links.Select(l => l.CropTreeId)), e.Label(id) + ": competitor links equal the inspector reports");
        foreach (var link in links)
        {
            var n = e.Competition(link.CropTreeId).Neighbours.Single(x => x.TreeId == id);
            T.True(Math.Abs(n.DistanceM - link.DistanceM) < 1e-6 && n.SharePercent == link.SharePercent && n.Strength == link.Strength, "link values");
            counts.CompetitorLinks++;
        }
        if (links.Count == 0)
            T.True(summary.Contains(F($"within {e.Competition(id).CutoffM:0} m")), "radius read from the report: " + summary);
    }

    // ------------------------------------------------------------------------------------------------ comparisons

    internal static void CheckCompareCrop(CalibrationEvaluation e, TreeExplanation a, TreeExplanation b, ComparisonVerdict v)
    {
        bool ca = a.ProductionCropCandidate, cb = b.ProductionCropCandidate;
        string pair = a.Facts.Label + " vs " + b.Facts.Label + ": ";
        T.Eq(ca == cb ? null : ca ? a.Facts.TreeId : b.Facts.TreeId, v.WinnerTreeId, pair + "winner from production");
        var sel = e.CropSelection;
        // Production's own answer: an engine candidate (CandidateIds) that is not shown was hidden by the display guide and
        // by nothing else, so no earlier check may be named against it.
        bool Hidden(TreeExplanation x) => sel.IsCandidate(x.Facts.TreeId) && !x.ProductionCropCandidate;
        // A relation claim (floor, stronger neighbour, shared pocket) is true only if production records it AND the tree it
        // works against is not an engine candidate after all.
        bool RelationTrue(string key, TreeExplanation x, TreeExplanation y)
        {
            string xi = x.Facts.TreeId, yi = y.Facts.TreeId;
            var xs = e.CropStem(xi);
            var ys = e.CropStem(yi);
            if (sel.IsCandidate(yi)) return false;
            return key switch
            {
                "floor" => xs.IsDesignated && !ys.IsDesignated && CropCandidateSpacing.WithinMarkedFloor(ys.XM, ys.ZM, xs.XM, xs.ZM),
                "stronger" => sel.StrongerNeighbourIds.GetValueOrDefault(yi) == xi,
                "pocket" => sel.Pockets.Any(p => p.KeptIds.Contains(xi) && p.DroppedIds.Contains(yi)),
                _ => false,
            };
        }
        bool isRelation = v.DecidingKey is "floor" or "stronger" or "pocket";
        if (v.WinnerTreeId is null)
        {
            // No winner: when either tree is a hidden engine candidate, the display guide is the main difference.
            if (!ca && !cb && (Hidden(a) || Hidden(b)))
            {
                T.Eq("display", v.DecidingKey, pair + "a hidden engine candidate makes the display guide the main difference: " + v.Summary);
                T.True(v.Summary.Contains("display guide", StringComparison.Ordinal), pair + "the summary names the display guide: " + v.Summary);
            }
            else
                T.True(v.DecidingKey != "display", pair + "no display key without a hidden engine candidate: " + v.Summary);
            // A relation key may also come from the checklist walk (a third tree's floor, say): then the two lines differ.
            if (isRelation && !RelationTrue(v.DecidingKey, a, b) && !RelationTrue(v.DecidingKey, b, a))
            {
                var ga = a.CropGates.FirstOrDefault(g => g.Key == v.DecidingKey);
                var gb = b.CropGates.FirstOrDefault(g => g.Key == v.DecidingKey);
                T.True(ga is not null && gb is not null && ga.Outcome != gb.Outcome,
                    pair + "the relation is true and works against a tree the engine did not select, or the checklist lines differ: " + v.DecidingKey + " — " + v.Summary);
            }
            return;
        }
        var (w, l) = ca ? (a, b) : (b, a);
        var ws = e.CropStem(w.Facts.TreeId);
        string stops = "What stops " + l.Facts.Label + ": ";
        if (Hidden(l))
        {
            var display = l.CropGates.FirstOrDefault(g => g.Key == "display");
            T.True(display is { Outcome: GateOutcome.Fail }, pair + "the hidden loser has a failing display gate");
            T.Eq("display", v.DecidingKey, pair + "production selected the loser, so only the display guide stops it: " + v.Summary);
            T.True(v.Summary.Contains(stops + display!.Title + " — " + display.Detail, StringComparison.Ordinal),
                pair + "the summary names the display guide as what stops the loser: " + v.Summary);
        }
        else if (isRelation && RelationTrue(v.DecidingKey, w, l))
        {
        }
        else
        {
            T.True(v.DecidingKey != "display", pair + "no display key for a loser the engine did not select: " + v.Summary);
            var gw = w.CropGates.FirstOrDefault(g => g.Key == v.DecidingKey);
            var gl = l.CropGates.FirstOrDefault(g => g.Key == v.DecidingKey);
            T.True(gw is not null && gl is not null, pair + "deciding gate exists: " + v.DecidingKey);
            T.True(gl!.Outcome == GateOutcome.Fail && gw!.Outcome != GateOutcome.Fail,
                pair + "the deciding gate stops the loser and not the winner: " + v.DecidingKey + " — " + v.Summary);
        }
        var promo = sel.Promotions.FirstOrDefault(p => p.TreeId == w.Facts.TreeId);
        var pocket = sel.Pockets.FirstOrDefault(p => p.KeptIds.Contains(w.Facts.TreeId));
        string route = ws.IsDesignated ? "retained Crop Tree"
            : promo is not null ? promo.Stage == CropPromotionStage.RackGap ? "rack-gap step" : "radial fallback"
            : pocket?.LeaderId == w.Facts.TreeId ? "leads its pocket" : "close contender";
        T.True(v.Summary.Contains(route, StringComparison.Ordinal), pair + "the summary names the winner's route '" + route + "': " + v.Summary);
    }

    internal static void CheckCompareHabitat(CalibrationEvaluation e, TreeExplanation a, TreeExplanation b, ComparisonVerdict v)
    {
        bool ha = a.ProductionHabitatCandidate, hb = b.ProductionHabitatCandidate;
        string pair = a.Facts.Label + " vs " + b.Facts.Label + " (habitat): ";
        T.Eq(ha == hb ? null : ha ? a.Facts.TreeId : b.Facts.TreeId, v.WinnerTreeId, pair + "winner from production");
        T.True(!v.Summary.Contains("several", StringComparison.Ordinal), pair + "no 'several'");
        if (v.WinnerTreeId is null) return;
        var (w, l) = ha ? (a, b) : (b, a);
        var gw = w.HabitatGates.FirstOrDefault(g => g.Key == v.DecidingKey);
        var gl = l.HabitatGates.FirstOrDefault(g => g.Key == v.DecidingKey);
        T.True(gw is not null && gl is not null && gl.Outcome == GateOutcome.Fail && gw.Outcome != GateOutcome.Fail,
            pair + "the deciding gate stops the loser and not the winner: " + v.DecidingKey + " — " + v.Summary);
        string route = e.HabitatMarks.Contains(w.Facts.TreeId) ? "retained Habitat Tree" : "shortlist";
        T.True(v.Summary.Contains(route, StringComparison.Ordinal), pair + "names the winner's route: " + v.Summary);
    }

    // ------------------------------------------------------------------------------------------------ deltas

    internal static void CheckDelta(CalibrationEvaluation before, CalibrationEvaluation after, DeltaSummary d, Counts counts)
    {
        counts.Deltas++;
        foreach (var entry in d.Entries)
        {
            string where = "delta " + entry.Set + " " + entry.Change + " " + entry.Label + ": ";
            if (entry.Set == "Crop candidates")
            {
                counts.DeltaCrop++;
                T.Eq(entry.Change == "entered", after.DisplayRow(entry.TreeId)?.IsCropCandidate == true, where + "set change from production");
                if (!after.IsLiving(entry.TreeId)) continue;
                var now = CalibrationExplainer.ExplainCrop(after, entry.TreeId);
                CheckCrop(after, entry.TreeId, now.Gates, now.Reason, now.Production, new Counts());
                CheckDistances(after, entry.TreeId, entry.Reason, where);
                T.True(entry.Reason.StartsWith(now.Reason, StringComparison.Ordinal), where + "leads with the true reason now: " + entry.Reason);
                if (entry.Change == "left")
                {
                    var sel = before.CropSelection;
                    var promo = sel.Promotions.FirstOrDefault(p => p.TreeId == entry.TreeId);
                    var pocket = sel.Pockets.FirstOrDefault(p => p.KeptIds.Contains(entry.TreeId));
                    string route = promo is not null ? promo.Stage == CropPromotionStage.RackGap ? "rack-gap step" : "radial fallback"
                        : before.CropStem(entry.TreeId).IsDesignated ? "retained Crop Tree" : pocket?.LeaderId == entry.TreeId ? "leads its pocket" : "close contender";
                    T.True(entry.Reason.Contains("Before the change", StringComparison.Ordinal) && entry.Reason.Contains(route, StringComparison.Ordinal),
                        where + "names the route before ('" + route + "'): " + entry.Reason);
                }
            }
            else if (entry.Set == "Habitat candidates")
            {
                counts.DeltaHabitat++;
                T.Eq(entry.Change == "entered", after.DisplayRow(entry.TreeId)?.IsHabitatCandidate == true, where + "set change from production");
                if (!after.IsLiving(entry.TreeId)) continue;
                var now = CalibrationExplainer.ExplainHabitat(after, entry.TreeId);
                CheckHabitat(after, entry.TreeId, now.Gates, now.Reason, now.Production, new Counts());
                CheckDistances(after, entry.TreeId, entry.Reason, where);
                T.True(entry.Reason.StartsWith(now.Reason, StringComparison.Ordinal), where + "leads with the true reason now: " + entry.Reason);
                if (entry.Change == "left" && !before.HabitatMarks.Contains(entry.TreeId))
                    T.True(entry.Reason.Contains("Before the change", StringComparison.Ordinal) && entry.Reason.Contains("shortlist", StringComparison.Ordinal),
                        where + "names the shortlist route before: " + entry.Reason);
            }
            else
            {
                counts.DeltaExtend++;
                if (after.IsLiving(entry.TreeId)) CheckDistances(after, entry.TreeId, entry.Reason, where);
                if (entry.Change != "left" || after.ExtendInput is null) continue;
                var stem = after.ExtendInput.AreaOf(after.ExtendTargetAreaId).Stems.FirstOrDefault(s => s.TreeId == entry.TreeId);
                if (stem is not null && ProposalGenerator.ProtectionOf(stem) is { } protection && after.ExtendProposal is not null &&
                    !after.ExtendProposalKinds().ContainsKey(entry.TreeId))
                {
                    counts.ExtendProtectedLeft++;
                    T.True(entry.Reason.Contains(CalibrationExtendExplainer.ProtectionText(protection), StringComparison.Ordinal),
                        where + "names the protection now: " + entry.Reason);
                }
            }
        }
    }

    // ------------------------------------------------------------------------------------------------ Extend

    internal static void CheckExtend(CalibrationEvaluation e, Counts counts)
    {
        var x = CalibrationExtendExplainer.Explain(e);
        if (e.ExtendProposal is not { } p || e.Extend?.Profile is not { } profile || e.ExtendInput is not { } input) return;
        var area = input.AreaOf(e.ExtendTargetAreaId);
        var byId = area.Stems.ToDictionary(s => s.TreeId, StringComparer.Ordinal);
        var percentiles = RackMeasures.DbhPercentiles(area.Stems);
        double minSpacing = profile.MeanCropSpacingM * ExtrapolationCalibration.CropSpacingMinimumFactor;
        double minPercentile = profile.WeakestCropDbhPercentile - ExtrapolationCalibration.CropPercentileTolerance;
        var crops = area.Stems.Where(s => s.IsCropMark && s.IsStanding).Select(s => s.TreeId).Concat(p.CropTrees.Select(c => c.TreeId)).ToArray();
        foreach (var line in x.Proposals)
        {
            counts.ExtendLines++;
            string where = "extend " + line.Kind + " " + line.Label + ": ";
            switch (line.Kind)
            {
                case "Crop":
                    T.True(percentiles[line.TreeId] >= minPercentile, where + "percentile claim");
                    T.True(crops.Where(c => c != line.TreeId).All(c => RackMeasures.Distance(byId[c], byId[line.TreeId]) >= minSpacing), where + "spacing claim");
                    break;
                case "Habitat":
                    int k = p.HabitatTrees.Select(h => h.TreeId).ToList().IndexOf(line.TreeId);
                    T.True(k == 0 || !line.Reason.Contains("is closest", StringComparison.Ordinal), where + "only the first is 'closest': " + line.Reason);
                    T.True(line.Reason.Contains(F($"{k + 1} of {p.HabitatTrees.Count}")), where + "states its place in the order: " + line.Reason);
                    double gap = Math.Abs(percentiles[line.TreeId] - profile.MeanHabitatDbhPercentile);
                    if (k > 0) T.True(gap >= Math.Abs(percentiles[p.HabitatTrees[k - 1].TreeId] - profile.MeanHabitatDbhPercentile), where + "order claim");
                    double clearance = Math.Max(MarteloscopeRules.HabitatClearanceM, profile.ReleaseRadiusM);
                    T.True(crops.All(c => RackMeasures.Distance(byId[c], byId[line.TreeId]) > clearance), where + "clearance claim");
                    break;
                case "Removal":
                    var r = p.Removals.Single(rm => rm.TreeId == line.TreeId);
                    if (r.Kind == RemovalKind.CompetitorRelease)
                    {
                        T.True(r.DistanceM <= profile.ReleaseRadiusM, where + "inside the release radius");
                        T.True(line.Reason.Contains(e.Label(r.ReleasedCropTreeId!), StringComparison.Ordinal), where + "names the Crop Tree");
                    }
                    break;
            }
        }
    }

    // ------------------------------------------------------------------------------------------------ radial order (D1)

    internal sealed class RadialTally
    {
        internal int Texts, Cited, OwnGap, Violations, TurnClaims, Neither, ThenOffered, UnsafeTexts;
        internal string First = "";

        internal void Add(RadialTally other)
        {
            Texts += other.Texts; Cited += other.Cited; OwnGap += other.OwnGap; Violations += other.Violations;
            TurnClaims += other.TurnClaims; Neither += other.Neither; ThenOffered += other.ThenOffered; UnsafeTexts += other.UnsafeTexts;
            foreach (var (k, n) in other.Kinds) Kinds[k] = Kinds.GetValueOrDefault(k) + n;
            if (First.Length == 0) First = other.First;
        }

        internal bool Failed; // this stem already counted
        internal readonly SortedDictionary<string, int> Kinds = new(StringComparer.Ordinal);

        internal void Kind(string kind) => Kinds[kind] = Kinds.GetValueOrDefault(kind) + 1;

        internal void Fail(string what)
        {
            if (!Failed) Violations++;
            Failed = true;
            if (First.Length == 0) First = what;
        }

        public override string ToString() => string.Create(CultureInfo.InvariantCulture,
            $"stems={Texts} citations={Cited} ownGap={OwnGap} turnClaims={TurnClaims} neither={Neither} thenOffered={ThenOffered} unsafeTexts={UnsafeTexts} stemsWithViolations={Violations} kinds=[{string.Join(",", Kinds.Select(k => k.Key + ":" + k.Value))}]");
    }

    private static readonly Regex CoveredBy = new(@"Covered within ([\d.]+) m by [^()]*?(R\d+-P?\d+) \(", RegexOptions.Compiled);
    private static readonly Regex TurnEmpty = new(@"When its turn came no Crop Tree or candidate stood within ([\d.]+) m|no Crop Tree or candidate stood within ([\d.]+) m of it when its turn came", RegexOptions.Compiled);
    private static readonly Regex ThenOffered = new(@"The unsafe-stem step that follows then offered (R\d+-P?\d+) \(", RegexOptions.Compiled);
    private static readonly Regex UnsafePromoted = new(@"Promoted by the unsafe-stem step that follows the radial fallback \([^)]*\): (R\d+-P?\d+) \([^()]*\) cannot be offered itself and still had no Crop Tree or candidate within ([\d.]+) m after the radial fallback; this was the best eligible stem within ([\d.]+) m of it, clear of the 5\.5 m floor of every chosen stem", RegexOptions.Compiled);

    /// <summary>
    /// Cover at a stem's radial turn, rebuilt from production's own records (never from the explainer): every designated tree,
    /// every pocket-kept stem, and each radial-step promotion whose trigger comes earlier in production's FallbackOrder.
    /// </summary>
    internal static List<CropCandidateStem> CoverAtTurn(CalibrationEvaluation e, CropCandidateStem stem)
    {
        var sel = e.CropSelection;
        var list = e.CropStems.Where(s => s.IsDesignated || e.PocketKept.Contains(s.TreeId)).ToList();
        foreach (var p in sel.Promotions)
            if (p.Stage is CropPromotionStage.RadialCover or CropPromotionStage.RadialStrongerNeighbour && p.TriggerId is { } t &&
                t != stem.TreeId && CropCandidateSpacing.FallbackOrder.Compare(e.CropStem(t), stem) < 0)
                list.Add(e.CropStem(p.TreeId));
        return list;
    }

    /// <summary>Cover when production's unsafe-stem step reached a promotion: everything the radial step chose, plus earlier unsafe picks.</summary>
    internal static List<CropCandidateStem> CoverBeforeUnsafe(CalibrationEvaluation e, CropPromotion promo)
    {
        var sel = e.CropSelection;
        var list = e.CropStems.Where(s => s.IsDesignated || e.PocketKept.Contains(s.TreeId)).ToList();
        foreach (var p in sel.Promotions)
        {
            if (ReferenceEquals(p, promo)) break;
            if (p.Stage != CropPromotionStage.RackGap) list.Add(e.CropStem(p.TreeId));
        }
        return list;
    }

    private static string Radius(double r) => r.ToString("0.#", CultureInfo.InvariantCulture);

    // Checks every living stem's Crop gates and reason in one state.
    internal static RadialTally RadialOrder(CalibrationEvaluation e)
    {
        var tally = new RadialTally();
        foreach (var row in e.Raw.Trees)
        {
            var x = CalibrationExplainer.ExplainCrop(e, row.TreeId);
            CheckRadialText(e, row.TreeId, Text(x.Gates) + " " + x.Reason, tally);
        }
        return tally;
    }

    // Cover at a stem's radial turn, read from production's own records only: a designated tree, a pocket-kept stem, or a
    // radial-step promotion whose trigger came earlier in the radial step's order (production's FallbackOrder comparer).
    // A rack-gap or unsafe-stem promotion (both later steps) and a promotion triggered by the stem itself never qualify.
    internal static void CheckRadialText(CalibrationEvaluation e, string id, string text, RadialTally tally)
    {
        var sel = e.CropSelection;
        var stem = e.CropStem(id);
        string label = e.Label(id);
        tally.Texts++;
        tally.Failed = false;
        bool evaluated = CropCandidateSpacing.IsFallbackEligible(stem) &&
            !e.CropStems.Any(d => d.IsDesignated && CropCandidateSpacing.WithinMarkedFloor(stem.XM, stem.ZM, d.XM, d.ZM));
        var ownGap = sel.Promotions.FirstOrDefault(p => p.TriggerId == id && p.Stage == CropPromotionStage.RadialStrongerNeighbour);
        if (ownGap is not null && !sel.IsCandidate(id))
        {
            tally.OwnGap++;
            if (!text.Contains(e.Label(ownGap.TreeId) + " (", StringComparison.Ordinal) || !text.Contains("in its place", StringComparison.Ordinal) ||
                text.Contains("passed it over", StringComparison.Ordinal))
                tally.Fail(label + ": its own gap promoted " + e.Label(ownGap.TreeId) + ", but the text says: " + text);
        }
        double radius = e.Tuning.CoverageRadiusM;
        // "No Crop Tree or candidate within R m when its turn came": R is the active radius and nothing covered it then.
        foreach (Match m in TurnEmpty.Matches(text))
        {
            tally.TurnClaims++;
            string stated = m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value;
            if (stated != Radius(radius)) tally.Fail(label + ": states " + stated + " m but the active coverage radius is " + Radius(radius) + " m");
            var near = CoverAtTurn(e, stem).Where(c => c.TreeId != id && CropCandidateSpacing.DistanceM(stem, c) <= radius).ToArray();
            if (!evaluated) tally.Fail(label + ": the radial step never evaluated it, yet the text describes its turn");
            else if (near.Length > 0) { tally.Kind("covered-at-turn"); tally.Fail(label + ": says nothing covered it at its turn, but " + e.Label(near[0].TreeId) + " did"); }
        }
        // "could offer neither": production's stronger-neighbour chain, no radial pick for it, and "then offered" only for a real
        // unsafe-stem promotion triggered by this stem.
        var unsafeForIt = sel.Promotions.FirstOrDefault(p => p.Stage == CropPromotionStage.UnsafeStemCover && p.TriggerId == id);
        if (text.Contains("could offer neither", StringComparison.Ordinal))
        {
            tally.Neither++;
            bool chain = sel.StrongerNeighbourIds.TryGetValue(id, out var s1) && sel.StrongerNeighbourIds.ContainsKey(s1) &&
                text.Contains("its stronger neighbour " + e.Label(s1) + " (", StringComparison.Ordinal);
            if (!chain) tally.Fail(label + ": 'could offer neither' without production's stronger-neighbour chain");
            if (sel.Promotions.Any(p => p.TriggerId == id && p.Stage is CropPromotionStage.RadialCover or CropPromotionStage.RadialStrongerNeighbour))
                tally.Fail(label + ": 'could offer neither', but the radial step promoted a stem for it");
            var offered = ThenOffered.Match(text);
            if (offered.Success) tally.ThenOffered++;
            if (offered.Success != (unsafeForIt is not null) || (offered.Success && e.Resolve(offered.Groups[1].Value) != unsafeForIt!.TreeId))
            {
                tally.Kind("then-offered");
                tally.Fail(label + ": 'then offered' (" + (offered.Success ? offered.Groups[1].Value : "none") + ") disagrees with production's unsafe-stem step (" +
                    (unsafeForIt is null ? "none" : e.Label(unsafeForIt.TreeId)) + ")");
            }
        }
        else if (ThenOffered.IsMatch(text)) tally.Fail(label + ": 'then offered' outside the 'could offer neither' case");
        // An unsafe-stem promotion: the trigger, its lack of cover after the radial step, the distance and the 5.5 m floor.
        var own = sel.Promotions.FirstOrDefault(p => p.TreeId == id);
        var up = UnsafePromoted.Match(text);
        if (up.Success || own?.Stage == CropPromotionStage.UnsafeStemCover)
        {
            tally.UnsafeTexts++;
            if (own?.Stage != CropPromotionStage.UnsafeStemCover || !up.Success) tally.Fail(label + ": unsafe-stem text and production disagree");
            else
            {
                var trigger = e.CropStem(own.TriggerId!);
                var before = CoverBeforeUnsafe(e, own);
                bool triggerEligible = CropCandidateSpacing.IsFallbackEligible(trigger) && !sel.StrongerNeighbourIds.ContainsKey(trigger.TreeId) &&
                    !e.CropStems.Any(d => d.IsDesignated && CropCandidateSpacing.WithinMarkedFloor(trigger.XM, trigger.ZM, d.XM, d.ZM));
                if (e.Resolve(up.Groups[1].Value) != trigger.TreeId) tally.Fail(label + ": names " + up.Groups[1].Value + " but production's trigger is " + e.Label(trigger.TreeId));
                else if (up.Groups[2].Value != Radius(radius) || up.Groups[3].Value != Radius(radius)) tally.Fail(label + ": unsafe-stem text states a radius other than " + Radius(radius) + " m");
                else if (CropCandidateSpacing.IsCovered(trigger, before, radius)) tally.Fail(label + ": says " + e.Label(trigger.TreeId) + " had no cover after the radial fallback, but it had");
                else if (triggerEligible) tally.Fail(label + ": says " + e.Label(trigger.TreeId) + " cannot be offered itself, but it is eligible");
                else if (CropCandidateSpacing.DistanceM(stem, trigger) > radius) tally.Fail(label + ": is farther than " + Radius(radius) + " m from " + e.Label(trigger.TreeId));
                else if (before.Any(c => CropCandidateSpacing.WithinMarkedFloor(stem.XM, stem.ZM, c.XM, c.ZM))) tally.Fail(label + ": is inside the 5.5 m floor of a chosen stem");
                else if (sel.StrongerNeighbourIds.ContainsKey(id)) tally.Fail(label + ": has a stronger neighbour, so it was not eligible");
            }
        }
        foreach (Match m in CoveredBy.Matches(text).DistinctBy(m => m.Groups[2].Value))
        {
            tally.Cited++;
            if (m.Groups[1].Value != Radius(radius)) tally.Fail(label + ": 'Covered within " + m.Groups[1].Value + " m' but the active coverage radius is " + Radius(radius) + " m");
            string coverId = e.Resolve(m.Groups[2].Value);
            var cover = e.CropStem(coverId);
            var promo = sel.Promotions.FirstOrDefault(p => p.TreeId == coverId);
            bool earlier = cover.IsDesignated || sel.Pockets.Any(p => p.KeptIds.Contains(coverId, StringComparer.Ordinal)) ||
                (promo is { Stage: CropPromotionStage.RadialCover or CropPromotionStage.RadialStrongerNeighbour, TriggerId: { } t } &&
                 t != id && CropCandidateSpacing.FallbackOrder.Compare(e.CropStem(t), stem) < 0);
            string kind = promo is null ? "" : " (a " + promo.Stage + " promotion" + (promo.TriggerId == id ? " triggered by this stem" : "") + ")";
            if (!evaluated) { tally.Kind("never-evaluated"); tally.Fail(label + ": the radial step never evaluated it, yet the text cites " + m.Groups[2].Value); }
            else if (!earlier)
            {
                tally.Kind(promo is null ? "not-cover" : promo.TriggerId == id ? "self-triggered" : promo.Stage switch
                {
                    CropPromotionStage.RackGap => "rack-gap-pick",
                    CropPromotionStage.UnsafeStemCover => "unsafe-step-pick",
                    _ => "later-radial-pick",
                });
                tally.Fail(label + ": cites " + m.Groups[2].Value + kind + ", which was not cover at its turn");
            }
            else if (CropCandidateSpacing.DistanceM(stem, cover) > radius)
                tally.Fail(label + ": cites " + m.Groups[2].Value + " beyond the coverage radius");
        }
    }

    // ------------------------------------------------------------------------------------------------ helpers

    // Every "R1-24 (… 2.2 m away)" claim in a tree's text is the true distance from that tree.
    private static void CheckDistances(CalibrationEvaluation e, string subjectId, string text, string where)
    {
        foreach (Match m in Away.Matches(text))
        {
            string other = e.Resolve(m.Groups[1].Value);
            double stated = double.Parse(m.Groups[2].Value, Inv);
            double actual = e.Distance(subjectId, other);
            T.True(Math.Abs(actual - stated) <= 0.051, where + F($"{m.Value} but the true distance is {actual:0.00} m"));
        }
    }

    private static CalibrationGate Gate(IReadOnlyList<CalibrationGate> gates, string key) =>
        gates.FirstOrDefault(g => g.Key == key) ?? throw new Exception("no gate '" + key + "' (keys: " + string.Join(",", gates.Select(g => g.Key)) + ")");

    private static string Text(IReadOnlyList<CalibrationGate> gates) => string.Join(" ", gates.Select(g => g.Detail));

    private static string F(FormattableString text) => text.ToString(Inv);
}
