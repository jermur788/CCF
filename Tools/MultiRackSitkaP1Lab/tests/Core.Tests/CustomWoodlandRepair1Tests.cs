using System.Reflection;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;
using SitkaP1.Core.SpeciesWave2;
using Cwb = SitkaP1.Core.CustomWoodlandBuilder.CustomWoodlandBuilder;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Custom woodland builder Part 2, Repair Cycle 1. Two independent-review blockers: (1) the custom recipe's deer browsing
/// preset must be the live Stage 5 background browse pressure, while every legacy stand keeps 0.2; (2) the simple-polygon
/// containment used by clipped custom lanes must not change the strict half-plane answer for any legacy convex polygon.
/// </summary>
internal static class CustomWoodlandRepair1Tests
{
    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    private static readonly MethodInfo CanopyStrictlyInside = typeof(CanopyLightEvaluator)
        .GetMethod("StrictlyInside", BindingFlags.Static | BindingFlags.NonPublic)!;

    internal static void Register()
    {
        T.Add("CWB-R1-01: a Heavy custom woodland runs live at 0.4 at creation and after a year; presets map 0.0/0.1/0.2/0.4", HeavyDeerIsLive);
        T.Add("CWB-R1-02: every legacy (non-custom) woodland keeps background browse pressure exactly 0.2", LegacyBrowsePressureUnchanged);
        T.Add("CWB-R1-03: a legacy rectangle keeps the base strict half-plane rule just inside its edge; a custom concave lane uses exact containment", LegacyBoundaryRegression);
    }

    private static MultiAreaRoot Root(MultiAreaContinuation session) => (MultiAreaRoot)RootField.GetValue(session)!;

    private static float LivePressure(MultiAreaContinuation session) => Root(session).Stage5!.Options.BackgroundBrowsePressure;

    private static IReadOnlyList<SpeciesMixEntry> Mix() => Array.AsReadOnly(new[]
    {
        new SpeciesMixEntry(SpeciesMoistureTable.SitkaSpruce, 40.0),
        new SpeciesMixEntry(SpeciesMoistureTable.SessileOak, 20.0),
        new SpeciesMixEntry(SpeciesMoistureTable.EuropeanBeech, 10.0),
        new SpeciesMixEntry(SpeciesMoistureTable.ScotsPine, 10.0),
        new SpeciesMixEntry(SpeciesMoistureTable.DownyBirch, 10.0),
        new SpeciesMixEntry(SpeciesMoistureTable.CommonAlder, 10.0),
    });

    internal static ForestMakerRecipe CustomRecipe(DeerBrowsePreset deer)
    {
        var custom = new CustomWoodlandRecipe(
            WoodlandShapeSpec.LShape(100.0, 100.0, armWidthM: 40.0, armDepthM: 30.0), 5,
            MoisturePatternSpec.WetHollowBogPocket(10.0), Array.Empty<MoisturePaintOverride>(),
            deer, Mix(), 25, 1200, 8, 20261130UL);
        CustomWoodlandBuild build = Cwb.Build(custom);
        return new ForestMakerRecipe(
            ForestMakerBounds.GeneratorId, ForestMakerBounds.GeneratorVersion, PresetId: null,
            WidthM: (int)Math.Ceiling(build.Boundary.WidthM), LengthM: (int)Math.Ceiling(build.Boundary.LengthM),
            LaneCount: custom.LaneCount, StartAgeYears: custom.StartAgeYears, StemsPerHa: custom.StockingStemsPerHectare,
            Seed: unchecked((int)custom.Seed), SpeciesMix: ForestMakerSpeciesMix.CustomWoodland, OakPercent: 0, BeechPercent: 0)
        {
            CustomWoodland = custom,
        };
    }

    private static void HeavyDeerIsLive()
    {
        var expected = new (DeerBrowsePreset Preset, uint Bits)[]
        {
            (DeerBrowsePreset.None, F32.Bits(0.0f)),
            (DeerBrowsePreset.Low, F32.Bits(0.1f)),
            (DeerBrowsePreset.Standard, F32.Bits(0.2f)),
            (DeerBrowsePreset.Heavy, F32.Bits(0.4f)),
        };
        foreach (var (preset, bits) in expected)
        {
            ForestMakerRecipe recipe = CustomRecipe(preset);
            T.Eq(bits, F32.Bits(ForestMakerGenerator.Stage5For(recipe, null)!.BackgroundBrowsePressure),
                preset + " resolves to its preset pressure");
            var (_, session) = ForestMakerGenerator.CreateSession(recipe);
            T.Eq(bits, F32.Bits(LivePressure(session)), preset + " custom woodland runs live at its preset pressure");
        }
        T.Eq(0x3ecccccdu, F32.Bits(0.4f), "Heavy is float32 0.4 (3ecccccd), not the 0.2 default (3e4ccccd)");

        var (_, heavy) = ForestMakerGenerator.CreateSession(CustomRecipe(DeerBrowsePreset.Heavy));
        T.Eq(0x3ecccccdu, F32.Bits(LivePressure(heavy)), "Heavy is live at creation");
        var v0 = heavy.ReadView();
        heavy.Advance(new MultiAreaFence(v0.SessionId, v0.Source, v0.PlanStateRevision), consentToCancelWork: false);
        T.Eq(1, heavy.ReadView().Source.EcologicalYear, "the Heavy woodland advanced one year");
        T.Eq(0x3ecccccdu, F32.Bits(LivePressure(heavy)), "Heavy is still live after the annual step");

        // An explicit caller option cannot override the custom recipe's authoritative preset; its other fields survive.
        var explicitOptions = new Stage5Options { BackgroundBrowsePressure = 0.2f, MastSeed = 77 };
        Stage5Options resolved = ForestMakerGenerator.Stage5For(CustomRecipe(DeerBrowsePreset.Heavy), explicitOptions)!;
        T.Eq(0x3ecccccdu, F32.Bits(resolved.BackgroundBrowsePressure), "the custom preset wins over a passed pressure");
        T.Eq(77, resolved.MastSeed, "the passed mast seed is kept");
    }

