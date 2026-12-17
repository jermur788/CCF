using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.InputSystem;
using Object = UnityEngine.Object;

// Display-only stems. No ForestTree, growth records, work orders or save data.
internal sealed class RackStand
{
    sealed class Stem
    {
        public string id, species, mark;
        public float height, dbh, radius;
        public bool living, fallback, buffer;
        public Transform root;
        public GameObject band;
    }

    readonly Dictionary<Collider, Stem> stems = new();
    readonly Dictionary<string, Material> colours = new();
    readonly RackSession session;
    readonly ForestTreeSpawner art;
    readonly Camera view;
    Stem inspection;
    string message;
    float until;

    public RackStand(RackSession session, ForestTreeSpawner art)
    {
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
        Floor(Centre(bounds), width, depth);
        yield return 0f;
        var ids = new HashSet<string>();
        int buffer = 0;
        foreach (JObject item in trees)
        {
            var stem = Plant(item);
            if (!ids.Add(stem.id)) throw new FormatException();
            if (stem.buffer) buffer++;
            if (ids.Count % 32 == 0) yield return (float)ids.Count / trees.Count;
        }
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

    static Vector3 Centre(JToken b) => new Vector3((Number(b, "minXM") + Number(b, "maxXM")) / 2, 0,
                                                    (Number(b, "minZM") + Number(b, "maxZM")) / 2);

    static float Number(JToken item, string key)
    {
        var value = item[key];
        if (value == null || (value.Type != JTokenType.Float && value.Type != JTokenType.Integer) ||
            !float.IsFinite((float)value)) throw new FormatException();
        return (float)value;
    }

    static bool Flag(JToken item, string key) =>
        item[key]?.Type == JTokenType.Boolean ? (bool)item[key] : throw new FormatException();

    static string Text(JToken item, string key) =>
        item[key]?.Type == JTokenType.String && !string.IsNullOrWhiteSpace((string)item[key])
            ? (string)item[key] : throw new FormatException();

    static void Floor(Vector3 centre, float width, float depth)
    {
        var ground = new GameObject("Management rack floor");
        ground.transform.position = centre;
        float x = width / 2 + 3, z = depth / 2 + 3;
        var mesh = new Mesh {
            vertices = new[] { new Vector3(-x,0,-z), new Vector3(-x,0,z), new Vector3(x,0,z), new Vector3(x,0,-z) },
            triangles = new[] { 0,1,2, 0,2,3 },
            uv = new[] { Vector2.right, Vector2.right, Vector2.right, Vector2.right },
            colors = new[] { Color.black, Color.black, Color.black, Color.black }
        };
        mesh.RecalculateNormals();
        mesh.tangents = new[] { new Vector4(1,0,0,-1), new Vector4(1,0,0,-1), new Vector4(1,0,0,-1), new Vector4(1,0,0,-1) };
        ground.AddComponent<MeshFilter>().sharedMesh = mesh;
        ground.AddComponent<MeshRenderer>().sharedMaterial =
            Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<MeshRenderer>().sharedMaterial;
        void Box(Vector3 offset, Vector3 size)
        {
            var box = ground.AddComponent<BoxCollider>();
            box.center = offset;
            box.size = size;
        }
        Box(Vector3.down / 2, new Vector3(2*x, 1, 2*z));
        foreach (int side in new[] { -1, 1 })
        {
            Box(new Vector3(side*x, 3, 0), new Vector3(.2f, 6, 2*z));
            Box(new Vector3(0, 3, side*z), new Vector3(2*x, 6, .2f));
        }
    }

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
            Cylinder(stem, "Snag", new Color(.3f,.25f,.2f), stem.height, stem.height / 2, 0);
        }
        else
        {
            var broadleaf = art.MatureDisplay(stem.species);
            if (broadleaf) Broadleaf(stem, broadleaf);
            else
            {
                stem.fallback = stem.species != "sitka-spruce";
                var spruce = WoodlandSpruce.Create(stem.id, stem.root);
                spruce.Fit(stem.id, stem.height, stem.radius, stem.dbh, 1);
            }
        }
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

    GameObject Cylinder(Stem stem, string kind, Color colour, float height, float centre, float extra)
    {
        var band = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
        band.GetComponent<Collider>().enabled = false;
        band.transform.SetParent(stem.root, false);
        band.transform.localPosition = Vector3.up * centre;
        float diameter = stem.dbh / 100 + extra;
        band.transform.localScale = new Vector3(diameter, height / 2, diameter);
        if (!colours.TryGetValue(kind, out Material material))
        {
            material = new Material(art.BarkMaterial) { color = colour };
            colours.Add(kind, material);
        }
        band.GetComponent<Renderer>().sharedMaterial = material;
        return band;
    }

    void Paint(Stem stem, string mark)
    {
        if (stem.band) Object.Destroy(stem.band);
        if (mark == "" || mark == "ClearMark") return;
        Color colour = mark switch {
            "CropTree" => new Color(.08f,.48f,1), "HabitatTree" => new Color(.15f,.96f,.36f),
            "ApprovedFell" => new Color(1,.08f,.12f), _ => new Color(1,.55f,.08f)
        };
        stem.band = Cylinder(stem, mark, colour, .25f, 1.3f, .11f);
    }

    static string Label(string mark) => mark switch {
        "CropTree" => "Crop Tree", "HabitatTree" => "Habitat Tree", "PendingFell" => "Pending Fell",
        "ApprovedFell" => "Approved Fell", "ClearMark" => "Clear mark", _ => "Unmarked"
    };

    public string UpdateHud()
    {
        var keys = Keyboard.current;
        Physics.Raycast(view.transform.position, view.transform.forward, out var hit, 4f);
        Stem target = null;
        if (hit.collider) stems.TryGetValue(hit.collider, out target);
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
                keys.xKey.wasPressedThisFrame ? "PendingFell" : keys.backspaceKey.wasPressedThisFrame ? "ClearMark" : null;
            if (mark != null && selected != null && !session.Approved && !session.ObserveOnly)
            {
                if (mark == selected.mark || (mark == "ClearMark" && selected.mark == "")) session.Pending.Remove(selected.id);
                else session.Pending[selected.id] = mark;
                Paint(selected, mark);
            }
        }
        string status = session.ObserveOnly ? "View only" : session.Approved ? "Work Plan approved • View only" :
            $"{session.Pending.Count} staged   •   C Crop Tree   H Habitat   X Pending Fell   Backspace Clear";
        string text = $"Rack {session.Rack+1}   •   {status}   •   Esc Menu";
        if (Time.unscaledTime < until) text += "\n" + message;
        if (inspection == null) return text + (target == null ? "" : "\nE Inspect");
        var tree = inspection;
        string species = tree.species switch { "sitka-spruce" => "Sitka spruce", "beech" => "European beech",
            "sessile-oak" => "Sessile oak", "scots-pine" => "Scots pine", "downy-birch" => "Downy birch",
            "common-alder" => "Common alder", _ => "Other species" };
        if (tree.fallback) species += " (Sitka model)";
        if (!tree.living) species += " • Standing dead";
        if (tree.buffer) species += " • Buffer";
        string state = session.ObserveOnly ? "" : "   •   " +
            (session.Pending.TryGetValue(tree.id, out string staged) ? Label(staged) + " staged" : Label(tree.mark));
        return text + $"\n{species}{state}   •   E Close\nHeight {tree.height:F1} m   •   DBH {tree.dbh:F1} cm   •   Crown radius {tree.radius:F1} m";
    }
}
