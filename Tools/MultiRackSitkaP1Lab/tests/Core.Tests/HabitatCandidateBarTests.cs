using SitkaP1.Core.Extrapolation;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Habitat candidate bar (Track A, 2026-12-23): session- and assessment-level tests. They only use
/// <see cref="MarteloscopeRules.Assess"/> and session commands, so they also build against the previous rule, where the
/// rarity, anti-clumping and strong-feature tests fail (see the hand-off).
/// </summary>
internal static class HabitatCandidateBarTests
{
    private const int MaxPerRack = 3;
    private const double MinSeparationM = 8.0;

    private static MultiAreaFence Fence(MultiAreaSessionView v) => new(v.SessionId, v.Source, v.PlanStateRevision);

    // Every built-in woodland at years 0 and 10, grown without management (computed once and shared by the tests).
    private static readonly Lazy<IReadOnlyList<(string Name, int Year, MultiAreaSessionView View, MarteloscopeStandAssessment M)>> BuiltIn =
        new(() =>
        {
            var list = new List<(string, int, MultiAreaSessionView, MarteloscopeStandAssessment)>();
            foreach (var (name, create) in HabitatCandidateBarReport.Woodlands())
            {
                var session = create();
                for (int year = 0; year <= 10; year++)
                {
                    if (year is 0 or 10)
                    {
                        var view = session.ReadView();
                        list.Add((name, year, view, MarteloscopeRules.Assess(MultiAreaContinuation.MarteloscopeInputsOf(view))));
                    }
                    if (year < 10) session.Advance(Fence(session.ReadView()), consentToCancelWork: true);
                }
            }
            return list.AsReadOnly();
        });

    // Base-commit pins (60f62032, previous Habitat rule): Crop candidate set and timber class/defect note of every living
    // stem, as SHA-256 prefixes from HabitatCandidateBarReport. The Habitat change must leave both unchanged.
    private static readonly Dictionary<string, (string Crop, string Notes)> BasePins = new(StringComparer.Ordinal)
    {
        ["S1-starter|0"] = ("e714430a3e2835f9", "910a4d43c70eb1f5"),
        ["S1-starter|10"] = ("b04ba3b0798385f4", "1085d03cfd9c1bf7"),
        ["S2-working-mixed|0"] = ("43109f0c38105430", "8c1892e873a3c74a"),
        ["S2-working-mixed|10"] = ("efc1e3ee53df652e", "507b17593f65b900"),
        ["S2-three-species|0"] = ("0ef9a348a04c7e77", "5fbd5ded72b2b96c"),
        ["S2-three-species|10"] = ("1ffff4946b7b401a", "4b5b8451acf44491"),
        ["FM-sitka-edge-broadleaves|0"] = ("f3acfef31a0df59c", "0f7f279856b11960"),
        ["FM-sitka-edge-broadleaves|10"] = ("57ef1edf81cef452", "5651717a69dd77d2"),
        ["FM-pure-sitka|0"] = ("54610f5532736f97", "432eb6270e2dc45b"),
        ["FM-pure-sitka|10"] = ("ef11b875e17e5cc1", "66b21e1b1483d2c7"),
        ["FM-scots-pine-two-zone|0"] = ("622fd13e9308d467", "8596b02ab85f75dc"),
        ["FM-scots-pine-two-zone|10"] = ("c3732bd6c356fcb8", "cba4c0bd853adfc9"),
        ["FM-wet-valley-birch-alder|0"] = ("7bec9c080b54f4b2", "98f92d59b003ff25"),
        ["FM-wet-valley-birch-alder|10"] = ("939562a3de3a0276", "4e640c85392ca05c"),
        ["MA-1|0"] = ("8efde74051425a64", "82443ebe5e8be635"),
        ["MA-1|10"] = ("c9033eb9f561b331", "32fd324f9d767a91"),
        ["MA-1-mixed|0"] = ("5c38a8ba3294713c", "d335e21c448bc119"),
        ["MA-1-mixed|10"] = ("fd783db7ee7c7416", "7515ec3ea42ed04b"),
        ["Demo1-mixed-showcase-3|0"] = ("c64af32306fcdb23", "e9d3867feb49a398"),
        ["Demo1-mixed-showcase-3|10"] = ("610584efb376ec87", "4df8284e0a8a3bbd"),
        ["Demo1-sitka-plantation-5|0"] = ("ec3868e276ca72ff", "b42c0a5a7ce6c288"),
        ["Demo1-sitka-plantation-5|10"] = ("b6ea04bca82f4186", "0b684f1a9dc9c98a"),
        ["Demo1-practice-wood-2|0"] = ("e5849776d9be6247", "a5b3c024a8df002b"),
        ["Demo1-practice-wood-2|10"] = ("8e7744c9c9be4e8c", "8825cf41312aa3a5"),
    };

