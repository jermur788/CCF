using System.Globalization;

namespace SitkaP1.Core.LandscapeFeatures;

/// <summary>
/// Lays out fences (locked Pack 3), snaps woodland access gates and walking-path stiles onto them, detects closed
/// deer-mesh enclosures and issues read-only post-inspection advice. Pure function of its request: same request,
/// same plan. Fences are processed in request order; roads by feature order; racks by ordinal rack id.
/// </summary>
public static class FenceAndGatewayPlanner
{
    public const double FenceSegmentPitchM = 4.0;
    public const double PostAndWireHeightM = 1.15;
    public const double DeerMeshHeightM = 1.90;
    public const double GateClearOpeningM = 3.95;
    public const double GatePostToPostM = 4.45;
    public const double StileWidthM = 1.385;

    /// <summary>
    /// Age at which a post-inspection advisory is raised. Calibrated to the roughly 15-year service-life horizon
    /// referenced for treated fence posts (IS 436); it is advice only and never removes a fence.
    /// </summary>
    public const int PostServiceLifeHorizonYears = 15;

    public static FencePlan Plan(FencePlanRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentNullException.ThrowIfNull(request.Fences);
        ArgumentNullException.ThrowIfNull(request.LinearFeatures);
        ArgumentNullException.ThrowIfNull(request.Racks);
        IReadOnlyDictionary<string, GateState> states = request.GateStates ?? new Dictionary<string, GateState>();
        var crossers = new List<(string Id, string Kind, IReadOnlyList<LandPoint> Line)>();
        foreach (LinearFeature f in request.LinearFeatures.Where(f => f.Kind == LinearFeatureKind.ForestRoad).OrderBy(f => f.Sequence))
        {
            crossers.Add((f.Id, nameof(LinearFeatureKind.ForestRoad), f.Centreline));
        }
        foreach (RackCentrelineInput r in request.Racks.OrderBy(r => r.RackId, StringComparer.Ordinal))
        {
            if (r.Centreline is { Count: >= 2 } && r.Centreline.All(p => p.IsFinite))
            {
                crossers.Add((r.RackId, "ExtractionRack", r.Centreline));
            }
        }
        List<LinearFeature> paths = request.LinearFeatures.Where(f => f.Kind == LinearFeatureKind.WalkingPath).OrderBy(f => f.Sequence).ToList();

        var fences = new List<FenceLine>();
        var gates = new List<WoodlandAccessGate>();
        var stiles = new List<WalkingPathStile>();
        var enclosures = new List<ProtectedEnclosure>();
        var advisories = new List<PostInspectionAdvisory>();
        var refusals = new List<FenceRefusal>();

        for (int index = 0; index < request.Fences.Count; index++)
        {
            FenceLineRequest fr = request.Fences[index];
            if (!TryNormalise(fr, request.CurrentYear, out List<LandPoint> vertices, out bool closed, out double length, out LandscapeRefusalCode code))
            {
                refusals.Add(new FenceRefusal(index, null, null, code));
                continue;
            }
            string fenceId = "FN-" + (fences.Count + 1).ToString("D3", CultureInfo.InvariantCulture);
            double height = fr.Kind == FenceKind.DeerMesh ? DeerMeshHeightM : PostAndWireHeightM;
            List<(LandPoint A, LandPoint B)> edges = Edges(vertices, closed);

            // 1. Gates where roads/racks cross a fence edge.
            var gateSlots = new List<(int Edge, double S0, double S1, WoodlandAccessGate Gate)>();
            for (int e = 0; e < edges.Count; e++)
            {
                (LandPoint a, LandPoint b) = edges[e];
                double edgeLength = LandMath.Distance(a, b);
                foreach ((string id, string kind, IReadOnlyList<LandPoint> line) in crossers)
                {
                    foreach (double s in EdgeCrossings(a, b, line))
                    {
                        double half = GatePostToPostM / 2.0;
                        double s0 = s - half;
                        double s1 = s + half;
                        if (s0 < -LandscapeTolerances.GeometryEpsilonM || s1 > edgeLength + LandscapeTolerances.GeometryEpsilonM)
                        {
                            refusals.Add(new FenceRefusal(index, fenceId, id, LandscapeRefusalCode.GateDoesNotFitOnEdge));
                            continue;
                        }
                        if (gateSlots.Any(g => g.Edge == e && s0 <= g.S1 + LandscapeTolerances.GeometryEpsilonM && s1 >= g.S0 - LandscapeTolerances.GeometryEpsilonM))
                        {
                            refusals.Add(new FenceRefusal(index, fenceId, id, LandscapeRefusalCode.GateOverlapsGatewayOrStile));
                            continue;
                        }
                        // The id and state are assigned after sorting, so ids follow edge and station order.
                        gateSlots.Add((e, s0, s1, new WoodlandAccessGate(
                            string.Empty, fenceId, id, kind,
                            AtStation(a, b, s), AtStation(a, b, s0), AtStation(a, b, s1),
                            GateClearOpeningM, GatePostToPostM, GateState.Closed, LandMath.YawRadians(LandMath.Direction(a, b)))));
                    }
                }
            }
            gateSlots.Sort((x, y) => x.Edge != y.Edge ? x.Edge.CompareTo(y.Edge) : x.S0.CompareTo(y.S0));
            var fenceGates = new List<WoodlandAccessGate>();
            foreach (var slotEntry in gateSlots)
            {
                string gateId = "GT-" + (gates.Count + 1).ToString("D3", CultureInfo.InvariantCulture);
                GateState state = states.TryGetValue(gateId, out GateState st) ? st : GateState.Closed;
                WoodlandAccessGate gate = slotEntry.Gate with { Id = gateId, State = state };
                gates.Add(gate);
                fenceGates.Add(gate);
            }

            // 2. Elements: 4.0 m segments in the runs between gates, gates in between.
            var raw = new List<(FenceElementKind Kind, int Edge, double S0, double S1, string? GateId)>();
            for (int e = 0; e < edges.Count; e++)
            {
                double edgeLength = LandMath.Distance(edges[e].A, edges[e].B);
                double cursor = 0.0;
                for (int g = 0; g < gateSlots.Count; g++)
                {
                    if (gateSlots[g].Edge != e)
                    {
                        continue;
                    }
                    AddRun(raw, e, cursor, gateSlots[g].S0);
                    raw.Add((FenceElementKind.Gate, e, gateSlots[g].S0, gateSlots[g].S1, fenceGates[g].Id));
                    cursor = gateSlots[g].S1;
                }
                AddRun(raw, e, cursor, edgeLength);
            }
            var elements = new List<FenceElement>(raw.Count);
            for (int k = 0; k < raw.Count; k++)
            {
                var r = raw[k];
                (LandPoint a, LandPoint b) = edges[r.Edge];
                bool isGate = r.Kind == FenceElementKind.Gate;
                bool hasNext = k + 1 < raw.Count || closed;
                bool nextIsGate = hasNext && raw[(k + 1) % raw.Count].Kind == FenceElementKind.Gate;
                bool postStart = isGate || (k == 0 && !closed);
                bool postEnd = isGate || !nextIsGate;
                LandPoint start = AtStation(a, b, r.S0);
                LandPoint end = AtStation(a, b, r.S1);
                elements.Add(new FenceElement(
                    fenceId, k, r.Kind, r.Edge, start, end, r.S1 - r.S0, height, postStart, postEnd,
                    LandMath.YawRadians(LandMath.Direction(a, b)), r.GateId));
            }

            // 3. Stiles where walking paths cross the fence, snapped to the centre of the host segment.
            var usedHosts = new HashSet<int>();
            foreach (LinearFeature path in paths)
            {
                for (int e = 0; e < edges.Count; e++)
                {
                    (LandPoint a, LandPoint b) = edges[e];
                    foreach (double s in EdgeCrossings(a, b, path.Centreline))
                    {
                        if (raw.Any(x => x.Kind == FenceElementKind.Gate && x.Edge == e
                                && s >= x.S0 - LandscapeTolerances.GeometryEpsilonM && s <= x.S1 + LandscapeTolerances.GeometryEpsilonM))
                        {
                            refusals.Add(new FenceRefusal(index, fenceId, path.Id, LandscapeRefusalCode.StileOverlapsGatewayOrStile));
                            continue;
                        }
                        int host = raw.FindIndex(x => x.Kind == FenceElementKind.Segment && x.Edge == e
                            && s >= x.S0 - LandscapeTolerances.GeometryEpsilonM && s <= x.S1 + LandscapeTolerances.GeometryEpsilonM);
                        if (host < 0 || raw[host].S1 - raw[host].S0 < StileWidthM - LandscapeTolerances.GeometryEpsilonM)
                        {
                            refusals.Add(new FenceRefusal(index, fenceId, path.Id, LandscapeRefusalCode.StileDoesNotFitOnSegment));
                            continue;
                        }
                        if (!usedHosts.Add(host))
                        {
                            refusals.Add(new FenceRefusal(index, fenceId, path.Id, LandscapeRefusalCode.StileOverlapsGatewayOrStile));
                            continue;
                        }
                        double mid = (raw[host].S0 + raw[host].S1) / 2.0;
                        stiles.Add(new WalkingPathStile(
                            "SL-" + (stiles.Count + 1).ToString("D3", CultureInfo.InvariantCulture),
                            fenceId, path.Id, AtStation(a, b, s), AtStation(a, b, mid), StileWidthM, host,
                            LandMath.YawRadians(LandMath.Direction(a, b))));
                    }
                }
            }

            FenceCondition condition = fr.BreachStationsM is { Count: > 0 } ? FenceCondition.Breached : FenceCondition.Intact;
            int age = request.CurrentYear - fr.InstallationYear;
            var fence = new FenceLine(
                fenceId, fr.Kind, vertices.AsReadOnly(), closed, height, FenceSegmentPitchM, fr.InstallationYear, age, condition,
                (fr.BreachStationsM ?? Array.Empty<double>()).ToList().AsReadOnly(), length, elements.AsReadOnly());
            fences.Add(fence);

            if (age >= PostServiceLifeHorizonYears)
            {
                advisories.Add(new PostInspectionAdvisory(
                    fenceId, age, PostServiceLifeHorizonYears,
                    "Fence posts have reached the ~15-year service-life horizon; inspect for rot and loose staples. Advisory only."));
            }

            // 4. Enclosure detection (deer mesh only).
            if (fr.Kind == FenceKind.DeerMesh)
            {
                LandscapeRefusalCode enclosureProblem = EnclosureProblem(vertices, closed);
                if (enclosureProblem != LandscapeRefusalCode.None)
                {
                    refusals.Add(new FenceRefusal(index, fenceId, null, enclosureProblem));
                }
                else
                {
                    double signed = LandMath.SignedShoelaceM2(vertices);
                    enclosures.Add(new ProtectedEnclosure(
                        "EN-" + (enclosures.Count + 1).ToString("D3", CultureInfo.InvariantCulture),
                        fenceId,
                        Array.AsReadOnly(LandscapeBoundary.CanonicalRing(vertices, signed)),
                        length,
                        Math.Abs(signed),
                        fr.InstallationYear,
                        condition,
                        fenceGates.AsReadOnly()));
                }
            }
        }

        return new FencePlan(fences.AsReadOnly(), gates.AsReadOnly(), stiles.AsReadOnly(), enclosures.AsReadOnly(), advisories.AsReadOnly(), refusals.AsReadOnly());
    }

