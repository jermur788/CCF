namespace SitkaP1.Core.LandscapeFeatures.Authoring;

public enum DeerEnclosureStatus
{
    /// <summary>No built deer fence at all (stock fences and planned fences do not count).</summary>
    Unfenced = 0,

    /// <summary>Some built deer fence, but no closed loop around the whole woodland perimeter.</summary>
    PartiallyFenced = 1,

    /// <summary>A closed, intact deer-fence loop follows the whole perimeter and every opening in it holds a closed gate.</summary>
    EnclosedProtected = 2,

    /// <summary>The loop exists but part of it is breached, a gate in it is open, or an opening has no gate.</summary>
    EnclosedButGateOpenOrBreached = 3,
}

/// <summary>
/// Result of the whole-woodland deer check. <see cref="LoopFenceIds"/> lists the fences forming the enclosing loop
/// (empty when there is none); <see cref="ProblemIds"/> lists breached fences, open gates and empty openings on it.
/// </summary>
public sealed record DeerEnclosureResult(
    DeerEnclosureStatus Status,
    IReadOnlyList<string> LoopFenceIds,
    IReadOnlyList<string> ProblemIds,
    string Explanation);

/// <summary>
/// Decides whether built deer fence encloses the whole woodland. Query only: it is not wired into browsing.
/// <para>
/// Rules: only deer fences that are not <see cref="LandscapeFenceStatus.Planned"/> take part. A fence follows the
/// perimeter when every point along it is within <see cref="AuthoringRules.EnclosurePerimeterToleranceM"/> of the
/// woodland boundary. Perimeter fences form a loop either as one closed fence, or as open runs joined end to end
/// (ends within <see cref="AuthoringRules.EnclosureJoinToleranceM"/>) where every join meets exactly two run ends.
/// A loop encloses the woodland when every boundary point is within the perimeter tolerance of it. Points are
/// sampled every <see cref="AuthoringRules.EnclosureSampleStepM"/> plus at every vertex. An inner closed ring is
/// therefore only partial fencing.
/// </para>
/// </summary>
public static class LandscapeDeerEnclosure
{
    public static DeerEnclosureResult Evaluate(LandscapeFeatureLayout? layout, LandscapeBoundary? boundary)
    {
        if (layout is null || boundary is null)
        {
            return Result(DeerEnclosureStatus.Unfenced, "There is no layout or woodland boundary to check.");
        }
        List<FenceFeature> built = layout.Fences
            .Where(f => f.Kind == LandscapeFenceKind.DeerFence && f.Status != LandscapeFenceStatus.Planned && HasUsableShape(f))
            .ToList();
        if (built.Count == 0)
        {
            return Result(DeerEnclosureStatus.Unfenced, "There is no built deer fence; stock fences and planned fences do not keep deer out.");
        }
        List<FenceFeature> perimeter = built.Where(f => FollowsPerimeter(f, boundary)).ToList();
        List<LandPoint> boundarySamples = Sample(boundary.Vertices, true);

        var covering = new List<List<FenceFeature>>();
        foreach (List<FenceFeature> loop in CandidateLoops(perimeter))
        {
            if (boundarySamples.All(p => DistanceToRuns(p, loop) <= AuthoringRules.EnclosurePerimeterToleranceM + LandscapeTolerances.GeometryEpsilonM))
            {
                covering.Add(loop);
            }
        }
        if (covering.Count == 0)
        {
            return Result(DeerEnclosureStatus.PartiallyFenced,
                "Deer fence does not form a closed loop around the whole woodland perimeter, so deer can still get in.");
        }

        List<string>? firstProblems = null;
        List<FenceFeature>? firstLoop = null;
        foreach (List<FenceFeature> loop in covering)
        {
            List<string> problems = Problems(loop, layout);
            if (problems.Count == 0)
            {
                return new DeerEnclosureResult(DeerEnclosureStatus.EnclosedProtected, Ids(loop), Array.Empty<string>(),
                    "An intact deer fence encloses the whole woodland and every gate in it is closed.");
            }
            if (firstProblems is null)
            {
                firstProblems = problems;
                firstLoop = loop;
            }
        }
        return new DeerEnclosureResult(DeerEnclosureStatus.EnclosedButGateOpenOrBreached, Ids(firstLoop!), firstProblems!.AsReadOnly(),
            "Deer fence goes all the way round, but deer can get in through: " + string.Join(", ", firstProblems!) + ".");
    }

    private static DeerEnclosureResult Result(DeerEnclosureStatus status, string explanation) =>
        new(status, Array.Empty<string>(), Array.Empty<string>(), explanation);

    private static IReadOnlyList<string> Ids(List<FenceFeature> loop) => loop.Select(f => f.Id).ToList().AsReadOnly();

    private static bool HasUsableShape(FenceFeature f) =>
        f.Points.Count >= (f.IsClosed ? 3 : 2) && f.Points.All(p => p.IsFinite);

