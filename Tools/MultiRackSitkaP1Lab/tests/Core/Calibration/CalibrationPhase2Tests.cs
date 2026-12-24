using System.Globalization;
using System.Text.Json;
using SitkaP1.Core.Extrapolation;
using static SitkaP1.Core.Calibration.Tests.CalibrationReasonTests;

namespace SitkaP1.Core.Calibration.Tests;

/// <summary>
/// Phase 2: the What-If tuning (default parity with the untouched live rules, every slider's effect and exact Reset), the
/// Scenario 2 Working Mixed Forest stand, the Crop/Habitat replacement wording, the two radial texts Phase 1 never reached
/// ("could offer neither" and "the unsafe-stem step that follows then offered") and the wording guard on both stands.
/// Expected values come from production calls and production's own records, never from the explainer.
/// </summary>
internal static class CalibrationPhase2Tests
{
    private static readonly JsonSerializerOptions Json = new() { NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.AllowNamedFloatingPointLiterals };

    private static readonly CalibrationStandDescriptor[] Stands =
        { ScenarioOneCalibrationStand.Descriptor, ScenarioTwoCalibrationStand.Descriptor };

    // Three non-default rule sets used by the sweeps: a smaller radius with a longer reach, both at their extremes with a lower
    // DBH cut, and a wide radius with a strict Habitat cap.
    private static readonly IReadOnlyDictionary<string, double>[] TunedSets =
    {
        new Dictionary<string, double> { ["coverageRadiusM"] = 5.5, ["strongerNeighbourRadiusM"] = 4.0 },
        new Dictionary<string, double> { ["coverageRadiusM"] = 4.0, ["strongerNeighbourRadiusM"] = 4.0, ["cropTopDbhPercent"] = 13 },
        new Dictionary<string, double> { ["coverageRadiusM"] = 10.0, ["cropTopDbhPercent"] = 40, ["habitatMaxPerRack"] = 1 },
    };