    /// <summary>The player's tree label, as the page shows it: "R" + rack order + "-" + the trailing number without zeros.</summary>
    internal static string Label(MultiAreaSessionView view, string treeId)
    {
        int rack = view.Areas.Select((a, i) => (a, i)).Single(p => p.a.Trees.Any(t => t.TreeId == treeId)).i + 1;
        int digits = treeId.Length;
        while (digits > 0 && char.IsAsciiDigit(treeId[digits - 1])) digits--;
        return "R" + rack + "-" + int.Parse(treeId[digits..]);
    }

    internal static bool IsStructural(MarteloscopeTreeAssessment row) =>
        row.Quality == TimberQualityClass.ClassC || DefectNotes.IsHabitatStructure(row.DefectNote);

    /// <summary>
    /// Independent property oracle of the Habitat shortlist on one assessment: every candidate has a habitat structure; a
    /// designated Habitat Tree is a candidate exactly when it has one; per rack at most 3 candidates plus designated trees
    /// (unless more are designated); no automatic candidate closer than 8 m to another candidate or designated Habitat Tree;
    /// no automatic candidate is fell-queued or a designated Crop Tree; and the list is maximal: every other strong,
    /// unmarked, unqueued stem is blocked by a full rack, by a better-or-equal stem within 8 m, or is a possible release rival.
    /// </summary>
    internal static void CheckShortlist(MultiAreaSessionView view, MarteloscopeStandAssessment m, string what)
    {
        var position = view.Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
        var queued = view.Pending.Concat(view.Approved?.Orders ?? Array.Empty<MultiAreaWorkOrder>())
            .Where(o => o.Action == WorkAction.Fell).Select(o => o.TreeId).ToHashSet(StringComparer.Ordinal);
        double Dist(string a, string b) => Math.Sqrt(Math.Pow((double)position[a].XM - position[b].XM, 2) +
            Math.Pow((double)position[a].ZM - position[b].ZM, 2));
        int Points(MarteloscopeTreeAssessment row)
        {
            int p = row.DefectNote == DefectNotes.TrunkCavity ? 3
                : row.DefectNote is DefectNotes.ForkedStem or DefectNotes.CoarseBranching ? 2 : 0;
            string? species = view.TreeSpecies?.GetValueOrDefault(row.TreeId);
            bool broadleaf = species is "sessile-oak" or "beech" or "downy-birch" or "common-alder";
            return p > 0 && broadleaf ? p + 1 : p;
        }
        bool Strong(MarteloscopeTreeAssessment row) =>
            Points(row) >= 3 || (Points(row) == 2 && (row.DbhRank - 1) / (double)m.LivingCount < 0.75);

        var automatic = m.Trees.Where(r => r.IsHabitatCandidate && !r.IsHabitatTree).ToArray();
        var anchors = m.Trees.Where(r => r.IsHabitatTree).Concat(automatic).ToArray();
        foreach (var row in m.Trees)
        {
            if (row.IsHabitatTree) T.Eq(IsStructural(row), row.IsHabitatCandidate, what + ": designated " + row.TreeId);
            if (row.IsHabitatCandidate) T.True(IsStructural(row), what + ": structure " + row.TreeId);
        }
        foreach (var row in automatic)
        {
            T.True(Strong(row), what + ": strong features " + row.TreeId);
            T.True(!queued.Contains(row.TreeId) && !row.IsCropTree, what + ": player state " + row.TreeId);
            foreach (var other in anchors)
                if (other.TreeId != row.TreeId)
                    T.True(Dist(row.TreeId, other.TreeId) >= MinSeparationM,
                        FormattableString.Invariant($"{what}: {row.TreeId} and {other.TreeId} are {Dist(row.TreeId, other.TreeId):F2} m apart"));
        }
        foreach (var rack in m.Trees.GroupBy(r => r.AreaId))
        {
            int designated = rack.Count(r => r.IsHabitatTree);
            int auto = rack.Count(r => r.IsHabitatCandidate && !r.IsHabitatTree);
            T.True(auto == 0 || designated + auto <= MaxPerRack, $"{what}: rack {rack.Key} has {designated} designated + {auto} automatic");
        }
        var cropFocal = m.Trees.Where(r => r.IsCropTree || r.IsCropCandidate).ToArray();
        foreach (var row in m.Trees.Where(r => !r.IsHabitatCandidate && !r.IsHabitatTree && !r.IsCropTree &&
                     !queued.Contains(r.TreeId) && Strong(r)))
        {
            bool rackFull = m.Trees.Count(r => r.AreaId == row.AreaId && (r.IsHabitatCandidate || r.IsHabitatTree)) >= MaxPerRack;
            bool blocked = anchors.Any(a => Dist(a.TreeId, row.TreeId) < MinSeparationM &&
                (a.IsHabitatTree || Points(a) > Points(row) || (Points(a) == Points(row) && a.DbhRank < row.DbhRank)));
            bool possibleRival = row.DefectNote is DefectNotes.CoarseBranching or DefectNotes.ForkedStem &&
                row.Vigor is CrownVigor.Dominant or CrownVigor.CoDominant &&
                cropFocal.Any(c => c.AreaId == row.AreaId && Dist(c.TreeId, row.TreeId) <= MarteloscopeRules.HabitatClearanceM);
            T.True(rackFull || blocked || possibleRival, what + ": maximal shortlist, " + row.TreeId + " was skipped");
        }
    }

