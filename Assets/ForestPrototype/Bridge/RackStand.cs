using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.InputSystem;
using Object = UnityEngine.Object;

// Display-only stems. No ForestTree, growth records, work orders or save data.
internal sealed class RackStand
{
    sealed class Stem
    {
        public string id, species, mark, form, assessment, name;
        // The engine's own words for the stem's form, its timber quality and its place in the canopy.
        public string defect, quality, vigour;
        public int rack;
        public float height, dbh, radius;
        // How deep the model itself reaches below its pivot, where it brings its own short burial.
        public float burial;
        public bool living, fallback, buffer;
        public Transform root;
        // Where the engine puts the stem: its Y is the height above the ground, not the ground's own height.
        public Vector3 foot;
        public GameObject paint;
    }

    readonly Dictionary<Collider, Stem> stems = new();
    // Extra aimable bark of a stem (a young oak's leader inside its crown).
    readonly Dictionary<Collider, Stem> branches = new();
    // Bark above the soil that a raised aim can still pick out: marks go on at
    // 1.5–2 m, and the crown's higher branches stay out of the way.
    const float AimedBranchHeight = 2.5f;
    readonly RackPaintMarks marks = new();
    public bool Previewing { get; private set; }

    bool HasProposedGap() => byId.Values.Any(t => t.living && !t.buffer && t.mark == "PendingFell");

    public void TogglePreview(RackDisplay display)
    {
        if (Previewing) { EndPreview(); return; }
        if (!session.CanMark || display.Raised || !HasProposedGap()) return;
        Previewing = true;
        ringsFor = null;
    }

    public void EndPreview()
    {
        if (Previewing) ringsFor = null;
        Previewing = false;
    }

    // Paint leaving the nozzle in the player's hand: a count and where it lands.
    int strokes;
    Vector3 aimed;
    readonly RackSession session;
    readonly Func<int, RackCandidates> candidatesFor;
    readonly ForestTreeSpawner art;
    readonly Camera view;
    readonly ResourceRequest[] preload;
    readonly Dictionary<string, Stem> byId = new();
    readonly RackLesson lesson = new();
    readonly bool logField = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";
    // The shape of the ground, or null where it is flat.
    RackTerrain hills;
    RackMaps maps;
    readonly HashSet<string> lifted = new();
    Stem inspection, target;
    string spray;
    bool lockedLastFrame;
    public string Spray => spray switch {
        "CropTree" => "Crop (blue)", "HabitatTree" => "Habitat (white)", "PendingFell" => "Fell (orange)", _ => "none"
    };
    // Transient messages, on a clock that runs only while the walk is on screen.
    readonly RackNotices notices = new();
    RackPlanting planting;
    Vector2[] saplingPoints;

    public void ClosePlanting()
    {
        planting?.Dispose();
        planting = null;
    }

    readonly RackRelease release = new();
    // Paint waits for confirmation. A comparison must also respect a pending clear or replacement.
    bool Comparable(Stem tree) => tree != null && tree.living &&
        RackCompetitors.Inspects(tree.mark, session.Intended(tree.id, tree.mark), tree.buffer);

    string RingCrop => release.Compared is string id && Comparable(byId[id]) ? id : focus.Crop;
    // Where the walker stands is independent of the host's fixed permission to mark.
    int currentRack;
    Rect rackArea;
    float middle;
    RackFieldVisit field;
    RackGroundPin groundPin;
    RackSurveyStake stake;
    bool opening;
    // The picture both maps share, prepared while the walk loads. The menu that gives it also owns it.
    internal RackOverhead Overhead;
    internal void DismissIntroduction() => opening = false;
    RackHalfReport half;
    (object Rivals, object Candidates, int Marks, int Intent, bool Updating)? halfFor;
    IReadOnlyList<string> suggested = Array.Empty<string>();
    (object Candidates, int Marks, bool Added)? suggestedFor;
    // The first walk of Rack 1, or null on any other walk.
    RackFirstWalk first;
    RackFirstReport firstReport;
    int looked;
    (object Rivals, object Candidates, int Marks, int Release, int Looked)? firstFor;
    RackStep currentStep;
    internal static bool TracksHalf(RackSession session) =>
        session.Replicate && !session.ObserveOnly && !session.Approved;

    public RackStand(RackSession session, ForestTreeSpawner art, ResourceRequest[] preload)
    {
        this.preload = preload;
        this.session = session;
        candidatesFor = session.CandidatesFor;
        this.art = art;
        view = Camera.main;
    }