    private static void LegacyBrowsePressureUnchanged()
    {
        uint standard = F32.Bits(Stage5Constants.DefaultBrowsePressure);
        T.Eq(0x3e4ccccdu, standard, "the legacy default is float32 0.2");
        foreach (ForestMakerRecipe preset in new[] { ForestMakerPresets.SitkaEdgeBroadleaves064, ForestMakerPresets.PureSitka064 })
        {
            T.True(ForestMakerGenerator.Stage5For(preset, null) is null, "a legacy recipe passes the default (null) through unchanged");
            var (_, session) = ForestMakerGenerator.CreateSession(preset);
            T.Eq(standard, F32.Bits(LivePressure(session)), "a legacy Forest Maker preset runs at exactly 0.2");
        }
        var custom = new Stage5Options { BackgroundBrowsePressure = 0.3f };
        T.True(ReferenceEquals(custom, ForestMakerGenerator.Stage5For(ForestMakerPresets.PureSitka064, custom)),
            "a legacy recipe returns the caller's own options object untouched");
    }

    private static bool CanopyInside(IReadOnlyList<CanopyVertex> polygon, double x, double z) =>
        (bool)CanopyStrictlyInside.Invoke(null, new object[] { polygon, x, z })!;

    private static void LegacyBoundaryRegression()
    {
        // The review probe: a 30 m counter-clockwise rectangle and a point 1e-12 m inside its west edge. Base 523e2e59
        // (strict half-plane) accepts it; the generalised simple-polygon test had refused it.
        var rectM = new[] { new MultiAreaVertex(0, 0), new MultiAreaVertex(30, 0), new MultiAreaVertex(30, 30), new MultiAreaVertex(0, 30) };
        var rectC = rectM.Select(v => new CanopyVertex(v.XM, v.ZM)).ToArray();
        T.True(Stage5Promotion.StrictlyInside(Array.AsReadOnly(rectM), 1e-12, 10.0), "Stage 5: legacy point just inside is accepted (base rule)");
        T.True(CanopyInside(Array.AsReadOnly(rectC), 1e-12, 10.0), "canopy: legacy point just inside is accepted (base rule)");
        T.True(!Stage5Promotion.StrictlyInside(Array.AsReadOnly(rectM), 0.0, 10.0), "Stage 5: a point exactly on the edge is outside");
        T.True(!CanopyInside(Array.AsReadOnly(rectC), 0.0, 10.0), "canopy: a point exactly on the edge is outside");
        T.True(Stage5Promotion.StrictlyInside(Array.AsReadOnly(rectM), 15.0, 15.0), "Stage 5: an ordinary interior point is inside");
        T.True(!Stage5Promotion.StrictlyInside(Array.AsReadOnly(rectM), -1e-12, 10.0), "Stage 5: a point just outside is outside");

        // A legacy caller still gets the strictly convex validation: a concave plain polygon is refused by the evaluator.
        var concave = new[]
        {
            new CanopyVertex(0, 0), new CanopyVertex(30, 0), new CanopyVertex(30, 10), new CanopyVertex(10, 10),
            new CanopyVertex(10, 30), new CanopyVertex(0, 30),
        };
        var legacyArea = new CanopyArea("MA-A", Array.AsReadOnly(concave), 0.05f, Array.Empty<AnnualTree>());
        T.Refuses("PolygonInvalid", () => CanopyLightEvaluator.Evaluate(new[] { legacyArea }));

        // The same concave L marked as a custom lane is accepted and uses exact simple-polygon containment.
        var laneC = SimpleLanePolygon.Wrap(concave, simple: true);
        var laneM = SimpleLanePolygon.Wrap(concave.Select(v => new MultiAreaVertex(v.XM, v.ZM)).ToArray(), simple: true);
        CanopyLightEvaluator.Evaluate(new[] { new CanopyArea("MA-A", laneC, 0.05f, Array.Empty<AnnualTree>()) });
        T.True(Stage5Promotion.StrictlyInside(laneM, 5.0, 25.0) && CanopyInside(laneC, 5.0, 25.0), "custom L: a point in the arm is inside");
        T.True(!Stage5Promotion.StrictlyInside(laneM, 20.0, 20.0) && !CanopyInside(laneC, 20.0, 20.0), "custom L: a point in the notch is outside");
        T.True(!Stage5Promotion.StrictlyInside(laneM, 10.0, 20.0) && !CanopyInside(laneC, 10.0, 20.0), "custom L: a point on the inner edge is outside");

        // The custom capability really reaches a live custom woodland's lane polygons, and never a legacy preset's.
        var (_, custom) = ForestMakerGenerator.CreateSession(CustomRecipe(DeerBrowsePreset.Standard));
        T.True(custom.ReadView().Areas.All(area => SimpleLanePolygon.IsSimple(area.Polygon)), "custom lanes carry the simple-lane capability");
        var (_, legacy) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064);
        T.True(legacy.ReadView().Areas.All(area => !SimpleLanePolygon.IsSimple(area.Polygon)), "legacy lanes keep the strict convex rules");
    }
}
