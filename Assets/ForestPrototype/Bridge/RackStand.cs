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
        public string id, species, mark, form;
        public int rack;
        public float height, dbh, radius;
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
    Material snagBark;
    readonly RackSession session;
    readonly ForestTreeSpawner art;
    readonly Camera view;
    readonly ResourceRequest[] preload;
    Stem inspection;
    string message;
    float until;

    public RackStand(RackSession session, ForestTreeSpawner art, ResourceRequest[] preload)
    {
        this.preload = preload;
        this.session = session;
        this.art = art;
        view = Camera.main;
    }

    public IEnumerator<float> PlantRack(ForestPlayer player, JObject snapshot)
    {
        var bounds = snapshot["stand"]["bounds"];
        var rack = snapshot["rack"]["bounds"];
        var centre = Centre(rack);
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
            if (stem.buffer) buffer++;
            if (ids.Count % 32 == 0) yield return .9f * ids.Count / trees.Count;
        }
        yield return .9f;
        Debug.Log("CCF_RACK_SITKA_FORMS " + Forms(stem => stem.species == "sitka-spruce"));
        Debug.Log("CCF_RACK_BROADLEAF_FORMS " + Forms(stem => stem.species != "sitka-spruce"));
        var trunks = new List<(Vector3, float)>();
        foreach (var stem in stems.Values) trunks.Add((stem.root.position, stem.dbh));
        var ground = new RackGround(new Rect(Number(bounds, "minXM"), Number(bounds, "minZM"), width, depth), trunks, view);
        // Planted saplings are scenery: not stems, so they take no marks and do not block walking.
        RackSaplings.Plant(snapshot["plantedSaplings"], ground.SurfaceHeight, art);
        RackStumps.Plant(snapshot, ground);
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
            float score = Mathf.Abs(Vector3.Distance(stem.root.position, start) - 2.4f);
            if (score >= best) continue;
            best = score;
            nearest = stem;
        }
        if (nearest != null) player.LookToward(nearest.root.position + Vector3.up * 1.4f);
        Debug.Log($"CCF_BRIDGE_STAND rack={session.Rack} stems={stems.Count} buffer={buffer} approved={session.Approved}");
    }

    string Forms(Func<Stem, bool> include)
    {
        var forms = new SortedDictionary<string, int>(StringComparer.Ordinal);
        foreach (var stem in stems.Values)
            if (stem.form != null && include(stem)) forms[stem.form] = forms.TryGetValue(stem.form, out int n) ? n + 1 : 1;
        return string.Join(" ", forms.Select(pair => pair.Key + "=" + pair.Value));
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
        bool pending = Flag(item, "pendingFell"), approved = Flag(item, "approvedFell");
        stem.mark = approved ? "ApprovedFell" : pending ? "PendingFell" : habitat ? "HabitatTree" : crop ? "CropTree" : "";
        stem.root = new GameObject("Rack stem").transform;
        stem.root.position = new Vector3(Number(item, "xM"), Number(item, "yM"), Number(item, "zM"));
        var trunk = stem.root.gameObject.AddComponent<CapsuleCollider>();
        trunk.radius = stem.dbh / 200;
        trunk.height = stem.height;
        trunk.center = Vector3.up * (stem.height / 2);
        stems.Add(trunk, stem);
        if (!stem.living)
        {
            ShowSnag(stem);
        }
        else if (RackBroadleafForms.Shows(stem.species, stem.id))
        {
            var tree = RackBroadleafForms.Create(stem.id, stem.species, stem.height, stem.root, habitat, crop,
                out stem.form);
            tree.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            // Swept, forked and thin young stems leave the soil pivot's axis, so
            // aim at (and walk into) the visible trunk rather than a vertical capsule.
            var shape = tree.GetComponent<RackBroadleafStem>();
            var bark = shape.TrunkCollider();
            if (bark)
            {
                stems.Remove(trunk);
                Object.Destroy(trunk);
                stems.Add(bark, stem);
                // On a young oak the trunk model ends near 1.2 m and the stem goes
                // on inside the crown, so its bark is aimable up to marking height.
                var leader = shape.BranchCollider(AimedBranchHeight);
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
                // A Sitka takes one of the eight workshop forms; any other species keeps the B10 interior model.
                var spruce = stem.fallback ? WoodlandSpruce.Create(stem.id, stem.root)
                    : RackSitkaForms.Create(stem.id, stem.root, habitat, crop,
                        item.ContainsKey("sitkaVisualForm") ? Text(item, "sitkaVisualForm") : null, out stem.form);
                spruce.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            }
        }
        if (stem.living && stem.mark == "" && !stem.buffer) marks.Warm(stem.root);
        Paint(stem, stem.mark);
        if (stems.Count <= 3 || stems.Count % 100 == 0)
            Debug.Log(FormattableString.Invariant($"CCF_RACK_SAMPLE n={stems.Count} {stem.species} position={stem.root.position:F3} height={trunk.height} dbh={trunk.radius * 200} radius={stem.radius}"));
        return stem;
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
        var snag = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        snag.GetComponent<Collider>().enabled = false;
        snag.transform.SetParent(stem.root, false);
        snag.transform.localPosition = Vector3.up * (stem.height / 2);
        snag.transform.localScale = new Vector3(stem.dbh / 100, stem.height / 2, stem.dbh / 100);
        if (!snagBark) snagBark = new Material(art.BarkMaterial) { color = new Color(.3f,.25f,.2f) };
        snag.GetComponent<Renderer>().sharedMaterial = snagBark;
    }

    void Paint(Stem stem, string mark)
    {
        if (stem.paint) marks.Remove(stem.paint);
        stem.paint = mark == "" ? null : marks.Apply(stem.root, stem.height, stem.dbh, mark, art.BarkMaterial);
    }

    // Management's own name for a tree: the rack in its order, then the last
    // number of the ID without zeros. A planted tree keeps its P.
    static string Name(Stem stem)
    {
        var digits = Regex.Match(stem.id, @"0*([0-9]+)[^0-9]*\z");
        string number = digits.Success ? digits.Groups[1].Value : "?";
        return $"Rack {stem.rack} · Tree {(stem.id.StartsWith("PL-", StringComparison.Ordinal) ? "P" : "")}{number}";
    }

    static string Species(Stem stem) => stem.species switch {
        "sitka-spruce" => "Sitka spruce", "beech" => "European beech", "sessile-oak" => "Sessile oak",
        "scots-pine" => "Scots pine", "downy-birch" => "Downy birch", "common-alder" => "Common alder",
        _ => "Other species"
    };

    static string Label(string mark) => mark switch {
        "CropTree" => "Crop Tree", "HabitatTree" => "Habitat", "PendingFell" => "Marked to Fell",
        "ApprovedFell" => "Approved Fell", "ClearMark" => "Mark Removed", _ => null
    };

    // The mark the tree will have when the walk returns.
    string Current(Stem stem)
    {
        string mark = session.Pending.TryGetValue(stem.id, out string staged) ? staged : stem.mark;
        return mark == "ClearMark" ? "" : mark;
    }

    // What a marking key does to this tree: the mark it will then have, "" for
    // none, or null when the key does nothing. The bar shows a key exactly when
    // this has an answer, and a key press goes through here too. Backspace
    // passes "".
    string Press(Stem stem, string mark)
    {
        if (session.Approved || session.ObserveOnly) return null;
        string current = Current(stem);
        // The key of the tree's own mark takes it off again.
        string next = mark == current ? "" : mark;
        return next != current && Accepted(stem, next) ? next : null;
    }

    // Management's rules, judged against the mark it has on record because a
    // walk sends one change per tree. Going back to that mark sends nothing.
    static bool Accepted(Stem stem, string next) =>
        next == stem.mark ||
        (next == "" ? stem.living || stem.mark == "PendingFell" :
         stem.living && (next == "PendingFell" ? stem.mark == "" : stem.mark != "PendingFell"));

    public void UpdateHud(RackWalkHud hud)
    {
        var keys = Keyboard.current;
        Physics.Raycast(view.transform.position, view.transform.forward, out var hit, 4f);
        Stem target = null;
        if (hit.collider && !stems.TryGetValue(hit.collider, out target))
            branches.TryGetValue(hit.collider, out target);
        if (keys != null && Application.isFocused)
        {
            if (keys.eKey.wasPressedThisFrame) inspection = inspection == null ? target : null;
            if (keys.f5Key.wasPressedThisFrame || keys.f9Key.wasPressedThisFrame)
            {
                message = "Use Management to save or load this woodland.";
                until = Time.unscaledTime + 3;
            }
            Stem selected = inspection ?? target;
            string mark = keys.cKey.wasPressedThisFrame ? "CropTree" : keys.hKey.wasPressedThisFrame ? "HabitatTree" :
                keys.xKey.wasPressedThisFrame ? "PendingFell" : keys.backspaceKey.wasPressedThisFrame ? "" : null;
            string next = mark != null && selected != null ? Press(selected, mark) : null;
            if (next != null)
            {
                if (next == selected.mark) session.Pending.Remove(selected.id);
                else session.Pending[selected.id] = next == "" ? "ClearMark" : next;
                Paint(selected, next);
            }
        }

        Stem tree = inspection ?? target;
        var actions = new List<(string, string)>();
        string title, label, badge = null, kind = null;
        bool staged = false;
        if (tree == null)
        {
            title = $"Rack {session.Rack + 1}";
            int count = session.Pending.Count;
            label = session.ObserveOnly ? "View only" : session.Approved ? "Work Plan approved · View only" :
                count == 0 ? "No changes staged" : count == 1 ? "1 change staged" : $"{count} changes staged";
        }
        else
        {
            title = Species(tree);
            label = Name(tree);
            if (!session.ObserveOnly) actions.Add(("E", inspection == null ? "Inspect" : "Close"));
            staged = session.Pending.TryGetValue(tree.id, out kind);
            if (!staged) kind = tree.mark;
            badge = Label(kind);
            foreach (var (key, mark, verb) in new[] {
                ("X", "PendingFell", "Mark to Fell"), ("C", "CropTree", "Crop Tree"), ("H", "HabitatTree", "Habitat") })
            {
                string next = Press(tree, mark);
                if (next != null) actions.Add((key, next == "" ? "Remove Mark" : verb));
            }
        }
        actions.Add(("Esc", "Menu"));
        hud.Bar(title, label, badge, kind, staged, actions);
        hud.Notice(Time.unscaledTime < until ? message : null);
        if (inspection == null)
        {
            hud.Card(null, null, null);
            return;
        }
        string notes = !tree.living ? "Standing dead" : "";
        if (tree.buffer) notes += (notes == "" ? "" : " · ") + "In the 25 m buffer around the rack";
        if (tree.fallback) notes += (notes == "" ? "" : " · ") + "Shown with the Sitka model";
        hud.Card($"{title} · {label}", notes, new[] {
            ("Height", FormattableString.Invariant($"{tree.height:F1} m")),
            ("DBH", FormattableString.Invariant($"{tree.dbh:F1} cm")),
            ("Crown radius", FormattableString.Invariant($"{tree.radius:F1} m")) });
    }
}
