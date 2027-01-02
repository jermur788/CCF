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
    readonly Dictionary<string, string> speciesByOrder = new();
    readonly Dictionary<Material, Material> throughCover = new();
    RackSpade spade;
    RackSpade.Motion? pending;
    Transform requestView;
    Vector3 requestEye;
    Quaternion requestLook;
    public bool NeedsCover => Active || planned.Count > 0;
    readonly RingMesh strip = new();
    Material[] rings;
    Material translucent;
    GameObject ghost;
    Mesh circle;
    RackCanWheel wheel;
    Vector3? spot;
    string species = "sessile-oak";
    bool shelter, spotClear;
    public bool Active { get; private set; }
    string reading;
    public string Chip => reading == null ? null : reading + "\n[T] Add browse shelter " + (shelter ? "On" : "Off") +
        (session.SpotClearSupported ? "    [Y] Clear undergrowth " + (spotClear ? "On" : "Off") : "");
    public IReadOnlyList<Vector2> MapPoints { get; private set; }

    // Replace the snapshot only on a server update. The tablet repaints on a new list.
    void UpdateMap() => MapPoints = planned.Values.Select(root =>
        new Vector2(root.transform.position.x, root.transform.position.z)).ToArray();

    public RackPlanting(RackSession session, RackMapSummary rack, RackGround ground, RackRegeneration light,
        RackNotices notices, JToken orders)
    {
        this.session = session;
        if (session.PlantingPin != null) species = "beech";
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
        reading = null;
        wheel = default;
        Hide();
    }

    public void Hide()
    {
        pending = null;
        spade?.Hide();
        HideGhost();
    }

    void HideGhost()
    {
        if (ghost) ghost.SetActive(false);
    }

    // Consume the whole gesture on a tool change. In particular P and a click
    // in the same frame can neither spray the old can nor plant by accident.
    public bool Handle(bool gesture, bool toggle, bool paintKey, bool undo, bool click, float scroll,
        bool walking, Transform eye, float reach, bool lift = false, bool toggleShelter = false,
        bool toggleClear = false)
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
        if (!walking)
        {
            Hide();
            return true;
        }

        if (gesture && toggleShelter) shelter = !shelter;
        if (gesture && toggleClear && session.SpotClearSupported)
        {
            spotClear = !spotClear;
            spot = null;
        }
        spade ??= new RackSpade(eye.GetComponent<Camera>(), ground == null ? null : ground.SurfaceHeight);
        if (gesture && undo)
        {
            Hide();
            session.Undo();
        }
        // While awaiting an answer or performing a stroke, ignore repeat
        // clicks and species changes. Walking away skips only the animation.
        if (pending.HasValue && (!session.SendingPlanting || !StillHere(eye))) pending = null;
        if (!session.SendingPlanting && !spade.Working && !undo)
            Aim(eye, reach, gesture ? scroll : 0, gesture && click, gesture && lift);
        spade.Tick(species, Time.unscaledDeltaTime);
        return true;
    }

    internal static Vector3 OnFloor(RackRelief relief, float x, float z) => new(x, relief.Height(x, z), z);

    bool StillHere(Transform eye) => Vector3.Distance(requestEye, eye.position) < .15f &&
        Quaternion.Angle(requestLook, eye.rotation) < 10;

    void Aim(Transform eye, float reach, float scroll, bool click, bool lift)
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
            HideGhost();
            spot = null;
            string reason = floor ? RackSession.Refusal("OutsideWalkRack") : "Aim at ground within 4 m.";
            reading = name + "   ·   " + reason;
            if (click) notices.Post(reason, NoticeLevel.Error);
            return;
        }

        var point = OnFloor(ground.Relief, hit.point.x, hit.point.z);
        reading = name + "   ·   " + Reading(light, point);
        // The translucent preview must never bury a confirmed tree.
        string aimed = null;
        foreach (var pair in planned)
            if ((pair.Value.transform.position - point).sqrMagnitude <= .36f * .36f)
            {
                aimed = pair.Key;
                break;
            }
        if (aimed != null) HideGhost();
        else
        {
            if (!ghost) CreateGhost();
            ghost.SetActive(true);
            if (!spot.HasValue || spot.Value != point)
            {
                ghost.transform.position = point;
                Draw(circle, point, false, spotClear);
                spot = point;
            }
        }
        if (!click && !lift) return;
        requestView = eye;
        requestEye = eye.position;
        requestLook = eye.rotation;
        if (lift)
        {
            if (aimed == null) return;
            pending = RackSpade.Motion.Lift;
            if (!session.Lift(aimed)) pending = null;
        }
        else
        {
            pending = RackPreferences.ShortPlanting ? RackSpade.Motion.Short : RackSpade.Motion.Full;
            if (!session.Plant(species, point.x, point.z, shelter, spotClear)) pending = null;
        }
        if (session.SendingPlanting) HideGhost();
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

    void Draw(Mesh mesh, Vector3 point, bool draft, bool clearing)
    {
        strip.Clear();
        Color colour = draft ? RackRings.Colour(RingKind.Focus) : new Color(.65f, .9f, 1);
        RackRings.Append(strip, point, .31f, draft ? RingKind.CropCandidate : RingKind.Crop,
            RackStand.VertexColour(colour, QualitySettings.activeColorSpace), ground.SurfaceHeight, ground.Up, true);
        // The Stand Map shows the one-square-metre clearing around the planting spot.
        if (clearing)
            RackRings.Append(strip, point, .564f, RingKind.CropCandidate,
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
        speciesByOrder.Clear();
        if (orders is JArray list)
        {
            var drafts = list.Where(o => (string)o["state"] is "pending" or "approved").ToArray();
            // The snapshot can list a shelter before its plant. Match the exact
            // rack and spot, never a nearby tree or an order from another state.
            (string, string, float, float) Site(JToken o) => ((string)o["areaId"], (string)o["state"],
                RackStand.Number(o, "xM"), RackStand.Number(o, "zM"));
            var shelters = drafts.Where(o => (string)o["kind"] == "Shelter").Select(Site).ToHashSet();
            var clearings = drafts.Where(o => (string)o["kind"] == "SpotClear").Select(Site).ToHashSet();
            foreach (var order in drafts)
                if ((string)order["kind"] == "Plant")
                    Show(order, shelters.Contains(Site(order)), clearings.Contains(Site(order)));
        }
        UpdateMap();
    }

    void Show(JToken order, bool sheltered, bool clearing)
    {
        string id = RackStand.Text(order, "orderId");
        var point = OnFloor(ground.Relief, RackStand.Number(order, "xM"), RackStand.Number(order, "zM"));
        string plannedSpecies = (string)order["speciesId"];
        var root = RackSaplings.Draft(plannedSpecies, null, sheltered: sheltered);
        if (!root) return;
        root.name += " " + id;
        planned.Add(id, root);
        speciesByOrder.Add(id, plannedSpecies);
        // The ring already marks winter stock through cover. Keep the bark untinted.
        if (!RackPlantingStock.Matches(plannedSpecies))
        {
            foreach (var part in root.GetComponentsInChildren<Renderer>())
            {
                var source = part.sharedMaterial;
                if (!throughCover.TryGetValue(source, out var fill))
                {
                    fill = new Material(Resources.Load<Shader>("RackDraftCover"));
                    fill.SetTexture("_BaseMap", source.GetTexture("_BaseMap"));
                    fill.SetFloat("_Cutoff", source.GetFloat("_AlphaClip") > 0 ? source.GetFloat("_Cutoff") : 0);
                    throughCover.Add(source, fill);
                }
                part.sharedMaterials = new[] { source, fill };
            }
        }
        root.transform.position = point;
        if (sheltered) RackSaplings.DraftShelter(root.transform, id, ground.Relief);
        Draw(Ring(root), point, true, clearing);
        Debug.Log(FormattableString.Invariant($"CCF_RACK_PLANNED id={id} x={point.x:F3} z={point.z:F3} ground={point.y:F4} shelter={sheltered} clearing={clearing}"));
    }

    void Confirm(JObject result)
    {
        string order = (string)result["orderId"];
        var action = pending;
        pending = null;
        if ((string)result["kind"] == "Remove")
        {
            if (planned.Remove(order, out var root))
            {
                if (action == RackSpade.Motion.Lift && requestView && StillHere(requestView))
                    spade.Start(action.Value, speciesByOrder[order], root.transform.position, null);
                speciesByOrder.Remove(order);
                Remove(root);
            }
            notices.Post("Planting removed from the Work Plan.");
        }
        else
        {
            Show(result, session.Sheltered(order), session.SpotCleared(order));
            HideGhost();
            if (action.HasValue && requestView && StillHere(requestView))
                spade.Start(action.Value, speciesByOrder[order], planned[order].transform.position, planned[order]);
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
        spot = null;
    }

    public void Dispose()
    {
        session.PlantingSnapshot -= Refresh;
        session.PlantingConfirmed -= Confirm;
        spade?.Dispose();
        RemoveGhost();
        Refresh(null);
        foreach (var fill in throughCover.Values) Object.Destroy(fill);
        if (translucent) Object.Destroy(translucent);
        if (rings != null) foreach (var ink in rings) Object.Destroy(ink);
    }
}