    // A synthetic 20 m x 40 m rack on a 2.5 m grid. Every stem is a Straight bole unless a note is given.
    internal static (List<AnnualTree> Trees, Dictionary<string, string> Forms) Grid(string area, float x0)
    {
        var trees = new List<AnnualTree>();
        var forms = new Dictionary<string, string>(StringComparer.Ordinal);
        int k = 0;
        for (int r = 0; r < 16; r++)
            for (int c = 0; c < 8; c++)
            {
                string id = $"{area}-{++k:0000}";
                trees.Add(new AnnualTree(id, x0 + 1.25f + 2.5f * c, 1.25f + 2.5f * r, 25, 18f + (c * 7 + r * 3) % 5, 15f, 1.5f));
                forms[id] = DefectNotes.StraightBole;
            }
        return (trees, forms);
    }

    private static string IdAt(string area, int c, int r) => $"{area}-{r * 8 + c + 1:0000}";

    private static void SetTree(List<AnnualTree> trees, Dictionary<string, string> forms, string id, string note, float dbh)
    {
        int i = trees.FindIndex(t => t.TreeId == id);
        trees[i] = trees[i] with { DbhCm = dbh };
        forms[id] = note;
    }

    // One rack with a tight clump of five wolf trees (2.5 m apart) and three forks spread along the rack.
    private static (List<AnnualTree> Trees, Dictionary<string, string> Forms, string[] Clump) ClumpRack()
    {
        var (trees, forms) = Grid("RK", 0f);
        var clump = new[] { IdAt("RK", 1, 1), IdAt("RK", 2, 1), IdAt("RK", 1, 2), IdAt("RK", 2, 2), IdAt("RK", 3, 1) };
        foreach (var id in clump) SetTree(trees, forms, id, DefectNotes.CoarseBranching, 26f);
        foreach (var (c, r) in new[] { (6, 8), (1, 10), (6, 14) }) SetTree(trees, forms, IdAt("RK", c, r), DefectNotes.ForkedStem, 24f);
        return (trees, forms, clump);
    }

