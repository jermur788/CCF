using SitkaP1.Core;
using SitkaP1.Core.SpeciesWave2;
using SitkaP1.Core.SpeciesWave2.BirchAlder;
using SitkaP1.Core.SpeciesWave2.ScotsPine;
using static SitkaP1.Core.Tests.Phase2Support;
using static SitkaP1.Core.Tests.Stage5Support;

namespace SitkaP1.Core.Tests;

/// <summary>
/// The Common alder bare-ground gate: a spot-cleared circle counts for every ground cell it shares area with, not only for a
/// cell whose exact centre it covers. Every other gate, Downy birch and the random keys stay as they were.
/// </summary>
internal static class AlderSpotClearCellTests
{
    private const string Birch = BirchAlderLive.BirchSpeciesId;
    private const string Alder = BirchAlderLive.AlderSpeciesId;

    // Above the 0.10 "effectively bare" limit and below both species' undergrowth limits, so only a patch can open alder.
    private const float LightCover = 0.20f;

    internal static void Register()
    {
        T.Add("ASC-01 overlap rule: the circle must share area with the square cell; touching an edge or corner is not enough", () =>
        {
            // Cell (2, 2) of the 2.5 m grid is the square from (5, 5) to (7.5, 7.5). All these numbers are exact in binary.
            bool Overlaps(float x, float z, float radius) => BirchAlderLive.PatchOverlapsCell(Patch(x, z, radius), 2, 2, 2.5);
            T.True(Overlaps(6.25f, 6.25f, 0.5f), "over the cell centre");
            T.True(Overlaps(5.5f, 5.5f, 0.25f), "wholly inside the cell but away from its centre");
            T.True(Overlaps(5f, 6f, 0.5f), "patch centre on the edge");
            T.True(Overlaps(4.75f, 6f, 0.5f) && Overlaps(7.75f, 6f, 0.5f) && Overlaps(6f, 4.75f, 0.5f) && Overlaps(6f, 7.75f, 0.5f),
                "reaching in across each of the four edges");
            T.True(!Overlaps(4.5f, 6f, 0.5f) && !Overlaps(8f, 6f, 0.5f) && !Overlaps(6f, 4.5f, 0.5f) && !Overlaps(6f, 8f, 0.5f),
                "touching each of the four edges at one point");
            // A 3-4-5 triangle puts the corner (5, 5) exactly 0.625 m from this patch centre.
            T.True(!Overlaps(4.625f, 4.5f, 0.625f), "touching the corner at one point");
            T.True(Overlaps(4.625f, 4.5f, 0.75f), "reaching in across the corner");
            T.True(!Overlaps(4.625f, 4.5f, 0.5625f), "the circle's bounding box reaches the cell but the circle does not");
            T.True(!Overlaps(1f, 1f, 0.5f), "far away");
        });

        T.Add("ASC-02 annual step: an off-centre spot-cleared patch lets natural Common alder in, at the cell centre", () =>
        {
            var ground = Ground();
            var patch = Patch(8.1f, 5.6f);
            T.True(!patch.Contains(8.75f, 6.25f), "the patch misses the centre of cell (3, 2)");
            T.Eq(0, Step(ground).Account.AlderEligibleCells, "no patch: no alder cell");
            T.Eq(1, Step(ground, patch).Account.AlderEligibleCells, "the patch opens the one cell it lies in");

            var recruit = Step(Ground(simulationSeed: SeedWithRoll(3, 2, wins: true)), patch).NextState.Recruits.Single();
            T.Eq(("AR0001", Alder, "MA-A"), (recruit.RecruitId, recruit.SpeciesId, recruit.AreaId), "one natural alder");
            T.Eq((8.75f, 6.25f), (recruit.XM, recruit.ZM), "the recruit still stands at the cell centre");

            var chance = Step(Ground(simulationSeed: SeedWithRoll(3, 2, wins: false)), patch);
            T.Eq((1, 0), (chance.Account.AlderEligibleCells, chance.Account.AlderRecruited), "a losing roll still means no recruit");
        });

        T.Add("ASC-03 annual step: a patch that only touches a cell, or lies in another cell, does not open it", () =>
        {
            var ground = Ground();
            // A patch in cell (2, 2) whose rim touches the edge x = 7.5 of cell (3, 2) at exactly one point.
            T.Eq(1, Step(ground, Patch(7f, 6.25f, 0.5f)).Account.AlderEligibleCells, "tangent: only its own cell opens");
            T.Eq(2, Step(ground, Patch(7.125f, 6.25f, 0.5f)).Account.AlderEligibleCells, "a little further: both cells open");
            T.Eq(0, Step(ground, Patch(1.25f, 1.25f)).Account.AlderEligibleCells, "a patch inside the occupied seed-tree cell opens nothing");
        });

        T.Add("ASC-04 annual step: a centre-covering patch still works, and one game-sized patch opens one to four cells", () =>
        {
            var ground = Ground();
            T.Eq(1, Step(ground, Patch(8.75f, 6.25f)).Account.AlderEligibleCells, "over the centre: one cell, as before");
            T.Eq(2, Step(ground, Patch(7.5f, 6.25f)).Account.AlderEligibleCells, "on a shared edge: two cells");
            T.Eq(4, Step(ground, Patch(7.5f, 5f)).Account.AlderEligibleCells, "on a shared corner: four cells");
            T.Eq(1, Step(Ground(gridCellM: 5.0), Patch(6f, 6f)).Account.AlderEligibleCells, "5 m grid: the cell size comes from the options");
        });

        T.Add("ASC-05 annual step: lane lines do not cut a patch, and a cell partly outside the woodland uses its whole square", () =>
        {
            // The line between the lanes is x = 11, inside the cells from x = 10 to 12.5, whose centres lie in lane MA-B.
            var ground = Ground();
            var acrossLine = Patch(10.8f, 6.25f);
            T.True(acrossLine.Contains(11.25f, 6.25f), "this MA-A patch covers the centre of an MA-B cell");
            T.Eq(1, Step(ground, acrossLine).Account.AlderEligibleCells, "so it opened that cell before, and still does");
            T.Eq(1, Step(ground, Patch(10.6f, 5.7f)).Account.AlderEligibleCells, "an off-centre MA-A patch opens the MA-B cell too");
            // The outer edge is x = 22; the last cells run from x = 20 to 22.5 with their centres inside.
            T.Eq(1, Step(ground, Patch(21.9f, 5.7f, areaId: "MA-B")).Account.AlderEligibleCells, "an edge cell with its centre inside can open");
        });

        T.Add("ASC-06 birch: identical with no patch, an off-centre patch in every cell and a centred patch in every cell", () =>
        {
            var ground = Ground();
            ulong seed = WoodlandSeed(birchGood: true, alderGood: true);
            var cells = ground.Stage5.Areas.SelectMany(area => area.Cells).ToArray();
            var none = Step(ground, seed);
            var offCentre = Step(ground, seed, cells.Select(c => Patch(c.CentreXM - 0.6f, c.CentreZM - 0.6f)).ToArray());
            var centred = Step(ground, seed, cells.Select(c => Patch(c.CentreXM, c.CentreZM)).ToArray());
            static string BirchOnly(BirchAlderAnnualResult r) => string.Join("|",
                r.NextState.Recruits.Where(x => x.SpeciesId == Birch).Select(x => x.ToString())) +
                FormattableString.Invariant($"#{r.Account.BirchEligibleCells},{r.Account.BirchRecruited},{r.Account.BirchMatureSeedTrees}");
            T.True(none.Account.BirchRecruited > 0, "birch recruits in this fixture");
            T.True(none.Account.AlderEligibleCells == 0 && offCentre.Account.AlderEligibleCells > 0, "only alder reacts to the patches");
            // The old rule read an off-centre patch as no patch, so "none" is also the old result for the off-centre case.
            T.Eq(BirchOnly(none), BirchOnly(offCentre), "birch with off-centre patches");
            T.Eq(BirchOnly(none), BirchOnly(centred), "birch with centred patches");
        });

        T.Add("ASC-07 other gates: undergrowth, light, moisture, seed tree, seed year and a free cell still refuse alder", () =>
        {
            var patch = Patch(8.1f, 5.6f);
            void Refused(int expectedOpen, BirchAlderAnnualResult result, string what) =>
                T.Eq(expectedOpen, result.Account.AlderEligibleCells, what);
            Refused(1, Step(Ground(cover: 0.39f), patch), "undergrowth just below 0.40 passes");
            Refused(0, Step(Ground(cover: 0.41f), patch), "undergrowth above 0.40");
            Refused(0, Step(Ground(light: 0.54f), patch), "too dark");
            Refused(0, Step(Ground(moisture: SiteMoistureClass.DryFreeDraining), patch), "too dry");
            Refused(0, Step(Ground(alderSeedTree: false), patch), "no alder seed tree");
            Refused(0, Step(Ground(), WoodlandSeed(birchGood: false, alderGood: false), patch), "a poor seed year");
            var ground = Ground();
            var sapling = new PlantedJuvenile("PJ0001", "MA-A", Birch, 9.5f, 7f, 0, 3f, 0.6f, true, null, -1, null, false, 0f, 0f, -1);
            Refused(0, Step(ground with { Phase2 = ground.Phase2 with { Juveniles = new[] { sapling } } }, patch), "an occupied cell");
        });

        T.Add("ASC-08 regrown patch: age and regrowth of a patch are still not checked, off-centre or centred", () =>
        {
            foreach (var patch in new[] { Patch(8.1f, 5.6f), Patch(8.75f, 6.25f) })
                T.Eq(1, Step(Ground(), patch with { Bramble = 0.7f, Bracken = 0.7f, CreatedYear = -20 }).Account.AlderEligibleCells,
                    "an old overgrown patch still counts, as before");
        });

        T.Add("ASC-09 Advance: off-centre spot-clears ordered in a real session bring in natural Common alder; without them none come", () =>
        {
            const int simulationSeed = 901;
            const SiteMoistureClass moisture = SiteMoistureClass.FreshMoistMineral;
            ulong woodlandSeed = WoodlandSeed(birchGood: false, alderGood: true);
            var squares = TwoSquares("mad-asc-advance", new[] { (600, 600, 35, 70, 3500) }, new[] { (39_000, 19_000, 10, 70, 3500) });
            var rack = squares.Areas[0] with { SimulationSeed = simulationSeed };
            var experiment = squares with { GeneratorSeed = (long)woodlandSeed, Areas = new[] { rack, squares.Areas[1] } };

            MultiAreaRoot RunYear(bool spotClear)
            {
                var session = new MultiAreaContinuation(experiment, MultiAreaModelSelection.Phase2,
                    genesisRecipe: ForestMakerPresets.PureSitka064,
                    birchAlder: new BirchAlderGenesis(Array.Empty<string>(), new[] { rack.Trees[0].TreeId }),
                    siteMoisture: SiteMoistureSetting.Whole(moisture));
                if (spotClear)
                {
                    foreach (var cell in Root(session).Stage5!.Areas[0].Cells.Where(c => c.CentreXM >= 5 && c.CentreZM >= 5))
                        session.AddSpotClear(Fence(session.ReadView()), rack.AreaId, cell.CentreXM - 0.6f, cell.CentreZM - 0.6f);
                    ApproveAndExecute(session);
                }
                T.Eq(1, Stage5Support.Advance(session).YearAfter, "the year is committed");
                return Root(session);
            }

            var cleared = RunYear(spotClear: true);
            var recruits = cleared.BirchAlder!.Recruits;
            T.Eq(0, RunYear(spotClear: false).BirchAlder!.Recruits.Count, "without a spot-clear no alder comes in");
            T.True(recruits.Count > 0 && recruits.All(r => r.SpeciesId == Alder), "natural alder comes in");
            T.True(recruits.All(r => !cleared.Phase2!.Patches.Any(p => p.Contains(r.XM, r.ZM))), "no patch covers any recruit's cell centre");
        });
    }

