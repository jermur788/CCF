using System.Collections;
using System.Reflection;
using SitkaP1.Core;
using SitkaP1.Core.CustomWoodlandBuilder;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Custom woodland builder Part 2, Repair Cycle 2, finding B. A custom lane's simple-lane marker is checked against the
/// stand origin at the boundaries that know it (the woodland session and the Stage 5 inputs it builds). A custom lane
/// that has lost its marker is refused with PolygonInvalid. It never falls back to the legacy rectangular path. A legacy
/// stand always takes the exact base half-plane path, whatever its polygon carries.
/// </summary>
internal static class CustomWoodlandRepair2Tests
{
    private static readonly MethodInfo CanopyStrictlyInside = typeof(CanopyLightEvaluator)
        .GetMethod("StrictlyInside", BindingFlags.Static | BindingFlags.NonPublic)!;

    internal static void Register()
    {
        T.Add("CWB-R2-01: an unmarked convex custom lane is refused (PolygonInvalid), never accepted through the legacy path", UnmarkedConvexCustomLaneRefused);
        T.Add("CWB-R2-02: an unmarked concave L custom lane is refused (PolygonInvalid), never misclassified by the legacy rule", UnmarkedConcaveCustomLaneRefused);
        T.Add("CWB-R2-03: a legacy origin always takes the exact base half-plane path, even if a polygon carries the marker", LegacyOriginIgnoresMarker);
        T.Add("CWB-R2-04: a live custom woodland whose lane markers are stripped refuses canopy light and the annual step", LiveCustomSessionRefusesStrippedMarker);
    }

    private static readonly CanopyVertex[] Rectangle =
        { new(0, 0), new(30, 0), new(30, 30), new(0, 30) };

    private static readonly CanopyVertex[] LShape =
    {
        new(0, 0), new(30, 0), new(30, 10), new(10, 10), new(10, 30), new(0, 30),
    };

    private static IReadOnlyList<MultiAreaVertex> Metres(IEnumerable<CanopyVertex> ring, bool marked) =>
        SimpleLanePolygon.Wrap(ring.Select(v => new MultiAreaVertex(v.XM, v.ZM)).ToArray(), marked);

    private static CanopyArea Area(IEnumerable<CanopyVertex> ring, bool marked, bool? customLane) =>
        new("MA-A", SimpleLanePolygon.Wrap(ring.ToArray(), marked), 0.09f, Array.Empty<AnnualTree>()) { CustomLane = customLane };

    private static void UnmarkedConvexCustomLaneRefused()
    {
        // Without an origin, the plain rectangle is a legacy polygon and is accepted (unchanged base behaviour).
        CanopyLightEvaluator.Evaluate(new[] { Area(Rectangle, marked: false, customLane: null) });

        // Known custom origin, marker lost: both canopy entry points refuse instead of using the legacy half-plane path.
        T.Refuses("PolygonInvalid", () => CanopyLightEvaluator.Evaluate(new[] { Area(Rectangle, marked: false, customLane: true) }));
        T.Refuses("PolygonInvalid", () => CanopyLightEvaluator.LightFields(new[] { Area(Rectangle, marked: false, customLane: true) }, 2.5));

        // Stage 5 containment, promotion placement and the planting batch path refuse the same way.
        var plain = Metres(Rectangle, marked: false);
        T.Refuses("PolygonInvalid", () => Stage5Promotion.StrictlyInside(plain, 15.0, 15.0, customLane: true, areaId: "MA-A"));
        T.Refuses("PolygonInvalid", () => Stage5Promotion.Place(plain, 15f, 15f, 2.5, "MA-A", 6, 6, 1, 7, customLane: true));

        // With the marker present the same convex custom lane is evaluated with exact custom containment.
        CanopyLightEvaluator.Evaluate(new[] { Area(Rectangle, marked: true, customLane: true) });
        T.True(Stage5Promotion.StrictlyInside(Metres(Rectangle, marked: true), 15.0, 15.0, customLane: true, areaId: "MA-A"),
            "a marked convex custom lane contains its centre");
    }