    private static MarteloscopeStandAssessment AssessRack(List<AnnualTree> trees, Dictionary<string, string> forms,
        string[]? crop = null, string[]? habitat = null, string[]? fell = null, Dictionary<string, string>? species = null,
        Dictionary<string, MarteloscopeOverride>? overrides = null) =>
        MarteloscopeRules.Assess(new[] { new MarteloscopeAreaInput("RK", 0.08f, trees, crop ?? [], habitat ?? [], fell, forms, species) },
            overrides);

    internal static void Register()
    {
        T.Add("Habitat bar: rarity, at most 3 Habitat candidates per rack in every built-in woodland at years 0 and 10", () =>
        {
            foreach (var (name, year, _, m) in BuiltIn.Value)
                foreach (var rack in m.Trees.GroupBy(r => r.AreaId))
                {
                    int count = rack.Count(r => r.IsHabitatCandidate);
                    T.True(count <= MaxPerRack, $"{name} year {year} rack {rack.Key}: {count} Habitat candidates");
                }
        });

        T.Add("Habitat bar: anti-clumping, Habitat candidates at least 8 m apart (across racks) in every built-in woodland", () =>
        {
            foreach (var (name, year, view, m) in BuiltIn.Value)
            {
                var position = view.Areas.SelectMany(a => a.Trees).ToDictionary(t => t.TreeId, StringComparer.Ordinal);
                var candidates = m.HabitatCandidates;
                for (int i = 0; i < candidates.Count; i++)
                    for (int j = i + 1; j < candidates.Count; j++)
                    {
                        var a = position[candidates[i].TreeId];
                        var b = position[candidates[j].TreeId];
                        double d = Math.Sqrt(Math.Pow((double)a.XM - b.XM, 2) + Math.Pow((double)a.ZM - b.ZM, 2));
                        T.True(d >= MinSeparationM, FormattableString.Invariant(
                            $"{name} year {year}: {candidates[i].TreeId} and {candidates[j].TreeId} are {d:F2} m apart"));
                    }
            }
        });

        T.Add("Habitat bar: the full shortlist oracle holds in every built-in woodland at years 0 and 10", () =>
        {
            foreach (var (name, year, view, m) in BuiltIn.Value) CheckShortlist(view, m, $"{name} year {year}");
        });

        T.Add("Habitat bar: Crop candidates and timber notes match the base-commit pins in every built-in woodland", () =>
        {
            T.Eq(24, BuiltIn.Value.Count, "twelve woodlands at two years");
            foreach (var (name, year, _, m) in BuiltIn.Value)
            {
                var pin = BasePins[name + "|" + year];
                T.Eq(pin.Crop, HabitatCandidateBarReport.CropHash(m), $"{name} year {year} Crop candidate set");
                T.Eq(pin.Notes, HabitatCandidateBarReport.NotesHash(m), $"{name} year {year} timber class and defect notes");
                // A stem left off the Habitat shortlist never becomes a Crop candidate.
                T.True(m.Trees.Where(IsStructural).All(r => !r.IsCropCandidate), $"{name} year {year}: no structural Crop candidate");
            }
        });

        T.Add("Habitat bar: a clump of neighbouring wolf trees gives one candidate; the rack keeps at most 3", () =>
        {
            var (trees, forms, clump) = ClumpRack();
            var m = AssessRack(trees, forms);
            var ids = m.HabitatCandidates.Select(r => r.TreeId).ToArray();
            T.Eq(1, ids.Count(clump.Contains), "one from the clump: " + string.Join(",", ids));
            T.Eq(clump.Order(StringComparer.Ordinal).First(), ids.Single(clump.Contains), "equal stems: ordinal tie-break");
            T.Eq(3, ids.Length, "three in the rack: " + string.Join(",", ids));
            T.True(!ids.Contains(IdAt("RK", 6, 14)), "the third fork is over the cap");
            T.True(m.Trees.Where(IsStructural).All(r => !r.IsCropCandidate), "no structural Crop candidate");
        });

        T.Add("Habitat bar: only strong features qualify (no plain Class C, no smallest-quarter Sitka fork)", () =>
        {
            var (trees, forms) = Grid("RK", 0f);
            string sweptC = IdAt("RK", 0, 0), smallFork = IdAt("RK", 7, 5), smallCavity = IdAt("RK", 0, 9), smallOakFork = IdAt("RK", 7, 15);
            SetTree(trees, forms, sweptC, DefectNotes.MinorSweep, 22f);
            SetTree(trees, forms, smallFork, DefectNotes.ForkedStem, 10f);
            SetTree(trees, forms, smallCavity, DefectNotes.TrunkCavity, 10f);
            SetTree(trees, forms, smallOakFork, DefectNotes.ForkedStem, 10f);
            var m = AssessRack(trees, forms, species: new() { [smallOakFork] = Phase2Species.OakId },
                overrides: new() { [sweptC] = new MarteloscopeOverride(Quality: TimberQualityClass.ClassC) });
            T.True(m.Find(sweptC) is { Quality: TimberQualityClass.ClassC, IsHabitatCandidate: false }, "Class C sweep without structure");
            T.True(m.Find(smallFork) is { IsHabitatCandidate: false, IsCropCandidate: false }, "small Sitka fork");
            T.True(m.Find(smallCavity)!.IsHabitatCandidate, "a cavity qualifies at any size");
            T.True(m.Find(smallOakFork)!.IsHabitatCandidate, "a broadleaf fork qualifies at any size");
            T.Eq(2, m.HabitatCandidates.Count, "nothing else");
        });

        T.Add("Habitat bar: spacing applies across a rack boundary and around designated Habitat Trees", () =>
        {
            var (a, formsA) = Grid("RA", 0f);
            var (b, formsB) = Grid("RB", 20f);
            string left = IdAt("RA", 7, 8), right = IdAt("RB", 0, 8); // 2.5 m apart either side of x = 20 m
            SetTree(a, formsA, left, DefectNotes.CoarseBranching, 26f);
            SetTree(b, formsB, right, DefectNotes.ForkedStem, 25f);
            var forms = formsA.Concat(formsB).ToDictionary(p => p.Key, p => p.Value, StringComparer.Ordinal);
            MarteloscopeStandAssessment Run(string[] habitatA) => MarteloscopeRules.Assess(new[]
            {
                new MarteloscopeAreaInput("RA", 0.08f, a, [], habitatA, null, forms),
                new MarteloscopeAreaInput("RB", 0.08f, b, [], [], null, forms),
            });
            var m = Run([]);
            T.True(m.Find(left)!.IsHabitatCandidate && !m.Find(right)!.IsHabitatCandidate, "the stronger stem only");
            // Designating a straight stem beside the wolf tree: the wolf tree is blocked, the fork across the boundary too.
            var marked = Run([IdAt("RA", 6, 8)]);
            T.True(marked.Find(IdAt("RA", 6, 8)) is { IsHabitatTree: true, IsHabitatCandidate: false }, "designated straight stem keeps the old flag");
            T.True(!marked.Find(left)!.IsHabitatCandidate && !marked.Find(right)!.IsHabitatCandidate, "both inside the designated tree's 8 m");
            var markedWolf = Run([left]);
            T.True(markedWolf.Find(left) is { IsHabitatTree: true, IsHabitatCandidate: true }, "designated wolf tree stays a candidate");
            T.True(!markedWolf.Find(right)!.IsHabitatCandidate, "across the boundary, still too close");
        });

        T.Add("Habitat bar: player state, designated Habitat Trees fill the rack; fell-queued and Crop-marked stems are skipped", () =>
        {
            var (trees, forms, clump) = ClumpRack();
            string leader = clump.Order(StringComparer.Ordinal).First();
            // Three designated straight stems far from the features fill the rack's three places.
            var full = AssessRack(trees, forms, habitat: [IdAt("RK", 7, 4), IdAt("RK", 0, 7), IdAt("RK", 3, 15)]);
            T.Eq(0, full.HabitatCandidates.Count, "no automatic candidate in a full rack");
            // A fell-queued stem is never offered; the next clump member takes its place and is not a Crop candidate either.
            var queued = AssessRack(trees, forms, fell: [leader]);
            T.True(queued.Find(leader) is { IsHabitatCandidate: false, IsCropCandidate: false }, "queued leader");
            T.Eq(1, queued.HabitatCandidates.Count(r => clump.Contains(r.TreeId)), "one replacement from the clump");
            // A stem the player marked as a Crop Tree is the player's choice and is not offered as Habitat.
            var cropMarked = AssessRack(trees, forms, crop: [leader]);
            T.True(cropMarked.Find(leader) is { IsCropTree: true, IsHabitatCandidate: false }, "Crop-marked leader");
        });

        T.Add("Habitat bar: zero candidates when nothing qualifies (straight stand, young small stand, empty woodland)", () =>
        {
            var (trees, forms) = Grid("RK", 0f);
            T.Eq(0, AssessRack(trees, forms).HabitatCandidates.Count, "straight stand");
            var young = trees.Select(t => t with { AgeYears = 8, DbhCm = 6f, HeightM = 4f }).ToList();
            T.Eq(0, AssessRack(young, forms).HabitatCandidates.Count, "young stand");
            T.Eq(0, MarteloscopeRules.Assess(Array.Empty<MarteloscopeAreaInput>()).HabitatCandidates.Count, "empty woodland");
            T.Eq(0, MarteloscopeRules.Assess(new[] { new MarteloscopeAreaInput("RK", 0.08f, Array.Empty<AnnualTree>(), [], []) })
                .HabitatCandidates.Count, "empty rack");
        });

        T.Add("Habitat bar: deterministic and independent of tree and rack order", () =>
        {
            var random = new Random(20261223);
            void Check(IReadOnlyList<MarteloscopeAreaInput> inputs, string what)
            {
                string expected = string.Join(",", MarteloscopeRules.Assess(inputs).HabitatCandidates.Select(r => r.TreeId));
                T.True(expected.Length > 0, what + ": some candidates");
                for (int round = 0; round < 5; round++)
                {
                    var shuffled = inputs.Select(area => area with { Trees = area.Trees.OrderBy(_ => random.Next()).ToArray() })
                        .OrderBy(_ => random.Next()).ToArray();
                    T.Eq(expected, string.Join(",", MarteloscopeRules.Assess(shuffled).HabitatCandidates.Select(r => r.TreeId)),
                        what + " shuffle " + round);
                }
            }
            foreach (var (name, year, view, _) in BuiltIn.Value.Where(w => w.Year == 0 && w.Name is "S1-starter" or "FM-wet-valley-birch-alder" or "MA-1"))
                Check(MultiAreaContinuation.MarteloscopeInputsOf(view), name);
            var (trees, forms, _) = ClumpRack();
            Check(new[] { new MarteloscopeAreaInput("RK", 0.08f, trees, [], [], null, forms) }, "clump rack");
        });

        T.Add("Habitat bar: Scenario 1 starts with R1-122 in Rack 1 and R2-13 in Rack 2 among 1-3 candidates each", () =>
        {
            var (_, _, view, m) = BuiltIn.Value.Single(w => w.Name == "S1-starter" && w.Year == 0);
            var byRack = view.Areas.Select(a => m.Trees.Where(r => r.AreaId == a.AreaId && r.IsHabitatCandidate)
                .Select(r => Label(view, r.TreeId)).ToArray()).ToArray();
            T.Eq(2, byRack.Length, "two racks");
            T.True(byRack.All(r => r.Length is >= 1 and <= MaxPerRack), "1 to 3 per rack: " + string.Join(" | ", byRack.Select(r => string.Join(",", r))));
            T.True(byRack[0].Contains("R1-122"), "Rack 1 teaches R1-122: " + string.Join(",", byRack[0]));
            T.True(byRack[1].Contains("R2-13"), "Rack 2 teaches R2-13: " + string.Join(",", byRack[1]));
            var r1 = m.Trees.Single(r => Label(view, r.TreeId) == "R1-122");
            var r2 = m.Trees.Single(r => Label(view, r.TreeId) == "R2-13");
            T.True(r1.DefectNote == DefectNotes.CoarseBranching && r2.DefectNote == DefectNotes.ForkedStem, "heavy side branches and a fork");
            T.True(!r1.IsCropCandidate && !r2.IsCropCandidate, "neither is a Crop candidate");
        });

        T.Add("Habitat bar: Scenario 1 tutorial path, R1-122 stays a candidate when marked and Extend Treatment proposes R2-13", () =>
        {
            var session = HabitatCandidateBarReport.Woodlands().Single(w => w.Name == "S1-starter").Create();
            var view = session.ReadView();
            string Id(string label) => view.Areas.SelectMany(a => a.Trees).Single(t => Label(view, t.TreeId) == label).TreeId;
            string crop = Id("R1-99"), rival = Id("R1-93"), habitat = Id("R1-122"), fork = Id("R2-13");
            view = session.MarkCrop(Fence(view), "MA-A", crop).View;
            view = session.AddPending(Fence(view), "MA-A", rival, "Release").View;
            T.True(session.ReadMarteloscope().Find(habitat)!.IsHabitatCandidate, "R1-122 after the Crop mark and release");
            view = session.MarkHabitat(Fence(view), "MA-A", habitat).View;
            var m = session.ReadMarteloscope();
            T.True(m.Find(habitat) is { IsHabitatTree: true, IsHabitatCandidate: true }, "R1-122 designated");
            T.True(m.Find(fork)!.IsHabitatCandidate, "R2-13 still offered");
            CheckShortlist(view, m, "tutorial");
            var target = ExtrapolationEngine.Build(ExtrapolationSessionAdapter.FromSession(session, "MA-A", new[] { "MA-B" }))
                .Targets.Single();
            T.Eq("R2-13", Label(view, target.Proposal!.HabitatTrees.Single().TreeId), "Extend Treatment proposes R2-13");
            T.Eq(0, target.Proposal.Summary.HabitatShortfall, "no Habitat shortfall");
        });

        T.Add("Habitat bar: reading candidates is advice only (no plan revision, marks, events or tree change)", () =>
        {
            var session = HabitatCandidateBarReport.Woodlands().Single(w => w.Name == "S1-starter").Create();
            var before = session.ReadView();
            for (int i = 0; i < 3; i++)
            {
                session.ReadMarteloscope();
                session.GetHabitatTreeCandidates();
            }
            var after = session.ReadView();
            T.Eq(before.PlanStateRevision, after.PlanStateRevision, "plan revision");
            T.Eq(before.Events.Count, after.Events.Count, "events");
            T.True(before.Areas.Zip(after.Areas).All(p => p.First.Trees.SequenceEqual(p.Second.Trees) &&
                p.First.HabitatTreeIds.SequenceEqual(p.Second.HabitatTreeIds) && p.First.CropTreeIds.SequenceEqual(p.Second.CropTreeIds)),
                "trees and marks");
        });
    }
}