    // ---------------------------------------------------------------- helpers

    private sealed record GroundFixture(Stage5AreaInput[] Inputs, MultiAreaStage5State Stage5, MultiAreaPhase2State Phase2,
        SiteMoistureField Field);

    /// <summary>
    /// Two lanes meeting at x = 11 on a 22 x 10 m site, with one mature birch and one mature alder sharing the corner cell (0, 0).
    /// Every cell gets the same light and undergrowth.
    /// </summary>
    private static GroundFixture Ground(float cover = LightCover, float light = 1f, double gridCellM = 2.5, int simulationSeed = 901,
        SiteMoistureClass moisture = SiteMoistureClass.FreshMoistMineral, bool alderSeedTree = true)
    {
        static MultiAreaVertex[] Lane(double minX, double maxX) => new MultiAreaVertex[] { new(minX, 0), new(maxX, 0), new(maxX, 10), new(minX, 10) };
        var trees = new[]
        {
            new AnnualTree("MA-A-P01", 0.6f, 0.6f, 35, 25f, 15f, 2f),
            new AnnualTree("MA-A-P02", 0.7f, 0.6f, 35, 25f, 15f, 2f),
        };
        var inputs = new[]
        {
            new Stage5AreaInput("MA-A", simulationSeed, Lane(0, 11), 0.011f, trees),
            new Stage5AreaInput("MA-B", 902, Lane(11, 22), 0.011f, Array.Empty<AnnualTree>()),
        };
        var species = new Dictionary<string, string>(StringComparer.Ordinal)
            { ["MA-A-P01"] = Birch, ["MA-A-P02"] = alderSeedTree ? Alder : Birch };
        var (s5, s2) = EmptyStates(inputs, Stage5Options.Default with { GridCellM = gridCellM }, species);
        s5 = s5 with
        {
            Areas = s5.Areas.Select(area => area with
            {
                Cells = area.Cells.Select(cell => cell with { Light = light, Bramble = cover, Bracken = cover }).ToArray(),
            }).ToArray(),
        };
        return new GroundFixture(inputs, s5, s2,
            new SiteMoistureField(SiteMoistureSetting.Whole(moisture), new StandBounds(0, 0, 22, 10)));
    }