    public IEnumerator<float> PlantRack(ForestPlayer player, JObject snapshot)
    {
        maps = new RackMaps(snapshot);
        var neighbours = session.ReadScenery(maps.RackCount);
        var pruning = session.ReadPrunedHeights(lifted);
        // Read once. The ground of a woodland never changes: another woodland is another session, which ends this walk.
        hills = RackTerrain.Read(snapshot["stand"]["elevationGrid"]);
        if (session.FirstWalk) first = new RackFirstWalk();
        currentRack = session.Rack;
        rackArea = maps.Get(session.Rack).Bounds;
        middle = rackArea.center.y;
        session.Confirmed += Confirm;
        session.Refreshed += Refresh;
        session.Notice += text => notices.Post(text, NoticeLevel.Error);
        session.Hint += text =>
        {
            if (text == RackSession.NewRivalNote)
            {
                notices.Post(text, NoticeLevel.Error);
                return;
            }
            int marks = markChanges;
            bool sending = session.Sending;
            Notify(text, () => marks == markChanges && sending == session.Sending);
        };
        // Prepare the maps' trees in the waits below, before the walk is on screen.
        var overhead = Overhead?.Load(maps.Summaries);
        var bounds = snapshot["stand"]["bounds"];
        var rack = snapshot["rack"]["bounds"];
        var centre = Centre(rack);
        var active = maps.Get(session.Rack);
        // The dashed half is always south of the middle, even on an empty draft.
        if (session.Replicate) centre.z += Mathf.Min(5.5f, active.Bounds.height * .2f);
        float width = Number(bounds, "maxXM") - Number(bounds, "minXM");
        float depth = Number(bounds, "maxZM") - Number(bounds, "minZM");
        if (width <= 0 || depth <= 0 || !(snapshot["trees"] is JArray trees)) throw new FormatException();
        while (!pruning.IsCompleted || Array.Exists(preload, request => !request.isDone))
        {
            overhead?.MoveNext();
            yield return 0f;
        }
        var prunedHeights = pruning.Result;
        var ids = new HashSet<string>();
        int buffer = 0;
        foreach (JObject item in trees)
        {
            var stem = Plant(item, prunedHeights);
            if (RackSession.HasLift(item)) lifted.Add(stem.id);
            if (!ids.Add(stem.id)) throw new FormatException();
            byId.Add(stem.id, stem);
            if (stem.buffer) buffer++;
            if (ids.Count % 32 != 0) continue;
            overhead?.MoveNext();
            yield return .9f * ids.Count / trees.Count;
        }
        yield return .9f;
        Debug.Log("CCF_RACK_SITKA_FORMS " + Forms(stem => stem.species == "sitka-spruce"));
        Debug.Log("CCF_RACK_BROADLEAF_FORMS " + Forms(stem => stem.species != "sitka-spruce"));
        var trunks = new List<(Vector3, float)>();
        foreach (var stem in stems.Values) trunks.Add((stem.foot, stem.dbh));
        var area = new Rect(Number(bounds, "minXM"), Number(bounds, "minZM"), width, depth);
        var feet = RackSaplings.Feet(snapshot["plantedSaplings"]);
        saplingPoints = feet.Select(f => new Vector2(f.position.x, f.position.z)).ToArray();
        foreach (var stem in stems.Values)
            if (stem.burial > 0) feet.Add((stem.foot, RackRelief.FootRadius(stem.dbh, !stem.living, RackBroadleafForms.IsHabitat(stem.form))));
        // Whether any tree or stump the engine sent is of another species than Sitka. The mixed-woodland scenery
        // follows from that alone, so a pure Sitka stand looks as it always has.
        bool mixedWood = stems.Values.Any(stem => stem.species != "sitka-spruce") || snapshot["stumps"] is JArray cutTrees &&
            cutTrees.Any(cut => cut["speciesId"]?.Value<string>() is string species && species != "sitka-spruce");
        var canopyTrees = stems.Values.Select(stem => new RackUndergrowthSites.Trunk(
            stem.foot, stem.dbh, stem.radius, stem.living, stem.species == "sitka-spruce", stem.species)).ToList();
        var cuts = RackStumps.Cuts(snapshot);
        var ground = new RackGround(area, trunks, feet, view, canopyTrees, cuts,
            mixedWood ? bank => RackHarvestDressing.GateX(bank, rackArea, trunks) : null, hills);
        foreach (var stem in stems.Values)
        {
            if (hills != null) StandOnHill(stem, ground.Relief);
            else if (stem.burial > 0) stem.root.position += Vector3.up * ground.Relief.Lift(stem.root.position, stem.burial);
            ground.RootMoss.Add(stem.root, stem.id, stem.dbh, stem.living, stem.form);
        }
        float steepest = 0;
        foreach (var (p, radius) in feet) steepest = Mathf.Max(steepest, ground.Relief.SteepestSlope(p.x, p.z, radius));
        Debug.Log(FormattableString.Invariant($"CCF_RACK_FEET count={feet.Count} steepest={steepest:F4} covered={RackRelief.CoveredM:F3}"));
        // Planted saplings are scenery: not stems, so they take no marks and do not block walking.
        RackSaplings.Plant(snapshot["plantedSaplings"], ground.Relief);
        RackStumps.Plant(snapshot, ground);
        // The engine's young trees, bramble, bracken and light on the floor, if it sent any. Drawn once:
        // a year cannot pass during a walk, and a later reading only brings marks, ranks and candidates.
        var report = RackRegeneration.Read(snapshot["regeneration"]);
        if (report != null) foreach (var cell in report.Cells)
        {
            cell.Rack = session.Rack;
            cell.Footprint = active;
        }
        // The main 25 m buffer already includes trees, stumps, planted saplings
        // and individual natural plants. Only the ground grid stops at the rack.
        while (!neighbours.IsCompleted)
        {
            overhead?.MoveNext();
            yield return .9f;
        }
        while (overhead?.MoveNext() == true) yield return .9f;
        maps.CompleteWalk(trees, neighbours.Result, prunedHeights);
        foreach (var other in neighbours.Result)
        {
            if (other == null) continue;
            var map = maps.Get((int)other["rack"]["index"]);
            var extra = RackRegeneration.Read(other["regeneration"]);
            if (extra == null || !(report ??= new RackRegeneration()).Include(extra, map, (string)other["rack"]["areaId"]))
                Debug.Log($"CCF_NEIGHBOUR_FLOOR_UNAVAILABLE rack={map.Rack + 1}");
        }
        report?.SetFloorBounds(area, ground.Area);
        ground.Lighten(report);
        Vector3 pinFoot = default;
        groundPin = RackGroundPin.Read(snapshot, neighbours.Result);
        if (groundPin != null)
        {
            var point = groundPin.Point;
            pinFoot = new Vector3(point.x, ground.SurfaceHeight(point.x, point.y), point.y);
            if (logField) Debug.Log(FormattableString.Invariant($"CCF_GROUND_PIN x={pinFoot.x:R} y={pinFoot.y:R} z={pinFoot.z:R}"));
        }
        if (session.Visit is not (RackVisit.Free or RackVisit.First))
            field = new RackFieldVisit(session.Visit, session.Year, active, snapshot, report);
        if (logField && field?.Destination is Vector2 lessonPoint)
            Debug.Log(FormattableString.Invariant($"CCF_FIELD_TARGET x={lessonPoint.x:R} z={lessonPoint.y:R}"));
        // Approach from inside the rack. Reuse the normal collision-safe search below.
        if (field?.Destination is Vector2 destination)
        {
            var towardCentre = (rackArea.center - destination).normalized;
            if (towardCentre == Vector2.zero) towardCentre = Vector2.down;
            var approach = destination + towardCentre * 3.4f;
            centre = new Vector3(approach.x, 0, approach.y);
        }
        // Gap plants and loose floor pieces are scenery too, and follow the crowns, stumps and saplings above.
        undergrowth = RackUndergrowth.Plant(snapshot, area, ground.Relief, stems.Values.Select(stem => new RackUndergrowthSites.Trunk(
            stem.root.position, stem.dbh, stem.radius, stem.living, stem.species == "sitka-spruce", stem.species)).ToList(),
            OldStand(stems.Values.Where(stem => stem.living).Select(stem => stem.height)), report, mixedWood, ground.Gate, maps.Summaries, ground.RootMoss.Cushion, groundPin?.Point);
        undergrowth.pieces = ground.Daylight.FloorWood(undergrowth.pieces);
        if (ground.Gate is float gate) RackHarvestDressing.Enter(ground.Area, gate, ground.Relief, cuts);
        yield return .95f;
        ground.Show();
        // Neighbouring racks can add a species. This also draws the first picture.
        overhead = Overhead?.Prepare(maps.Summaries, currentRack, maps.Count == maps.RackCount);
        while (overhead?.MoveNext() == true) yield return .95f;
        yield return 1f;
        Physics.SyncTransforms();
        bool approachPin = session.Year >= 8 && groundPin != null;
        if (session.PlantingWalk)
            planting = new RackPlanting(session, active, ground, report, notices, snapshot["plannedPlanting"]);
        var young = approachPin ? undergrowth.YoungTreePositions().Concat(saplingPoints)
            .Concat(planting?.MapPoints ?? Array.Empty<Vector2>()).ToArray() : null;
        // Stumps and fallen logs are scenery without walk colliders.
        bool Clear(Vector3 point, bool forPin)
        {
            if (forPin || session.Replicate || session.Visit == RackVisit.FollowUp)
            {
                if (point.x < rackArea.xMin + 1 || point.x > rackArea.xMax - 1 ||
                    point.z < rackArea.yMin + 1 || point.z > rackArea.yMax - 1 ||
                    session.Replicate && point.z < middle) return false;
                foreach (var cut in cuts)
                    if (Vector2.Distance(new(point.x, point.z), new(cut.position.x, cut.position.z)) < 1 + cut.dbh / 200) return false;
                foreach (var (log, radius) in ground.Relief.Obstacles)
                    if (Vector2.Distance(new(point.x, point.z), new(log.x, log.z)) < .65f + radius) return false;
            }
            float height = Mathf.Max(1, .65f / ground.Up(point.x, point.z).y);
            return !Physics.CheckSphere(point + Vector3.up * height, .6f);
        }

        Vector3 UsualStart()
        {
            if (session.Visit == RackVisit.FollowUp && field.Destination is Vector2 goal &&
                FollowUpStart(goal, field.CropPoint, point => Clear(point, false)) is Vector3 viewpoint)
                return viewpoint;
            Vector3 start = OnGround(centre);
            for (int i = 0; i < 256; i++)
            {
                float angle = i * 2.4f;
                start = OnGround(centre + new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * (.25f * Mathf.Sqrt(i)));
                if (Clear(start, false)) break;
            }
            return start;
        }
        Vector3 start = approachPin
            ? PinStart(groundPin, active, ground.Area, pinFoot, young, trunks, OnGround, p => Clear(p, true), UsualStart)
            : UsualStart();
        if (groundPin != null)
        {
            stake = new RackSurveyStake(groundPin.Point, start, ground.Relief, trunks,
                undergrowth.YoungTreePositions(), saplingPoints);
            stake.Place(planting?.MapPoints);
        }
        // The eye is inside the walker's body, and a steep look down at a low mark would land on it.
        player.gameObject.layer = LayerMask.NameToLayer("Ignore Raycast");
        var capsule = player.GetComponent<CharacterController>();
        capsule.enabled = false;
        // The round foot of the body rests on a slope a little above the ground under its middle.
        player.transform.position = start + Vector3.up * (.05f + (capsule.radius + capsule.skinWidth) * (1 / ground.Up(start.x, start.z).y - 1));
        capsule.enabled = true;
        player.WalkOn(hills);
        Stem nearest = null;
        float best = float.MaxValue;
        foreach (var stem in stems.Values)
        {
            if (stem.buffer || !stem.living) continue;
            float score = Mathf.Abs(Vector3.Distance(stem.root.position, start) - 2.4f);
            if (score >= best) continue;
            best = score;
            nearest = stem;
        }
        if (approachPin) player.LookToward(pinFoot);
        else if (field?.Destination is Vector2 place)
            player.LookToward(OnGround(new Vector3(place.x, 0, place.y)) + Vector3.up * .55f);
        else if (session.Replicate) player.LookToward(OnGround(start + Vector3.back * 5) + Vector3.up * 1.1f);
        else if (nearest != null) player.LookToward(nearest.root.position + Vector3.up * 1.4f);
        GuideRings(ground);
        opening = first != null && session.StartedUnmarked;
        Debug.Log($"CCF_BRIDGE_STAND rack={session.Rack} stems={stems.Count} buffer={buffer} approved={session.Approved}");
    }

    internal static Vector3 PinStart(RackGroundPin pin, RackMapSummary rack, Rect area, Vector3 target,
        Vector2[] young, List<(Vector3, float)> trunks, Func<Vector3, Vector3> onGround,
        Func<Vector3, bool> clear, Func<Vector3> usualStart)
    {
        Vector3 Foot(Vector2 p) => onGround(new Vector3(p.x, 0, p.y));
        bool Room(Vector2 foot)
        {
            float edge = RackHedge.HalfWidth + .3f;
            if (foot.x < area.xMin + edge || foot.x > area.xMax - edge ||
                foot.y < area.yMin + edge || foot.y > area.yMax - edge) return false;
            foreach (var sapling in young)
                if (Vector2.Distance(foot, sapling) < .6f) return false;
            foreach (var (trunk, dbh) in trunks)
                if (Vector2.Distance(foot, new Vector2(trunk.x, trunk.z)) < .6f + dbh * .0075f) return false;
            return clear(Foot(foot));
        }
        float Obstruction(Vector2 p)
        {
            var eye = Foot(p) + Vector3.up * 1.68f;
            var ray = target + Vector3.up * .15f - eye;
            return Physics.SphereCast(eye, .12f, ray.normalized, out var hit, ray.magnitude)
                ? 1 - hit.distance / ray.magnitude : 0;
        }
        // A waymark is optional. Dense cover must not prevent the walk opening.
        return pin.Approach(rack, Room, Obstruction) is Vector2 point ? Foot(point) : usualStart();
    }