    private static void UnmarkedConcaveCustomLaneRefused()
    {
        var plain = Metres(LShape, marked: false);
        // The review probe: the bare predicate reads an unmarked L as legacy and reports a valid arm point outside.
        T.True(!Stage5Promotion.StrictlyInside(plain, 5.0, 25.0), "documented: the origin-blind predicate misreads the L arm");

        // With the custom origin known, the same lane is refused, never misclassified.
        T.Refuses("PolygonInvalid", () => Stage5Promotion.StrictlyInside(plain, 5.0, 25.0, customLane: true, areaId: "MA-A"));
        T.Refuses("PolygonInvalid", () => Stage5Promotion.StrictlyInside(plain, 20.0, 20.0, customLane: true, areaId: "MA-A"));
        T.Refuses("PolygonInvalid", () => Stage5Promotion.Place(plain, 5f, 25f, 2.5, "MA-A", 2, 10, 1, 7, customLane: true));
        T.Refuses("PolygonInvalid", () => CanopyLightEvaluator.Evaluate(new[] { Area(LShape, marked: false, customLane: true) }));
        T.Refuses("PolygonInvalid", () => CanopyLightEvaluator.LightFields(new[] { Area(LShape, marked: false, customLane: true) }, 2.5));

        // The marked L keeps exact custom containment: arm inside, notch and inner edge outside.
        var marked = Metres(LShape, marked: true);
        T.True(Stage5Promotion.StrictlyInside(marked, 5.0, 25.0, customLane: true, areaId: "MA-A"), "marked L: arm point inside");
        T.True(!Stage5Promotion.StrictlyInside(marked, 20.0, 20.0, customLane: true, areaId: "MA-A"), "marked L: notch outside");
        T.True(!Stage5Promotion.StrictlyInside(marked, 10.0, 20.0, customLane: true, areaId: "MA-A"), "marked L: inner edge outside");
        CanopyLightEvaluator.Evaluate(new[] { Area(LShape, marked: true, customLane: true) });
    }

    private static void LegacyOriginIgnoresMarker()
    {
        // Base 523e2e59 probe: (1e-12 m, 10 m) inside a 30 m counter-clockwise rectangle is accepted on the legacy path.
        foreach (bool marked in new[] { false, true })
        {
            var rect = Metres(Rectangle, marked);
            T.True(Stage5Promotion.StrictlyInside(rect, 1e-12, 10.0, customLane: false, areaId: "MA-A"),
                "legacy origin accepts the point just inside the west edge (marked=" + marked + ")");
            T.True(!Stage5Promotion.StrictlyInside(rect, 0.0, 10.0, customLane: false, areaId: "MA-A"), "legacy edge point is outside");
            T.True(!Stage5Promotion.StrictlyInside(rect, -1e-12, 10.0, customLane: false, areaId: "MA-A"), "legacy point just outside");
            var plainCanopy = Array.AsReadOnly(Rectangle.ToArray());
            T.True((bool)CanopyStrictlyInside.Invoke(null, new object[] { plainCanopy, 1e-12, 10.0 })!,
                "canopy legacy half-plane accepts the point just inside");
        }

        // A legacy origin always uses the strictly convex validation: a marked concave L is still refused there.
        T.Refuses("PolygonInvalid", () => CanopyLightEvaluator.Evaluate(new[] { Area(LShape, marked: true, customLane: false) }));
        CanopyLightEvaluator.Evaluate(new[] { Area(Rectangle, marked: true, customLane: false) });
    }

    private static void LiveCustomSessionRefusesStrippedMarker()
    {
        FieldInfo customLanesField = typeof(MultiAreaContinuation).GetField("customLanes", BindingFlags.Instance | BindingFlags.NonPublic)!;
        FieldInfo areasField = typeof(MultiAreaContinuation).GetField("areas", BindingFlags.Instance | BindingFlags.NonPublic)!;

        var (_, legacy) = ForestMakerGenerator.CreateSession(ForestMakerPresets.PureSitka064);
        T.True(!(bool)customLanesField.GetValue(legacy)!, "a legacy preset session records a legacy origin");
        legacy.ReadCanopyLight(5.0);

        var (_, custom) = ForestMakerGenerator.CreateSession(CustomWoodlandRepair1Tests.CustomRecipe(DeerBrowsePreset.Standard));
        T.True((bool)customLanesField.GetValue(custom)!, "a custom builder session records its custom origin");
        custom.ReadCanopyLight(2.5); // normal marked lanes evaluate

        // Strip every lane's marker in place, simulating a copy that lost it. The session still knows its custom origin.
        foreach (object info in (IEnumerable)areasField.GetValue(custom)!)
        {
            FieldInfo polygonField = info.GetType().GetField("<Polygon>k__BackingField", BindingFlags.Instance | BindingFlags.NonPublic)!;
            var marked = (IReadOnlyList<MultiAreaVertex>)polygonField.GetValue(info)!;
            T.True(SimpleLanePolygon.IsSimple(marked), "the live custom lane was marked before stripping");
            polygonField.SetValue(info, Array.AsReadOnly(marked.ToArray()));
        }
        T.Refuses("PolygonInvalid", () => custom.ReadCanopyLight(5.0));
        var view = custom.ReadView();
        T.Refuses("PolygonInvalid", () => custom.Advance(new MultiAreaFence(view.SessionId, view.Source, view.PlanStateRevision),
            consentToCancelWork: false));
        T.Eq(0, custom.ReadView().Source.EcologicalYear, "the refused annual step left the woodland at year 0");
    }
}
