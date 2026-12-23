using SitkaP1.Core.LandscapeFeatures.Authoring;
using static SitkaP1.Core.LandscapeFeatures.Tests.AuthoringFixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.Fixtures;
using static SitkaP1.Core.LandscapeFeatures.Tests.TestRunner;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

/// <summary>JSON layout serializer and the full Scenario 3-style reference layout.</summary>
internal static class AuthoringSerializerTests
{
    private const string Json = "authoring-json";
    private const string Scenario = "authoring-scenario3";

    public static void Register()
    {
        RegisterJson();
        RegisterScenario();
    }

    private static LandscapeLayoutLoadResult Load(string? json, LandscapeFeaturePlanner? planner) => LandscapeLayoutSerializer.Deserialize(json, planner);

    private static void Rejected(LandscapeLayoutLoadResult r, LayoutLoadErrorCode code, string what)
    {
        True(!r.Succeeded && r.Layout is null, $"{what} must be refused");
        Eq(code, r.Code, $"{what} code ({r.Message})");
        True(!string.IsNullOrWhiteSpace(r.Message), $"{what} has a message");
    }

    private static string Replace(string json, string oldText, string newText)
    {
        True(json.Contains(oldText, StringComparison.Ordinal), $"fixture text '{oldText}' present");
        int at = json.IndexOf(oldText, StringComparison.Ordinal);
        return json[..at] + newText + json[(at + oldText.Length)..];
    }

    private static void RegisterJson()
    {
        Add(Json, "serialize -> deserialize -> serialize is byte-identical, invariant and lossless for awkward doubles", () =>
        {
            LandscapeFeaturePlanner planner = RectPlanner();
            LandscapeFeatureLayout layout = Accept(planner.AddStream(LandscapeFeatureLayout.Empty,
                new[] { P(-10, 0.1 + 0.2), P(1.0 / 3.0, 33.333333333333336), P(110, 1e-7 + 33.3) }, 2.0000000000000004, 1.0000000000000002), "awkward stream");
            layout = Accept(planner.AddWalkingPath(layout, new[] { P(-0.0, 70.123456789012345), P(100, 70.98765432109876) }, 0.9999999999999999), "awkward path");
            string first = LandscapeLayoutSerializer.Serialize(layout);
            LandscapeLayoutLoadResult loaded = Load(first, planner);
            True(loaded.Succeeded, "loads: " + loaded.Message);
            string second = LandscapeLayoutSerializer.Serialize(loaded.Layout!);
            Eq(first, second, "byte-identical");
            True(!first.Contains('\r') && first.EndsWith("}\n", StringComparison.Ordinal), "LF line ends");
            StreamFeature a = layout.Streams[0];
            StreamFeature b = loaded.Layout!.Streams[0];
            for (int i = 0; i < a.Centreline.Count; i++)
            {
                True(a.Centreline[i].X.Equals(b.Centreline[i].X) && a.Centreline[i].Z.Equals(b.Centreline[i].Z), $"point {i} exact");
            }
            True(a.CorridorWidthM.Equals(b.CorridorWidthM) && a.WetMarginWidthM.Equals(b.WetMarginWidthM), "sizes exact");
            True(BitConverter.DoubleToInt64Bits(loaded.Layout!.Paths[0].Centreline[0].X) == BitConverter.DoubleToInt64Bits(-0.0), "negative zero kept");
            True(first.Contains("\"version\": 1", StringComparison.Ordinal) && first.Contains(LandscapeLayoutSerializer.FormatName, StringComparison.Ordinal), "version tagged");
        });

        Add(Json, "malformed JSON, wrong format or version, and wrong shapes are structured refusals", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            string json = LandscapeLayoutSerializer.Serialize(layout);
            Rejected(Load(null, planner), LayoutLoadErrorCode.MissingInput, "null text");
            Rejected(Load(json, null), LayoutLoadErrorCode.MissingPlanner, "no planner");
            Rejected(Load(json[..(json.Length / 2)], planner), LayoutLoadErrorCode.MalformedJson, "truncated");
            Rejected(Load("", planner), LayoutLoadErrorCode.MalformedJson, "empty");
            Rejected(Load("// note\n" + json, planner), LayoutLoadErrorCode.MalformedJson, "comment");
            Rejected(Load(Replace(json, "]\n}", "],\n}"), planner), LayoutLoadErrorCode.MalformedJson, "trailing comma");
            Rejected(Load("[]", planner), LayoutLoadErrorCode.WrongType, "array root");
            Rejected(Load(Replace(json, LandscapeLayoutSerializer.FormatName, "something-else"), planner), LayoutLoadErrorCode.WrongFormat, "wrong format");
            Rejected(Load(Replace(json, "\"version\": 1", "\"version\": 2"), planner), LayoutLoadErrorCode.UnsupportedVersion, "version 2");
            Rejected(Load(Replace(json, "\"version\": 1", "\"version\": \"1\""), planner), LayoutLoadErrorCode.UnsupportedVersion, "version as text");
            Rejected(Load(Replace(json, "\"version\": 1", "\"version\": 1.5"), planner), LayoutLoadErrorCode.UnsupportedVersion, "version 1.5");
            Rejected(Load(Replace(json, "\"version\": 1,", ""), planner), LayoutLoadErrorCode.MissingField, "no version");
            Rejected(Load(Replace(json, "\"wetMarginWidthM\": 1.5, ", ""), planner), LayoutLoadErrorCode.MissingField, "missing field");
            Rejected(Load(Replace(json, "\"pathId\": \"PTH-001\", ", ""), planner), LayoutLoadErrorCode.MissingField, "missing optional reference field");
            Rejected(Load(Replace(json, "\"version\": 1,", "\"version\": 1, \"extra\": 0,"), planner), LayoutLoadErrorCode.UnknownField, "unknown field");
            Rejected(Load(Replace(json, "\"spanM\": 4,", "\"spanM\": 4, \"spanM\": 4,"), planner), LayoutLoadErrorCode.DuplicateField, "repeated field");
            Rejected(Load(Replace(json, "\"spanM\": 4,", "\"spanM\": \"4\","), planner), LayoutLoadErrorCode.WrongType, "number as text");
            Rejected(Load(Replace(json, "\"closed\": true", "\"closed\": 1"), planner), LayoutLoadErrorCode.WrongType, "bool as number");
            Rejected(Load(Replace(json, "\"streams\": [", "\"streams\": {\"a\": ["), planner), LayoutLoadErrorCode.MalformedJson, "broken nesting");
        });