    // Look past the stump to the retained trunk, a little to the left of the
    // reticle. Prefer a clear view of both over any particular compass bearing.
    Vector3? FollowUpStart(Vector2 goal, Vector2? crop, Func<Vector3, bool> clear)
    {
        bool Visible(Vector3 from, Vector2 point)
        {
            var eye = from + Vector3.up * 1.65f;
            var ray = OnGround(new Vector3(point.x, 0, point.y)) + Vector3.up - eye;
            return !Physics.SphereCast(eye, .28f, ray.normalized, out _, ray.magnitude - .7f);
        }

        Vector3? best = null;
        float score = float.MaxValue;
        for (int i = 0; i < 48; i++)
        {
            float angle = i * Mathf.PI / 24;
            var back = new Vector2(Mathf.Sin(angle), Mathf.Cos(angle));
            for (float distance = 5.5f; distance >= 4; distance -= .5f)
            {
                var point = goal + back * distance;
                var foot = OnGround(new Vector3(point.x, 0, point.y));
                if (!clear(foot)) continue;
                float cost = 5.5f - distance + .02f * Vector2.Distance(point, rackArea.center);
                if (!Visible(foot, goal)) cost += 100;
                if (crop is Vector2 tree && tree != goal)
                {
                    float bearing = Vector2.SignedAngle(-back, tree - point);
                    cost += Mathf.Abs(bearing - 10) * .25f;
                    if (!Visible(foot, tree)) cost += 50;
                }
                if (cost >= score) continue;
                best = foot;
                score = cost;
            }
        }
        return best;
    }

    // These are wayfinding hints, never forestry assessments or aim colliders.
    // Whole-rack suggestions and the teaching cue share the local rival mesh.
    MeshFilter ringFilter;
    readonly RingMesh rings = new();
    RackGround surface;
    // Rebuild only when the local group, an engine ranking or a mark changes.
    readonly RackLensFocus focus = new();
    (string Crop, string Habitat, bool CropOn, bool HabitatOn, object Ranks, RackCandidates Candidates, int Marks, int Intent)? ringsFor;
    string selected, aimedGroup;
    float aimedSeconds;
    float fade;
    MeshRenderer ringRenderer;
    RackUndergrowth undergrowth;
    Material overPlants;
    static readonly int Visibility = Shader.PropertyToID("_Visibility");
    int markChanges;

    void GuideRings(RackGround ground)
    {
        surface = ground;
        var ink = new Material(Resources.Load<Shader>("RackRing"));
        var holder = new GameObject("Tutorial base rings");
        ringFilter = holder.AddComponent<MeshFilter>();
        ringFilter.sharedMesh = new Mesh { name = "Tutorial base rings", indexFormat = UnityEngine.Rendering.IndexFormat.UInt32 };
        var renderer = ringRenderer = holder.AddComponent<MeshRenderer>();
        // Unity draws the last submesh once per extra material. The second
        // draw fills only fragments hidden by visible low plants (stencil 1).
        overPlants = new Material(ink);
        overPlants.SetInt("_DepthTest", (int)UnityEngine.Rendering.CompareFunction.Greater);
        overPlants.SetInt("_CoverTest", (int)UnityEngine.Rendering.CompareFunction.Equal);
        renderer.sharedMaterials = new[] { ink, overPlants };
        renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        renderer.receiveShadows = false;
        renderer.enabled = false;
    }

#if UNITY_EDITOR
    // Which ring a tree gets, if any. Marks always show their own ring; an unmarked tree shows one
    // only as a ranked rival of the Crop Tree being released or as the engine's candidate for this step.
    // A rival keeps its ring at every step: the guide moving on after one mark does not make the others
    // stop competing. focusRank is the tree's rank among the rivals of the Crop Tree being released,
    // bestRank its best rank for any Crop Tree; 0 means unranked. The engine gives ranks only, so
    // nothing else is shown.
    internal static (RingKind Kind, int Rank)? RingFor(RackStep step, string mark, bool cropCandidate,
        bool habitatCandidate, int focusRank, int bestRank)
    {
        switch (mark)
        {
            case "CropTree": return (RingKind.Crop, 0);
            case "HabitatTree": return (RingKind.Habitat, 0);
            case "PendingFell" or "ApprovedFell": return (RingKind.Pending, focusRank > 0 ? focusRank : bestRank);
            case "": break;
            default: return null;
        }
        if (focusRank > 0) return (RingKind.Competitor, focusRank);
        switch (step)
        {
            case RackStep.Crop or RackStep.HalfCrop:
                return cropCandidate ? (RingKind.CropCandidate, 0) : null;
            case RackStep.Habitat or RackStep.HalfHabitat:
                return habitatCandidate ? (RingKind.HabitatCandidate, 0) : null;
            case RackStep.Explore or RackStep.Inspect or RackStep.Return:
                return cropCandidate ? (RingKind.CropCandidate, 0) : habitatCandidate ? (RingKind.HabitatCandidate, 0) : null;
            default:
                return null;
        }
    }

#endif

    // A thin line needs to be nearly solid to read on the litter. What is still to be decided (a
    // candidate or a competitor) is a little stronger than a mark already made. These are base values for the
    // tint here. The shader fades in the group together.
    internal const float SuggestAlpha = .92f, MarkedAlpha = .74f;

    internal static Color RingTint(RingKind kind, int rank, bool marked)
    {
        Color colour = RackRings.Colour(kind, rank);
        colour.a = marked ? MarkedAlpha : SuggestAlpha;
        return colour;
    }

    // Mesh vertex colours reach the shader as they are, so in a linear colour space project they
    // must be converted from the sRGB values the rest of the HUD uses. (The old LineRenderer rings
    // were converted by Unity.) Without this, red rival rings show as tan and blue as pale blue.
    internal static Color VertexColour(Color colour, ColorSpace space) => space == ColorSpace.Linear ? colour.linear : colour;

    void UpdateRings(RackLens lens, bool wildlife, Vector2 here, Vector2 heading, bool guideVisible)
    {
        if (surface == null) return;
        bool on = lens == RackLens.On;
        bool home = currentRack == session.Rack;
        focus.Begin(on && home, here, heading);
        Vector2 At(Stem t) => new(t.foot.x, t.foot.z);
        if (on && home)
        {
            // Lens focus reaches a little beyond paint. Never extend the spray ray.
            var sight = target;
            if (sight == null && Cursor.lockState == CursorLockMode.Locked)
                sight = Sighted(RackLensFocus.Reach, out _);
            string aimedCrop = Comparable(sight) ? sight.id : null;
            if (aimedCrop != aimedGroup)
            {
                aimedGroup = aimedCrop;
                aimedSeconds = 0;
            }
            aimedSeconds += Mathf.Min(.1f, Time.unscaledDeltaTime);
            // Passing the aim across a second blue trunk must not flash its group.
            if (focus.Crop != null && aimedSeconds < .18f) aimedCrop = null;
            string chosen = selected ?? aimedCrop;
            if (chosen == null && focus.Crop == null && sight == null && Comparable(inspection)) chosen = inspection.id;
            if (aimedCrop != null && aimedCrop != release.Compared) release.EndComparison();
            bool looking = Cursor.lockState == CursorLockMode.Locked;
            foreach (var t in byId.Values)
            {
                if (t.mark != "CropTree" || !Comparable(t)) continue;
                if (looking || t.id == chosen || t.id == focus.Crop)
                    focus.Consider(t.id, At(t), true, t.id == chosen);
            }
            // A direct trunk hit outranks the facing cone. A deliberately held group
            // still follows the walker while they look at its rivals.
            if (sight != null && aimedGroup == null) focus.SuppressPreview();
        }
        else aimedGroup = null;
        selected = null;
        focus.End();
        string habitat = firstReport?.SpotlightMark == "HabitatTree" ? firstReport.Spotlight : null;
        if (!home || !guideVisible) habitat = null;
        bool habitatOn = wildlife;
        var candidates = session.CandidatesFor(currentRack);
        // An explicit trunk click works without enabling the lens or its candidate rings.
        if (release.Compared is string crop && (!home || Vector2.Distance(here, At(byId[crop])) > RackCompetitors.Reach))
            release.EndComparison();
        var now = (RingCrop, habitat, on, habitatOn, (object)session.Ranks, candidates, markChanges, session.IntentVersion);
        if (!ringsFor.Equals(now))
        {
            if (ringsFor?.Crop != RingCrop) fade = 0;
            ringsFor = now;
            BuildRings(habitat, on, habitatOn, candidates);
        }
        ringRenderer.enabled = rings.Triangles.Count > 0;
        string group = RingCrop;
        undergrowth.ShowRingCover = (group != null && ringRenderer.enabled) || planting?.NeedsCover == true;
        if (!ringRenderer.enabled || group == null) return;
        float metres = Vector2.Distance(here, At(byId[group]));
        fade = Mathf.MoveTowards(fade, 1, Time.unscaledDeltaTime * 4);
        float opacity = Mathf.SmoothStep(0, 1, fade) * (release.Compared != null ? 1 : focus.Strength(metres));
        ringRenderer.sharedMaterial.SetFloat(Visibility, opacity);
        overPlants.SetFloat(Visibility, opacity);
        if (logField)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_LENS {0} {1:F3} {2:F3}", group, metres, opacity);
    }

