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
        public int rack;
        public float height, dbh, radius;
        // How deep the model itself reaches below its pivot, where it brings its own short burial.
        public float burial;
        public bool living, fallback, buffer;
        public Transform root;
        public GameObject paint;
    }

    readonly Dictionary<Collider, Stem> stems = new();
    // Extra aimable bark of a stem (a young oak's leader inside its crown).
    readonly Dictionary<Collider, Stem> branches = new();
    // Bark above the soil that a raised aim can still pick out: marks go on at
    // 1.5–2 m, and the crown's higher branches stay out of the way.
    const float AimedBranchHeight = 2.5f;
    readonly RackPaintMarks marks = new();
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
    IRackMapSummaryProvider maps;
    int displayed;
    Stem inspection, target;
    string spray;
    bool lockedLastFrame;
    public string Spray => spray switch {
        "CropTree" => "Crop (blue)", "HabitatTree" => "Habitat (white)", "PendingFell" => "Fell (orange)", _ => "none"
    };
    string message;
    float until;
    // The second half of Rack 1: rack edges, the middle line and the marks the step began with.
    Rect rackArea;
    float middle;
    RackHalfBaseline halfStart;
    RackHalfReport half;
    object halfRivals;
    bool halfDirty = true;
    bool tabletUsed;
    bool HalfMode => halfStart != null && session.CanMark;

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
        displayed = session.Rack;
        rackArea = maps.Get(session.Rack).Bounds;
        middle = rackArea.center.y;
        session.Confirmed += Confirm;
        session.Refreshed += Refresh;
        session.Notice += Notify;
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
        foreach (var stem in stems.Values) trunks.Add((stem.root.position, stem.dbh));
        var area = new Rect(Number(bounds, "minXM"), Number(bounds, "minZM"), width, depth);
        var feet = RackSaplings.Feet(snapshot["plantedSaplings"]);
        foreach (var stem in stems.Values)
            if (stem.burial > 0) feet.Add((stem.root.position, RackRelief.FootRadius(stem.dbh, !stem.living)));
        var ground = new RackGround(area, trunks, feet, view);
        foreach (var stem in stems.Values)
            if (stem.burial > 0) stem.root.position += Vector3.up * ground.Relief.Lift(stem.root.position, stem.burial);
        float steepest = 0;
        foreach (var (p, radius) in feet) steepest = Mathf.Max(steepest, ground.Relief.SteepestSlope(p.x, p.z, radius));
        Debug.Log(FormattableString.Invariant($"CCF_RACK_FEET count={feet.Count} steepest={steepest:F4} covered={RackRelief.CoveredM:F3}"));
        // Planted saplings are scenery: not stems, so they take no marks and do not block walking.
        RackSaplings.Plant(snapshot["plantedSaplings"], ground.Relief);
        RackStumps.Plant(snapshot, ground);
        // Gap plants and loose floor pieces are scenery too, and follow the crowns, stumps and saplings above.
        RackUndergrowth.Plant(snapshot, area, ground.Relief, stems.Values.Select(stem => new RackUndergrowthSites.Trunk(
            stem.root.position, stem.dbh, stem.radius, stem.living, stem.species == "sitka-spruce")).ToList(),
            OldStand(stems.Values.Where(stem => stem.living).Select(stem => stem.height)));
        yield return .95f;
        ground.Show();
        yield return 1f;
        Physics.SyncTransforms();
        // Start near the rack centre, clear of stems and facing a nearby tree.
        Vector3 start = centre;
        for (int i = 0; i < 256; i++)
        {
            float angle = i * 2.4f;
            start = centre + new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * (.25f * Mathf.Sqrt(i));
            if (!Physics.CheckSphere(start + Vector3.up, .6f)) break;
        }
        var capsule = player.GetComponent<CharacterController>();
        capsule.enabled = false;
        player.transform.position = start + Vector3.up * .05f;
        capsule.enabled = true;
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
        if (returning) player.LookToward(start + alongRack * 4 + Vector3.up * 1.4f);
        else if (nearest != null) player.LookToward(nearest.root.position + Vector3.up * 1.4f);
        startPosition = start;
        startDirection = view.transform.forward;
        if (!session.ObserveOnly) GuideRings(snapshot, ground);
        if (session.Replicate && session.Targets is RackCounts goal && goal.Crop > 0 && session.CanMark)
            halfStart = RackHalfMemory.Recall(session.StepIdentity, session.StartMarks);
        Debug.Log($"CCF_BRIDGE_STAND rack={session.Rack} stems={stems.Count} buffer={buffer} approved={session.Approved}");
    }

    // These are wayfinding hints, never forestry assessments or aim colliders.
    readonly LineRenderer[] rings = new LineRenderer[5];
    readonly Dictionary<string, JObject> candidates = new();
    RackGround surface;
    Vector3 ringPosition;
    RackStep? ringStep;
    object ringRivals;

    void GuideRings(JObject data, RackGround ground)
    {
        foreach (var t in data["trees"])
            if (t["candidate"] is JObject candidate) candidates[Text(t, "treeId")] = candidate;
        surface = ground;
        var ink = new Material(Shader.Find("Hidden/Internal-Colored")) { renderQueue = 3100 };
        ink.SetInt("_ZWrite", 0);
        ink.SetInt("_ZTest", (int)UnityEngine.Rendering.CompareFunction.LessEqual);
        ink.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
        ink.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
        for (int i = 0; i < rings.Length; i++)
        {
            var line = new GameObject("Tutorial base ring").AddComponent<LineRenderer>();
            line.enabled = false;
            line.sharedMaterial = ink;
            line.loop = true;
            line.positionCount = 32;
            line.startWidth = line.endWidth = .032f;
            line.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            line.receiveShadows = false;
            rings[i] = line;
        }
    }

    void UpdateRings(RackStep step, Vector3 pos, bool hide)
    {
        if (surface == null) return;
        if (hide)
        {
            if (ringStep.HasValue) foreach (var ring in rings) ring.enabled = false;
            ringStep = null;
            return;
        }
        if (step == ringStep && (ringPosition - pos).sqrMagnitude < 1f && ReferenceEquals(ringRivals, session.Rivals)) return;
        ringPosition = pos;
        ringStep = step;
        ringRivals = session.Rivals;
        var nearby = byId.Values.Where(t => Blocked(t) == null && (t.root.position - pos).sqrMagnitude < 64f);
        var crop = nearby.FirstOrDefault(t => t.mark == "CropTree" && t.id == lesson.Tree)
            ?? nearby.FirstOrDefault(t => t.mark == "CropTree");
        // In the second half, the guide names the Crop Tree that still needs a rival.
        if (step == RackStep.HalfRival && half?.Unpaired.Count > 0 && byId.TryGetValue(half.Unpaired[0], out var named))
            crop = named;
        var ranked = crop != null && session.Rivals.TryGetValue(crop.id, out var list) ? list : null;
        bool inHalf(Stem t) => halfStart == null || t.root.position.z < middle;
        bool Suggested(Stem t) => step switch {
            RackStep.Crop or RackStep.HalfCrop => candidates.TryGetValue(t.id, out var c) && (bool?)c["crop"] == true && inHalf(t),
            RackStep.Habitat or RackStep.HalfHabitat => candidates.TryGetValue(t.id, out var h) && (bool?)h["habitat"] == true && inHalf(t),
            RackStep.Competitors or RackStep.HalfRival => ranked != null && ranked.Contains(t.id),
            _ => false
        };
        var options = nearby.Where(t => t.mark == "");
        if (step is RackStep.Review or RackStep.Tablet or RackStep.TabletInspect or RackStep.Free or RackStep.HalfFix)
            options = Enumerable.Empty<Stem>();
        else if (options.Any(Suggested)) options = options.Where(Suggested);
        var focus = step is RackStep.Competitors or RackStep.HalfRival && crop != null ? crop.root.position : pos;
        var hints = options.OrderBy(t => (t.root.position - focus).sqrMagnitude).Take(3)
            .Concat(nearby.Where(t => t.mark != "").OrderBy(t => (t.root.position - pos).sqrMagnitude)).Take(rings.Length);
        int index = 0;
        foreach (var tree in hints)
        {
            var line = rings[index++];
            line.enabled = true;
            line.startColor = line.endColor = RingColour(step, tree.mark, session.Progress);
            for (int i = 0; i < line.positionCount; i++)
            {
                float angle = 2 * Mathf.PI * i / line.positionCount;
                var point = tree.root.position + new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle)) * (.32f + tree.dbh / 200);
                point.y = surface.SurfaceHeight(point.x, point.z) + .065f;
                line.SetPosition(i, point);
            }
        }
        while (index < rings.Length) rings[index++].enabled = false;
    }

    internal static Color32 RingColour(RackStep step, string mark, RackCounts progress)
    {
        bool habitat = mark == "HabitatTree" || mark == "" && step is RackStep.Habitat or RackStep.HalfHabitat;
        byte opacity = mark != "" ? (byte)60 :
            progress.Crop + progress.Habitat + progress.Fell > 0 ? (byte)170 : (byte)220;
        return habitat ? new Color32(88, 183, 124, opacity) : new Color32(245, 213, 122, opacity);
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
        stem.root = new GameObject("Rack stem").transform;
        stem.root.position = new Vector3(Number(item, "xM"), Number(item, "yM"), Number(item, "zM"));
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
        else if (RackYoungForms.Pick(stem.species, stem.height, visualForm) is string young)
        {
            stem.form = "Young" + young;
            var tree = RackYoungForms.Create(stem.id, young, stem.root);
            tree.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            stem.burial = RackYoungForms.Burial(tree, young, stem.height);
            AimAtBark(tree, trunk, stem);
        }
        else if (RackBroadleafForms.Shows(stem.species, stem.id))
        {
            var tree = RackBroadleafForms.Create(stem.id, stem.species, stem.height, stem.root, habitat, crop,
                out stem.form);
            tree.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            // On a young oak the trunk model ends near 1.2 m and the stem goes
            // on inside the crown, so its bark is aimable up to marking height.
            if (AimAtBark(tree, trunk, stem))
            {
                var leader = tree.GetComponent<RackBroadleafStem>().BranchCollider(AimedBranchHeight);
                if (leader) branches.Add(leader, stem);
            }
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
                        visualForm, out stem.form);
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
        var (model, scale) = Snag(stem.height, stem.dbh);
        var snag = Object.Instantiate(Resources.Load<GameObject>("AgedWood/" + model), stem.root, false);
        snag.transform.localScale = scale;
        float turn = ((WoodlandSpruce.Variation(stem.id) >> 8) & 255) / 255f;
        snag.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        stem.form = model;
        stem.burial = RackRelief.BurialM * scale.y;
        // Both models are dead Sitka. Any other species borrows them.
        stem.fallback = stem.species != "sitka-spruce";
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

    void Notify(string text)
    {
        message = text;
        until = Time.unscaledTime + 3.5f;
    }

    void ApplyMark(string id, string actual)
    {
        var stem = byId[id];
        ringPosition = Vector3.positiveInfinity;
        stem.mark = actual;
        halfDirty = true;
        maps.Confirm(id, actual);
        Paint(stem, actual);
    }

    // A snapshot refresh reconciles paint but is not a lesson gesture.
    void Refresh(string id, string actual)
    {
        ApplyMark(id, actual);
        lesson.Refresh(id);
    }

    void Confirm(string id, string actual)
    {
        ApplyMark(id, actual);
        if (session.Teaching) lesson.Confirm(id, actual);
        Notify(actual == "" ? "Mark cleared." : Label(actual) + " recorded in the draft.");
    }

    static string Blocked(Stem tree) =>
        tree.buffer ? "In the 25 m buffer. Only trees in your rack can be marked." :
        !tree.living ? "Standing dead. Choose a living tree." :
        tree.height < RackPaintMarks.MinimumMarkableStem ? "Too short for paint clear of the soil (under 0.8 m)." : null;

    public void Command(RackCommand command)
    {
        if (command == RackCommand.CloseInspect) inspection = null;
        else if (command == RackCommand.Next || command == RackCommand.Previous)
            displayed = maps.Browse(displayed, command == RackCommand.Next ? 1 : -1);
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
                        Notify("Right-click the blue ring to clear it, or practise on another tree.");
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
        if (target != null && Blocked(target) is string reason) { Notify(reason); return; }
        if (target == null)
        {
            if (left && spray != null) Notify("Aim at a trunk within 4 m.");
            return;
        }
        string current = session.Intended(target.id, target.mark);
        var intent = RackGestures.Intent(current, spray, left, right);
        if (intent != null)
        {
            session.Propose(target.id, intent);
            if (intent != "") strokes++;
        }
        else if (right) Notify("No mark to clear.");
        else if (left && spray != null) Notify("Already marked " + Label(spray) + ".");
    }

    public void SuspendInput() => lockedLastFrame = false;

    public bool Teaching => session.Teaching;
    public bool Inspecting => inspection != null;

    // Esc closes an open inspection or note first. Returns true when it did.
    public bool Escape(RackDisplay display)
    {
        switch (RackKeys.Escape(inspection != null && !display.Raised, RackKeys.NoteOpen(display, session.Teaching, inspection != null)))
        {
            case RackEscape.CloseInspection: inspection = null; return true;
            case RackEscape.CloseNote: display.TreeTips = false; return true;
            default: return false;
        }
    }

    // A use of the tablet's map (zoom, pan or pointing at a tree) counts as checking it.
    public void TabletUsed() => tabletUsed = true;

    RackHalfReport HalfReport()
    {
        if (!halfDirty && ReferenceEquals(halfRivals, session.Rivals)) return half;
        halfDirty = false;
        halfRivals = session.Rivals;
        var trees = byId.Values.Where(t => !t.buffer).Select(t => new RackHalfTree(t.id, t.root.position.z, t.living, t.mark,
            t.living && t.height >= RackPaintMarks.MinimumMarkableStem)).ToList();
        return half = RackHalf.Evaluate(trees, halfStart, session.Rivals, middle, session.Targets?.Crop ?? 0, session.Approved);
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
            Physics.Raycast(view.transform.position, view.transform.forward, out var hit, 4f);
            target = null;
            aimed = hit.point;
            if (hit.collider && !stems.TryGetValue(hit.collider, out target))
                branches.TryGetValue(hit.collider, out target);
        }
        bool inspect = keys?.eKey.wasPressedThisFrame == true;
        if (locked && Application.isFocused && !menu && inspect) inspection = inspection == null ? target : null;
        if (session.CanMark && RackGestures.CanSpray(Application.isFocused, locked, lockedLastFrame, inspection != null, menu || inspect, display.Raised))
            Gesture(keys, Mouse.current);
        lockedLastFrame = locked && Application.isFocused && !menu;

        var tree = target;
        var pos = view.transform.position;
        var forward = view.transform.forward;
        if (session.ObserveOnly)
            tutorial.Observe(Vector3.ProjectOnPlane(pos - startPosition, Vector3.up).sqrMagnitude > .04f,
                Vector3.Angle(forward, startDirection) > 2f, inspect && inspection != null && locked);
        RackCounts? targets = !session.Teaching ? null : session.Targets ?? new RackCounts(1, 1, 2);
        var report = HalfMode ? HalfReport() : null;
        var progress = session.Progress;
        bool marksDone = report?.Complete ?? (targets is RackCounts goal && progress.Crop >= goal.Crop &&
            progress.Habitat >= goal.Habitat && progress.Fell >= goal.Fell);
        tutorial.ObserveTablet(session.CanMark && marksDone, display.Raised, Time.unscaledDeltaTime, tabletUsed);
        tabletUsed = false;
        var step = !session.CanMark ? tutorial.Step(false, progress) :
            report != null ? tutorial.Step(report, display.Raised) : tutorial.Step(true, progress, targets, display.Raised);
        var section = report == null ? default : Rect.MinMaxRect(rackArea.xMin, rackArea.yMin, rackArea.xMax, middle);
        var guide = RackCoach.Build(step, progress, session.CanMark ? targets : null, report, session.Replicate,
            id => byId.TryGetValue(id, out var t) ? t.name : id, id => byId.TryGetValue(id, out var t) ? t.mark : "", section);
        UpdateRings(step, pos, display.Collapsed || display.Raised || inspection != null || !session.CanMark);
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
            !reachable ? "Too short" : !session.CanMark ? "View only" :
            tree.mark == "HabitatTree" ? "Protected" : inspection != null ? "Inspecting" : "In reach";
        string inspected = inspection == null ? null : inspection.name + "   ·   " + Species(inspection.species)
            + "\n" + inspection.assessment + "\n" + Measurements(inspection) + "\n" + (Label(inspection.mark) ?? "No mark");
        hud.Render(new RackHudState(session.Rack, maps.Count, maps.RackCount, session.CanMark, session.Teaching,
            report?.Complete ?? session.Complete,
            !locked, reachable, session.Sending, tree?.name, tree == null ? "No tree in reach" : Species(tree.species),
            detail, tree?.assessment, Label(tree?.mark), Time.unscaledTime < until ? message : null, session.CanMark ? spray : null,
            example?.name, Label(example?.mark), lesson.Page(session.Teaching, inspection != null, example?.mark),
            session.Progress, maps.Get(session.Rack).Counts, maps.Get(displayed),
            new Vector2(pos.x, pos.z), new Vector2(forward.x, forward.z).normalized, display, maps.Summaries, step, session.Replicate, session.ReadOnlyReason, eligibility, inspected, strokes, aimed, guide, session.Rivals));
    }
}