    /// <summary>A freshly cleared patch; without a radius it has the size a SpotClear order makes (about 1 m²).</summary>
    private static SpotPatch Patch(float x, float z, float? radius = null, string areaId = "MA-A") =>
        new("SP0001", areaId, x, z, radius ?? Phase2Constants.SpotClearRadiusM, 1, 1, 0f, 0f);

    /// <summary>One regeneration year in a good alder and poor birch seed year.</summary>
    private static BirchAlderAnnualResult Step(GroundFixture ground, params SpotPatch[] patches) =>
        Step(ground, WoodlandSeed(birchGood: false, alderGood: true), patches);

    private static BirchAlderAnnualResult Step(GroundFixture ground, ulong woodlandSeed, params SpotPatch[] patches) =>
        BirchAlderAnnual.Step(MultiAreaBirchAlderState.Create(), ground.Phase2 with { Patches = patches }, ground.Stage5, ground.Inputs,
            ground.Field, woodlandSeed, 1, new BirchAlderAdultTally(), new BirchAlderAdultTally());

    /// <summary>The first woodland seed whose year 0 is a good or poor seed year for each species as asked.</summary>
    private static ulong WoodlandSeed(bool birchGood, bool alderGood) => Enumerable.Range(1, 10_000).Select(n => (ulong)n).First(n =>
        BirchAlderEngine.IsGoodSeedYear(Birch, n, 0) == birchGood && BirchAlderEngine.IsGoodSeedYear(Alder, n, 0) == alderGood);

    /// <summary>The first lane seed whose unchanged recruitment roll wins (or loses) for alder in one MA-A cell in year 1.</summary>
    private static int SeedWithRoll(int column, int row, bool wins)
    {
        double chance = BirchAlderLive.BaseRecruitProbability *
            SpeciesMoistureTable.Response(Alder, SiteMoistureClass.FreshMoistMineral).EstablishmentMultiplier;
        string key = FormattableString.Invariant($"{RngSalts.BirchAlderRecruitment}{Alder}-MA-A-{column}-{row}");
        return Enumerable.Range(1, 10_000).First(seed => Phase2Random.Roll(key, 1, seed) < chance == wins);
    }
}