    // Keep the checklist and the lens in sync even while a mark is awaiting confirmation.
    bool CanShowSuggestion(Stem tree, int rack, RackCandidates candidates) =>
        tree.rack == rack + 1 && tree.living && tree.mark == "" && !candidates.Marked(tree.id) &&
        session.Intended(tree.id, tree.mark) == "";

    // During this lesson the Habitat Lens should never direct a spray outside the dashed half.
    bool HabitatSuggestion(Stem tree, RackCandidates candidates) =>
        candidates.Habitat(tree.id) && (!TracksHalf(session) || tree.buffer || tree.foot.z < middle);

    void BuildRings(string habitat, bool cropOn, bool habitatOn, RackCandidates candidates)
    {
        rings.Clear();
        void Add(Stem t, RingKind kind, int rank, float opacity, float apart = 0)
        {
            var tint = RingTint(kind, rank, t.mark != "");
            tint.a *= opacity;
            RackRings.Append(rings, t.root.position, RackRings.Footprint(t.radius, t.dbh) + apart, kind,
                VertexColour(tint, QualitySettings.activeColorSpace), surface.SurfaceHeight, hills == null ? null : surface.Up,
                independent: kind == RingKind.Pending && rank == 0);
        }
        if (habitat != null) Add(byId[habitat], RingKind.HabitatFocus, 0, 1, 2 * RackRings.Apart);
        if (cropOn || habitatOn)
            foreach (var t in byId.Values)
            {
                if (!CanShowSuggestion(t, currentRack, candidates)) continue;
                bool crop = cropOn && candidates.Crop(t.id);
                bool wildlife = habitatOn && HabitatSuggestion(t, candidates);
                if (crop) Add(t, RingKind.CropCandidate, 0, 1);
                if (wildlife) Add(t, RingKind.HabitatCandidate, 0, 1, crop ? RackRings.Apart : 0);
            }
        if (RingCrop != null) Add(byId[RingCrop], RingKind.Crop, 0, 1);
        if (RingCrop != null && session.Ranks.TryGetValue(RingCrop, out var ranked))
            foreach (var rival in ranked)
                if (byId.TryGetValue(rival.Id, out var t) && t.id != habitat && Blocked(t) == null &&
                    t.mark is "" or "PendingFell")
                    Add(t, t.mark == "" ? RingKind.Competitor : RingKind.Pending, rival.Rank, .79f,
                        t.mark == "" && (cropOn && candidates.Crop(t.id) || habitatOn && HabitatSuggestion(t, candidates))
                            ? 2 * RackRings.Apart : 0);
        // A plan footprint, not a prediction of light. Keep the whole tree, its paint and its shadow.
        if (Previewing)
            foreach (var t in byId.Values)
                if (t.living && !t.buffer && t.mark == "PendingFell")
                    Add(t, RingKind.Pending, 0, 1);
        rings.Fill(ringFilter.sharedMesh);
    }

    string Forms(Func<Stem, bool> include)
    {
        var forms = new SortedDictionary<string, int>(StringComparer.Ordinal);
        foreach (var stem in stems.Values)
            if (stem.form != null && include(stem)) forms[stem.form] = forms.TryGetValue(stem.form, out int n) ? n + 1 : 1;
        return string.Join(" ", forms.Select(pair => pair.Key + "=" + pair.Value));
    }

    // Half of the living stems reach the height where fallen logs belong.
    static bool OldStand(IEnumerable<float> heights)
    {
        var sorted = heights.OrderBy(h => h).ToList();
        return sorted.Count > 0 && sorted[sorted.Count / 2] >= RackFallenLogs.MatureHeightM;
    }

    // A mature tree's roots follow the slope. The thin foot of a young one, and a snag's, go a little deeper instead.
    static void StandOnHill(Stem stem, RackRelief relief)
    {
        var tree = stem.living && stem.height >= RackYoungForms.MatureFromM ? stem.root.GetComponentInChildren<WoodlandSpruce>() : null;
        float radius = stem.burial > 0 ? RackRelief.FootRadius(stem.dbh, !stem.living, RackBroadleafForms.IsHabitat(stem.form)) : RackRelief.FlareRadius(stem.dbh);
        var (slope, lift) = relief.Stand(stem.root.position, stem.burial, radius, tree ? RackRelief.MostRootSlope : 0);
        if (tree) tree.Root(slope);
        stem.root.position += Vector3.up * lift;
    }

    // The same place at the height of the ground there.
    Vector3 OnGround(Vector3 p) => hills == null ? p : new Vector3(p.x, hills.Height(p.x, p.z), p.z);

    static Vector3 Centre(JToken b) => new Vector3((Number(b, "minXM") + Number(b, "maxXM")) / 2, 0,
                                                    (Number(b, "minZM") + Number(b, "maxZM")) / 2);

    internal static float Number(JToken item, string key)
    {
        var value = item[key];
        if (value == null || (value.Type != JTokenType.Float && value.Type != JTokenType.Integer) ||
            !float.IsFinite((float)value)) throw new FormatException();
        return (float)value;
    }

    internal static bool Flag(JToken item, string key) =>
        item[key]?.Type == JTokenType.Boolean ? (bool)item[key] : throw new FormatException();

    internal static string Text(JToken item, string key) =>
        item[key]?.Type == JTokenType.String && !string.IsNullOrWhiteSpace((string)item[key])
            ? (string)item[key] : throw new FormatException();

    Stem Plant(JObject item, Dictionary<string, float> prunedHeights)
    {
        var stem = new Stem {
            id = Text(item, "treeId"), species = Text(item, "speciesId"), height = Number(item, "heightM"),
            dbh = Number(item, "dbhCm"), radius = Number(item, "crownRadiusM"),
            buffer = Flag(item, "inBuffer"), living = Flag(item, "isLiving")
        };
        Text(item, "areaId");
        if (stem.id.Length > 256 || stem.species.Length > 128) throw new FormatException();
        if (item["rackIndex"]?.Type != JTokenType.Integer || stem.height <= 0 || stem.dbh <= 0 ||
            stem.radius < 0 || (stem.living && stem.radius == 0)) throw new FormatException();
        stem.rack = (int)item["rackIndex"] + 1;
        bool crop = Flag(item, "cropTree"), habitat = Flag(item, "habitatTree");
        stem.buffer |= stem.rack != session.Rack + 1;
        stem.mark = RackSession.Mark(item);
        stem.name = Name(stem.rack, stem.id);
        stem.assessment = !stem.living ? "Standing dead" : item["form"] is JObject traits
            ? $"{traits["defectNote"]} · {traits["timberQualityClass"]} · {traits["crownVigor"]}"
                .Replace("Class", "Class ").Replace("CoDominant", "Co-dominant")
            : "Form not assessed";
        if (stem.living && item["form"] is JObject own)
            (stem.defect, stem.quality, stem.vigour) = (own["defectNote"]?.ToString(), own["timberQualityClass"]?.ToString(), own["crownVigor"]?.ToString());
        stem.root = new GameObject("Rack stem").transform;
        stem.foot = new Vector3(Number(item, "xM"), Number(item, "yM"), Number(item, "zM"));
        stem.root.position = hills == null ? stem.foot : stem.foot + Vector3.up * hills.Height(stem.foot.x, stem.foot.z);
        var trunk = stem.root.gameObject.AddComponent<CapsuleCollider>();
        trunk.radius = stem.dbh / 200;
        trunk.height = stem.height;
        trunk.center = Vector3.up * (stem.height / 2);
        stems.Add(trunk, stem);
        string visualForm = stem.living && stem.species == "sitka-spruce" && item.ContainsKey("sitkaVisualForm")
            ? Text(item, "sitkaVisualForm") : null;
        if (!stem.living)
        {
            ShowSnag(stem);
        }
        else if (RackYoungForms.Pick(stem.species, stem.height, visualForm, habitat) is string young)
        {
            stem.form = "Young" + young;
            var tree = RackYoungForms.Create(stem.id, young, stem.root);
            tree.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            stem.burial = RackYoungForms.Burial(tree, young, stem.height);
            AimAtBark(tree, trunk, stem);
        }
        else if (RackBroadleafForms.Shows(stem.species, stem.id, habitat))
        {
            var tree = RackBroadleafForms.Create(stem.id, stem.species, stem.height, stem.root, habitat, crop,
                out stem.form);
            tree.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            stem.burial = RackBroadleafForms.Burial(tree, stem.form, stem.height);
            // On a young oak the trunk model ends near 1.2 m and the stem goes
            // on inside the crown, so its bark is aimable up to marking height.
            if (AimAtBark(tree, trunk, stem))
            {
                var leader = tree.GetComponent<RackBroadleafStem>().BranchCollider(AimedBranchHeight);
                if (leader) branches.Add(leader, stem);
            }
        }
        else if (RackMixedForms.Shows(stem.species))
        {
            stem.form = RackMixedForms.Pick(stem.species, stem.id, stem.height, stem.radius, habitat, crop);
            var tree = RackMixedForms.Create(stem.id, stem.form, stem.root);
            tree.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            stem.burial = RackMixedForms.Burial(tree, stem.height);
            AimAtBark(tree, trunk, stem);
        }
        else
        {
            var broadleaf = art.MatureDisplay(stem.species);
            if (broadleaf) Broadleaf(stem, broadleaf);
            else
            {
                stem.fallback = stem.species != "sitka-spruce";
                // A Sitka takes one of the workshop forms; any other species keeps the B10 interior model.
                var spruce = stem.fallback ? WoodlandSpruce.Create(stem.id, stem.root)
                    : RackSitkaForms.Create(stem.id, stem.root, habitat, crop,
                        visualForm, out stem.form, stem.quality);
                spruce.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
                AimAtBark(spruce, trunk, stem);
            }
        }
        if (stem.living && stem.species is "sitka-spruce" or "scots-pine")
        {
            var tree = stem.root.GetComponentInChildren<WoodlandSpruce>();
            float cut = RackSession.PrunedHeight(item);
            if (cut == 0 && prunedHeights != null) prunedHeights.TryGetValue(stem.id, out cut);
            RackDeadBranches.Attach(tree, stem.id, stem.form, stem.dbh, cut);
        }
        if (!session.ObserveOnly && stem.living && stem.mark == "" && !stem.buffer) marks.Warm(stem.root);
        Paint(stem, stem.mark);
        if (stems.Count <= 3 || stems.Count % 100 == 0)
            Debug.Log(FormattableString.Invariant($"CCF_RACK_SAMPLE n={stems.Count} {stem.species} position={stem.root.position:F3} height={trunk.height} dbh={trunk.radius * 200} radius={stem.radius}"));
        return stem;
    }