        Add(Json, "unknown enum values, non-finite numbers, bad ids, duplicates and dangling references are refused, never repaired", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            string json = LandscapeLayoutSerializer.Serialize(layout);
            Rejected(Load(Replace(json, "\"DeerFence\"", "\"Deerfence\""), planner), LayoutLoadErrorCode.UnknownEnumValue, "misspelt kind");
            Rejected(Load(Replace(json, "\"state\": \"Closed\"", "\"state\": \"Ajar\""), planner), LayoutLoadErrorCode.UnknownEnumValue, "unknown gate state");
            Rejected(Load(Replace(json, "\"state\": \"Closed\"", "\"state\": 0"), planner), LayoutLoadErrorCode.WrongType, "numeric enum");
            Rejected(Load(Replace(json, "\"status\": \"Intact\"", "\"status\": \"1\""), planner), LayoutLoadErrorCode.UnknownEnumValue, "enum number as text");
            Rejected(Load(Replace(json, "\"spanM\": 4,", "\"spanM\": 1e400,"), planner), LayoutLoadErrorCode.NonFiniteNumber, "overflowing number");
            Rejected(Load(Replace(json, "\"spanM\": 4,", "\"spanM\": NaN,"), planner), LayoutLoadErrorCode.MalformedJson, "bare NaN");
            Rejected(Load(Replace(json, "\"spanM\": 4,", "\"spanM\": \"NaN\","), planner), LayoutLoadErrorCode.WrongType, "NaN as text");
            Rejected(Load(json.Replace("STR-001", "STR-01", StringComparison.Ordinal), planner), LayoutLoadErrorCode.InvalidId, "non-canonical id");
            Rejected(Load(Replace(json, "\"id\": \"STL-002\"", "\"id\": \"STL-001\""), planner), LayoutLoadErrorCode.DuplicateId, "duplicate stile id");
            Rejected(Load(Replace(json, "\"id\": \"STL-002\"", "\"id\": \"FEN-001\""), planner), LayoutLoadErrorCode.InvalidId, "fence id used for a stile");
            Rejected(Load(Replace(json, "\"streamId\": \"STR-001\"", "\"streamId\": \"STR-009\""), planner), LayoutLoadErrorCode.DanglingReference, "bridge on a missing stream");
            Rejected(Load(Replace(json, "\"pathId\": \"PTH-001\"", "\"pathId\": \"PTH-009\""), planner), LayoutLoadErrorCode.DanglingReference, "bridge for a missing path");
            Rejected(Load(Replace(json, "\"gateId\": \"GAT-001\"", "\"gateId\": \"GAT-009\""), planner), LayoutLoadErrorCode.DanglingReference, "opening holding a missing gate");
            LandscapeLayoutLoadResult machine = Load(Replace(json, "\"isMachineRoute\": false", "\"isMachineRoute\": true"), planner);
            Rejected(machine, LayoutLoadErrorCode.RuleViolation, "machine-route path");
            Eq(PlacementReasonCode.PathCannotBeMachineRoute, machine.RuleCode, "machine route rule");
        });

        Add(Json, "a loaded layout must pass the same rules as a placed one", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            string json = LandscapeLayoutSerializer.Serialize(layout);
            void Rule(string edited, PlacementReasonCode rule, string what)
            {
                LandscapeLayoutLoadResult r = Load(edited, planner);
                Rejected(r, LayoutLoadErrorCode.RuleViolation, what);
                Eq(rule, r.RuleCode, what + " rule");
            }
            Rule(Replace(json, "\"stream\": 2", "\"stream\": 1"), PlacementReasonCode.IdCounterBehind, "counter behind an id");
            Rule(Replace(json, "\"spanM\": 4,", "\"spanM\": 5,"), PlacementReasonCode.SizeOutOfRange, "span 5 m");
            Rule(Replace(json, "\"deckWidthM\": 1.4", "\"deckWidthM\": 1.5"), PlacementReasonCode.SizeOutOfRange, "deck 1.5 m");
            Rule(Replace(json, "\"clearOpeningM\": 4", "\"clearOpeningM\": 3.5"), PlacementReasonCode.SizeOutOfRange, "narrowed gate");
            Rule(Replace(json, "\"widthM\": 4, \"gateId\"", "\"widthM\": 3, \"gateId\""), PlacementReasonCode.SizeOutOfRange, "narrowed opening");
            Rule(Replace(json, "\"corridorWidthM\": 4", "\"corridorWidthM\": 7"), PlacementReasonCode.SizeOutOfRange, "corridor 7 m");
            Rule(Replace(json, "\"bearingDeg\": 0, \"spanM\"", "\"bearingDeg\": 60, \"spanM\""), PlacementReasonCode.BridgeTooSkewed, "skewed bridge");
            Rule(Replace(json, "\"bearingDeg\": 0, \"spanM\"", "\"bearingDeg\": 180, \"spanM\""), PlacementReasonCode.SizeOutOfRange, "bearing not folded");
            string movedOpening = System.Text.RegularExpressions.Regex.Replace(json,
                "(\"id\": \"OPN-001\", \"segment\": 0, \"centreStationM\": )[^,]+", "${1}106");
            True(movedOpening != json, "opening edit applied");
            Rule(movedOpening, PlacementReasonCode.FenceBlocksRack, "opening moved off the rack");
            Rule(Replace(json, "\"parentFenceId\": \"FEN-001\"", "\"parentFenceId\": null"), PlacementReasonCode.GateFenceMismatch, "gate detached from its opening");
            var otherRacks = new LandscapeFeaturePlanner(Scenario3Boundary(), new[] { Scenario3Rack(), new RackCentrelineInput("R-02", new[] { P(30, -10), P(30, 20) }, 4.0) });
            LandscapeLayoutLoadResult blocked = Load(json, otherRacks);
            Rejected(blocked, LayoutLoadErrorCode.RuleViolation, "a new rack under the fence");
            Eq(PlacementReasonCode.FenceBlocksRack, blocked.RuleCode, "fence now blocks R-02");
        });
    }

    private static void RegisterScenario()
    {
        Add(Scenario, "Scenario 3 layout: stream, path, footbridge, perimeter deer fence, entry gate and stiles all accepted", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            Accept(planner.ValidateLayout(layout), "valid layout");
            SeqEq(new[] { "STR-001", "PTH-001", "BRG-001", "FEN-001", "GAT-001" }, layout.AllFeatures.Select(f => f.Id), "feature ids");
            FenceFeature fence = layout.Fences.Single();
            SeqEq(new[] { "OPN-001" }, fence.GateOpenings.Select(o => o.Id), "opening");
            SeqEq(new[] { "STL-001", "STL-002" }, fence.StilePoints.Select(s => s.Id), "stiles");
            ApproxEq(100.0, layout.EntryGates[0].Position.X, 1e-9, "gate sits over the rack");
            StreamPathCrossing crossing = planner.DetectStreamPathCrossings(layout).Single();
            True(crossing.IsBridged && crossing.BridgeId == "BRG-001", "the crossing is bridged");
        });

        Add(Scenario, "Scenario 3 layout round-trips byte-identically and the loaded copy passes every rule", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            string first = LandscapeLayoutSerializer.Serialize(layout);
            LandscapeLayoutLoadResult loaded = LandscapeLayoutSerializer.Deserialize(first, planner);
            True(loaded.Succeeded, "loads: " + loaded.Message);
            Eq(first, LandscapeLayoutSerializer.Serialize(loaded.Layout!), "byte-identical");
            Accept(planner.ValidateLayout(loaded.Layout), "loaded copy valid");
            Eq(DeerEnclosureStatus.EnclosedProtected, planner.EvaluateDeerEnclosure(loaded.Layout).Status, "loaded copy still protected");
        });

        Add(Scenario, "Scenario 3 layout reads EnclosedProtected; opening the gate or breaching the fence removes protection", () =>
        {
            (LandscapeFeaturePlanner planner, LandscapeFeatureLayout layout) = BuildScenario3();
            DeerEnclosureResult result = planner.EvaluateDeerEnclosure(layout);
            Eq(DeerEnclosureStatus.EnclosedProtected, result.Status, "protected");
            SeqEq(new[] { "FEN-001" }, result.LoopFenceIds, "loop");
            Eq(DeerEnclosureStatus.EnclosedButGateOpenOrBreached,
                planner.EvaluateDeerEnclosure(Accept(planner.SetEntryGateState(layout, "GAT-001", EntryGateState.Open), "open")).Status, "gate open");
            Eq(DeerEnclosureStatus.EnclosedButGateOpenOrBreached,
                planner.EvaluateDeerEnclosure(Accept(planner.SetFenceStatus(layout, "FEN-001", LandscapeFenceStatus.Breached), "breach")).Status, "breached");
            Eq(DeerEnclosureStatus.Unfenced,
                planner.EvaluateDeerEnclosure(Accept(planner.SetFenceStatus(layout, "FEN-001", LandscapeFenceStatus.Planned), "planned")).Status, "planned only");
        });

        Add(Scenario, "Scenario 3 starting trees: none left in the stream, path or abutments, survivors unchanged and in order", () =>
        {
            (_, LandscapeFeatureLayout layout) = BuildScenario3();
            List<LandscapeTreeInput> candidates = Scenario3Candidates();
            IReadOnlyList<LandscapeTreeInput> kept = LandscapeTreeExclusionService.FilterStartingTrees(candidates, layout);
            True(kept.Count > 9000 && kept.Count < candidates.Count, $"most trees survive ({kept.Count} of {candidates.Count})");
            StreamFeature stream = layout.Streams[0];
            WalkingPathFeature path = layout.Paths[0];
            FootbridgeFeature bridge = layout.Footbridges[0];
            int index = -1;
            foreach (LandscapeTreeInput t in kept)
            {
                int at = candidates.IndexOf(t);
                True(at > index, "original order kept");
                index = at;
                var p = P(t.X, t.Z);
                True(AuthoringGeometry.DistanceToPolyline(p, stream.Centreline, false) > stream.CorridorWidthM / 2.0, $"{t.TreeId} not in the stream");
                True(AuthoringGeometry.DistanceToPolyline(p, path.Centreline, false) > path.WidthM / 2.0, $"{t.TreeId} not on the path");
                True(bridge.FullFootprint.All(piece => ConvexPieces.DistanceTo(piece, p) > 0.0), $"{t.TreeId} not on the bridge or abutments");
            }
            var dropped = candidates.Except(kept).ToList();
            True(dropped.Any(t => AuthoringGeometry.DistanceToPolyline(P(t.X, t.Z), stream.Centreline, false) < 1.0), "stream trees were dropped");
            True(dropped.Any(t => AuthoringGeometry.DistanceToPolyline(P(t.X, t.Z), path.Centreline, false) < 0.5 && Math.Abs(t.Z - 39.5) > 5), "path trees were dropped");
            True(dropped.Any(t => bridge.AbutmentFootprints.Any(a => ConvexPieces.DistanceTo(a, P(t.X, t.Z)) == 0.0)), "abutment trees were dropped");
        });

        Add(Scenario, "authoring digest is deterministic", () =>
        {
            Eq(AuthoringFixtures.Digest(), AuthoringFixtures.Digest(), "same digest twice");
        });
    }
}