    private static bool TryNormalise(
        FenceLineRequest fr, int currentYear, out List<LandPoint> vertices, out bool closed, out double length, out LandscapeRefusalCode code)
    {
        vertices = new List<LandPoint>();
        closed = false;
        length = 0.0;
        code = LandscapeRefusalCode.None;
        if (fr is null || fr.Vertices is null || fr.Vertices.Count < 2)
        {
            code = LandscapeRefusalCode.FenceTooFewPoints;
            return false;
        }
        if (fr.Vertices.Any(p => !p.IsFinite))
        {
            code = LandscapeRefusalCode.FenceNonFiniteCoordinate;
            return false;
        }
        if (fr.InstallationYear < 0 || fr.InstallationYear > currentYear)
        {
            code = LandscapeRefusalCode.FenceInvalidInstallationYear;
            return false;
        }
        vertices.AddRange(fr.Vertices);
        closed = fr.Closed;
        if (vertices.Count >= 3 && vertices[0] == vertices[^1])
        {
            vertices.RemoveAt(vertices.Count - 1);
            closed = true;
        }
        if (closed && vertices.Count < 3)
        {
            code = LandscapeRefusalCode.FenceTooFewPoints;
            return false;
        }
        List<(LandPoint A, LandPoint B)> edges = Edges(vertices, closed);
        foreach ((LandPoint a, LandPoint b) in edges)
        {
            double l = LandMath.Distance(a, b);
            if (l <= LandscapeTolerances.GeometryEpsilonM)
            {
                code = LandscapeRefusalCode.FenceZeroLengthEdge;
                return false;
            }
            length += l;
        }
        double total = length;
        if (fr.BreachStationsM is not null && fr.BreachStationsM.Any(s => !double.IsFinite(s) || s < 0.0 || s > total))
        {
            code = LandscapeRefusalCode.BreachStationOutOfRange;
            return false;
        }
        return true;
    }