    // Swept, forked and thin young stems leave the soil pivot's axis, so aim at
    // (and walk into) the visible trunk rather than a vertical capsule. Straight
    // models have no RackBroadleafStem and keep the capsule.
    bool AimAtBark(WoodlandSpruce tree, Collider capsule, Stem stem)
    {
        var shape = tree.GetComponent<RackBroadleafStem>();
        var bark = shape ? shape.TrunkCollider() : null;
        if (!bark) return false;
        stems.Remove(capsule);
        Object.Destroy(capsule);
        stems.Add(bark, stem);
        return true;
    }

    static void Broadleaf(Stem stem, GameObject prefab)
    {
        var tree = Object.Instantiate(prefab, stem.root, false);
        foreach (var collider in tree.GetComponentsInChildren<Collider>()) collider.enabled = false;
        SitkaFoliage.Apply(tree);
        var renderers = tree.GetComponentsInChildren<Renderer>();
        Bounds bounds = renderers[0].bounds;
        foreach (var part in renderers) bounds.Encapsulate(part.bounds);
        float crown = stem.radius / Mathf.Max(bounds.extents.x, bounds.extents.z);
        tree.transform.localScale = new Vector3(crown, stem.height / bounds.size.y, crown);
        tree.transform.localRotation = Quaternion.Euler(0, Mathf.Repeat(stem.root.position.x * 139f, 360f), 0);
        foreach (var part in renderers) WoodlandSpruce.StyleExisting(part, stem.id);
    }

    void ShowSnag(Stem stem)
    {
        bool broadleaf = RackUndergrowthSites.Broadleaf(stem.species);
        var (model, scale) = broadleaf ? BroadleafSnag(stem.height, stem.dbh) : Snag(stem.height, stem.dbh);
        var snag = Object.Instantiate(Resources.Load<GameObject>((broadleaf ? "MixedWoodland/" : "AgedWood/") + model), stem.root, false);
        snag.transform.localScale = scale;
        float turn = ((WoodlandSpruce.Variation(stem.id) >> 8) & 255) / 255f;
        snag.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        stem.form = model;
        stem.burial = RackRelief.BurialM * scale.y;
        // The conifer snags are dead Sitka. A dead Scots pine borrows them, and says so.
        stem.fallback = !broadleaf && stem.species != "sitka-spruce";
    }

    // Dead oak, beech, birch and alder: a tall one keeps its broken limbs, a short one is a hollow shell.
    internal static (string model, Vector3 scale) BroadleafSnag(float heightM, float dbhCm)
    {
        bool tall = heightM >= 11;
        float height = heightM / (tall ? 13.803f : 8.035f);
        float width = dbhCm * .01f / GirthAt(tall ? TallGirth : HollowGirth, 1.3f / height);
        return (tall ? "BroadleafSnagTall" : "BroadleafSnagHollow", new Vector3(width, height, width));
    }

    // Diameters of the delivered broadleaf boles at .7, 1, 1.3, 2, 3, 4, 5 and 6 model metres.
    static readonly float[] BoleHeights = { .7f, 1, 1.3f, 2, 3, 4, 5, 6 };
    static readonly float[] TallGirth = { .680f, .632f, .600f, .580f, .558f, .537f, .509f, .482f };
    static readonly float[] HollowGirth = { .904f, .821f, .775f, .774f, .740f, .696f, .657f, .629f };

    static float GirthAt(float[] girths, float at)
    {
        int i = 1;
        while (i < BoleHeights.Length - 1 && at > BoleHeights[i]) i++;
        return Mathf.Lerp(girths[i - 1], girths[i], Mathf.InverseLerp(BoleHeights[i - 1], BoleHeights[i], at));
    }

    // Management reports a standing dead tree's height and girth but no decay
    // class. A tall one takes the snapped, still barked model and a short one the
    // rotten stub, each fitted to the reported height and to the girth at 1.3 m.
    internal static (string model, Vector3 scale) Snag(float heightM, float dbhCm)
    {
        bool tall = heightM >= 12;
        float height = heightM / (tall ? 16.255f : 8.037f);
        float at = 1.3f / height;
        // Diameters of the delivered boles, in model metres, from 0.7 m up.
        float girth = tall ? Mathf.Lerp(.4735f, .377f, Mathf.InverseLerp(.7f, 5, at))
            : Mathf.Lerp(.5746f, .3451f, Mathf.InverseLerp(.7f, 7, at));
        float width = dbhCm * .01f / girth;
        return (tall ? "SnagTall" : "SnagShort", new Vector3(width, height, width));
    }

    void Paint(Stem stem, string mark)
    {
        // The same path handles initial planting, a confirmed spray, undo and a refreshed snapshot.
        if (stem.paint) marks.Remove(stem.paint);
        stem.paint = mark == "" ? null : marks.Apply(stem.root, stem.height, stem.dbh, mark, art.BarkMaterial);
    }

    // Management's own name for a tree: the rack in its order, then the last
    // number of the ID without zeros. A planted tree keeps its P.
    internal static string Name(int rack, string id)
    {
        var digits = Regex.Match(id, @"0*([0-9]+)[^0-9]*\z");
        string number = digits.Success ? digits.Groups[1].Value : "?";
        return $"Rack {rack} · Tree {(id.StartsWith("PL-", StringComparison.Ordinal) ? "P" : "")}{number}";
    }

    // Retain the original engine term for badge classification.
    internal static string PlainForm(string text) => text?.Replace("stem", "trunk").Replace("Stem", "Trunk").Replace("Straight bole", "Straight trunk");

    internal static string Species(string species) => species switch {
        "sitka-spruce" => "Sitka spruce", "beech" => "European beech", "sessile-oak" => "Sessile oak",
        "scots-pine" => "Scots pine", "downy-birch" => "Downy birch", "common-alder" => "Common alder",
        _ => "Other species"
    };

    internal static string Label(string mark) => mark switch {
        "CropTree" => "Crop Tree", "HabitatTree" => "Habitat", "PendingFell" => "Marked to Fell",
        "ApprovedFell" => "Approved Fell", "ClearMark" => "Mark Removed", _ => null
    };

    // Local feedback about the last key or click. applies: whether it is still true, should it have
    // to wait for the message on screen.
    void Notify(string text, Func<bool> applies) => notices.Post(text, NoticeLevel.Hint, applies);

    // sprayed: the player's own new mark, not one that Undo or a refresh brings.
    void ApplyMark(string id, string actual, bool sprayed)
    {
        var stem = byId[id];
        markChanges++;
        stem.mark = actual;
        release.Marked(id, actual, sprayed, crop => byId[crop].mark == "CropTree" && byId[crop].living);
        maps.Confirm(id, actual);
        field?.RefreshCrop(maps.Get(session.Rack));
        Paint(stem, actual);
    }

    // A snapshot refresh reconciles paint but is not a lesson gesture.
    void Refresh(string id, string actual)
    {
        ApplyMark(id, actual, sprayed: false);
        lesson.Refresh(id);
    }

    void Confirm(string id, string actual)
    {
        ApplyMark(id, actual, sprayed: !session.UndoConfirmed);
        if (session.Teaching) lesson.Confirm(id, actual);
        if (actual == "CropTree" && !session.UndoConfirmed)
        {
            selected = id;
            // Compare just this group. A later ranks snapshot rebuilds its rings.
            if (RackPreferences.AutoShow) release.Compare(id, session.CanMark);
        }
        string before = spray;
        spray = RackGestures.AfterConfirm(spray, actual, session.UndoConfirmed, session.AutoFell);
        notices.Post(session.NewCrop(id) ? RackSession.NewCropNote :
            actual == "" ? "Mark cleared." : Label(actual) + " recorded in the draft." +
            (spray != before ? " The orange can is ready if a rival needs removing." : ""),
            applies: () => byId[id].mark == actual);
    }

    static string Blocked(Stem tree) => Blocked(tree.buffer, tree.living, tree.height);

    internal static string Blocked(bool neighbour, bool living, float height) =>
        neighbour ? "You can only mark trees in the rack where you started." :
        !living ? "Standing dead. Choose a living tree." :
        height < RackPaintMarks.MinimumMarkableStem ? "Too short for paint clear of the soil (under 0.8 m)." : null;

