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
    // Only the renderers this preview hid. Paint lives beside the model and keeps showing.
    // Leaving the GameObjects active preserves collision, aim, LOD selection and the mark itself.
    readonly Dictionary<Stem, List<Renderer>> hidden = new();
    public bool Previewing { get; private set; }

    public void TogglePreview(RackDisplay display)
    {
        if (Previewing) { EndPreview(); return; }
        if (!session.CanMark || display.Raised || release.Listed != null) return;
        foreach (var stem in byId.Values)
            if (stem.mark == "PendingFell") HideModel(stem);
        Previewing = hidden.Count > 0;
    }

    void HideModel(Stem stem)
    {
        if (!stem.living || stem.buffer || hidden.ContainsKey(stem)) return;
        var parts = new List<Renderer>();
        foreach (var part in stem.root.GetComponentsInChildren<Renderer>(true))
        {
            if (part.forceRenderingOff || stem.paint && part.transform.IsChildOf(stem.paint.transform)) continue;
            // URP skips both colour and shadow passes, including for currently inactive LODs.
            part.forceRenderingOff = true;
            parts.Add(part);
        }
        hidden.Add(stem, parts);
    }

    static void RestoreModel(List<Renderer> parts)
    {
        foreach (var part in parts)
            if (part) part.forceRenderingOff = false;
    }

    public void EndPreview()
    {
        foreach (var parts in hidden.Values) RestoreModel(parts);
        hidden.Clear();
        Previewing = false;
    }

    // Paint leaving the nozzle in the player's hand: a count and where it lands.
    int strokes;
    Vector3 aimed;
    readonly RackSession session;
    readonly ForestTreeSpawner art;
    readonly Camera view;
    readonly ResourceRequest[] preload;
    readonly Dictionary<string, Stem> byId = new();
    readonly RackLesson lesson = new();
    readonly RackTutorial tutorial = new();
    Vector3 startPosition, startDirection;
    // The shape of the ground, or null where it is flat.
    RackTerrain hills;
    IRackMapSummaryProvider maps;
    Stem inspection, target;
    string spray;
    bool lockedLastFrame;
    public string Spray => spray switch {
        "CropTree" => "Crop (blue)", "HabitatTree" => "Habitat (white)", "PendingFell" => "Fell (orange)", _ => "none"
    };
    // Transient messages, on a clock that runs only while the walk is on screen.
    readonly RackNotices notices = new();
    // The Crop Trees being given room, whose ranked competitors stay ringed.
    readonly RackRelease release = new();
    // What the open competitor list says (release.Listed is its Crop Tree), or null.
    CompetitorCard card;
    // The second half of Rack 1: rack edges, the middle line and the marks the step began with.
    Rect rackArea;
    float middle;
    RackHalfBaseline halfStart;
    RackHalfReport half;
    // The trees to suggest as Crop Trees, for every part of the walk that shows them: the half's own
    // list, or the whole rack's on a walk without a half. Remade with the marks and the engine's lists.
    IReadOnlyList<string> suggested = Array.Empty<string>();
    (object Rivals, object Candidates, int Marks, int Release, bool Half) suggestedFor;
    // The first walk of Rack 1, or null on any other walk.
    RackFirstWalk first;
    RackFirstReport firstReport;
    int looked;
    (object Rivals, object Candidates, int Marks, int Release, int Looked)? firstFor;
    // Trees the engine stopped suggesting since a Crop Tree was marked, for the Lens.
    RackSpacing spacing = new();
    RackStep currentStep;
    bool HalfMode => halfStart != null && session.CanMark;

    // Whether this walk follows the Woodland Map's second-half rule. Planting runs before the
    // session is Ready, so this must not ask CanMark; HalfMode checks that on every frame.
    internal static bool TracksHalf(RackSession session) =>
        session.Replicate && session.Targets is RackCounts goal && goal.Crop > 0 && !session.ObserveOnly && !session.Approved;

    public RackStand(RackSession session, ForestTreeSpawner art, ResourceRequest[] preload)
    {
        this.preload = preload;
        this.session = session;
        this.art = art;
        view = Camera.main;
    }

    public IEnumerator<float> PlantRack(ForestPlayer player, JObject snapshot)
    {
        maps = new RackMaps(snapshot);
        // Read once. The ground of a woodland never changes: another woodland is another session, which ends this walk.
        hills = RackTerrain.Read(snapshot["stand"]["elevationGrid"]);
        if (session.FirstWalk) first = new RackFirstWalk();
        rackArea = maps.Get(session.Rack).Bounds;
        middle = rackArea.center.y;
        session.Confirmed += Confirm;
        session.Refreshed += Refresh;
        session.Notice += text => notices.Post(text, NoticeLevel.Error);
        session.Hint += text =>
        {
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
        while (Array.Exists(preload, request => !request.isDone)) yield return 0f;
        var ids = new HashSet<string>();
        int buffer = 0;
        foreach (JObject item in trees)
        {
            var stem = Plant(item);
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
        var ground = new RackGround(area, trunks, feet, view, mixedWood ? bank => RackHarvestDressing.GateX(bank, rackArea, trunks) : null, hills);
        foreach (var stem in stems.Values)
            if (hills != null) StandOnHill(stem, ground.Relief);
            else if (stem.burial > 0) stem.root.position += Vector3.up * ground.Relief.Lift(stem.root.position, stem.burial);
        float steepest = 0;
        foreach (var (p, radius) in feet) steepest = Mathf.Max(steepest, ground.Relief.SteepestSlope(p.x, p.z, radius));
        Debug.Log(FormattableString.Invariant($"CCF_RACK_FEET count={feet.Count} steepest={steepest:F4} covered={RackRelief.CoveredM:F3}"));
        // Planted saplings are scenery: not stems, so they take no marks and do not block walking.
        RackSaplings.Plant(snapshot["plantedSaplings"], ground.Relief);
        RackStumps.Plant(snapshot, ground);
        // The engine's young trees, bramble, bracken and light on the floor, if it sent any. Drawn once:
        // a year cannot pass during a walk, and a later reading only brings marks, ranks and candidates.
        var report = RackRegeneration.Read(snapshot["regeneration"]);
        ground.Lighten(report);
        // Gap plants and loose floor pieces are scenery too, and follow the crowns, stumps and saplings above.
        RackUndergrowth.Plant(snapshot, area, ground.Relief, stems.Values.Select(stem => new RackUndergrowthSites.Trunk(
            stem.root.position, stem.dbh, stem.radius, stem.living, stem.species == "sitka-spruce", stem.species)).ToList(),
            OldStand(stems.Values.Where(stem => stem.living).Select(stem => stem.height)), report, mixedWood, ground.Gate);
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
        if (returning) player.LookToward(OnGround(start + alongRack * 4) + Vector3.up * 1.4f);
        else if (nearest != null) player.LookToward(nearest.root.position + Vector3.up * 1.4f);
        startPosition = start;
        startDirection = view.transform.forward;
        GuideRings(ground);
        if (TracksHalf(session))
        {
            halfStart = RackHalfMemory.Recall(session.StepIdentity, session.StartMarks);
            RackRankMemory.Recall(session, byId.ContainsKey);
        }
        if (!session.ObserveOnly && !session.Approved)
        {
            spacing = RackSpacing.Recall(session, byId.ContainsKey);
            FollowSpacing();
        }
        Debug.Log($"CCF_BRIDGE_STAND rack={session.Rack} stems={stems.Count} buffer={buffer} approved={session.Approved}");
    }

    // These are wayfinding hints, never forestry assessments or aim colliders.
    // Floor rings, drawn as one mesh (see RackRings). RackRingPlan chooses the trees.
    MeshFilter ringFilter;
    readonly RingMesh rings = new();
    RackGround surface;
    // What the mesh was last built from. Walking about changes none of it, so the mesh stays as it is.
    (RackStep Step, int Release, string Listed, object Rivals, object Candidates, int Marks, object Spaced, object Guided)? ringsFor;
    int markChanges;

    void GuideRings(RackGround ground)
    {
        surface = ground;
        var ink = new Material(Resources.Load<Shader>("RackRing"));
        var holder = new GameObject("Tutorial base rings");
        ringFilter = holder.AddComponent<MeshFilter>();
        ringFilter.sharedMesh = new Mesh { name = "Tutorial base rings", indexFormat = UnityEngine.Rendering.IndexFormat.UInt32 };
        var renderer = holder.AddComponent<MeshRenderer>();
        renderer.sharedMaterial = ink;
        renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        renderer.receiveShadows = false;
        renderer.enabled = false;
    }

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

    // A thin line needs to be nearly solid to read on the litter. What is still to be decided (a
    // candidate or a competitor) is a little stronger than a mark already made. Nothing else changes a
    // ring's strength, so rings do not brighten or fade while the player works.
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

    // Keep the list of Crop Trees being released true, and add the one the guide is asking about. The
    // opening walk's guide names none, so there it is the lesson's own Crop Tree or else the nearest one:
    // chosen once and then kept, so the rings do not jump to another tree as the player walks past it.
    void FollowRelease(RackStep step, Vector3 pos)
    {
        if (!session.CanMark) return;
        release.Add(RackRelease.Named(step, half) ?? firstReport?.Crop ?? (firstReport?.Offered == true ? firstReport.Starter : null));
        if (step != RackStep.Competitors || release.Active != null) return;
        if (lesson.Tree != null && byId[lesson.Tree].mark == "CropTree") { release.Add(lesson.Tree); return; }
        Stem nearest = null;
        float best = float.MaxValue;
        foreach (var tree in byId.Values)
        {
            float distance = (tree.root.position - pos).sqrMagnitude;
            if (tree.mark != "CropTree" || Blocked(tree) != null || distance >= best) continue;
            best = distance;
            nearest = tree;
        }
        release.Add(nearest?.id);
    }

    // The step whose suggestions RingFor should show for what the Lens is set to.
    internal static RackStep Suggesting(RackLens lens) =>
        lens switch { RackLens.Crop => RackStep.Crop, RackLens.Habitat => RackStep.Habitat, _ => RackStep.Review };

    void FollowSpacing()
    {
        if (spacing.Read(session.Candidates)) spacing.Keep(session);
    }

    // The competitors to ring. The first walk points out at most two for its guided Crop Tree, until the player opens
    // that tree's full list. Before the tree is painted the engine has ranked nothing: only the lesson's own rival shows.
    IReadOnlyList<RackRank> Competing()
    {
        var ranked = release.Competitors(session.Ranks);
        if (firstReport?.Starter == null || release.Listed != null) return ranked;
        bool painted = byId[firstReport.Starter].mark == "CropTree";
        if (!painted) return firstReport.Part == 1 ? firstReport.Taught.Select(id => new RackRank(id, 1)).Concat(ranked).ToList() : ranked;
        if (!session.Ranks.TryGetValue(firstReport.Starter, out var own)) return ranked;
        var others = new HashSet<string>(release.Crops.Where(id => id != firstReport.Starter && session.Ranks.ContainsKey(id))
            .SelectMany(id => session.Ranks[id]).Select(r => r.Id));
        var hidden = new HashSet<string>(own.Select(r => r.Id).Where(id => !firstReport.Taught.Contains(id) && !others.Contains(id)));
        return ranked.Where(r => !hidden.Contains(r.Id)).ToList();
    }

    void UpdateRings(RackStep step, RackLens lens, Vector3 pos, bool hide)
    {
        if (surface == null) return;
        FollowRelease(step, pos);
        var renderer = ringFilter.GetComponent<MeshRenderer>();
        if (hide)
        {
            renderer.enabled = false;
            return;
        }
        var showing = session.CanMark ? Suggesting(lens) : step;
        var now = (showing, release.Version, release.Listed, (object)session.Rivals, (object)suggested, markChanges, (object)session.Candidates, (object)firstReport);
        if (!ringsFor.Equals(now))
        {
            ringsFor = now;
            BuildRings(showing);
        }
        renderer.enabled = rings.Triangles.Count > 0;
    }

    void BuildRings(RackStep step)
    {
        int Best(string id)
        {
            int best = 0;
            foreach (var rivals in session.Rivals.Values)
            {
                int rank = IndexOf(rivals, id) + 1;
                if (rank > 0 && (best == 0 || rank < best)) best = rank;
            }
            return best;
        }
        var trees = byId.Values.Select(t => new RingTree(t.id, t.mark, t.root.position, t.radius, t.dbh, t.buffer, Blocked(t) == null,
            halfStart == null || t.root.position.z < middle, session.Candidates.Habitat(t.id)));
        rings.Clear();
        foreach (var ring in RackRingPlan.Rings(trees, step, suggested, Competing(), Best, release.Listed, session.CanMark,
            step == RackStep.Crop ? spacing.Dimmed : null, firstReport?.Spotlight,
            firstReport?.SpotlightMark switch { "HabitatTree" => RingKind.HabitatCandidate, "PendingFell" => RingKind.Competitor, _ => RingKind.CropCandidate }))
        {
            var tint = RingTint(ring.Kind, ring.Rank, ring.Tree.Mark != "");
            if (ring.Dim) tint.a *= RackRingPlan.OtherDim;
            if (ring.Spaced) tint.a *= RackRingPlan.SpacedDim;
            RackRings.Append(rings, ring.Tree.Base, ring.Radius, ring.Kind,
                VertexColour(tint, QualitySettings.activeColorSpace), surface.SurfaceHeight, hills == null ? null : surface.Up);
        }
        rings.Fill(ringFilter.sharedMesh);
    }

    static int IndexOf(IReadOnlyList<string> list, string id)
    {
        for (int i = 0; i < list.Count; i++)
            if (list[i] == id) return i;
        return -1;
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

    Stem Plant(JObject item)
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
        if (Previewing)
        {
            if (mark == "PendingFell") HideModel(stem);
            else if (hidden.Remove(stem, out var parts)) RestoreModel(parts);
        }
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
        string before = spray;
        spray = RackGestures.AfterConfirm(spray, actual, session.UndoConfirmed, session.AutoFell);
        notices.Post(actual == "" ? "Mark cleared." : Label(actual) + " recorded in the draft." +
            (spray != before ? " Your orange Fell can is ready for its competitors." : ""));
    }

    static string Blocked(Stem tree) =>
        tree.buffer ? "In the 25 m buffer. Only trees in your rack can be marked." :
        !tree.living ? "Standing dead. Choose a living tree." :
        tree.height < RackPaintMarks.MinimumMarkableStem ? "Too short for paint clear of the soil (under 0.8 m)." : null;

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
            session.Propose(tree.id, intent);
            if (intent != "") strokes++;
        }
        else if (right) Notify("No mark to clear.", Same);
        else if (left && spray != null) Notify("Already marked " + Label(spray) + ".", Same);
    }

    internal void FollowInspection(bool clicked)
    {
        string next = RackGestures.Inspected(inspection?.id, target?.id, spray, clicked);
        if (next != inspection?.id) Look(next);
    }

    public void SuspendInput() => lockedLastFrame = false;

    public bool Teaching => session.Teaching;

    // The counts the guide teaches towards, or null for free marking. Once the second-half step has
    // passed, the Woodland Map still sends the replicate stage but no objective: that walk is free
    // marking, with no targets and no section. A pocket walk without an objective keeps the old counts.
    internal static RackCounts? GuideTargets(bool teaching, bool replicate, RackCounts? objective) =>
        !teaching ? null : objective ?? (replicate ? null : new RackCounts(1, 1, 2));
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
        if (!RackCompetitors.Inspects(tree.mark, session.Intended(id, tree.mark), tree.buffer)) return false;
        // The list lies where the Tree Inspector does.
        inspection = null;
        EndPreview();
        release.ClickList(id, session.CanMark);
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
            session.Ranks.TryGetValue(listed, out var ranked) ? ranked : null, Competitor, session.CanMark);
    }

    (Stem Tree, object Ranks, int Marks) inspectionFor;
    RackInspection sheet;

    RackInspection Inspection()
    {
        var t = inspection;
        if (t == null) return null;
        var now = (t, (object)session.Ranks, markChanges);
        if (inspectionFor.Equals(now)) return sheet;
        inspectionFor = now;
        CompetitorCard list = null;
        if (t.living && !t.buffer && t.mark == "CropTree")
            list = RackCompetitors.Build(t.id, Competitor(t.id).Value,
                session.Ranks.TryGetValue(t.id, out var ranked) ? ranked : null, Competitor, session.CanMark);
        sheet = new RackInspection(t.name, t.species, t.mark, t.living, t.dbh, t.height, t.defect, t.quality, t.vigour, list, t.radius);
        if (list == null) return sheet;
        foreach (var row in list.Rows)
        {
            if (!byId.TryGetValue(row.Id, out var other))
            {
                sheet.Measurements.Add(row.Id, ("—", "—"));
                sheet.Tags.Add(row.Id, new FieldTag(row.Rank, StemIcon.Unrecorded, HeightIcon.None));
                continue;
            }
            sheet.Tags.Add(row.Id, RackMapInk.TagOf(row.Rank, other.quality, other.defect, other.height, t.height));
            // Horizontal trunk spacing in the same X/Z plane as the map.
            var delta = other.foot - t.foot;
            float metres = new Vector2(delta.x, delta.z).magnitude;
            sheet.Measurements.Add(row.Id, (FormattableString.Invariant($"{other.dbh:F1} cm"), FormattableString.Invariant($"{metres:F1} m")));
        }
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

    // A tree clicked on the raised tablet's map: inside the half still to mark, that is the
    // second-half walk's tablet job. Elsewhere it only says where to look.
    public void TabletPicked(bool insideSection, RackDisplay display)
    {
        tutorial.ObserveTabletPick(display.Raised, insideSection);
        if (HalfMode && !insideSection && !tutorial.Oriented)
            Notify("That tree is outside the dashed outline. Click a tree inside it.", () => display.Raised && !tutorial.Oriented);
    }

    // The half's report and the suggested trees, made again only when something they read has changed.
    RackHalfReport HalfReport()
    {
        var now = ((object)session.Rivals, (object)session.Candidates, markChanges, release.Version, HalfMode);
        if (suggestedFor.Equals(now)) return HalfMode ? half : null;
        suggestedFor = now;
        var trees = byId.Values.Where(t => !t.buffer).Select(t => new RackHalfTree(t.id, t.root.position.z, t.living, t.mark,
            t.living && t.height >= RackPaintMarks.MinimumMarkableStem, session.Candidates.Crop(t.id))).ToList();
        if (!HalfMode)
        {
            suggested = RackHalf.Suggested(trees, Array.Empty<string>(), session.KnownRivals, float.PositiveInfinity);
            return null;
        }
        half = RackHalf.Evaluate(trees, halfStart, session.Rivals, middle, session.Targets?.Crop ?? 0, session.Approved, session.KnownRivals, release.Active);
        suggested = half.Remaining;
        RackRankMemory.Keep(session);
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
        return report;
    }

    internal void InspectAimed(string id) => Look(inspection?.id == id ? null : id);

    internal void Look(string id)
    {
        inspection = id == null ? null : byId[id];
        if (inspection == null || first == null) return;
        first.Inspect(id);
        looked++;
    }

    // L. The tablet, the menu and the closing walk never get here: see StandaloneSessionMenu.UpdateRackPointer.
    public void CycleLens(RackDisplay display)
    {
        if (!session.CanMark || display.Raised) return;
        var step = currentStep;
        if (release.Listed != null)
        {
            Notify("Close the competitor list first. The Lens is hidden while it is open.", () => release.Listed != null);
            return;
        }
        if (!display.CycleLens(step))
        {
            Notify("The Lens opens in step 3, once your first Crop Tree and Habitat Tree are marked.", () => RackLenses.Locked(currentStep));
            return;
        }
        var lens = display.Lens(step);
        bool Same() => display.Lens(currentStep) == lens;
        if (lens == RackLens.Crop && suggested.Count == 0 || lens == RackLens.Habitat && !byId.Values.Any(SuggestedHabitat))
            Notify($"Lens: {RackLenses.Name(lens)}. The Woodland Map suggests none here now.", Same);
        // The keys at the edge of the view say what the Lens shows. With the HUD hidden this does.
        else if (display.Hud == FootHud.Hidden) Notify("Lens: " + RackLenses.Name(lens) + ".", Same);
    }

    bool SuggestedHabitat(Stem tree) => session.Candidates.Habitat(tree.id) && tree.mark == "" && Blocked(tree) == null &&
        (halfStart == null || tree.root.position.z < middle);

    // The marker to the guided tree. Its height is only for looking at: the tree is found by where it stands.
    const float CueHeight = 3.2f;

    RackCue Cue(string id, bool hide)
    {
        if (id == null || hide || inspection?.id == id) return default;
        var tree = byId[id];
        var point = tree.root.position + Vector3.up * Mathf.Min(CueHeight, tree.height);
        var towards = Vector3.ProjectOnPlane(tree.root.position - view.transform.position, Vector3.up);
        var facing = Vector3.ProjectOnPlane(view.transform.forward, Vector3.up);
        return new RackCue(RackCoach.Short(tree.name), towards.magnitude, view.WorldToViewportPoint(point), Vector3.SignedAngle(facing, towards, Vector3.up));
    }

    static string Measurements(Stem tree) =>
        FormattableString.Invariant($"DBH {tree.dbh:F1} cm · Height {FormatHeight(tree.height)} m");

    internal static string FormatHeight(float heightM) =>
        heightM < RackPaintMarks.MinimumMarkableStem
            ? FormattableString.Invariant($"{Mathf.Min(0.79f, Mathf.Floor(heightM * 100f) / 100f):F2}")
            : FormattableString.Invariant($"{heightM:F1}");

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
        if (Previewing && (hidden.Count == 0 || !session.CanMark || display.Raised)) EndPreview();
        if (Application.isFocused && !menu && !display.Raised && keys?.qKey.wasPressedThisFrame == true)
            TogglePreview(display);
        bool inspect = keys?.eKey.wasPressedThisFrame == true;
        if (locked && Application.isFocused && !menu && inspect) InspectAimed(target?.id);
        if (RackGestures.CanSpray(Application.isFocused, locked, lockedLastFrame, menu || inspect, display.Raised) &&
            !ClickedCrop(Mouse.current) && session.CanMark)
        {
            Gesture(keys, Mouse.current);
            FollowInspection(Mouse.current?.leftButton.wasPressedThisFrame == true || Mouse.current?.rightButton.wasPressedThisFrame == true);
        }
        notices.Advance(Time.unscaledDeltaTime, session.Sending);
        KeepReading(Mathf.Min(Time.unscaledDeltaTime, RackNotices.LongestFrame));
        UpdateCard();
        lockedLastFrame = locked && Application.isFocused && !menu;

        var tree = target;
        var pos = view.transform.position;
        var forward = view.transform.forward;
        if (session.ObserveOnly)
            tutorial.Observe(Vector3.ProjectOnPlane(pos - startPosition, Vector3.up).sqrMagnitude > .04f,
                Vector3.Angle(forward, startDirection) > 2f, inspect && inspection != null && locked);
        RackCounts? targets = GuideTargets(session.Teaching, session.Replicate, session.Targets);
        var report = HalfReport();
        var progress = session.Progress;
        bool marksDone = report?.Finished ?? (targets is RackCounts goal && progress.Crop >= goal.Crop &&
            progress.Habitat >= goal.Habitat && progress.Fell >= goal.Fell);
        tutorial.ObserveTablet(session.CanMark && marksDone, display.Raised);
        if (session.CanMark) FollowSpacing();
        firstReport = FirstReport();
        var step = !session.CanMark ? tutorial.Step(false, progress) : firstReport != null ? firstReport.Step :
            report != null ? tutorial.Step(report, display.Raised) : tutorial.Step(true, progress, targets, display.Raised);
        var section = report == null ? default : Rect.MinMaxRect(rackArea.xMin, rackArea.yMin, rackArea.xMax, middle);
        var guide = RackCoach.Build(step, progress, session.CanMark ? targets : null, report, session.Replicate,
            id => byId.TryGetValue(id, out var t) ? t.name : id, id => byId.TryGetValue(id, out var t) ? t.mark : "", section, session.CanMark ? spray : null, firstReport);
        // A new step opens the guide panel again, before the state below reads it.
        display.FollowStep(step);
        currentStep = step;
        var lens = display.Lens(step);
        // Folding the panel keeps the rings: they are on the forest floor, not over the view.
        // So does the Tree Inspector on a walk that can mark, where the rings are part of what it explains.
        UpdateRings(step, lens, pos, display.Raised || !session.CanMark && (inspection != null || release.Listed == null));
        UpdateBadges();
        bool reachable = target != null && Blocked(target) == null;
        if (session.Teaching && inspection == null)
            lesson.Follow(reachable ? target.id : null, target?.mark);
        var example = lesson.Tree == null ? null : byId[lesson.Tree];
        string detail = tree == null ? "Aim at a trunk within 4 m" :
            Measurements(tree);
        if (tree?.buffer == true) detail += " · 25 m buffer (view only)";
        else if (tree != null && tree.height < RackPaintMarks.MinimumMarkableStem) detail += " · Below 0.8 m";
        if (tree?.fallback == true) detail += " · Stand-in model";
        string eligibility = tree == null ? "" : tree.buffer ? "Buffer" : !tree.living ? "Standing dead" :
            !reachable ? "Too short" : tree.mark == "CropTree" ? "Left-click for its competitors" :
            !session.CanMark ? "View only" :
            tree.mark == "HabitatTree" ? "Protected" : "In reach";
        hud.Render(new RackHudState(session.Rack, maps.Count, maps.RackCount, session.CanMark, session.Teaching,
            report?.Complete ?? firstReport?.Complete ?? session.Complete,
            !locked, reachable, session.Sending, tree?.name, tree == null ? "No tree in reach" : Species(tree.species),
            detail, tree?.assessment, Label(tree?.mark), notices.Current, session.CanMark ? spray : null,
            example?.name, Label(example?.mark), lesson.Page(session.Teaching, inspection != null, example?.mark),
            session.Progress, maps.Get(session.Rack).Counts,
            new Vector2(pos.x, pos.z), new Vector2(forward.x, forward.z).normalized, display, maps.Summaries, step, session.Replicate, session.ReadOnlyReason, eligibility, Inspection(), strokes, aimed, guide, session.Ranks,
            card, badges, report == null ? null : suggested,
            session.CanMark && !RackLenses.Locked(step) ? lens : null,
            Cue(firstReport?.Spotlight, display.Raised || release.Listed != null),
            inspection == null || firstReport == null ? null : RackCoach.InspectNote(firstReport, inspection.id, inspection.defect, inspection.quality, inspection.vigour),
            Previewing, tree?.id));
    }
}
