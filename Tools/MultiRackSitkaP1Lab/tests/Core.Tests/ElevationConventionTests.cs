using System.Text.Json;
using System.Text.Json.Serialization;
using SitkaP1.Core;

namespace SitkaP1.Core.Tests;

/// <summary>
/// Read-only ground-elevation convention and test-only synthetic linear-slope seam (SPEC-multi-2d-renderer-seam-v1-V1).
/// Proves that production flat stands default to 0.0 m (omitted in JSON) and that a synthetic slope produces non-zero
/// elevationM without touching XM, ZM, U, V, spacing, polygon area, canopy cover, light, ecology or economy.
/// </summary>
internal static class ElevationConventionTests
{
    private static readonly JsonSerializerOptions WireJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() },
    };

    internal static void Register()
    {
        T.Add("elevation E-01: flat woodlands default to 0.0 m everywhere and omit elevationM from JSON", () =>
        {
            var flat = GroundElevationProfile.Flat;
            T.True(flat.IsFlat && !flat.IsSynthetic, "Flat profile flags");
            T.Eq(0.0, flat.SampleM(0.0, 0.0), "origin flat elevation");
            T.Eq(0.0, flat.SampleM(42.5, -19.25), "arbitrary flat elevation");

            var session = new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Stage4);
            var snap = session.ReadUiSnapshot();
            var view = snap.View;
            var readout = snap.Readout;

            foreach (var area in view.Areas)
            {
                foreach (var tree in area.Trees)
                {
                    T.Eq(0.0, tree.ElevationM, "AnnualTree default ElevationM is 0.0");
                }
                string treesJson = JsonSerializer.Serialize(area.Trees, WireJson);
                T.True(!treesJson.Contains("elevationM", StringComparison.Ordinal), "flat AnnualTree JSON omits elevationM");

                var scene = MultiAreaProjection.Scene(view, area);
                foreach (var item in scene)
                {
                    T.Eq(0.0, item.ElevationM, "PlayerMapItem default ElevationM is 0.0");
                }
                string sceneJson = JsonSerializer.Serialize(scene, WireJson);
                T.True(!sceneJson.Contains("elevationM", StringComparison.Ordinal), "flat PlayerMapItem JSON omits elevationM");
            }

            foreach (var uiArea in readout.Areas)
            {
                foreach (var cell in uiArea.Ground)
                {
                    T.Eq(0.0, cell.ElevationM, "ground cell default ElevationM is 0.0");
                    foreach (var v in cell.Polygon)
                    {
                        T.Eq(0.0, v.ElevationM, "ground vertex default ElevationM is 0.0");
                    }
                }
                string groundJson = JsonSerializer.Serialize(uiArea.Ground, WireJson);
                T.True(!groundJson.Contains("elevationM", StringComparison.Ordinal), "flat ground JSON omits elevationM");
            }
        });

        T.Add("elevation E-02: synthetic linear slope requires explicit synthetic label and finite parameters", () =>
        {
            var slope = GroundElevationProfile.SyntheticLinearSlope(0.15, -0.05, baseElevationM: 12.0, originXM: 2.0, originZM: 4.0);
            T.True(slope.IsSynthetic && !slope.IsFlat, "synthetic slope flags");
            T.True(slope.Label.Contains("synthetic", StringComparison.OrdinalIgnoreCase), "synthetic label");
            T.Eq(12.0 + 0.15 * (10.0 - 2.0) - 0.05 * (8.0 - 4.0), slope.SampleM(10.0, 8.0), "planar slope formula");

            bool rejectedLabel = false;
            try { GroundElevationProfile.SyntheticLinearSlope(0.1, label: "irish-hillside"); }
            catch (ArgumentException) { rejectedLabel = true; }
            T.True(rejectedLabel, "non-synthetic label rejected");

            bool rejectedNaN = false;
            try { GroundElevationProfile.SyntheticLinearSlope(double.NaN); }
            catch (ArgumentOutOfRangeException) { rejectedNaN = true; }
            T.True(rejectedNaN, "NaN slope rejected");

            T.True(GroundElevationProfile.ParseSyntheticSpec(null).IsFlat, "null env spec -> Flat");
            T.True(GroundElevationProfile.ParseSyntheticSpec("   ").IsFlat, "blank env spec -> Flat");
            T.True(GroundElevationProfile.ParseSyntheticSpec("bad-token").IsFlat, "malformed env spec -> Flat");
            T.True(GroundElevationProfile.ParseSyntheticSpec("slopeX=NaN").IsFlat, "NaN env spec -> Flat");
            var parsed = GroundElevationProfile.ParseSyntheticSpec("slopeX=0.2,slopeZ=-0.1,base=5");
            T.True(parsed.IsSynthetic && !parsed.IsFlat, "valid env spec -> synthetic");
            T.Eq(5.0 + 0.2 * 10.0 - 0.1 * 4.0, parsed.SampleM(10.0, 4.0), "parsed env spec sample");
        });

        T.Add("elevation E-03: synthetic slope emits non-zero elevationM with bit-identical horizontal geometry and simulation", () =>
        {
            var slope = GroundElevationProfile.SyntheticLinearSlope(slopeXPerM: 0.15, slopeZPerM: -0.05, baseElevationM: 10.0);
            var flatSession = new MultiAreaContinuation(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Stage4);
            var flatSnap = flatSession.ReadUiSnapshot();
            var view = flatSnap.View;
            var flatReadout = flatSnap.Readout;
            var slopedReadout = MultiAreaUiReadouts.ApplyElevation(flatReadout, slope);

            int nonZeroItems = 0;
            int nonZeroCells = 0;
            int nonZeroVertices = 0;

            for (int a = 0; a < view.Areas.Count; a++)
            {
                var area = view.Areas[a];
                var flatScene = MultiAreaProjection.Scene(view, area, GroundElevationProfile.Flat);
                var slopedScene = MultiAreaProjection.Scene(view, area, slope);
                T.Eq(flatScene.Count, slopedScene.Count, "scene item count unchanged");

                var byId = area.Trees.ToDictionary(tr => tr.TreeId, StringComparer.Ordinal);
                for (int i = 0; i < flatScene.Count; i++)
                {
                    var f = flatScene[i];
                    var s = slopedScene[i];
                    T.Eq(f.TreeId, s.TreeId, "treeId bit-identical");
                    T.Eq(f.PaintOrder, s.PaintOrder, "paintOrder identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(f.U), BitConverter.DoubleToInt64Bits(s.U), "U bit-identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(f.V), BitConverter.DoubleToInt64Bits(s.V), "V bit-identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(f.RadiusM), BitConverter.DoubleToInt64Bits(s.RadiusM), "RadiusM bit-identical");
                    T.Eq(F32.Bits(f.HeightM), F32.Bits(s.HeightM), "HeightM bit-identical");
                    T.Eq(F32.Bits(f.DbhCm), F32.Bits(s.DbhCm), "DbhCm bit-identical");
                    T.Eq(f.Status, s.Status, "status identical");
                    T.Eq(f.IsCrop, s.IsCrop, "isCrop identical");

                    var tr = byId[s.TreeId];
                    double expectedElev = slope.SampleM(tr.XM, tr.ZM);
                    T.Eq(BitConverter.DoubleToInt64Bits(expectedElev), BitConverter.DoubleToInt64Bits(s.ElevationM),
                        "item ElevationM matches synthetic slope at (XM, ZM)");
                    if (s.ElevationM != 0.0) nonZeroItems++;
                }

                string slopedSceneJson = JsonSerializer.Serialize(slopedScene, WireJson);
                T.True(slopedSceneJson.Contains("\"elevationM\":", StringComparison.Ordinal), "sloped scene JSON includes elevationM");

                var flatGround = flatReadout.Areas[a].Ground;
                var slopedGround = slopedReadout.Areas[a].Ground;
                T.Eq(flatGround.Count, slopedGround.Count, "ground cell count unchanged");
                T.Eq(BitConverter.DoubleToInt64Bits(flatReadout.Areas[a].Canopy.PolygonAreaM2),
                    BitConverter.DoubleToInt64Bits(slopedReadout.Areas[a].Canopy.PolygonAreaM2), "polygon area bit-identical");
                T.Eq(BitConverter.DoubleToInt64Bits(flatReadout.Areas[a].Canopy.GeometricCoverFraction),
                    BitConverter.DoubleToInt64Bits(slopedReadout.Areas[a].Canopy.GeometricCoverFraction), "cover fraction bit-identical");
                T.Eq(BitConverter.DoubleToInt64Bits(flatReadout.Areas[a].Canopy.RelativeDensity),
                    BitConverter.DoubleToInt64Bits(slopedReadout.Areas[a].Canopy.RelativeDensity), "RD bit-identical");

                for (int g = 0; g < flatGround.Count; g++)
                {
                    var fc = flatGround[g];
                    var sc = slopedGround[g];
                    T.Eq(fc.Column, sc.Column, "cell column unchanged");
                    T.Eq(fc.Row, sc.Row, "cell row unchanged");
                    T.Eq(F32.Bits(fc.CentreXM), F32.Bits(sc.CentreXM), "cell CentreXM bit-identical");
                    T.Eq(F32.Bits(fc.CentreZM), F32.Bits(sc.CentreZM), "cell CentreZM bit-identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(fc.CentreU), BitConverter.DoubleToInt64Bits(sc.CentreU), "cell CentreU bit-identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(fc.CentreV), BitConverter.DoubleToInt64Bits(sc.CentreV), "cell CentreV bit-identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(fc.ClippedAreaM2), BitConverter.DoubleToInt64Bits(sc.ClippedAreaM2), "cell ClippedAreaM2 bit-identical");
                    T.Eq(F32.Bits(fc.LightIndex), F32.Bits(sc.LightIndex), "cell LightIndex bit-identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(fc.GeometricCoveredFraction), BitConverter.DoubleToInt64Bits(sc.GeometricCoveredFraction), "cell cover bit-identical");
                    T.Eq(fc.CrossBorderTrees, sc.CrossBorderTrees, "cell CrossBorderTrees identical");
                    T.Eq(BitConverter.DoubleToInt64Bits(slope.SampleM(fc.CentreXM, fc.CentreZM)),
                        BitConverter.DoubleToInt64Bits(sc.ElevationM), "cell ElevationM matches synthetic slope");
                    if (sc.ElevationM != 0.0) nonZeroCells++;

                    T.Eq(fc.Polygon.Count, sc.Polygon.Count, "vertex count unchanged");
                    for (int p = 0; p < fc.Polygon.Count; p++)
                    {
                        var fv = fc.Polygon[p];
                        var sv = sc.Polygon[p];
                        T.Eq(BitConverter.DoubleToInt64Bits(fv.XM), BitConverter.DoubleToInt64Bits(sv.XM), "vertex XM bit-identical");
                        T.Eq(BitConverter.DoubleToInt64Bits(fv.ZM), BitConverter.DoubleToInt64Bits(sv.ZM), "vertex ZM bit-identical");
                        T.Eq(BitConverter.DoubleToInt64Bits(fv.U), BitConverter.DoubleToInt64Bits(sv.U), "vertex U bit-identical");
                        T.Eq(BitConverter.DoubleToInt64Bits(fv.V), BitConverter.DoubleToInt64Bits(sv.V), "vertex V bit-identical");
                        T.Eq(BitConverter.DoubleToInt64Bits(slope.SampleM(fv.XM, fv.ZM)),
                            BitConverter.DoubleToInt64Bits(sv.ElevationM), "vertex ElevationM matches synthetic slope");
                        if (sv.ElevationM != 0.0) nonZeroVertices++;
                    }
                }
            }

            T.True(nonZeroItems > 0 && nonZeroCells > 0 && nonZeroVertices > 0,
                "synthetic slope produced non-zero elevationM across items, cells, and vertices");

            // Underlying committed AnnualTrees in the session remain strictly untouched (ElevationM == 0.0).
            foreach (var area in flatSession.ReadView().Areas)
            foreach (var tree in area.Trees)
                T.Eq(0.0, tree.ElevationM, "committed AnnualTree remains untouched (0.0)");
        });
    }
}