    public void Command(RackCommand command)
    {
        if (command == RackCommand.CloseInspect) CloseInspection();
        else if (session.CanMark)
        {
            if (command is RackCommand.Crop or RackCommand.Habitat or RackCommand.Fell)
            {
                if (opening) return;
                planting?.Stow();
            }
            switch (command)
            {
                case RackCommand.Crop: spray = RackGestures.Equip(spray, "CropTree"); break;
                case RackCommand.Habitat: spray = RackGestures.Equip(spray, "HabitatTree"); break;
                case RackCommand.Fell: spray = RackGestures.Equip(spray, "PendingFell"); break;
                default:
                    if (command == RackCommand.Retry && lesson.Tree != null &&
                        byId[lesson.Tree].mark == "CropTree")
                    {
                        var lessonTree = byId[lesson.Tree];
                        Notify("Right-click the blue ring to clear it, or practise on another tree.", () => lessonTree.mark == "CropTree");
                    }
                    lesson.Navigate(command);
                    break;
            }
        }
    }

    void Gesture(Keyboard keys, Mouse mouse)
    {
        if (keys?.uKey.wasPressedThisFrame == true || keys?.backspaceKey.wasPressedThisFrame == true)
        {
            session.Undo();
            return;
        }
        string key = keys?.cKey.wasPressedThisFrame == true ? "CropTree" :
            keys?.hKey.wasPressedThisFrame == true ? "HabitatTree" :
            keys?.xKey.wasPressedThisFrame == true ? "PendingFell" : null;
        if (key != null)
        {
            spray = RackGestures.Equip(spray, key);
            return;
        }
        bool left = mouse?.leftButton.wasPressedThisFrame == true;
        bool right = mouse?.rightButton.wasPressedThisFrame == true;
        if (!left && !right) return;
        // What a hint is about: this trunk (or none), as it is marked now, with this can.
        var tree = target;
        string can = spray, mark = target?.mark;
        bool Same() => target == tree && tree?.mark == mark && spray == can;
        if (tree != null && Blocked(tree) is string reason) { Notify(reason, Same); return; }
        if (tree == null)
        {
            if (left && spray != null) Notify("Aim at a trunk within 4 m.", Same);
            return;
        }
        string current = session.Intended(tree.id, tree.mark);
        var intent = RackGestures.Intent(current, spray, left, right);
        if (intent != null)
        {
            SprayTree(tree.id, intent);
        }
        else if (right) Notify("No mark to clear.", Same);
        else if (left && spray != null) Notify("Already marked " + Label(spray) + ".", Same);
    }

    internal void SprayTree(string id, string intent)
    {
        // Use the trunk base, even if the player is standing across the line.
        // Leave clears, undo and the existing protection for earlier marks alone.
        if (intent == "HabitatTree" && TracksHalf(session) && byId[id].foot.z >= middle)
        {
            notices.Post("First half. Choose an unmarked tree inside the dashed half on the tablet.", NoticeLevel.Error);
            return;
        }
        if (session.Propose(id, intent) && intent != "") strokes++;
    }

    string pendingInspection;
    float aimSeconds;
    RackCanWheel wheel;

    internal void FollowInspection(string aimedId, bool clicked, float elapsed)
    {
        if (inspection == null) return;
        if (aimedId != pendingInspection)
        {
            pendingInspection = aimedId;
            aimSeconds = 0;
        }
        if (aimedId == null || aimedId == inspection.id) return;
        aimSeconds += Mathf.Min(elapsed, .1f);
        if (clicked || aimSeconds >= .22f) Look(aimedId, deliberate: false);
    }

    public void SuspendInput()
    {
        planting?.Hide();
        lockedLastFrame = false;
        wheel = default;
    }

    public bool Teaching => session.Teaching;

#if UNITY_EDITOR
    // The counts the guide teaches towards, or null for free marking. Once the second-half step has
    // passed, the Woodland Map still sends the replicate stage but no objective: that walk is free
    // marking, with no targets and no section. A pocket walk without an objective keeps the old counts.
    internal static RackCounts? GuideTargets(bool teaching, bool replicate, RackCounts? objective) =>
        !teaching ? null : objective ?? (replicate ? null : new RackCounts(1, 1, 2));
#endif

    public bool Inspecting => inspection != null;

    void CloseInspection() => inspection = null;

    public bool Escape(RackDisplay display)
    {
        if (!display.Raised && planting?.Active == true)
        {
            planting.Stow();
            return !display.ReturnRequested;
        }
        if (RackKeys.Escape(inspection != null && !display.Raised) != RackEscape.CloseInspection) return false;
        CloseInspection();
        return true;
    }

    // A later visit can repaint a blue trunk within normal spray reach.
    // Outside that reach the same click still compares its group.
    bool RepaintingCrop(Stem tree) => session.CanMark && session.Year > 0 &&
        Comparable(tree) && spray is "HabitatTree" or "PendingFell";

    bool ClickedCrop(Mouse mouse)
    {
        if (mouse?.leftButton.wasPressedThisFrame != true) return false;
        if (RepaintingCrop(target))
        {
            FocusTrunk(target.id);
            return false;
        }
        if (target != null) return ClickedCrop(target.id);
        // Beyond paint reach only a direct hit on a Crop Tree can start a comparison.
        var distant = Sighted(RackCompetitors.Reach, out _);
        return Comparable(distant) && ClickedCrop(distant.id);
    }

    internal bool ClickedCrop(string id)
    {
        var tree = byId[id];
        if (!Comparable(tree))
        {
            FocusTrunk(id);
            // Show the aimed tree without advancing the lesson's E inspection.
            if (spray == null) Look(id, deliberate: false);
            return false;
        }
        inspection = null;
        EndPreview();
        release.Compare(id, session.CanMark);
        selected = id;
        return true;
    }

    // The stem under the middle of the view, through its bark or a low branch, and where the look lands.
    Stem Sighted(float reach, out Vector3 at)
    {
        bool lands = Physics.Raycast(view.transform.position, view.transform.forward, out var hit, reach);
        at = hit.point;
        return lands && (stems.TryGetValue(hit.collider, out var stem) || branches.TryGetValue(hit.collider, out stem)) ? stem : null;
    }

    const float MarkingReach = 4;
    internal string SightedTree => Sighted(MarkingReach, out _)?.id;

    (Stem Tree, int Marks) inspectionFor;
    RackInspection sheet;

    RackInspection Inspection()
    {
        var t = inspection;
        if (t == null) return null;
        var now = (t, markChanges);
        if (inspectionFor.Equals(now)) return sheet;
        inspectionFor = now;
        sheet = new RackInspection(t.name, t.species, t.mark, t.living, t.dbh, t.height,
            t.defect, t.quality, t.vigour, t.radius, t.buffer);
        return sheet;
    }

    // A Crop Tree whose list has not arrived, or a reading a newer mark overtook, is asked for again
    // while the walk is idle: soon at first, then less often, so a bridge without lists is not nagged.
    float nextReading = FirstReading, readingWait = FirstReading;
    const float FirstReading = 2, LongestReading = 30;

    void KeepReading(float seconds)
    {
        nextReading -= seconds;
        if (nextReading > 0) return;
        bool owed = session.ReadingOwed || byId.Values.Any(t => t.mark == "CropTree" && t.living && !t.buffer && !session.Rivals.ContainsKey(t.id));
        readingWait = owed ? Mathf.Min(readingWait * 2, LongestReading) : FirstReading;
        nextReading = readingWait;
        if (owed) session.RequestRivals();
    }

    // The dashed outline is a reference, never a click test.
    public void TabletPicked(bool insideSection, RackDisplay display)
    {
        if (TracksHalf(session) && display.Raised && !insideSection)
            Notify("The dashed outline shows the second half.", () => display.Raised);
    }

    (RackCandidates Source, int Rack, int Marks, int Intent, bool Habitat)? lensFor;
    string[] lensSuggestions;
    IReadOnlyList<string> LensSuggestions(bool habitat)
    {
        var candidates = session.CandidatesFor(currentRack);
        var key = (candidates, currentRack, markChanges, session.IntentVersion, habitat);
        if (!lensFor.Equals(key))
        {
            lensFor = key;
            lensSuggestions = byId.Values.Where(t => CanShowSuggestion(t, currentRack, candidates) &&
                (habitat ? HabitatSuggestion(t, candidates) : candidates.Crop(t.id)))
                .Select(t => t.id).ToArray();
        }
        return lensSuggestions;
    }

    void Suggestions()
    {
        var now = ((object)session.Candidates, markChanges, session.AddedCrop);
        if (suggestedFor.Equals(now)) return;
        suggestedFor = now;
        suggested = session.AddedCrop ? Array.Empty<string>() : byId.Values
            .Where(t => Blocked(t) == null && t.mark == "" && session.Candidates.Crop(t.id) &&
                (!TracksHalf(session) || t.foot.z < middle))
            .Select(t => t.id).ToArray();
    }

