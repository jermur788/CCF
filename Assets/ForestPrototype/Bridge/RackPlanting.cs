using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

// The planting tool owns only this visit's view. The session owns delivery
// and Undo. Only the server can decide whether a spot can take a sapling.
internal sealed class RackPlanting : IDisposable
{
    readonly RackSession session;
    readonly RackMapSummary rack;
    readonly RackGround ground;
    readonly RackRegeneration light;
    readonly RackNotices notices;
    readonly Dictionary<string, GameObject> planned = new();
    readonly RingMesh strip = new();
    Material[] rings;
    Material translucent;
    GameObject ghost;
    Mesh circle;
    RackCanWheel wheel;
    Vector3? spot, placed;
    string species = "sessile-oak";
    public bool Active { get; private set; }
    public string Chip { get; private set; }
    public IReadOnlyList<Vector2> MapPoints { get; private set; }

    // Replace the snapshot only on a server update. The tablet repaints on a new list.
    void UpdateMap() => MapPoints = planned.Values.Select(root =>
        new Vector2(root.transform.position.x, root.transform.position.z)).ToArray();

    public RackPlanting(RackSession session, RackMapSummary rack, RackGround ground, RackRegeneration light,
        RackNotices notices, JToken orders)
    {
        this.session = session;
        this.rack = rack;
        this.ground = ground;
        this.light = light;
        this.notices = notices;
        Refresh(orders);
        session.PlantingSnapshot += Refresh;
        session.PlantingConfirmed += Confirm;
    }

    // Display bands from the Stand Map (Ui/multi/store.js). Never a planting rule.
    internal static string LightWord(float? value) => value switch {
        null => "Light not known",
        < .10f => "Very shaded",
        < .35f => "Low",
        < .65f => "Moderate",
        _ => "Bright"
    };

    internal static string Reading(RackRegeneration grid, Vector3 point)
    {
        string word = LightWord(grid?.At(point.x, point.z)?.Light);
        if (word == "Light not known") return word;
        return word == "Very shaded" ? "Very shaded here." : word + " light in this square";
    }

    public void Stow()
    {
        Active = false;
        Chip = null;
        wheel = default;
        Hide();
    }

    public void Hide()
    {
        if (ghost) ghost.SetActive(false);
    }

    // Consume the whole gesture on a tool change. In particular P and a click
    // in the same frame can neither spray the old can nor plant by accident.
    public bool Handle(bool gesture, bool toggle, bool paintKey, bool undo, bool click, float scroll,
        bool walking, Transform eye, float reach)
    {
        if (!session.CanPlant)
        {
            if (Active) Stow();
            return false;
        }
        if (gesture && toggle)
        {
            if (Active) Stow();
            else Active = true;
            return true;
        }
        if (!Active) return false;
        if (gesture && paintKey)
        {
            Stow();
            return false;
        }
        if (gesture && undo) session.Undo();
        if (!walking) Hide();
        else if (!session.SendingPlanting)
            Aim(eye, reach, gesture ? scroll : 0, gesture && !undo && click);
        return true;
    }

    internal static Vector3 OnFloor(RackRelief relief, float x, float z) => new(x, relief.Height(x, z), z);

    void Aim(Transform eye, float reach, float scroll, bool click)
    {
        if (wheel.Scroll(null, scroll, Time.unscaledTime) != null)
        {
            species = species == "beech" ? "sessile-oak" : "beech";
            RemoveGhost();
        }
        string name = species == "beech" ? "European beech" : "Sessile oak";
        bool floor = Physics.Raycast(eye.position, eye.forward, out var hit, reach) && hit.collider == ground.FloorCollider;
        if (!floor || !rack.Contains(new Vector2(hit.point.x, hit.point.z)))
        {
            Hide();
            spot = placed = null;
            string reason = floor ? RackSession.Refusal("OutsideWalkRack") : "Aim at ground within 4 m.";
            Chip = name + "   ·   " + reason;
            if (click) notices.Post(reason, NoticeLevel.Error);
            return;
        }

        var point = OnFloor(ground.Relief, hit.point.x, hit.point.z);
        Chip = name + "   ·   " + Reading(light, point);
        if (!placed.HasValue || placed.Value != point)
        {
            placed = null;
            if (!ghost) CreateGhost();
            ghost.SetActive(true);
            if (!spot.HasValue || spot.Value != point)
            {
                ghost.transform.position = point;
                Draw(circle, point, false);
            }
        }
        spot = point;
        if (click) session.Plant(species, point.x, point.z);
    }

