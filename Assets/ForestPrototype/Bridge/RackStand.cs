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
        if (!session.CanMark || display.Raised || release.Listed != null || !HasProposedGap()) return;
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
    // The current Crop Tree and the open list, separate from the local Lens overlay.
    readonly RackRelease release = new();
    // What the open competitor list says (release.Listed is its Crop Tree), or null.
    CompetitorCard card;
    // Where the walker stands is independent of the host's fixed permission to mark.
    int currentRack;
    Rect rackArea;
    float middle;
    RackFieldVisit field;
    bool opening;
    internal void DismissIntroduction() => opening = false;
    RackHalfReport half;
    (object Rivals, object Candidates, int Marks, int Intent)? halfFor;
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
        var bounds = snapshot["stand"]["bounds"];
        var rack = snapshot["rack"]["bounds"];
        var centre = Centre(rack);
        var active = maps.Get(session.Rack);
        bool returning = session.Replicate && active.Draft.Count > 0;
        var alongRack = Vector3.forward * active.ForwardSign;
        if (returning) centre -= alongRack * Mathf.Min(3, active.Bounds.height * .2f);
        float width = Number(bounds, "maxXM") - Number(bounds, "minXM");
        float depth = Number(bounds, "maxZM") - Number(bounds, "minZM");
        if (width <= 0 || depth <= 0 || !(snapshot["trees"] is JArray trees)) throw new FormatException();
        while (!pruning.IsCompleted || Array.Exists(preload, request => !request.isDone)) yield return 0f;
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
            if (ids.Count % 32 == 0) yield return .9f * ids.Count / trees.Count;
        }
        yield return .9f;
        Debug.Log("CCF_RACK_SITKA_FORMS " + Forms(stem => stem.species == "sitka-spruce"));
        Debug.Log("CCF_RACK_BROADLEAF_FORMS " + Forms(stem => stem.species != "sitka-spruce"));
        var trunks = new List<(Vector3, float)>();
        foreach (var stem in stems.Values) trunks.Add((stem.foot, stem.dbh));
        var area = new Rect(Number(bounds, "minXM"), Number(bounds, "minZM"), width, depth);
        var feet = RackSaplings.Feet(snapshot["plantedSaplings"]);
        foreach (var stem in stems.Values)
            if (stem.burial > 0) feet.Add((stem.foot, RackRelief.FootRadius(stem.dbh, !stem.living, RackBroadleafForms.IsHabitat(stem.form))));
        // Whether any tree or stump the engine sent is of another species than Sitka. The mixed-woodland scenery
        // follows from that alone, so a pure Sitka stand looks as it always has.
        bool mixedWood = stems.Values.Any(stem => stem.species != "sitka-spruce") || snapshot["stumps"] is JArray cutTrees &&
            cutTrees.Any(cut => cut["speciesId"]?.Value<string>() is string species && species != "sitka-spruce");
        var canopyTrees = stems.Values.Select(stem => new RackUndergrowthSites.Trunk(
            stem.foot, stem.dbh, stem.radius, stem.living, stem.species == "sitka-spruce", stem.species)).ToList();
        var ground = new RackGround(area, trunks, feet, view, canopyTrees, RackStumps.Cuts(snapshot),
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
        while (!neighbours.IsCompleted) yield return .9f;
        maps.CompleteWalk(trees, neighbours.Result, prunedHeights);
        foreach (var other in neighbours.Result)
        {
            if (other == null) continue;
            var map = maps.Get((int)other["rack"]["index"]);
            var extra = RackRegeneration.Read(other["regeneration"]);
            if (extra == null || !(report ??= new RackRegeneration()).Include(extra, map, (string)other["rack"]["areaId"]))
                Debug.Log($"CCF_NEIGHBOUR_FLOOR_UNAVAILABLE rack={map.Rack + 1}");
        }
        ground.Lighten(report);
        if (session.Visit is not (RackVisit.Free or RackVisit.First))
            field = new RackFieldVisit(session.Visit, session.Year, active, snapshot, report);
        // Approach from inside the rack. Reuse the normal collision-safe search below.
        if (field?.Destination is Vector2 destination)
        {
            var towardCentre = (rackArea.center - destination).normalized;
            if (towardCentre == Vector2.zero) towardCentre = Vector2.down;
            var approach = destination + towardCentre * 3.4f;
            centre = new Vector3(approach.x, 0, approach.y);
        }
        // Gap plants and loose floor pieces are scenery too, and follow the crowns, stumps and saplings above.
        RackUndergrowth.Plant(snapshot, area, ground.Relief, stems.Values.Select(stem => new RackUndergrowthSites.Trunk(
            stem.root.position, stem.dbh, stem.radius, stem.living, stem.species == "sitka-spruce", stem.species)).ToList(),
            OldStand(stems.Values.Where(stem => stem.living).Select(stem => stem.height)), report, mixedWood, ground.Gate, maps.Summaries, ground.RootMoss.Cushion);
        if (ground.Gate is float gate) RackHarvestDressing.Enter(ground.Area, gate, ground.Relief, RackStumps.Cuts(snapshot));
        yield return .95f;
        ground.Show();
        yield return 1f;
        Physics.SyncTransforms();
        // Start near the rack centre, clear of stems and facing a nearby tree.
        Vector3 start = OnGround(centre);
        for (int i = 0; i < 256; i++)
        {
            float angle = i * 2.4f;
            start = OnGround(centre + new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * (.25f * Mathf.Sqrt(i)));
            // On a steep place, look a little higher, so that the hill itself does not count as an obstacle.
            if (!Physics.CheckSphere(start + Vector3.up * Mathf.Max(1, .65f / ground.Up(start.x, start.z).y), .6f)) break;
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
        if (field?.Destination is Vector2 place)
            player.LookToward(OnGround(new Vector3(place.x, 0, place.y)) + Vector3.up * .55f);
        else if (returning) player.LookToward(OnGround(start + alongRack * 4) + Vector3.up * 1.4f);
        else if (nearest != null) player.LookToward(nearest.root.position + Vector3.up * 1.4f);
        GuideRings(ground);
        opening = first != null && !session.StartMarks.Values.Any(mark => mark != "");
        Debug.Log($"CCF_BRIDGE_STAND rack={session.Rack} stems={stems.Count} buffer={buffer} approved={session.Approved}");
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
    string showAfterSpray;
    float aimedSeconds;
    float fade;
    MeshRenderer ringRenderer;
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
        renderer.sharedMaterial = ink;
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
            string aimedCrop = sight?.mark == "CropTree" && !sight.buffer ? sight.id : null;
            if (aimedCrop != aimedGroup)
            {
                aimedGroup = aimedCrop;
                aimedSeconds = 0;
            }
            aimedSeconds += Mathf.Min(.1f, Time.unscaledDeltaTime);
            // Passing the aim across a second blue trunk must not flash its group.
            if (focus.Crop != null && aimedSeconds < .18f) aimedCrop = null;
            string chosen = selected ?? aimedCrop ?? release.Listed;
            if (chosen == null && focus.Crop == null && inspection?.mark == "CropTree") chosen = inspection.id;
            // A list is an explicit choice. Keep its numbers and rings together.
            if (aimedCrop != null && release.Listed != null && release.Listed != aimedCrop)
            {
                release.CloseList();
                UpdateCard();
            }
            bool looking = Cursor.lockState == CursorLockMode.Locked;
            foreach (var t in byId.Values)
            {
                if (t.buffer || !t.living || t.mark != "CropTree") continue;
                if (looking || t.id == chosen || t.id == focus.Crop)
                    focus.Consider(t.id, At(t), true, t.id == chosen);
            }
        }
        else aimedGroup = null;
        selected = null;
        focus.End();
        string habitat = firstReport?.SpotlightMark == "HabitatTree" ? firstReport.Spotlight : null;
        if (!home || !guideVisible) habitat = null;
        bool habitatOn = wildlife;
        var candidates = session.CandidatesFor(currentRack);
        var now = (focus.Crop, habitat, on, habitatOn, (object)session.Ranks, candidates, markChanges, session.IntentVersion);
        if (!ringsFor.Equals(now))
        {
            if (ringsFor?.Crop != focus.Crop) fade = 0;
            ringsFor = now;
            BuildRings(habitat, on, habitatOn, candidates);
        }
        ringRenderer.enabled = rings.Triangles.Count > 0;
        string group = focus.Crop;
        if (!ringRenderer.enabled || group == null) return;
        float metres = Vector2.Distance(here, At(byId[group]));
        fade = Mathf.MoveTowards(fade, 1, Time.unscaledDeltaTime * 4);
        float opacity = Mathf.SmoothStep(0, 1, fade) * focus.Strength(metres);
        ringRenderer.sharedMaterial.SetFloat(Visibility, opacity);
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
        if (focus.Crop != null) Add(byId[focus.Crop], RingKind.Crop, 0, 1);
        if (focus.Crop != null && session.Ranks.TryGetValue(focus.Crop, out var ranked))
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
            if (RackPreferences.AutoShow) showAfterSpray = id;
        }
        string before = spray;
        spray = RackGestures.AfterConfirm(spray, actual, session.UndoConfirmed, session.AutoFell);
        notices.Post(session.NewCrop(id) ? RackSession.NewCropNote :
            actual == "" ? "Mark cleared." : Label(actual) + " recorded in the draft." +
            (spray != before ? " The orange can is ready if a rival needs removing." : ""));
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

    // The Tree Inspector lies over an open competitor list, so it closes first.
    void CloseInspection()
    {
        if (inspection != null) inspection = null;
        else release.CloseList();
    }

    // Esc closes an open inspection first, then an open competitor list. Returns true when it closed
    // one. The guide panel never takes Esc.
    public bool Escape(RackDisplay display)
    {
        if (RackKeys.Escape((inspection != null || release.Listed != null) && !display.Raised) != RackEscape.CloseInspection) return false;
        CloseInspection();
        return true;
    }

    // A left click on a Crop Tree opens its competitor list, or closes it again. True when the click
    // was used, so it can never spray as well. It works from further off than spraying does: the
    // player picks out a painted trunk down the rack without walking to it.
    bool ClickedCrop(Mouse mouse)
    {
        if (mouse?.leftButton.wasPressedThisFrame != true) return false;
        var tree = target ?? Sighted(RackCompetitors.Reach, out _);
        return tree != null && ClickedCrop(tree.id);
    }

    internal bool ClickedCrop(string id)
    {
        var tree = byId[id];
        if (!RackCompetitors.Inspects(tree.mark, session.Intended(id, tree.mark), tree.buffer))
        {
            if (spray == null) FocusTrunk(id);
            return false;
        }
        // The list lies where the Tree Inspector does.
        inspection = null;
        EndPreview();
        release.ClickList(id, session.CanMark);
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

    CompetitorTree? Competitor(string id) => byId.TryGetValue(id, out var t)
        ? new CompetitorTree(t.name, Species(t.species) + "  ·  " + Measurements(t), t.mark, t.living, t.buffer,
            t.height >= RackPaintMarks.MinimumMarkableStem) : null;

    // The open list is written again only when its tree, a mark or the engine's lists have changed.
    (string Tree, object Ranks, int Marks) cardFor;

    void UpdateCard()
    {
        string listed = release.Listed;
        var now = (listed, (object)session.Ranks, markChanges);
        if (cardFor.Equals(now)) return;
        cardFor = now;
        card = listed == null ? null : RackCompetitors.Build(listed, Competitor(listed).Value,
            session.Ranks.TryGetValue(listed, out var ranked) ? ranked : null, Competitor, session.CanMark, session.NewCrop(listed));
    }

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

    // Rank numbers over the listed competitors' trunks, at a height that stays in view from close by
    // and does not cover the bark.
    const float BadgeHeight = 2.4f, LeastBadgeHeight = 1.2f, BadgeCeiling = .88f;
    readonly List<RankBadge> badges = new();

    void UpdateBadges()
    {
        badges.Clear();
        if (card == null || card.State != CompetitorList.Ranked) return;
        foreach (var row in card.Rows)
        {
            if (!byId.TryGetValue(row.Id, out var tree)) continue;
            // Close to a tree its usual height is under the title bar, so the number slides down the trunk.
            Vector3 point, at;
            float height = Mathf.Min(BadgeHeight, tree.height);
            do
            {
                point = tree.root.position + Vector3.up * height;
                at = view.WorldToViewportPoint(point);
                height -= .1f;
            } while (at.z > .2f && at.y > BadgeCeiling && height >= LeastBadgeHeight);
            if (at.z > .2f && at.x is > 0 and < 1 && at.y is > 0 and < 1) badges.Add(new RankBadge(row.Rank, at, Hidden(tree, point)));
        }
        // Numbers in plain sight go on top of the ones behind a trunk.
        badges.Sort((a, b) => a.Behind != b.Behind ? (a.Behind ? -1 : 1) : a.Rank.CompareTo(b.Rank));
    }

    // Whether another trunk is in the way, so its number must not look like that trunk's own.
    bool Hidden(Stem tree, Vector3 point)
    {
        var from = view.transform.position;
        return Physics.Linecast(from, point, out var hit) && stems.TryGetValue(hit.collider, out var stem) && stem != tree;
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
        var now = ((object)session.Rivals, (object)session.Candidates, markChanges, session.IntentVersion);
        if (halfFor.Equals(now)) return half;
        halfFor = now;
        var trees = byId.Values.Where(t => !t.buffer).Select(t => new RackHalfTree(t.id, t.foot.z, t.living, t.mark,
            Blocked(t) == null, session.Candidates.Crop(t.id))).ToList();
        // Count the current draft, including marks still there on a return walk.
        // The old quota-based completion flag is not part of this lesson.
        half = RackHalf.Evaluate(trees, new RackHalfBaseline(null, null, null), session.Rivals, middle, 0, session.Approved);
        half.HabitatSuggested = byId.Values.Any(t => CanShowSuggestion(t, session.Rack, session.Candidates) &&
            HabitatSuggestion(t, session.Candidates));
        return half;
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
        return report;
    }

    // Only deliberate input changes the comparison. The Inspector can also
    // follow the can automatically as the walker looks from rival to rival.
    void FocusTrunk(string id)
    {
        if (byId[id].mark == "CropTree" && !byId[id].buffer)
        {
            selected = id;
            return;
        }
        bool RivalOf(string crop) => session.Rivals.TryGetValue(crop, out var group) && group.Contains(id);
        if (focus.Crop != null && !RivalOf(focus.Crop)) focus.Dismiss();
        if (release.Listed != null && !RivalOf(release.Listed)) release.CloseList();
    }

    internal void InspectAimed(string id)
    {
        if (id != null && inspection?.id != id) FocusTrunk(id);
        Look(inspection?.id == id ? null : id);
    }

    internal void Look(string id, bool deliberate = true)
    {
        pendingInspection = null;
        aimSeconds = 0;
        inspection = id == null ? null : byId[id];
        if (!deliberate || inspection == null) return;
        if (inspection.mark == "CropTree" && !inspection.buffer) selected = id;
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
        if (display.Hud == FootHud.Hidden)
            Notify(RackLenses.Name(display.Lens(currentStep)), () => display.Hud == FootHud.Hidden);
    }

    RackCue Destination(RackDisplay display, Vector2 here, Vector2 heading)
    {
        var pin = display.Waypoint;
        if (pin.Id != null && byId.TryGetValue(pin.Id, out var pinned)) pin.CheckMark(pinned.mark);
        if (display.Hud == FootHud.Hidden) return default;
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
        return RackCue.Choose(lesson, chosen, display.Hud);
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

    public void UpdateHud(IRackHudView hud, bool free, RackDisplay display)
    {
        var keys = Keyboard.current;
        bool locked = !free && Cursor.lockState == CursorLockMode.Locked;
        bool menu = keys?.escapeKey.wasPressedThisFrame == true || keys?.tabKey.wasPressedThisFrame == true;
        // Walking can change the sighted stem even while the tablet owns
        // the cursor. Only the locked gesture path below can send edits.
        if ((locked || display.Raised) && !menu && Application.isFocused)
        {
            target = Sighted(MarkingReach, out aimed);
        }
        // A refresh may remove the last old mark before it supplies the new ones.
        // End only after the whole batch has been applied.
        if (Previewing && (!HasProposedGap() || !session.CanMark || display.Raised)) EndPreview();
        if (Application.isFocused && !menu && !display.Raised && keys?.qKey.wasPressedThisFrame == true)
            TogglePreview(display);
        bool inspect = keys?.eKey.wasPressedThisFrame == true;
        var mouse = Mouse.current;
        bool walking = locked && Application.isFocused && !menu && !display.Raised;
        if (Application.isFocused && !menu && session.CanMark && !display.Raised)
            spray = wheel.Scroll(spray, mouse?.scroll.ReadValue().y ?? 0, Time.unscaledTime);
        else wheel = default;
        bool gesture = RackGestures.CanSpray(Application.isFocused, locked, lockedLastFrame, menu || inspect, display.Raised);
        if (gesture && !ClickedCrop(mouse) && session.CanMark) Gesture(keys, mouse);
        if (inspection != null && !display.Raised)
        {
            bool clicked = gesture && (mouse?.leftButton.wasPressedThisFrame == true || mouse?.rightButton.wasPressedThisFrame == true);
            FollowInspection(walking && !inspect ? target?.id : null, clicked, Time.unscaledDeltaTime);
            var delta = view.transform.position - inspection.foot;
            if (delta.x * delta.x + delta.z * delta.z > 12 * 12) CloseInspection();
        }
        notices.Advance(Time.unscaledDeltaTime, session.Sending);
        KeepReading(Mathf.Min(Time.unscaledDeltaTime, RackNotices.LongestFrame));
        UpdateCard();
        lockedLastFrame = locked && Application.isFocused && !menu;

        var tree = target;
        var pos = view.transform.position;
        var forward = view.transform.forward;
        var here = new Vector2(pos.x, pos.z);
        var heading = new Vector2(forward.x, forward.z).normalized;
        TrackRack(here);
        Suggestions();
        firstReport = FirstReport();
        if (opening && !display.Raised && Application.isFocused &&
            (keys?.enterKey.wasPressedThisFrame == true || keys?.numpadEnterKey.wasPressedThisFrame == true))
            DismissIntroduction();
        if (firstReport != null) first.Review(firstReport, display.Raised && display.Page == TabletPage.Map && !opening, markChanges);
        var section = TracksHalf(session) ? Rect.MinMaxRect(rackArea.xMin, rackArea.yMin, rackArea.xMax, middle) : default;
        if (showAfterSpray != null)
        {
            if (byId[showAfterSpray].mark == "CropTree") display.ShowCompetitors();
            showAfterSpray = null;
        }
        var guide = opening ? RackCoach.Introduction(firstReport?.Starter == null ? null : RackCoach.Short(byId[firstReport.Starter].name)) :
            firstReport != null ? RackCoach.FirstGuide(firstReport, id => byId[id].name, spray, display.Lens(firstReport.Step)) :
            field != null ? field.Guide(here, forward.y, display.Raised, heading,
                session.AddedCrop, suggested.Count > 0, section, session.CanMark, currentRack == session.Rack, SecondHalf(), session.FollowUp) : default;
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
                -Mathf.Asin(forward.y) * Mathf.Rad2Deg, step, lens, focus.Crop ?? "-", display.HabitatLens ? "Habitat" : "-",
                display.Raised, display.Expanded, target?.id ?? "-", ringRenderer && ringRenderer.enabled, session.CanMark);
        if (logField)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_TOOLS {0} {1} {2}", spray ?? "-", inspection?.id ?? "-", free);
        UpdateBadges();
        bool reachable = target != null && Blocked(target) == null;
        if (session.Teaching && inspection == null)
            lesson.Follow(reachable ? target.id : null, target?.mark);
        var example = lesson.Tree == null ? null : byId[lesson.Tree];
        string detail = tree == null ? "Aim at a trunk within 4 m" :
            Measurements(tree);
        if (tree != null && tree.height < RackPaintMarks.MinimumMarkableStem) detail += " · Below 0.8 m";
        if (tree?.fallback == true) detail += " · Stand-in model";
        string eligibility = tree == null ? "" : tree.buffer ? "Look only" : !tree.living ? "Standing dead" :
            !reachable ? "Too short" : tree.mark == "CropTree" ? "Click for rivals" :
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
        hud.Render(new RackHudState(currentRack, maps.Count, maps.RackCount, session.CanMark, session.Teaching,
            firstReport?.Complete ?? false,
            !locked, reachable, session.Sending, tree?.name, tree == null ? "No tree in reach" : Species(tree.species),
            detail, PlainForm(tree?.assessment), Label(tree?.mark), notice, session.CanMark ? spray : null,
            example?.name, Label(example?.mark), lesson.Page(session.Teaching, inspection != null, example?.mark),
            session.Progress, maps.Get(currentRack).Counts,
            new Vector2(pos.x, pos.z), new Vector2(forward.x, forward.z).normalized, display, maps.Summaries, step, session.Replicate, session.ReadOnlyReason, eligibility, Inspection(), strokes, aimed, guide, session.Ranks,
            card, badges, lens is RackLens.On or RackLens.Habitat ? LensSuggestions(lens == RackLens.Habitat) :
                currentRack == session.Rack && (TracksHalf(session) || session.FollowUp) ? suggested : null,
            lens,
            destination,
            inspectNote,
            Previewing, tree?.id, session.Projection, inspection?.id, focus.Crop, candidatesFor, lifted));
        ShowDestination(destination);
    }
}