    RackHalfReport SecondHalf()
    {
        if (!TracksHalf(session)) return null;
        bool updating = session.Sending || session.ReadingOwed || session.Candidates == RackCandidates.None;
        var now = ((object)session.Rivals, (object)session.Candidates, markChanges, session.IntentVersion, updating);
        if (halfFor.Equals(now)) return half;
        halfFor = now;
        var trees = byId.Values.Where(t => !t.buffer).Select(t => new RackHalfTree(t.id, t.foot.z, t.living, t.mark,
            Blocked(t) == null, session.Candidates.Crop(t.id))).ToList();
        // Count the current draft, including marks still there on a return walk.
        // The old quota-based completion flag is not part of this lesson.
        half = RackHalf.Evaluate(trees, new RackHalfBaseline(null, null, null), session.Rivals, middle, 0, session.Approved);
        half.Updating = updating;
        half.HabitatSuggested = byId.Values.Any(t => CanShowSuggestion(t, session.Rack, session.Candidates) &&
            HabitatSuggestion(t, session.Candidates));
        return half;
    }

    // A reply (including Undo) can arrive while the pause card is up, when RenderHud is idle.
    internal bool OpeningComplete => FirstReport()?.Complete == true;
    internal bool ReturnLocked
    {
        get
        {
            // StartMarks contains only paintable trees. Allow for the starter, rival and habitat.
            if (!session.WelcomeFirstWalk || session.Finished || session.StartMarks.Count < RackFirstWalk.Asked + 3)
                return false;
            var report = FirstReport();
            if (report == null) return false;
            // Do not mistake a ranking in flight for a missing list. Never require an unavailable rival.
            return session.Sending || !report.Complete && !report.NoRival && (!report.Awaiting || session.ReadingRivals);
        }
    }

    // Where the first walk stands, or null on any other. Made again only when something it reads has changed.
    RackFirstReport FirstReport()
    {
        if (first == null || !session.CanMark) return null;
        var now = ((object)session.Rivals, (object)session.Candidates, markChanges, release.Version, looked);
        if (firstFor.Equals(now)) return firstReport;
        firstFor = now;
        var trees = byId.Values.Where(t => !t.buffer).Select(t => new RackFirstTree(t.id, t.mark, Blocked(t) == null,
            session.Candidates.Crop(t.id), session.Candidates.Habitat(t.id), t.vigour is "Dominant" or "CoDominant")).ToList();
        var report = first.Follow(trees, session.Rivals, release.Active);
        report.Rack = $"Rack {session.Rack + 1}";
        report.CoarseBranches = report.HabitatTree != null && byId[report.HabitatTree].defect == "Coarse branching";
        firstReport = report;
        return report;
    }

    // Only deliberate input changes the comparison. The Inspector can also
    // follow the can automatically as the walker looks from rival to rival.
    void FocusTrunk(string id)
    {
        if (Comparable(byId[id]))
        {
            if (release.Compared != id) release.EndComparison();
            selected = id;
            return;
        }
        selected = null;
        bool RivalOf(string crop) => session.Rivals.TryGetValue(crop, out var group) && group.Contains(id);
        if (focus.Crop != null && !RivalOf(focus.Crop)) focus.Dismiss();
        if (release.Compared != null && !RivalOf(release.Compared)) release.EndComparison();
    }

    // A click can open the record while the lesson is still waiting for E.
    bool AwaitingInspection(string id) => currentStep == RackStep.FirstInspect && firstReport?.Spotlight == id;

    internal void InspectAimed(string id)
    {
        if (id != null && inspection?.id != id) FocusTrunk(id);
        Look(inspection?.id == id && !AwaitingInspection(id) ? null : id);
    }

    internal void Look(string id, bool deliberate = true)
    {
        pendingInspection = null;
        aimSeconds = 0;
        inspection = id == null ? null : byId[id];
        if (!deliberate || inspection == null) return;
        if (Comparable(inspection)) selected = id;
        if (first == null) return;
        first.Inspect(id);
        looked++;
    }

    // Only on a click. Ignore low branch colliders, but never pick through terrain or a nearer trunk.
    internal string TrunkUnder(Vector2 pointer)
    {
        float nearest = 40;
        string id = null;
        foreach (var hit in Physics.RaycastAll(view.ScreenPointToRay(pointer), nearest))
        {
            if (hit.distance >= nearest || branches.ContainsKey(hit.collider)) continue;
            nearest = hit.distance;
            id = stems.TryGetValue(hit.collider, out var stem) ? stem.id : null;
        }
        return id;
    }

    internal bool TabletKey(RackDisplay display, TabletPage key)
    {
        if (display.Raised && (key == TabletPage.Map || display.Page == key))
        {
            Lower(display);
            return true;
        }
        // The first lesson asks for E before it introduces the Field Tablet.
        // Keep the measurements on foot. Tab still opens the map at any time.
        if (key == TabletPage.Tree && first != null && !display.Raised)
        {
            string tree = SightedTree;
            if (tree == null && !Inspecting) return false;
            InspectAimed(tree);
            return true;
        }
        if (key == TabletPage.Tree) return OpenTree(display, SightedTree);
        display.Open(TabletPage.Map);
        display.ShowTabletHelpOnce();
        return true;
    }

    public bool OpenTree(RackDisplay display, string id)
    {
        if (id == null || !byId.ContainsKey(id)) return false;
        FocusTrunk(id);
        Look(id);
        display.Inspect(id);
        return true;
    }

    public void Lower(RackDisplay display)
    {
        Look(null);
        if (display.Raised) display.Toggle();
        SuspendInput();
    }

    public void CycleLens(RackDisplay display)
    {
        if (!display.CycleLens(currentStep)) return;
        release.EndComparison();
        if (display.Hud == FootHud.Hidden)
            Notify(RackLenses.Name(display.Lens(currentStep)), () => display.Hud == FootHud.Hidden);
    }

    RackCue Destination(RackDisplay display, Vector2 here, Vector2 heading)
    {
        var pin = display.Waypoint;
        if (pin.Id != null && byId.TryGetValue(pin.Id, out var pinned)) pin.CheckMark(pinned.mark);
        RackCue lesson = default;
        if (!opening)
        {
            if (field?.Destination is Vector2 place)
            {
                lesson = new RackCue(field.Label, null, place, here, heading);
            }
            else if (firstReport?.Spotlight is string id)
            {
                var t = byId[id];
                lesson = new RackCue(RackCoach.Short(t.name), id, new Vector2(t.foot.x, t.foot.z), here, heading);
            }
        }
        var chosen = pin.Id == null ? default : new RackCue(pin.Label, pin.Id, pin.Point, here, heading);
        return RackCue.Choose(lesson, chosen);
    }

    MeshRenderer waypointRenderer;

    Mesh waypointMesh;
    (string Id, Vector2 Point)? waypointFor;

    void ShowDestination(RackCue cue)
    {
        if (!cue.Shown)
        {
            if (waypointRenderer) waypointRenderer.enabled = false;
            return;
        }
        if (!waypointRenderer)
        {
            var holder = new GameObject("Waypoint");
            holder.transform.SetParent(ringFilter.transform, false);
            waypointMesh = new Mesh { name = "Root ring" };
            holder.AddComponent<MeshFilter>().sharedMesh = waypointMesh;
            waypointRenderer = holder.AddComponent<MeshRenderer>();
            waypointRenderer.sharedMaterial = new Material(Resources.Load<Shader>("RackWaypoint"));
            waypointRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            waypointRenderer.receiveShadows = false;
            waypointFor = null;
        }
        var key = (cue.Id, cue.Point);
        if (!waypointFor.Equals(key))
        {
            float? bark = cue.Id != null && byId.TryGetValue(cue.Id, out var tree) ? tree.dbh * .005f : null;
            RackRings.RootRing(waypointMesh, cue.Point, bark, surface.SurfaceHeight, surface.Up);
            waypointFor = key;
        }
        waypointRenderer.sharedMaterial.SetFloat("_Width", RackRings.WaypointWidth(cue.DistanceM));
        waypointRenderer.enabled = true;
    }

    static string Measurements(Stem tree) =>
        FormattableString.Invariant($"DBH {tree.dbh:F1} cm · Height {FormatHeight(tree.height)} m");

    internal static string FormatHeight(float heightM) =>
        heightM < RackPaintMarks.MinimumMarkableStem
            ? FormattableString.Invariant($"{Mathf.Min(0.79f, Mathf.Floor(heightM * 100f) / 100f):F2}")
            : FormattableString.Invariant($"{heightM:F1}");

    void TrackRack(Vector2 here)
    {
        // Keep the last known rack until both feet have crossed the shared edge.
        if (maps.Get(currentRack).Contains(here, .25f)) return;
        foreach (var map in maps.Summaries)
            if (map.Contains(here)) { currentRack = map.Rack; return; }
    }

    public void UpdateHud(IRackHudView hud, bool free, RackDisplay display) =>
        UpdateHud(hud, free, display, Application.isFocused, Cursor.lockState);