    void CreateGhost()
    {
        translucent ??= GhostMaterial();
        ghost = RackSaplings.Draft(species, null, translucent);
        circle = Ring(ghost);
    }

    internal static Material GhostMaterial()
    {
        var ink = new Material(Resources.Load<Material>("HeroTools/SprayMist"));
        ink.SetColor("_BaseColor", new Color(1.1f, 1.95f, 3.8f, .22f));
        return ink;
    }

    Mesh Ring(GameObject root)
    {
        if (rings == null)
        {
            // As with the lens rings, a second pass keeps the line visible
            // through low plants without drawing through trunks.
            var ink = new Material(Resources.Load<Shader>("RackRing"));
            var overPlants = new Material(ink);
            overPlants.SetInt("_DepthTest", (int)CompareFunction.Greater);
            overPlants.SetInt("_CoverTest", (int)CompareFunction.Equal);
            rings = new[] { ink, overPlants };
        }
        var holder = new GameObject("Planting ring");
        holder.transform.SetParent(root.transform, false);
        var renderer = holder.AddComponent<MeshRenderer>();
        renderer.sharedMaterials = rings;
        renderer.shadowCastingMode = ShadowCastingMode.Off;
        renderer.receiveShadows = false;
        return holder.AddComponent<MeshFilter>().sharedMesh = new Mesh { name = "Planting ring" };
    }

    void Draw(Mesh mesh, Vector3 point, bool draft)
    {
        strip.Clear();
        Color colour = draft ? RackRings.Colour(RingKind.Focus) : new Color(.65f, .9f, 1);
        RackRings.Append(strip, point, .31f, draft ? RingKind.CropCandidate : RingKind.Crop,
            RackStand.VertexColour(colour, QualitySettings.activeColorSpace), ground.SurfaceHeight, ground.Up, true);
        strip.Fill(mesh);
        // RackRing reads world coordinates, while Unity culls in local space.
        var bounds = mesh.bounds;
        bounds.center -= point;
        mesh.bounds = bounds;
    }

    void Refresh(JToken orders)
    {
        foreach (var root in planned.Values) Remove(root);
        planned.Clear();
        if (orders is JArray list)
            foreach (var order in list)
                if ((string)order["kind"] == "Plant" && (string)order["state"] is "pending" or "approved")
                    Show(order);
        UpdateMap();
    }

    void Show(JToken order)
    {
        string id = RackStand.Text(order, "orderId");
        var point = OnFloor(ground.Relief, RackStand.Number(order, "xM"), RackStand.Number(order, "zM"));
        var root = RackSaplings.Draft((string)order["speciesId"], null);
        if (!root) return;
        root.name += " " + id;
        planned.Add(id, root);
        root.transform.position = point;
        Draw(Ring(root), point, true);
        Debug.Log(FormattableString.Invariant($"CCF_RACK_PLANNED id={id} x={point.x:F3} z={point.z:F3} ground={point.y:F4}"));
    }

    void Confirm(JObject result)
    {
        if ((string)result["kind"] == "Remove")
        {
            if (planned.Remove((string)result["orderId"], out var root)) Remove(root);
            placed = null;
            notices.Post("Planting removed from the Work Plan.");
        }
        else
        {
            Show(result);
            placed = spot;
            Hide();
            string order = (string)result["orderId"];
            // The reply can remove the model after this frame's HUD update.
            // Withdraw the earlier note on the Undo gesture, before that reply.
            notices.Post("Planned planting added to the Work Plan.",
                applies: () => session.RemovingOrder != order && planned.ContainsKey(order));
        }
        UpdateMap();
    }

    static void Remove(GameObject root)
    {
        if (!root) return;
        root.SetActive(false);
        Object.Destroy(root.transform.Find("Planting ring").GetComponent<MeshFilter>().sharedMesh);
        Object.Destroy(root);
    }

    void RemoveGhost()
    {
        Remove(ghost);
        ghost = null;
        spot = placed = null;
    }

    public void Dispose()
    {
        session.PlantingSnapshot -= Refresh;
        session.PlantingConfirmed -= Confirm;
        RemoveGhost();
        Refresh(null);
        if (translucent) Object.Destroy(translucent);
        if (rings != null) foreach (var ink in rings) Object.Destroy(ink);
    }
}
