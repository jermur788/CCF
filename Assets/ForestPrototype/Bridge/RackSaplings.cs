using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using Object = UnityEngine.Object;

// Display-only planted saplings and their tree shelters, standing where
// Management's engine holds them. Positions, heights and shelter state all come
// from the snapshot. No colliders, marking, growth or save data.
internal static class RackSaplings
{
    // A browsed plant can drop below the 0.6 m nursery height; keep it visible
    // in the litter. Management promotes a juvenile to an adult tree at 3.5 m.
    const float LowestShownM = .4f;
    const float TallestShownM = 3.5f;
    internal const float SinkM = .016f;  // Seat the stem base in the litter.
    const float TubeHeightM = 1.2f;  // The shelter is a fixed product size.
    const float TubeRadiusM = .05f;  // Just inside the 0.11 m tube wall.
    const float ShelterFootM = .102f;  // How far the tube and its stake reach from the stem.

    // Management names planted species in its own way here. Everywhere else it sends engine IDs.
    internal static string EngineId(string plantedSpecies) => plantedSpecies switch
    {
        "SessileOak" => "sessile-oak",
        "EuropeanBeech" => "beech",
        "SitkaSpruce" => "sitka-spruce",
        "ScotsPine" => "scots-pine",
        "DownyBirch" => "downy-birch",
        "CommonAlder" => "common-alder",
        _ => null
    };

    // Where the floor must be level, so a sapling and its shelter stand in it evenly.
    public static List<(Vector3 position, float radius)> Feet(JToken list)
    {
        var feet = new List<(Vector3, float)>();
        if (list is JArray saplings)
            foreach (JToken item in saplings)
                feet.Add((new Vector3(RackStand.Number(item, "xM"), 0, RackStand.Number(item, "zM")), ShelterFootM));
        return feet;
    }

    public static void Plant(JToken list, RackRelief relief)
    {
        // Year 0, a standalone launch and an older Management send nothing.
        if (list == null || list.Type == JTokenType.Null) return;
        if (!(list is JArray saplings)) throw new FormatException();
        if (saplings.Count == 0) return;

        var activeShelter = Resources.Load<GameObject>("Woodland/ShelterActive");
        var expiredShelter = Resources.Load<GameObject>("YoungTrees/ShelterWeathered");
        if (!activeShelter || !expiredShelter) throw new InvalidOperationException("Sapling art is missing");

        var parent = new GameObject("Planted saplings").transform;
        var shownOf = new Dictionary<string, int>();
        int Count(string species) => shownOf.TryGetValue(species, out int count) ? count : 0;
        int active = 0, expired = 0, skipped = 0;
        foreach (JToken token in saplings)
        {
            if (!(token is JObject item)) throw new FormatException();
            string id = RackStand.Text(item, "id"), species = RackStand.Text(item, "species");
            float x = RackStand.Number(item, "xM"), z = RackStand.Number(item, "zM"), height = RackStand.Number(item, "heightM");
            bool hasShelter = RackStand.Flag(item, "hasShelter"), shelterActive = RackStand.Flag(item, "shelterActive");
            if (id.Length > 256 || height <= 0 || (shelterActive && !hasShelter)) throw new FormatException();
            string engineId = EngineId(species);
            if (RackYoungForms.Sapling(engineId) is not { } look)
            {
                // A later Management may plant other species. Draw only what this build knows.
                skipped++;
                continue;
            }

            float ground = relief.Height(x, z);
            float yaw = Mathf.Repeat(x * 139f + z * 71f, 360f);
            float shown = Mathf.Clamp(height, LowestShownM, TallestShownM);
            bool stock = RackPlantingStock.Matches(engineId, height);
            var sapling = stock ? RackPlantingStock.Create(engineId, parent) :
                Object.Instantiate(RackYoungForms.Prefab(look.model).gameObject, parent);
            sapling.name = "Planted sapling " + id;
            // The widest base (beech) flares to a 21 mm radius at 1.85 m. The young pine has a stouter one.
            float radius = shown * (look.kind == RackUndergrowthSites.Kind.PineSapling ? .0195f : .012f);
            float drop = radius * relief.SteepestSlope(x, z, radius);
            float sink = Mathf.Max(SinkM, drop + .002f);
            var collar = new Vector3(x, ground - sink, z);
            if (stock)
            {
                sapling.transform.position = collar;
                shown = RackPlantingStock.Seat(sapling, shelterActive, shown);
            }
            else Fit(sapling, collar, yaw, shown, shelterActive);
            relief.SaplingBases.Add((sapling.transform.position, hasShelter));
            shownOf[species] = Count(species) + 1;
            if (look.standIn)
                foreach (var part in sapling.GetComponentsInChildren<Renderer>())
                    RackYoungForms.Tone(part, look.light, look.warmth);

            string shelter = "none";
            if (hasShelter)
            {
                Shelter(shelterActive ? activeShelter : expiredShelter, parent, id, relief,
                    new Vector3(x, ground, z), yaw, shelterActive);
                shelter = shelterActive ? "active" : "expired";
                if (shelterActive) active++; else expired++;
            }
            Debug.Log(FormattableString.Invariant(
                $"CCF_RACK_SAPLING id={id} species={species} x={x:F3} z={z:F3} ground={ground:F4} heightM={height:F3} shownM={shown:F3} shelter={shelter} standIn={look.standIn}"));
        }
        Debug.Log($"CCF_BRIDGE_SAPLINGS oak={Count("SessileOak")} beech={Count("EuropeanBeech")} active={active} expired={expired} skipped={skipped} " +
            $"sitka={Count("SitkaSpruce")} pine={Count("ScotsPine")} birch={Count("DownyBirch")} alder={Count("CommonAlder")}");
    }