    internal static void Register()
    {
        RegisterHiddenCompare();
        T.Add("P2 parity: sliders at their live values = the untouched live rules on both stands (fresh and marked), field for field", () =>
        {
            foreach (var d in Stands)
            {
                var defaults = new CandidateRuleTuning?[]
                {
                    null, CandidateRuleTuning.Live, CalibrationTuningCatalog.FromValues(new Dictionary<string, double>()),
                    CalibrationTuningCatalog.FromValues(CalibrationTuningCatalog.Specs.ToDictionary(s => s.Key, s => s.Live)),
                };
                T.True(defaults.Skip(1).All(t => ReferenceEquals(t, CandidateRuleTuning.Live)), "live values give the live record itself");
                var wb = CalibrationWorkbench.Load(d);
                var marks = MarkSample(wb.Current, new Random(2026_12_23), 0.04, 0.03, 0.03);
                foreach (bool marked in new[] { false, true })
                {
                    int same = 0;
                    foreach (var tuning in defaults)
                    {
                        var w = CalibrationWorkbench.Load(d, tuning);
                        if (marked) w.ApplyAll(marks);
                        var view = w.Session.ReadView();
                        var inputs = MultiAreaContinuation.MarteloscopeInputsOf(view);
                        // The live game's own call, with no tuning parameter at all.
                        var (liveRaw, liveSel) = MarteloscopeRules.AssessWithCropSelection(inputs);
                        var liveShown = CropCandidateDisplay.Filter(view, MarteloscopeRules.Assess(inputs));
                        T.True(w.Tuning.IsLive && !w.Current.IsWhatIf && w.LiveRules is null, d.Id + ": a live-value workbench is not a What-If read");
                        T.True(w.Current.Raw.Trees.SequenceEqual(liveRaw.Trees), d.Id + ": every assessment row equals the live rules");
                        T.True(w.Current.Display.Trees.SequenceEqual(liveShown.Trees), d.Id + ": every shown row equals the live game");
                        T.Eq(SelectionText(liveSel), SelectionText(w.Current.CropSelection), d.Id + ": the Crop spacing selection and every record are identical");
                        T.True(w.Current.CropCandidateIds.SequenceEqual(liveShown.Trees.Where(r => r.IsCropCandidate).Select(r => r.TreeId).Order(StringComparer.Ordinal)),
                            d.Id + ": Crop candidates");
                        T.True(w.Current.HabitatCandidateIds.ToHashSet().SetEquals(liveShown.Trees.Where(r => r.IsHabitatCandidate).Select(r => r.TreeId)),
                            d.Id + ": Habitat candidates");
                        var cmp = w.CompareWithLiveRules();
                        T.True(!cmp.Active && cmp.Entries.Count == 0, d.Id + ": no differences against the live rules");
                        same++;
                    }
                    Console.WriteLine($"P2-PARITY {d.Id} marked={marked} marks={(marked ? marks.Count : 0)} defaultsChecked={same} differences=0");
                }
            }
        });

        T.Add("P2 sliders: validation refuses unknown, non-finite, out-of-range and off-step values and changes nothing", () =>
        {
            void Refuses(string code, Dictionary<string, double> v) => T.Refuses(code, () => CalibrationTuningCatalog.FromValues(v));
            Refuses("CalibrationTuningUnknown", new() { ["pocketRadiusM"] = 5 });
            Refuses("CalibrationTuningInvalid", new() { ["coverageRadiusM"] = double.NaN });
            Refuses("CalibrationTuningInvalid", new() { ["strongerNeighbourRadiusM"] = double.PositiveInfinity });
            Refuses("CalibrationTuningOutOfRange", new() { ["coverageRadiusM"] = 3.5 });
            Refuses("CalibrationTuningOutOfRange", new() { ["coverageRadiusM"] = 10.5 });
            Refuses("CalibrationTuningOutOfRange", new() { ["cropTopDbhPercent"] = 51 });
            Refuses("CalibrationTuningOutOfRange", new() { ["habitatMaxPerRack"] = 0 });
            Refuses("CalibrationTuningOffStep", new() { ["coverageRadiusM"] = 6.3 });
            Refuses("CalibrationTuningOffStep", new() { ["habitatMaxPerRack"] = 2.5 });
            var t = CalibrationTuningCatalog.FromValues(new Dictionary<string, double> { ["coverageRadiusM"] = 5.5, ["cropTopDbhPercent"] = 25 });
            T.True(t.CoverageRadiusM == 5.5 && Math.Abs(t.CropTopDbhFraction - 0.25) < 1e-12 && t.StrongerNeighbourRadiusM == 3.2 && t.HabitatMaxPerRack == 3 && !t.IsLive,
                "values are applied in their own units; omitted sliders keep their live values");
            // The slider ranges keep production's assumption that the stronger-neighbour reach never exceeds the coverage radius.
            var spec = CalibrationTuningCatalog.Specs.ToDictionary(s => s.Key);
            T.True(spec["strongerNeighbourRadiusM"].Max <= spec["coverageRadiusM"].Min, "max reach <= min coverage radius");
            T.True(CalibrationTuningCatalog.Specs.All(s => !s.AffectsExtend), "no slider changes the Extend preview");
        });

        T.Add("P2 sliders: each slider changes candidates and the explanations' numbers on both stands; Reset restores the live read exactly", () =>
        {
            var cases = new (string Key, double Value, string Gate, string Text, string LiveText)[]
            {
                ("coverageRadiusM", 4.0, "radial", "within 4 m", "within 7 m"),
                ("cropTopDbhPercent", 30, "dbh", "top 30%", "top 20%"),
                ("strongerNeighbourRadiusM", 4.0, "stronger", "within 4.0 m", "within 3.2 m"),
                ("habitatMaxPerRack", 1, "cap", "Per-rack cap (1)", "Per-rack cap (3)"),
            };
            foreach (var d in Stands)
            {
                var wb = CalibrationWorkbench.Load(d);
                string liveSnapshot = Ser(wb.Snapshot());
                var liveCrop = wb.Current.CropCandidateIds.ToArray();
                var liveHabitat = wb.Current.HabitatCandidateIds.ToArray();
                foreach (var c in cases)
                {
                    var cmp = wb.SetTuning(CalibrationTuningCatalog.FromValues(new Dictionary<string, double> { [c.Key] = c.Value }));
                    var e = wb.Current;
                    var live = wb.LiveRules!;
                    bool habitat = c.Key == "habitatMaxPerRack";
                    var nowIds = habitat ? e.HabitatCandidateIds : e.CropCandidateIds;
                    T.True(e.IsWhatIf && !nowIds.SequenceEqual(habitat ? liveHabitat : liveCrop), d.Id + " " + c.Key + ": the candidates change");
                    T.True(live.CropCandidateIds.SequenceEqual(liveCrop) && live.HabitatCandidateIds.SequenceEqual(liveHabitat), d.Id + ": the live read is the live rules");
                    // Every "entered"/"left" entry is a set difference of the two independent reads.
                    foreach (var entry in cmp.Entries)
                    {
                        bool crop = entry.Set == "Crop candidates";
                        bool inWhatIf = (crop ? e.CropCandidateIds : e.HabitatCandidateIds).Contains(entry.TreeId);
                        bool inLive = (crop ? live.CropCandidateIds : live.HabitatCandidateIds).Contains(entry.TreeId);
                        T.True(entry.Change == "entered" ? inWhatIf && !inLive : !inWhatIf && inLive, d.Id + " " + entry.Label + " vs-live entry is a real difference");
                        string kind = crop ? "Crop candidate" : "Habitat candidate";
                        T.True(entry.Reason.Contains(" Under the live rules it is " + (entry.Change == "entered" ? "not " : "") + "a " + kind + ": ", StringComparison.Ordinal),
                            d.Id + " " + entry.Label + ": the entry says what the live rules do: " + entry.Reason);
                    }
                    int expected = e.CropCandidateIds.Except(live.CropCandidateIds).Count() + live.CropCandidateIds.Except(e.CropCandidateIds).Count() +
                        e.HabitatCandidateIds.Except(live.HabitatCandidateIds).Count() + live.HabitatCandidateIds.Except(e.HabitatCandidateIds).Count();
                    T.Eq(expected, cmp.Entries.Count, d.Id + " " + c.Key + ": one entry per tree that differs");
                    // The explanations cite the active value, and no explanation cites the live value of the moved slider.
                    int cited = 0, stale = 0;
                    string moved = CalibrationTuningCatalog.MovedTexts(e.Tuning).Single();
                    foreach (var row in e.Raw.Trees)
                    {
                        var x = CalibrationExplainer.Explain(e, row.TreeId);
                        var gates = x.CropGates.Concat(x.HabitatGates).ToArray();
                        T.True(x.CropGates[0].Key == "what-if" && x.HabitatGates[0].Key == "what-if" && x.CropGates[0].Detail.Contains(moved, StringComparison.Ordinal),
                            d.Id + " " + x.Facts.Label + ": the What-If gate lists the moved value");
                        // The What-If gate itself names the live value on purpose ("… (live rule top 20%)"); every other text must not.
                        string text = string.Join(" ", gates.Where(g => g.Key != "what-if").Select(g => g.Title + " " + g.Detail)) + " " + x.CropReason + " " + x.HabitatReason;
                        if (gates.Any(g => g.Key == c.Gate && (g.Title + " " + g.Detail).Contains(c.Text, StringComparison.Ordinal))) cited++;
                        if (text.Contains(c.LiveText, StringComparison.Ordinal)) stale++;
                    }
                    T.True(cited > 0, d.Id + " " + c.Key + ": some explanation states '" + c.Text + "'");
                    T.Eq(0, stale, d.Id + " " + c.Key + ": explanations still citing the live value '" + c.LiveText + "'");
                    Console.WriteLine($"P2-SLIDER {d.Id} {c.Key}={c.Value.ToString(CultureInfo.InvariantCulture)} crop {e.CropCandidateIds.Count} vs {live.CropCandidateIds.Count} habitat {e.HabitatCandidateIds.Count} vs {live.HabitatCandidateIds.Count} entries={cmp.Entries.Count} citing={cited} stale=0");
                    var reset = wb.SetTuning(CandidateRuleTuning.Live);
                    T.True(!reset.Active && wb.LiveRules is null && !wb.Current.IsWhatIf, d.Id + ": Reset leaves no What-If read");
                    T.Eq(liveSnapshot, Ser(wb.Snapshot()), d.Id + " " + c.Key + ": Reset restores the live snapshot exactly");
                }
            }
        });

        T.Add("P2 Scenario 2: the Working Mixed Forest stand (720 stems, 3 racks, 4 species) with species facts on every tree", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioTwoCalibrationStand.Descriptor);
            var view = wb.Session.ReadView();
            var e = wb.Current;
            T.Eq(720, e.Raw.LivingCount, "living stems");
            T.Eq("MA-A,MA-B,MA-C", string.Join(",", view.Areas.Select(a => a.AreaId)), "three racks");
            var counts = wb.SpeciesCounts().ToDictionary(s => s.Name, s => s.LivingCount);
            T.True(counts["Sitka spruce"] == 356 && counts["Scots pine"] == 139 && counts["European beech"] == 113 && counts["Sessile oak"] == 112 && counts.Count == 4,
                "species counts: " + string.Join(", ", counts.Select(p => p.Key + " " + p.Value)));
            T.Eq(0, wb.Snapshot().ExtractionRacks.Count, "the preset makes no cleared extraction rack");
            int checkedTrees = 0;
            foreach (var row in e.Raw.Trees)
            {
                string speciesId = view.TreeSpecies?.GetValueOrDefault(row.TreeId) ?? Phase2Species.SitkaId;
                var f = CalibrationExplainer.Explain(e, row.TreeId).Facts;
                T.True(f.SpeciesId == speciesId && f.SpeciesName == CalibrationEvaluation.SpeciesName(speciesId), row.TreeId + ": species facts");
                checkedTrees++;
            }
            var oak = e.Raw.Trees.First(r => e.SpeciesOf(r.TreeId) == Phase2Species.OakId).TreeId;
            var pine = e.Raw.Trees.First(r => e.SpeciesOf(r.TreeId) == "scots-pine").TreeId;
            var cmp = wb.CompareTrees(oak, pine);
            T.True(cmp.Rows.Any(r => r.Metric == "Species" && r.A == "Sessile oak" && r.B == "Scots pine"), "Compare shows both species");
            T.True(CalibrationExplainer.ExplainCrop(e, oak).Gates.Single(g => g.Key == "form").Detail.StartsWith("Sessile oak: ", StringComparison.Ordinal), "the form gate names the species");
            Console.WriteLine($"P2-SCENARIO2 stems=720 racks=3 species=4 treesChecked={checkedTrees}");
        });

        T.Add("P2 replacement: Habitat replacing a Crop mark (and back) is said in the change; Pending Fell never replaces a mark", () =>
        {
            foreach (var d in Stands)
            {
                var wb = CalibrationWorkbench.Load(d);
                var e = wb.Current;
                string id = e.Raw.Trees.First(r => !e.CropStem(r.TreeId).IsHabitat && r.Quality == TimberQualityClass.ClassA).TreeId;
                string label = e.Label(id);
                wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, id));
                var toHabitat = wb.EvaluateWithDelta(new(CalibrationMutationKind.Habitat, id));
                T.Eq("Marked " + label + " as a Habitat Tree (replaced its Crop Tree mark)", toHabitat.Action, d.Id + ": Crop → Habitat");
                T.True(toHabitat.Headline.StartsWith(toHabitat.Action, StringComparison.Ordinal) && wb.Current.HabitatMarks.Contains(id) && !wb.Current.CropMarks.Contains(id),
                    d.Id + ": the headline leads with it and the marks agree");
                var back = wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, id));
                T.Eq("Marked " + label + " as a Crop Tree (replaced its Habitat Tree mark)", back.Action, d.Id + ": Habitat → Crop");
                T.Refuses("CropTreeRetained", () => wb.EvaluateWithDelta(new(CalibrationMutationKind.PendingFell, id)));
                T.True(wb.Current.CropMarks.Contains(id) && !wb.Current.PendingFells.Contains(id), d.Id + ": the refused Fell changed nothing");
                var plain = wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, e.Raw.Trees.Last(r => r.TreeId != id && !e.CropStem(r.TreeId).IsHabitat &&
                    !CropCandidateSpacing.WithinMarkedFloor(e.CropStem(r.TreeId).XM, e.CropStem(r.TreeId).ZM, e.CropStem(id).XM, e.CropStem(id).ZM)).TreeId));
                T.True(!plain.Action.Contains("replaced", StringComparison.Ordinal), d.Id + ": a plain mark says nothing about replacing: " + plain.Action);
            }
        });

        T.Add("P2 pinned: 'could offer neither' on Scenario 2 (coverage 4 m, reach 4 m) is true against production's records", () =>
        {
            var wb = CalibrationWorkbench.Load(ScenarioTwoCalibrationStand.Descriptor,
                CalibrationTuningCatalog.FromValues(new Dictionary<string, double> { ["coverageRadiusM"] = 4.0, ["strongerNeighbourRadiusM"] = 4.0 }));
            var e = wb.Current;
            var tally = new RadialTally();
            int found = 0;
            foreach (var row in e.Raw.Trees)
            {
                var x = CalibrationExplainer.ExplainCrop(e, row.TreeId);
                string text = string.Join(" ", x.Gates.Select(g => g.Detail)) + " " + x.Reason;
                if (!text.Contains("could offer neither", StringComparison.Ordinal)) continue;
                found++;
                T.True(text.Contains("When its turn came no Crop Tree or candidate stood within 4 m, but its stronger neighbour ", StringComparison.Ordinal),
                    row.TreeId + ": states the active radius: " + text);
                CheckRadialText(e, row.TreeId, text, tally);
            }
            T.True(found > 0, "the 'could offer neither' text is reached");
            T.Eq(0, tally.Violations, "violations; first: " + tally.First);
            Console.WriteLine("P2-NEITHER scenario2 cov=4 reach=4 " + tally);
        });

        T.Add("P2 pinned: 'the unsafe-stem step that follows then offered' on a hand-built stand, true against production's records", () =>
        {
            var (e, ids) = UnsafeStepStand();
            var sel = e.CropSelection;
            // Production's own records first: R1-3 has the chain R1-3 → R1-4 → R1-5, no radial pick, and the unsafe step picked R1-2.
            T.Eq(ids["S"], sel.StrongerNeighbourIds[ids["T"]], "T's stronger neighbour is S");
            T.Eq(ids["N"], sel.StrongerNeighbourIds[ids["S"]], "S's stronger neighbour is N");
            var promo = sel.Promotions.Single(p => p.Stage == CropPromotionStage.UnsafeStemCover);
            T.True(promo.TreeId == ids["E"] && promo.TriggerId == ids["T"], "the unsafe-stem step offered E for T");
            T.True(!sel.Promotions.Any(p => p.TriggerId == ids["T"] && p.Stage != CropPromotionStage.UnsafeStemCover), "no radial pick for T");
            var t = CalibrationExplainer.ExplainCrop(e, ids["T"]);
            string radial = t.Gates.Single(g => g.Key == "radial").Detail;
            T.Eq("When its turn came no Crop Tree or candidate stood within 7 m, but its stronger neighbour R1-4 (3.0 m away) has a stronger neighbour of its own, " +
                "so the radial fallback could offer neither and offered nothing for it. The unsafe-stem step that follows then offered R1-2 (3.0 m away) for it.",
                radial, "T's radial text");
            var p = CalibrationExplainer.ExplainCrop(e, ids["E"]);
            T.Eq("Promoted by the unsafe-stem step that follows the radial fallback (promotion 2 of 2): R1-3 (3.0 m away) cannot be offered itself and still had no " +
                "Crop Tree or candidate within 7 m after the radial fallback; this was the best eligible stem within 7 m of it, clear of the 5.5 m floor of every chosen stem.",
                p.Reason, "E's reason");
            T.Eq("Not used: the unsafe-stem step already chose it.", p.Gates.Single(g => g.Key == "rack-gap").Detail, "E's rack-gap gate");
            var tally = RadialOrder(e);
            var counts = new Counts();
            foreach (var row in e.Raw.Trees)
            {
                var x = CalibrationExplainer.ExplainCrop(e, row.TreeId);
                CheckCrop(e, row.TreeId, x.Gates, x.Reason, x.Production, counts);
            }
            T.True(tally.Neither == 1 && tally.ThenOffered == 1 && tally.UnsafeTexts == 1 && tally.Violations == 0, "guard over the stand: " + tally);
            Console.WriteLine("P2-THEN-OFFERED synthetic " + tally);
        });

        foreach (var d in Stands)
            T.Add("P2 wording guard: " + d.Id + " — radial reasons never cite a later step's pick; turn, 'neither', 'then offered' and unsafe-step claims are true (fresh, single, mixed, heavy marks; live and What-If)", () =>
            {
                var total = new RadialTally();
                var counts = new Counts();
                int states = 0, unsafePromotions = 0, rackGapPromotions = 0;
                var fresh = CalibrationWorkbench.Load(d).Current;
                var rng = new Random(d.Id.Length * 7919 + 2026);
                var singles = fresh.Raw.Trees.Select(r => r.TreeId).OrderBy(_ => rng.Next()).Take(d == ScenarioOneCalibrationStand.Descriptor ? 12 : 6).ToArray();
                var mixed = MarkSample(fresh, new Random(41), 0.05, 0.05, 0.05);
                var heavy = MarkSample(fresh, new Random(43), 0.03, 0.45, 0.12);
                var heavier = MarkSample(fresh, new Random(47), 0.02, 0.55, 0.10);
                var heaviest = MarkSample(fresh, new Random(53), 0.0, 0.65, 0.05);
                foreach (var values in new IReadOnlyDictionary<string, double>?[] { null }.Concat(TunedSets))
                {
                    var tuning = values is null ? null : CalibrationTuningCatalog.FromValues(values);
                    string rules = values is null ? "live" : string.Join(",", values.Select(p => p.Key + "=" + p.Value.ToString(CultureInfo.InvariantCulture)));
                    void Check(CalibrationWorkbench w, string what)
                    {
                        var e = w.Current;
                        var t = RadialOrder(e);
                        total.Add(t);
                        states++;
                        unsafePromotions += e.CropSelection.Promotions.Count(p => p.Stage == CropPromotionStage.UnsafeStemCover);
                        rackGapPromotions += e.CropSelection.Promotions.Count(p => p.Stage == CropPromotionStage.RackGap);
                        if (t.Violations > 0) throw new Exception(d.Id + " " + rules + " " + what + ": " + t.First);
                    }
                    var wb = CalibrationWorkbench.Load(d, tuning);
                    Check(wb, "fresh");
                    // Fresh: the full truth checks of every Crop and Habitat reason as well.
                    CheckAllTrees(wb, counts, habitat: true, competitor: false);
                    foreach (var id in singles)
                    {
                        var before = wb.Current;
                        DeltaSummary delta;
                        try { delta = wb.EvaluateWithDelta(new(CalibrationMutationKind.Crop, id)); }
                        catch (P1Refusal) { continue; }
                        CheckDelta(before, wb.Current, delta, counts);
                        Check(wb, "single Crop mark " + before.Label(id));
                        wb.EvaluateWithDelta(new(CalibrationMutationKind.Clear, id));
                    }
                    foreach (var (name, marks) in new[] { ("mixed marks", mixed), ("heavy marks", heavy), ("heavier marks", heavier), ("heaviest marks", heaviest) })
                    {
                        var w = CalibrationWorkbench.Load(d, tuning);
                        w.ApplyAll(marks);
                        Check(w, name);
                        CheckAllTrees(w, counts, habitat: true, competitor: false);
                        // Sampled comparisons in the marked state.
                        var e = w.Current;
                        var all = e.Raw.Trees.Select(r => r.TreeId).ToArray();
                        for (int k = 0; k < 60; k++)
                        {
                            string a = all[rng.Next(all.Length)], b = all[rng.Next(all.Length)];
                            if (a == b) continue;
                            var xa = CalibrationExplainer.Explain(e, a);
                            var xb = CalibrationExplainer.Explain(e, b);
                            var c = CalibrationExplainer.Compare(e, xa, xb);
                            CheckCompareCrop(e, xa, xb, c.Crop);
                            CheckCompareHabitat(e, xa, xb, c.Habitat);
                            counts.Pairs++;
                        }
                    }
                }
                T.True(total.Cited > 0 && total.TurnClaims > 0 && total.UnsafeTexts >= 3 && unsafePromotions >= 3,
                    "the sweep reached cover citations, turn claims and unsafe-stem promotions: " + total);
                T.Eq(0, total.Violations, "wrong radial texts; first: " + total.First);
                Console.WriteLine($"P2-GUARD {d.Id} states={states} unsafePromotions={unsafePromotions} rackGapPromotions={rackGapPromotions} {total} | {counts}");
            });
    }

    /// <summary>
    /// Repair 1 (review F1): Compare with a display-hidden engine candidate on purpose. Every hidden tree is compared with every
    /// shown candidate (it loses), with every other hidden tree and with a sample of non-candidates (no winner), on the fresh,
    /// marked and tweaked Scenario 2 stand. Production's CandidateIds decide what may be named: only the display guide.
    /// </summary>
    private static void RegisterHiddenCompare()
    {
        T.Add("P2 compare guard: display-hidden trees on the losing side (Scenario 2 fresh, marked and What-If) are stopped only by the display guide", () =>
        {
            var d = ScenarioTwoCalibrationStand.Descriptor;
            var fresh = CalibrationWorkbench.Load(d).Current;
            var markSets = new (string Name, List<CalibrationMutation>? Marks)[]
            {
                ("fresh", null),
                ("mixed marks", MarkSample(fresh, new Random(41), 0.05, 0.05, 0.05)),
                ("Crop-heavy marks", MarkSample(fresh, new Random(59), 0.20, 0.03, 0.03)),
                ("heavy marks", MarkSample(fresh, new Random(43), 0.03, 0.45, 0.12)),
            };
            int states = 0, hiddenTrees = 0, hiddenRetained = 0, losing = 0, noWinner = 0, wrong = 0, wrongLosing = 0, wrongNoWinner = 0,
                freshLiveLosing = 0, freshLiveWrong = 0;
            string? first = null;
            var rng = new Random(2024);
            foreach (var values in new IReadOnlyDictionary<string, double>?[] { null }.Concat(TunedSets))
            {
                var tuning = values is null ? null : CalibrationTuningCatalog.FromValues(values);
                foreach (var (name, marks) in markSets)
                {
                    var w = CalibrationWorkbench.Load(d, tuning);
                    if (marks is not null) w.ApplyAll(marks);
                    var e = w.Current;
                    states++;
                    var sel = e.CropSelection;
                    var hidden = e.Raw.Trees.Select(r => r.TreeId).Where(id => sel.IsCandidate(id) && !e.DisplayRow(id).IsCropCandidate).ToArray();
                    var shown = e.CropCandidateIds.ToArray();
                    var others = e.Raw.Trees.Select(r => r.TreeId).Where(id => !sel.IsCandidate(id)).OrderBy(_ => rng.Next()).Take(25).ToArray();
                    hiddenTrees += hidden.Length;
                    hiddenRetained += hidden.Count(id => e.CropStem(id).IsDesignated);
                    var x = hidden.Concat(shown).Concat(others).Distinct().ToDictionary(id => id, id => CalibrationExplainer.Explain(e, id));
                    bool freshLive = marks is null && values is null;
                    void Pair(string a, string b, bool hasWinner)
                    {
                        if (hasWinner) losing++; else noWinner++;
                        if (freshLive && hasWinner) freshLiveLosing++;
                        // Both orders: the loser on either side. A pair is wrong if either order is.
                        bool bad = false;
                        foreach (var (p, q) in new[] { (a, b), (b, a) })
                            try { CheckCompareCrop(e, x[p], x[q], CalibrationExplainer.Compare(e, x[p], x[q]).Crop); }
                            catch (Exception ex) { bad = true; first ??= name + " " + (values is null ? "live" : "What-If") + ": " + ex.Message; }
                        if (!bad) return;
                        wrong++;
                        if (hasWinner) wrongLosing++; else wrongNoWinner++;
                        if (freshLive && hasWinner) freshLiveWrong++;
                    }
                    for (int i = 0; i < hidden.Length; i++)
                    {
                        foreach (var s in shown) Pair(hidden[i], s, true);
                        for (int j = i + 1; j < hidden.Length; j++) Pair(hidden[i], hidden[j], false);
                        foreach (var o in others) Pair(hidden[i], o, false);
                    }
                }
            }
            Console.WriteLine($"P2-HIDDEN-COMPARE states={states} hiddenTrees={hiddenTrees} hiddenRetained={hiddenRetained} losingPairs={losing} noWinnerPairs={noWinner} wrongPairs={wrong} (losing {wrongLosing}, no winner {wrongNoWinner}) freshLive: {freshLiveWrong} of {freshLiveLosing} losing pairs wrong");
            T.True(hiddenTrees > 0 && hiddenRetained > 0 && losing > 0 && noWinner > 0, "the sweep reached hidden trees, hidden retained Crop Trees and both pair kinds");
            T.Eq(0, wrong, "wrong comparisons; first: " + first);
        });
    }

    // ------------------------------------------------------------------------------------------------ helpers

    private static string Ser<TV>(TV value) => JsonSerializer.Serialize(value, Json);

    // Every field and read-only record of a Crop spacing selection (the internal ones too, which JSON would skip).
    private static string SelectionText(CropCandidateSelection s) => Ser(new
    {
        s.BaseEligibleIds, s.ZoneExcludedIds, s.Pockets, s.CandidateIds, s.FellQueuedIds, s.CoveragePromotedIds,
        Stronger = s.StrongerNeighbourIds.OrderBy(p => p.Key, StringComparer.Ordinal).ToArray(),
        Drops = s.PocketDropReasons.OrderBy(p => p.Key, StringComparer.Ordinal).Select(p => p.Key + ":" + p.Value).ToArray(),
        s.Promotions, s.RackGapRuns, s.RackGapChoiceIds,
        Blockers = s.RackGapClearanceBlockers.OrderBy(p => p.Key, StringComparer.Ordinal).ToArray(),
    });

    /// <summary>A seeded sample of Crop, Habitat and Pending Fell marks over the living stems (refused marks are skipped by ApplyAll).</summary>
    internal static List<CalibrationMutation> MarkSample(CalibrationEvaluation e, Random rng, double crop, double habitat, double fell)
    {
        var list = new List<CalibrationMutation>();
        foreach (var row in e.Raw.Trees)
        {
            double r = rng.NextDouble();
            if (r < crop) list.Add(new(CalibrationMutationKind.Crop, row.TreeId));
            else if (r < crop + habitat) list.Add(new(CalibrationMutationKind.Habitat, row.TreeId));
            else if (r < crop + habitat + fell) list.Add(new(CalibrationMutationKind.PendingFell, row.TreeId));
        }
        return list;
    }

    /// <summary>
    /// A hand-built two-rack stand on which the radial fallback cannot cover one stem and the unsafe-stem step then does
    /// (test only; never offered by the workbench). Rack 1, all at z = 10 m, equal heights, every stem Straight bole:
    /// D (x 5.5 m, 40 cm) and C (x 24.5 m, 40 cm) are the only base-eligible stems and lead their own pockets;
    /// E (x 12 m, 18 cm) is covered by D; T (x 15 m, 20 cm) → S (x 18 m, 25 cm) → N (x 21 m, 30 cm) is a stronger-neighbour
    /// chain, S and N are covered by C, T is 9.5 m from both leaders. Rack 2 holds two far stems so the stand has two racks.
    /// </summary>
    internal static (CalibrationEvaluation Eval, IReadOnlyDictionary<string, string> Ids) UnsafeStepStand()
    {
        MultiAreaTreeDefinition Tree(string id, double xM, long dbhMm) => new(id, (long)Math.Round(xM * 1000), 10_000, 30, dbhMm, 20_000);
        var a = new MultiAreaDefinition("MA-A", "MA-A", "calibration test stand", Array.AsReadOnly(new MillimetrePoint[]
            { new(0, 0), new(40_000, 0), new(40_000, 20_000), new(0, 20_000) }), 11, Array.AsReadOnly(new[]
            {
                Tree("MA-A-001", 5.5, 400), Tree("MA-A-002", 12, 180), Tree("MA-A-003", 15, 200),
                Tree("MA-A-004", 18, 250), Tree("MA-A-005", 21, 300), Tree("MA-A-006", 24.5, 400),
            }));
        var b = new MultiAreaDefinition("MA-B", "MA-B", "calibration test stand", Array.AsReadOnly(new MillimetrePoint[]
            { new(40_000, 0), new(80_000, 0), new(80_000, 20_000), new(40_000, 20_000) }), 12,
            Array.AsReadOnly(new[] { Tree("MA-B-001", 60, 220), Tree("MA-B-002", 62, 220) }));
        var forms = a.Trees.Concat(b.Trees).ToDictionary(t => t.TreeId, _ => DefectNotes.StraightBole);
        var experiment = new MultiAreaExperiment("mad-calibration-unsafe-step", "calibration-test", 1, 1, Array.AsReadOnly(new[] { a, b }))
        {
            StartingForms = forms,
        };
        var eval = CalibrationEvaluation.Read(new MultiAreaContinuation(experiment), null, Array.Empty<MultiAreaExtractionCorridor>());
        var ids = new Dictionary<string, string>
        {
            ["D"] = "MA-A-001", ["E"] = "MA-A-002", ["T"] = "MA-A-003", ["S"] = "MA-A-004", ["N"] = "MA-A-005", ["C"] = "MA-A-006",
        };
        return (eval, ids);
    }
}