    private static LandscapeRefusalCode EnclosureProblem(List<LandPoint> vertices, bool closed)
    {
        if (!closed)
        {
            return LandscapeRefusalCode.EnclosureNotClosed;
        }
        if (LandMath.RingSelfIntersects(vertices))
        {
            return LandscapeRefusalCode.EnclosureSelfIntersecting;
        }
        if (Math.Abs(LandMath.SignedShoelaceM2(vertices)) <= LandscapeBoundary.MinFootprintM2)
        {
            return LandscapeRefusalCode.EnclosureZeroSize;
        }
        return LandscapeRefusalCode.None;
    }

    private static List<(LandPoint A, LandPoint B)> Edges(List<LandPoint> vertices, bool closed)
    {
        var edges = new List<(LandPoint, LandPoint)>();
        for (int i = 0; i + 1 < vertices.Count; i++)
        {
            edges.Add((vertices[i], vertices[i + 1]));
        }
        if (closed)
        {
            edges.Add((vertices[^1], vertices[0]));
        }
        return edges;
    }

    /// <summary>Splits [s0, s1] on an edge into 4.0 m segments from s0; the last one may be shorter.</summary>
    private static void AddRun(List<(FenceElementKind, int, double, double, string?)> raw, int edge, double s0, double s1)
    {
        double length = s1 - s0;
        if (length <= LandscapeTolerances.GeometryEpsilonM)
        {
            return;
        }
        int count = (int)Math.Ceiling(length / FenceSegmentPitchM - 1e-9);
        for (int i = 0; i < count; i++)
        {
            double a = s0 + i * FenceSegmentPitchM;
            double b = i == count - 1 ? s1 : s0 + (i + 1) * FenceSegmentPitchM;
            raw.Add((FenceElementKind.Segment, edge, a, b, null));
        }
    }

    /// <summary>Stations (metres from a) where a polyline crosses edge ab, ascending and distinct.</summary>
    private static List<double> EdgeCrossings(LandPoint a, LandPoint b, IReadOnlyList<LandPoint> line)
    {
        var stations = new List<double>();
        double edgeLength = LandMath.Distance(a, b);
        for (int i = 0; i + 1 < line.Count; i++)
        {
            if (LandMath.TrySegmentIntersection(a, b, line[i], line[i + 1], out double t, out _))
            {
                double s = t * edgeLength;
                if (!stations.Any(x => Math.Abs(x - s) <= 1e-7))
                {
                    stations.Add(s);
                }
            }
        }
        stations.Sort();
        return stations;
    }

    private static LandPoint AtStation(LandPoint a, LandPoint b, double s)
    {
        double length = LandMath.Distance(a, b);
        return LandMath.Lerp(a, b, Math.Clamp(s / length, 0.0, 1.0));
    }
}