    public void UpdateHud(IRackHudView hud, bool free, RackDisplay display, bool focused, CursorLockMode cursor)
    {
        var keys = Keyboard.current;
        bool locked = !free && cursor == CursorLockMode.Locked;
        bool menu = keys?.escapeKey.wasPressedThisFrame == true || keys?.tabKey.wasPressedThisFrame == true;
        // Walking can change the sighted stem even while the tablet owns
        // the cursor. Only the locked gesture path below can send edits.
        if ((locked || display.Raised) && !menu && focused)
        {
            target = Sighted(MarkingReach, out aimed);
        }
        // A refresh may remove the last old mark before it supplies the new ones.
        // End only after the whole batch has been applied.
        if (Previewing && (!HasProposedGap() || !session.CanMark || display.Raised)) EndPreview();
        if (focused && !menu && !display.Raised && keys?.qKey.wasPressedThisFrame == true)
            TogglePreview(display);
        bool inspect = keys?.eKey.wasPressedThisFrame == true;
        var mouse = Mouse.current;
        bool walking = locked && focused && !menu && !display.Raised;
        // Dismiss below so the welcome card also owns any paint input on the Enter frame.
        bool gesture = !opening && RackGestures.CanSpray(focused, locked, lockedLastFrame, menu || inspect, display.Raised);
        float scroll = mouse?.scroll.ReadValue().y ?? 0;
        bool toggle = keys?.pKey.wasPressedThisFrame == true;
        if (planting?.Handle(gesture, toggle, keys != null &&
            (keys.cKey.wasPressedThisFrame || keys.hKey.wasPressedThisFrame || keys.xKey.wasPressedThisFrame),
            keys?.uKey.wasPressedThisFrame == true || keys?.backspaceKey.wasPressedThisFrame == true,
            mouse?.leftButton.wasPressedThisFrame == true, scroll, walking, view.transform, MarkingReach,
            mouse?.rightButton.wasPressedThisFrame == true, keys?.tKey.wasPressedThisFrame == true,
            keys?.yKey.wasPressedThisFrame == true) == true)
        {
            wheel = default;
            spray = null;
            if (gesture && toggle) CloseInspection();
        }
        else
        {
            if (!opening && focused && !menu && session.CanMark && !display.Raised)
                spray = wheel.Scroll(spray, scroll, Time.unscaledTime);
            else wheel = default;
            if (gesture && !ClickedCrop(mouse) && session.CanMark) Gesture(keys, mouse);
        }
        if (inspection != null && !display.Raised)
        {
            bool clicked = gesture && (mouse?.leftButton.wasPressedThisFrame == true || mouse?.rightButton.wasPressedThisFrame == true);
            FollowInspection(walking && !inspect ? target?.id : null, clicked, Time.unscaledDeltaTime);
            var delta = view.transform.position - inspection.foot;
            if (delta.x * delta.x + delta.z * delta.z > 12 * 12) CloseInspection();
        }
        notices.Advance(Time.unscaledDeltaTime, session.Sending);
        KeepReading(Mathf.Min(Time.unscaledDeltaTime, RackNotices.LongestFrame));
        lockedLastFrame = locked && focused && !menu;
        if (opening && !display.Raised && focused &&
            (keys?.enterKey.wasPressedThisFrame == true || keys?.numpadEnterKey.wasPressedThisFrame == true))
            DismissIntroduction();
        RenderHud(hud, display, free, locked);
    }

    // Prepare the first view under the title without processing a key or click from the launch.
    internal void PrepareHud(IRackHudView hud, RackDisplay display)
    {
        target = Sighted(MarkingReach, out aimed);
        RenderHud(hud, display, free: false, locked: true);
    }

    void RenderHud(IRackHudView hud, RackDisplay display, bool free, bool locked)
    {
        var tree = target;
        var pos = view.transform.position;
        var forward = view.transform.forward;
        var here = new Vector2(pos.x, pos.z);
        var heading = new Vector2(forward.x, forward.z).normalized;
        TrackRack(here);
        Suggestions();
        firstReport = FirstReport();
        var section = TracksHalf(session) ? Rect.MinMaxRect(rackArea.xMin, rackArea.yMin, rackArea.xMax, middle) : default;
        var guide = opening ? RackCoach.Introduction(firstReport?.Starter == null ? null : RackCoach.Short(byId[firstReport.Starter].name)) :
            firstReport != null ? RackCoach.FirstGuide(firstReport, id => byId[id].name, spray, display.Lens(firstReport.Step)) :
            field != null ? field.Guide(here, forward.y,
                display.Raised, heading,
                session.AddedCrop, suggested.Count > 0, section, session.CanMark, currentRack == session.Rack, SecondHalf(), session.FollowUp,
                display.Waypoint, display.Lens(currentStep), display.Page, session.RivalMarked, spray) : default;
        if (!opening && session.Teaching && currentRack != session.Rack && guide.Step != RackStep.FollowUp)
            guide = new RackGuide(guide.Step, $"Rack {currentRack + 1} · Look around",
                $"You’ve crossed into Rack {currentRack + 1}. Your walk started in Rack {session.Rack + 1}.",
                null, null, false, default,
                session.CanMark ? $"Use E to inspect or Tab for the map. Return to Rack {session.Rack + 1} to mark trees and continue." :
                    $"This walk is for looking only. Return to Rack {session.Rack + 1} to continue.");
        var step = session.Teaching ? guide.Step : RackStep.Free;
        display.FollowStep(step, session.Teaching && guide.Checks is { Length: > 0 });
        currentStep = step;
        var lens = display.Lens(step);
        var destination = Destination(display, here, heading);
        UpdateRings(lens, display.HabitatLens, here, heading,
            display.Hud != FootHud.Hidden && display.Waypoint.Id == null);
        if (logField)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_RACK_VIEW {0} {1} {2}", currentRack + 1, session.Teaching, guide.Ready);
        if (logField)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_FIELD {0:F2} {1} {2} {3} {4} {5} {6} {7} {8} {9}",
                -Mathf.Asin(forward.y) * Mathf.Rad2Deg, step, lens, RingCrop ?? "-", display.HabitatLens ? "Habitat" : "-",
                display.Raised, display.Expanded, target?.id ?? "-", ringRenderer && ringRenderer.enabled, session.CanMark);
        if (logField)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_TOOLS {0} {1} {2}", spray ?? "-", inspection?.id ?? "-", free);
        bool reachable = target != null && Blocked(target) == null;
        if (session.Teaching && inspection == null)
            lesson.Follow(reachable ? target.id : null, target?.mark);
        var example = lesson.Tree == null ? null : byId[lesson.Tree];
        string detail = tree == null ? "Aim at a trunk within 4 m" :
            Measurements(tree);
        if (tree != null && tree.height < RackPaintMarks.MinimumMarkableStem) detail += " · Below 0.8 m";
        if (tree?.fallback == true) detail += " · Stand-in model";
        string eligibility = tree == null ? "" : tree.buffer ? "Look only" : !tree.living ? "Standing dead" :
            !reachable ? "Too short" : RepaintingCrop(tree) ? "Click to replace" :
            tree.mark == "CropTree" ? "Click for rivals" :
            !session.CanMark ? "View only" :
            tree.mark == "HabitatTree" ? "Protected" :
            spray == "HabitatTree" && TracksHalf(session) ? (tree.foot.z < middle ? "Second half" : "First half") : "In reach";
        string notice = notices.Current;
        if (notice == null && (lens == RackLens.On || display.HabitatLens))
        {
            if (maps.Get(currentRack).WalkLimited)
                notice = $"Rack {currentRack + 1} is not fully loaded. Some suggestions may be missing.";
            else if (session.CandidatesFor(currentRack) == RackCandidates.None)
                notice = $"Suggestions are unavailable for Rack {currentRack + 1}.";
        }
        string inspectNote = inspection == null ? null :
            inspection.buffer ? (session.CanMark ? $"You can only mark trees in Rack {session.Rack + 1}, where you started." : null) :
            firstReport == null ? session.ComparisonNote(inspection.id) :
            RackCoach.InspectNote(firstReport, inspection.id, inspection.defect, inspection.quality, inspection.vigour);
        stake?.Place(planting?.MapPoints);
        var mapPin = groundPin == null || display.Hud == FootHud.Hidden ? default :
            new RackCue(groundPin.Label, null, groundPin.Point, here, heading);
        hud.Render(new RackHudState(currentRack, maps.Count, maps.RackCount, session.CanMark, session.Teaching,
            firstReport?.Complete ?? (session.Replicate && guide.Ready),
            !locked, reachable, session.Sending, tree?.name, tree == null ? "No tree in reach" : Species(tree.species),
            detail, PlainForm(tree?.assessment), Label(tree?.mark), notice, session.CanMark ? spray : null,
            example?.name, Label(example?.mark), lesson.Page(session.Teaching, inspection != null, example?.mark),
            session.Progress, maps.Get(currentRack).Counts,
            new Vector2(pos.x, pos.z), new Vector2(forward.x, forward.z).normalized, display, maps.Summaries, step, session.Replicate, session.ReadOnlyReason, eligibility, Inspection(), strokes, aimed, guide, session.Ranks,
            lens is RackLens.On or RackLens.Habitat ? LensSuggestions(lens == RackLens.Habitat) :
                currentRack == session.Rack && (TracksHalf(session) || session.FollowUp) ? suggested : null,
            lens,
            destination,
            inspectNote,
            Previewing, tree?.id, session.Projection, inspection?.id, RingCrop, candidatesFor, lifted, session.CanPlant, planting?.Chip,
            eClosesInspection: first != null && inspection != null && !AwaitingInspection(inspection.id) &&
                (tree == null || tree == inspection),
            saplings: saplingPoints, plannedPlanting: planting?.MapPoints,
            year: session.Year, journal: session.Journal, homeRack: currentRack == session.Rack, hasProgress: session.HasProgress,
            plantingGoal: session.Goal, targetSpeciesId: session.TargetSpeciesId,
            returnLocked: ReturnLocked, mapPin: mapPin));
        ShowDestination(display.Hud == FootHud.Hidden ? default : destination);
    }
}
