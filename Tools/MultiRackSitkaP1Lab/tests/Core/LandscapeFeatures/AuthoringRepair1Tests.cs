using System.Globalization;
using SitkaP1.Core.LandscapeFeatures.Authoring;
using static SitkaP1.Core.LandscapeFeatures.Tests.AuthoringFixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

/// <summary>Repair 1 findings: bridges at sharp bends (F-01), C-shaped deer loops (F-02), bad Unicode (N-01), stream ends (N-03).</summary>
internal static class AuthoringRepair1Tests
{
    private const string Bends = "authoring-r1-bends";
    private const string Loops = "authoring-r1-loops";
    private const string Misc = "authoring-r1-misc";

    public static void Register()
    {
        RegisterBends();
        RegisterLoops();
        RegisterMisc();
    }

    private static (LandscapeFeaturePlanner Planner, LandscapeFeatureLayout Layout) BentStream(double corridorM, params LandPoint[] points)
    {
        LandscapeFeaturePlanner planner = RectPlanner();
        return (planner, Accept(planner.AddStream(LandscapeFeatureLayout.Empty, points, corridorM), "bent stream"));
    }

    /// <summary>
    /// Independent side test (not the rule's crossing count): the sign of p relative to the polyline at its nearest
    /// point, using the bisecting normal when the nearest point is a bend vertex. 0 when nearest to an end point.
    /// </summary>
    private static int OracleSide(IReadOnlyList<LandPoint> line, LandPoint p)
    {
        double best = double.PositiveInfinity;
        int seg = -1;
        double bestT = 0;
        for (int i = 0; i + 1 < line.Count; i++)
        {
            double t = LandMath.ClosestParameter(p, line[i], line[i + 1]);
            double d = LandMath.Distance(p, LandMath.Lerp(line[i], line[i + 1], t));
            if (d < best - 1e-12)
            {
                best = d;
                seg = i;
                bestT = t;
            }
        }
        int vertex = bestT <= 1e-12 ? seg : bestT >= 1 - 1e-12 ? seg + 1 : -1;
        if (vertex == 0 || vertex == line.Count - 1)
        {
            return 0;
        }
        LandPoint normal;
        LandPoint origin;
        if (vertex < 0)
        {
            LandPoint d = LandMath.Direction(line[seg], line[seg + 1]);
            normal = new LandPoint(-d.Z, d.X);
            origin = line[seg];
        }
        else
        {
            LandPoint d1 = LandMath.Direction(line[vertex - 1], line[vertex]);
            LandPoint d2 = LandMath.Direction(line[vertex], line[vertex + 1]);
            normal = new LandPoint(-d1.Z - d2.Z, d1.X + d2.X);
            origin = line[vertex];
        }
        double s = normal.X * (p.X - origin.X) + normal.Z * (p.Z - origin.Z);
        return s > 1e-9 ? 1 : s < -1e-9 ? -1 : 0;
    }

    private static (LandPoint Minus, LandPoint Plus) PadCentres(FootbridgeFeature b)
    {
        LandPoint axis = b.Axis;
        double reach = b.SpanM / 2.0 + AuthoringRules.BridgeAbutmentLengthM / 2.0;
        return (P(b.Centre.X - axis.X * reach, b.Centre.Z - axis.Z * reach), P(b.Centre.X + axis.X * reach, b.Centre.Z + axis.Z * reach));
    }