    internal static void DraftShelter(Transform root, string id, RackRelief relief)
    {
        var point = root.position;
        float yaw = Mathf.Repeat(point.x * 139f + point.z * 71f, 360f);
        Shelter(Resources.Load<GameObject>("Woodland/ShelterActive"), root, id, relief, point, yaw, true);
    }

    static void Shelter(GameObject prefab, Transform parent, string id, RackRelief relief,
        Vector3 point, float yaw, bool active)
    {
        var tube = Object.Instantiate(prefab, parent);
        tube.name = "Tree shelter " + id;
        // The active tube is buried by 25 mm and its offset stake by 30 mm.
        // The weathered one is buried by 16 mm. Keep 2 mm covered even downhill.
        float fall = ShelterFootM * relief.SteepestSlope(point.x, point.z, ShelterFootM);
        point.y -= Mathf.Max(0, fall - (active ? .023f : .014f));
        tube.transform.SetPositionAndRotation(point, Quaternion.Euler(0, yaw + 90f, 0));
        RemoveColliders(tube);
    }

    // A draft uses the existing nursery model without changing the litter,
    // the collision surface or the engine's list of living juveniles.
    internal static GameObject Draft(string species, Transform parent, Material ghost = null, bool sheltered = false)
    {
        if (RackYoungForms.Sapling(species) is not { } look) return null;
        var root = new GameObject(ghost ? "Planting ghost" : "Planned sapling");
        root.transform.SetParent(parent, false);
        if (RackPlantingStock.Matches(species))
        {
            var stock = RackPlantingStock.Create(species, root.transform);
            stock.transform.localPosition = Vector3.down * SinkM;
            RackPlantingStock.Seat(stock, sheltered);
            if (ghost) stock.GetComponentInChildren<Renderer>().sharedMaterial = ghost;
            return root;
        }

        var plant = Object.Instantiate(RackYoungForms.Prefab(look.model).gameObject, root.transform);
        // Keep the existing presentation for other Stand Map species.
        Fit(plant, Vector3.down * SinkM, 0, ghost ? .6f : 1.18f, sheltered);
        foreach (var part in plant.GetComponentsInChildren<Renderer>(true))
        {
            part.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            if (!ghost)
            {
                // A copper tint echoes the plan ring and separates the
                // leaves from yellow-green bracken, even at standing eye level.
                if (part.sharedMaterial.GetFloat("_AlphaClip") > 0)
                {
                    var tint = new MaterialPropertyBlock();
                    tint.SetVector("_BaseColor", new Vector4(4.2f, .94f, .65f, 1));
                    part.SetPropertyBlock(tint);
                }
                continue;
            }
            // Each nursery model packs its bark and leaf silhouettes into one atlas.
            // Keep the leaf alpha when tinting the preview, including on species changes.
            if (part.sharedMaterial.GetFloat("_AlphaClip") > 0)
                ghost.SetTexture("_BaseMap", part.sharedMaterial.GetTexture("_BaseMap"));
            part.sharedMaterial = ghost;
        }
        return root;
    }

    // Scale the model to its height and stand its lowest point on the floor.
    // Inside an active tube the branches are drawn in until the crown clears the top.
    static void Fit(GameObject sapling, Vector3 stemBase, float yaw, float height, bool inTube)
    {
        RemoveColliders(sapling);
        var renderers = sapling.GetComponentsInChildren<Renderer>();
        if (renderers.Length == 0) throw new InvalidOperationException(sapling.name);
        sapling.transform.SetPositionAndRotation(Vector3.zero, Quaternion.Euler(0, yaw, 0));
        Bounds bounds = Measure(renderers);
        float scale = height / bounds.size.y;
        float spread = 1;
        if (inTube)
        {
            float radius = Mathf.Max(bounds.extents.x, bounds.extents.z) * scale;
            float fit = Mathf.Min(1, TubeRadiusM / Mathf.Max(radius, .001f));
            spread = Mathf.Lerp(fit, 1, Mathf.Clamp01((height - TubeHeightM) / TubeHeightM));
        }
        sapling.transform.localScale = Vector3.Scale(sapling.transform.localScale, new Vector3(scale * spread, scale, scale * spread));
        bounds = Measure(renderers);
        sapling.transform.position = stemBase + new Vector3(0, -bounds.min.y, 0);
    }

    static Bounds Measure(Renderer[] renderers)
    {
        Bounds bounds = renderers[0].bounds;
        foreach (var part in renderers) bounds.Encapsulate(part.bounds);
        return bounds;
    }

    static void RemoveColliders(GameObject display)
    {
        foreach (var collider in display.GetComponentsInChildren<Collider>(true))
        {
            // Off at once, so the start position search in this frame ignores it.
            collider.enabled = false;
            Object.Destroy(collider);
        }
    }
}