    /// <summary>Breached fences, then openings with no gate or an open gate, in fence then opening order.</summary>
    private static List<string> Problems(List<FenceFeature> loop, LandscapeFeatureLayout layout)
    {
        var problems = new List<string>();
        foreach (FenceFeature f in loop)
        {
            if (f.Status == LandscapeFenceStatus.Breached)
            {
                problems.Add(f.Id);
            }
        }
        foreach (FenceFeature f in loop)
        {
            foreach (FenceGateOpening o in f.GateOpenings)
            {
                EntryGateFeature? gate = layout.FindEntryGate(o.GateId);
                if (gate is null)
                {
                    problems.Add(o.Id);
                }
                else if (gate.State != EntryGateState.Closed)
                {
                    problems.Add(gate.Id);
                }
            }
        }
        return problems;
    }

    private static bool FollowsPerimeter(FenceFeature f, LandscapeBoundary boundary) =>
        Sample(f.Points, f.IsClosed).All(p =>
            AuthoringGeometry.DistanceToPolyline(p, boundary.Vertices, true) <= AuthoringRules.EnclosurePerimeterToleranceM + LandscapeTolerances.GeometryEpsilonM);

    private static double DistanceToRuns(LandPoint p, List<FenceFeature> runs) =>
        runs.Min(f => AuthoringGeometry.DistanceToPolyline(p, f.Points, f.IsClosed));

    /// <summary>Every vertex plus evenly spaced points no further apart than the sample step.</summary>
    private static List<LandPoint> Sample(IReadOnlyList<LandPoint> points, bool closed)
    {
        var samples = new List<LandPoint>();
        foreach ((LandPoint a, LandPoint b) in AuthoringGeometry.Segments(points, closed))
        {
            int count = Math.Max(1, (int)Math.Ceiling(LandMath.Distance(a, b) / AuthoringRules.EnclosureSampleStepM));
            for (int k = 0; k <= count; k++)
            {
                samples.Add(LandMath.Lerp(a, b, (double)k / count));
            }
        }
        return samples;
    }

    /// <summary>Closed perimeter fences on their own, then loops of open runs joined end to end, in fence order.</summary>
    private static List<List<FenceFeature>> CandidateLoops(List<FenceFeature> perimeter)
    {
        var loops = perimeter.Where(f => f.IsClosed).Select(f => new List<FenceFeature> { f }).ToList();
        List<FenceFeature> open = perimeter.Where(f => !f.IsClosed).ToList();
        if (open.Count == 0)
        {
            return loops;
        }

        // End points 2k and 2k+1 belong to run k. First group nearby end points into joins.
        var endPoints = new List<LandPoint>();
        foreach (FenceFeature f in open)
        {
            endPoints.Add(f.Points[0]);
            endPoints.Add(f.Points[^1]);
        }
        var joins = new UnionFind(endPoints.Count);
        for (int i = 0; i < endPoints.Count; i++)
        {
            for (int j = i + 1; j < endPoints.Count; j++)
            {
                if (LandMath.Distance(endPoints[i], endPoints[j]) <= AuthoringRules.EnclosureJoinToleranceM + LandscapeTolerances.GeometryEpsilonM)
                {
                    joins.Union(i, j);
                }
            }
        }
        var endsAtJoin = new Dictionary<int, int>();
        for (int i = 0; i < endPoints.Count; i++)
        {
            int root = joins.Find(i);
            endsAtJoin[root] = endsAtJoin.GetValueOrDefault(root) + 1;
        }

        // Then connect each run's two joins to find connected groups of runs.
        var groups = new UnionFind(endPoints.Count);
        for (int i = 0; i < endPoints.Count; i++)
        {
            groups.Union(i, joins.Find(i));
        }
        for (int k = 0; k < open.Count; k++)
        {
            groups.Union(2 * k, 2 * k + 1);
        }
        var byGroup = new SortedDictionary<int, List<int>>();
        for (int k = 0; k < open.Count; k++)
        {
            int root = groups.Find(2 * k);
            if (!byGroup.TryGetValue(root, out List<int>? runs))
            {
                runs = new List<int>();
                byGroup[root] = runs;
            }
            runs.Add(k);
        }
        foreach (List<int> runs in byGroup.Values.OrderBy(r => r[0]))
        {
            bool isCycle = runs.All(k => endsAtJoin[joins.Find(2 * k)] == 2 && endsAtJoin[joins.Find(2 * k + 1)] == 2);
            if (isCycle)
            {
                loops.Add(runs.Select(k => open[k]).ToList());
            }
        }
        return loops;
    }

    private sealed class UnionFind
    {
        private readonly int[] parent;

        public UnionFind(int count)
        {
            parent = Enumerable.Range(0, count).ToArray();
        }

        public int Find(int i)
        {
            while (parent[i] != i)
            {
                i = parent[i];
            }
            return i;
        }

        public void Union(int a, int b)
        {
            int ra = Find(a);
            int rb = Find(b);
            if (ra != rb)
            {
                parent[Math.Max(ra, rb)] = Math.Min(ra, rb); // smaller root wins, so results never depend on call order
            }
        }
    }
}