    private static void RegisterBends()
    {
        Add(Bends, "F-01: a deck that only touches a sharp bend corner is refused (2.0 m and 4.0 m reviewer cases)", () =>
        {
            LandPoint[] bend = { P(-10, 40), P(50, 40), P(50, 110) };
            (LandscapeFeaturePlanner p2, LandscapeFeatureLayout l2) = BentStream(2.0, bend);
            Refused(p2.AddFootbridge(l2, new FootbridgeRequest("STR-001", P(50, 40), 35.0)), PlacementReasonCode.BridgeNotAcrossStream, "2.0 m corridor, bearing 35 at the corner");
            (LandscapeFeaturePlanner p4, LandscapeFeatureLayout l4) = BentStream(4.0, bend);
            Refused(p4.AddFootbridge(l4, new FootbridgeRequest("STR-001", P(50.4, 39.7), 35.0, 4.5)), PlacementReasonCode.BridgeNotAcrossStream, "4.0 m corridor, 4.5 m span by the corner");
            Accept(p4.AddFootbridge(l4, new FootbridgeRequest("STR-001", P(40, 40), 0.0)), "ordinary bridge on the first reach");
            Accept(p4.AddFootbridge(l4, new FootbridgeRequest("STR-001", P(50, 50), 90.0)), "ordinary bridge on the second reach");
        });

        Add(Bends, "F-01: moving a stream or a bridge, and loading a file, apply the same opposite-banks rule", () =>
        {
            LandPoint[] bend = { P(-10, 40), P(50, 40), P(50, 110) };
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BentStream(2.0, bend);
            LandscapeFeatureLayout bridged = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(40, 40), 0.0)), "bridge on the first reach");
            Refused(planner.MoveFootbridge(bridged, "BRG-001", P(50, 40), 35.0), PlacementReasonCode.BridgeNotAcrossStream, "bridge moved onto the corner");
            LandscapeFeatureLayout onSecondReach = Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 50), 90.0)), "bridge on the second reach");
            LandscapePlacementResult moved = Refused(planner.MoveStream(onSecondReach, "STR-001", new[] { P(-10, 40), P(50, 40), P(50, 50) }), PlacementReasonCode.BreaksDependant, "stream shortened to end under the bridge");
            True(moved.Message.Contains("BRG-001", StringComparison.Ordinal) && moved.Message.Contains("too close to the end", StringComparison.Ordinal), "names the bridge and the reason: " + moved.Message);
            LandscapePlacementResult turned = Refused(planner.MoveStream(onSecondReach, "STR-001", new[] { P(-10, 40), P(50, 40), P(50, 50.2), P(-10, 52) }), PlacementReasonCode.BreaksDependant, "stream turned back just under the bridge");
            True(turned.Message.Contains("BRG-001", StringComparison.Ordinal), "names the bridge: " + turned.Message);
            string json = LandscapeLayoutSerializer.Serialize(bridged);
            string edited = json.Replace("\"centre\": { \"x\": 40, \"z\": 40 }, \"bearingDeg\": 0,", "\"centre\": { \"x\": 50, \"z\": 40 }, \"bearingDeg\": 35,", StringComparison.Ordinal);
            True(edited != json, "edit applied");
            LandscapeLayoutLoadResult loaded = LandscapeLayoutSerializer.Deserialize(edited, planner);
            True(!loaded.Succeeded && loaded.RuleCode == PlacementReasonCode.BridgeNotAcrossStream, $"load refused ({loaded.Code}, {loaded.RuleCode})");
        });

        Add(Bends, "F-01: crossing suggestions at a sharp corner are honest; gentle bends still get a bridge", () =>
        {
            LandPoint[] bend = { P(-10, 40), P(50, 40), P(50, 110) };
            foreach (double bearing in new[] { 35.0, 40.0, 45.0 })
            {
                (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BentStream(2.0, bend);
                LandPoint axis = AuthoringGeometry.BearingToAxis(bearing);
                layout = Accept(planner.AddWalkingPath(layout, new[] { P(50 - axis.X * 40, 40 - axis.Z * 40), P(50 + axis.X * 40, 40 + axis.Z * 40) }), "path through the corner");
                foreach (StreamPathCrossing c in planner.DetectStreamPathCrossings(layout))
                {
                    if (c.SuggestedBridgeAccepted)
                    {
                        FootbridgeFeature b = Accept(planner.AddFootbridge(layout, new FootbridgeRequest(c.StreamId, c.Point, c.SuggestedBridgeBearingDeg, null, c.PathId)), "suggested").Footbridges[0];
                        (LandPoint m, LandPoint q) = PadCentres(b);
                        True(OracleSide(layout.Streams[0].Centreline, m) * OracleSide(layout.Streams[0].Centreline, q) == -1, $"suggested bridge at bearing {bearing} spans both banks");
                    }
                    else
                    {
                        True(c.Note.Contains("would be refused", StringComparison.Ordinal), "says the default bridge is refused: " + c.Note);
                        True(c.Note.Contains("would fit at this point instead", StringComparison.Ordinal) || c.Note.Contains("No footbridge centred on this point fits", StringComparison.Ordinal),
                            "says whether any bridge fits: " + c.Note);
                    }
                }
            }
            (LandscapeFeaturePlanner wp, LandscapeFeatureLayout wl) = BentStream(6.0, bend);
            wl = Accept(wp.AddWalkingPath(wl, new[] { P(30, 11.44), P(70, 68.56) }), "path through a wide right-angle corner");
            StreamPathCrossing none = wp.DetectStreamPathCrossings(wl).Single();
            True(!none.SuggestedBridgeAccepted && none.Note.Contains("No footbridge centred on this point fits", StringComparison.Ordinal),
                "a 6 m corridor right-angle corner honestly has no bridge: " + none.Note);
            (LandscapeFeaturePlanner gp, LandscapeFeatureLayout gl) = BentStream(4.0, P(-10, 40), P(50, 40), P(110, 70));
            gl = Accept(gp.AddWalkingPath(gl, new[] { P(50, -5), P(50, 85) }), "path through the gentle bend");
            StreamPathCrossing gentle = gp.DetectStreamPathCrossings(gl).Single();
            True(gentle.SuggestedBridgeAccepted, "gentle bend crossing gets a bridge: " + gentle.Note);
        });

        Add(Bends, "F-01 sweep: every accepted bridge near a bend has its pads on opposite banks (independent side test)", () =>
        {
            int accepted = 0;
            int checkedPlacements = 0;
            foreach (double corridor in new[] { 2.0, 3.0, 4.0, 6.0 })
            {
                for (int bendDeg = 0; bendDeg <= 90; bendDeg += 10)
                {
                    double r = bendDeg * Math.PI / 180.0;
                    LandPoint corner = P(50, 40);
                    LandPoint end = P(50 + 60 * Math.Cos(r), 40 + 60 * Math.Sin(r));
                    LandscapeFeaturePlanner planner = RectPlanner();
                    LandscapeFeatureLayout layout = Accept(planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(-10, 40), corner, end }, corridor), $"bend {bendDeg}");
                    IReadOnlyList<LandPoint> line = layout.Streams[0].Centreline;
                    int bendAccepted = 0;
                    foreach ((double dx, double dz) in new[] { (0.0, 0.0), (0.4, -0.3), (-0.3, 0.4), (0.35, 0.35), (-0.35, -0.35) })
                    {
                        for (int bearing = 0; bearing < 180; bearing += 10)
                        {
                            foreach (double span in new[] { 4.0, 4.5 })
                            {
                                checkedPlacements++;
                                LandscapePlacementResult res = planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50 + dx, 40 + dz), bearing, span));
                                if (!res.Accepted)
                                {
                                    continue;
                                }
                                accepted++;
                                bendAccepted++;
                                (LandPoint m, LandPoint q) = PadCentres(res.Layout!.Footbridges[0]);
                                int sm = OracleSide(line, m);
                                int sq = OracleSide(line, q);
                                if (sm * sq != -1)
                                {
                                    True(false, $"same bank: corridor {corridor}, bend {bendDeg}, offset ({dx},{dz}), bearing {bearing}, span {span}");
                                }
                            }
                        }
                    }
                    if (bendDeg <= 60 && corridor <= 4.0)
                    {
                        True(bendAccepted > 0, $"some bridge fits at the vertex of a {bendDeg} degree bend (corridor {corridor})");
                        double square = AuthoringGeometry.AxisToBearing(P(-Math.Sin(r / 2), Math.Cos(r / 2)));
                        Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", corner, square)), $"bisector-square bridge at a {bendDeg} degree bend, corridor {corridor}");
                    }
                }
            }
            True(accepted > 500, $"sweep accepted enough bridges to mean something ({accepted} of {checkedPlacements})");
        });
    }

    private static string G(double v) => v.ToString("R", CultureInfo.InvariantCulture);

    /// <summary>The reviewer's thin C-shaped ring with an opening of width g at the middle of the south edge.</summary>
    private static LandPoint[] CRing(double g) => new[]
    {
        P(50 + g / 2, 0), P(100, 0), P(100, 80), P(0, 80), P(0, 0), P(50 - g / 2, 0),
        P(50 - g / 2, 1), P(1, 1), P(1, 79), P(99, 79), P(99, 1), P(50 + g / 2, 1),
    };

    private static void RegisterLoops()
    {
        Add(Loops, "F-02: a thin C-shaped deer ring doubling back along the edge is not EnclosedProtected", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            foreach (double g in new[] { 1.0, 2.0, 3.0, 3.9, 4.5 })
            {
                LandscapeFeatureLayout layout = Accept(planner.AddFence(LandscapeFeatureLayout.Empty,
                    new FenceRequest(CRing(g), true, LandscapeFenceKind.DeerFence, LandscapeFenceStatus.Intact)), $"C ring {G(g)}");
                Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(layout).Status, $"C ring with a {G(g)} m gap");
            }
        });

        Add(Loops, "F-02: the same C shape made of two joined runs is not EnclosedProtected", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandPoint[] c = CRing(3.9);
            LandscapeFeatureLayout layout = Accept(planner.AddFence(LandscapeFeatureLayout.Empty,
                new FenceRequest(c.Take(9).ToArray(), false, LandscapeFenceKind.DeerFence)), "first run");
            layout = Accept(planner.AddFence(layout,
                new FenceRequest(c.Skip(8).Append(c[0]).ToArray(), false, LandscapeFenceKind.DeerFence)), "second run");
            Eq(DeerEnclosureStatus.PartiallyFenced, planner.EvaluateDeerEnclosure(layout).Status, "joined C runs");
        });

        Add(Loops, "F-02: genuine loops still protect: concave edges, exact boundary, joined runs, small and narrow woodlands", () =>
        {
            foreach (LandscapeBoundary boundary in new[] { LShape(), UShape(), Rect(), Boundary(P(0, 0), P(6, 0), P(6, 6), P(0, 6)), Boundary(P(0, 0), P(60, 0), P(60, 3), P(0, 3)) })
            {
                var planner = new LandscapeFeaturePlanner(boundary);
                LandscapeFeatureLayout ring = Accept(planner.AddFence(LandscapeFeatureLayout.Empty,
                    new FenceRequest(boundary.Vertices, true, LandscapeFenceKind.DeerFence)), "ring on the boundary");
                Eq(DeerEnclosureStatus.EnclosedProtected, planner.EvaluateDeerEnclosure(ring).Status, $"ring on a {boundary.Vertices.Count}-sided boundary of {G(boundary.FootprintM2)} m2");
                var verts = boundary.Vertices.ToList();
                int half = verts.Count / 2;
                LandscapeFeatureLayout runs = Accept(planner.AddFence(LandscapeFeatureLayout.Empty,
                    new FenceRequest(verts.Take(half + 1).ToArray(), false, LandscapeFenceKind.DeerFence)), "first half");
                runs = Accept(planner.AddFence(runs, new FenceRequest(verts.Skip(half).Append(verts[0]).ToArray(), false, LandscapeFenceKind.DeerFence)), "second half");
                Eq(DeerEnclosureStatus.EnclosedProtected, planner.EvaluateDeerEnclosure(runs).Status, $"two runs on a {boundary.Vertices.Count}-sided boundary");
            }
            var small = new LandscapeFeaturePlanner(Boundary(P(0, 0), P(6, 0), P(6, 6), P(0, 6)));
            Eq(DeerEnclosureStatus.EnclosedProtected, small.EvaluateDeerEnclosure(Accept(small.AddFence(LandscapeFeatureLayout.Empty,
                new FenceRequest(new[] { P(1.2, 1.2), P(4.8, 1.2), P(4.8, 4.8), P(1.2, 4.8) }, true, LandscapeFenceKind.DeerFence)), "inset ring")).Status, "6 m square, ring 1.2 m inside");
            var narrow = new LandscapeFeaturePlanner(Boundary(P(0, 0), P(60, 0), P(60, 3), P(0, 3)));
            Eq(DeerEnclosureStatus.EnclosedProtected, narrow.EvaluateDeerEnclosure(Accept(narrow.AddFence(LandscapeFeatureLayout.Empty,
                new FenceRequest(new[] { P(1, 1), P(59, 1), P(59, 2), P(1, 2) }, true, LandscapeFenceKind.DeerFence)), "narrow inset ring")).Status, "3 m strip, ring 1 m inside");
            var u = new LandscapeFeaturePlanner(UShape());
            Eq(DeerEnclosureStatus.PartiallyFenced, u.EvaluateDeerEnclosure(Accept(u.AddFence(LandscapeFeatureLayout.Empty,
                new FenceRequest(new[]
                {
                    P(51, 0), P(100, 0), P(100, 80), P(70, 80), P(70, 30), P(30, 30), P(30, 80), P(0, 80), P(0, 0), P(49, 0),
                    P(49, 1), P(1, 1), P(1, 79), P(29, 79), P(29, 29), P(71, 29), P(71, 79), P(99, 79), P(99, 1), P(51, 1),
                }, true, LandscapeFenceKind.DeerFence)), "U-shaped C ring")).Status, "C ring on a concave boundary");
        });
    }

    private static void RegisterMisc()
    {
        Add(Misc, "N-01: lone surrogates, escaped or raw, in values and field names are MalformedJson, never an exception", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            string json = LandscapeLayoutSerializer.Serialize(layout);
            foreach ((string from, string to, string what) in new[]
            {
                ("\"STR-001\"", "\"\\ud800\"", "escaped surrogate id"),
                ("\"STR-001\"", "\"\ud800\"", "raw surrogate id"),
                ("\"corridorWidthM\"", "\"\\udc00\"", "escaped surrogate field name"),
                ("\"corridorWidthM\"", "\"\udc00\"", "raw surrogate field name"),
                ("\"Intact\"", "\"\\ud83d\"", "escaped surrogate enum"),
                (LandscapeLayoutSerializer.FormatName, "\\ud800", "escaped surrogate format"),
                ("\"nextIds\"", "\"\\ud800\"", "escaped surrogate top-level field name"),
                ("\"format\"", "\"\\udfff\"", "escaped surrogate in the first field name"),
            })
            {
                int at = json.IndexOf(from, StringComparison.Ordinal);
                string edited = json[..at] + to + json[(at + from.Length)..];
                LandscapeLayoutLoadResult r;
                try
                {
                    r = LandscapeLayoutSerializer.Deserialize(edited, planner);
                }
                catch (Exception ex)
                {
                    throw new InvalidOperationException($"{what}: threw {ex.GetType().Name}");
                }
                Eq(LayoutLoadErrorCode.MalformedJson, r.Code, what + " (" + r.Message + ")");
            }
        });

        Add(Misc, "N-02: clipped centreline pieces inside the woodland are a public query of this layer", () =>
        {
            var planner = new LandscapeFeaturePlanner(UShape());
            LandscapeFeatureLayout layout = Accept(planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(-500, 50), P(600, 50) }), "long stream");
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(10, -20), P(10, 100) }), "path");
            IReadOnlyList<IReadOnlyList<LandPoint>> stream = planner.GetClippedCentrelinePieces(layout.Streams[0]);
            SeqEq(new[] { "(0,50)-(30,50)", "(70,50)-(100,50)" }, stream.Select(p => $"({G(p[0].X)},{G(p[0].Z)})-({G(p[^1].X)},{G(p[^1].Z)})"), "two pieces across the notch");
            Eq(-500.0, layout.Streams[0].Centreline[0].X, "stored centreline kept in full");
            IReadOnlyList<IReadOnlyList<LandPoint>> path = planner.GetClippedCentrelinePieces(layout.Paths[0]);
            Eq(1, path.Count, "path one piece");
            ApproxEq(80.0, LandMath.PolylineLength(path[0]), 1e-9, "path inside length");
            Eq(0, planner.GetClippedCentrelinePieces(null).Count, "null feature");
            Eq(0, new LandscapeFeaturePlanner(null).GetClippedCentrelinePieces(layout.Streams[0]).Count, "no boundary");
        });

        Add(Misc, "N-03: a bridge centred past, or right at, the end of a stream is refused; one just before the end fits", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout layout = Accept(planner.AddStream(LandscapeFeatureLayout.Empty, new[] { P(-10, 40), P(50, 40) }), "stream ending inside");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50.4, 40), 0.0)), PlacementReasonCode.BridgeNotAcrossStream, "past the end");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(50, 40), 0.0)), PlacementReasonCode.BridgeNotAcrossStream, "at the end");
            Refused(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(49.5, 40), 0.0)), PlacementReasonCode.BridgeNotAcrossStream, "0.5 m from the end");
            Accept(planner.AddFootbridge(layout, new FootbridgeRequest("STR-001", P(49.3, 40), 0.0)), "0.7 m from the end");
        });
    }
}
