using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using Object = UnityEngine.Object;

// Scenery only. A harvested stump never enters the aim, collision or mark lists.
internal static class RackStumps
{
    // A sawn stem stays closer to upright than loose litter. Even in a steep
    // valley its cut face tilts no more than about 49 degrees.
    const float MaxStumpSlope = 1.15f;

    // The delivered stumps as places on the floor.
    internal static List<RackUndergrowthSites.Cut> Cuts(JObject snapshot)
    {
        float year = RackStand.Number(snapshot["stand"], "year");
        var cuts = new List<RackUndergrowthSites.Cut>();
        if (snapshot["stumps"] is JArray stumps)
            foreach (var item in stumps)
                cuts.Add(new RackUndergrowthSites.Cut(
                    new Vector3(RackStand.Number(item, "xM"), 0, RackStand.Number(item, "zM")),
                    RackStand.Number(item, "dbhCm"), year - RackStand.Number(item, "fellYear"),
                    item["speciesId"]?.Value<string>() == "sitka-spruce", !RackStand.Flag(item, "inBuffer")));
        return cuts;
    }

    public static void Plant(JObject snapshot, RackGround ground)
    {
        var list = snapshot["stumps"];
        if (list == null || list.Type == JTokenType.Null) return;
        if (!(list is JArray stumps)) throw new FormatException();
        if (stumps.Count == 0) return;

        float year = RackStand.Number(snapshot["stand"], "year");
        var prefabs = new Dictionary<string, GameObject>();
        var parent = new GameObject("Rack stumps").transform;
        int buffer = 0, fallback = 0, weathered = 0, aged = 0;
        foreach (var token in stumps)
        {
            if (!(token is JObject item)) throw new FormatException();
            string id = RackStand.Text(item, "treeId");
            float x = RackStand.Number(item, "xM"), z = RackStand.Number(item, "zM");
            float dbh = RackStand.Number(item, "dbhCm");
            if (dbh <= 0 || id.Length > 256) throw new FormatException();
            if (RackStand.Flag(item, "inBuffer")) buffer++;

            // An older Management omits speciesId on stumps. Then every one displays as Sitka.
            string species = item["speciesId"]?.Value<string>() switch
            {
                "sessile-oak" => "Oak",
                "beech" => "Beech",
                "sitka-spruce" => "Sitka",
                "scots-pine" => "Pine",
                "downy-birch" => "Birch",
                "common-alder" => "Alder",
                _ => null
            };
            if (species == null)
            {
                species = "Sitka";
                fallback++;
            }

            // Age changes the appearance only. Vary saw height and yaw independently.
            bool mossy = year - RackStand.Number(item, "fellYear") > FreshForYears;
            if (mossy) weathered++;
            string model = Model(id, species, mossy);
            bool own = Shallow.TryGetValue(model, out var shape);
            bool old = model.StartsWith("AgedWood/", StringComparison.Ordinal);
            if (old) aged++;
            if (!prefabs.TryGetValue(model, out var prefab))
            {
                prefab = Resources.Load<GameObject>(model);
                if (!prefab) throw new InvalidOperationException("Missing " + model);
                prefabs.Add(model, prefab);
            }
            float yaw = (WoodlandSpruce.Variation(id) & 65535) * (360f / 65536);
            float width = dbh / (own ? shape.dbh : old ? model.EndsWith("A") ? 41.7f : 34.7f : species == "Sitka" ? 30f : 34f);
            float variation = (WoodlandSpruce.Variation(id + "/cut") % 101) * .001f - .05f;
            float height = Mathf.Clamp(.65f + .35f * width + variation, .74f, 1.14f);
            // The other stump models extend 7 cm below the pivot. Sink the
            // downhill edge only where that skirt cannot cover the drop.
            float seat = ground.SurfaceHeight(x, z);
            float radius = (species == "Sitka" ? .26f : .39f) * width;
            var lean = Quaternion.identity;
            if (old || own)
            {
                (seat, lean) = SeatAged(ground.Relief, x, z, width, height, own ? shape.foot : AgedFoot);
            }
            else if (ground.Relief.Hills != null)
            {
                // On a hill an upright stump would vanish on its uphill side. Lean it part of the way, as the mossy ones
                // do, and let its 7 cm skirt cover what is left of the drop.
                var (up, drop) = ground.Relief.Rest(x, z, radius, .6f, MaxStumpSlope);
                seat -= Mathf.Max(0, drop + .015f - .07f * height * up.y);
                lean = Quaternion.FromToRotation(Vector3.up, up);
            }
            else
            for (int i = 0; i < 12; i++)
            {
                float angle = i * Mathf.PI / 6;
                float rim = ground.SurfaceHeight(x + radius * Mathf.Cos(angle), z + radius * Mathf.Sin(angle));
                seat = Mathf.Min(seat, rim + .055f * height);
            }
            var position = new Vector3(x, seat, z);
            var stump = Object.Instantiate(prefab, position, lean * Quaternion.Euler(0, yaw, 0), parent);
            stump.name = "Rack stump " + id;
            foreach (var renderer in stump.GetComponentsInChildren<MeshRenderer>(true))
            {
                var materials = renderer.sharedMaterials;
                for (int i = 0; i < materials.Length; i++)
                    materials[i] = ground.RootMoss.Daylight.FloorWood(materials[i]);
                renderer.sharedMaterials = materials;
            }
            stump.transform.localScale = new Vector3(width, height, width);
        }
        Debug.Log($"CCF_BRIDGE_STUMPS count={stumps.Count} buffer={buffer} fallback={fallback} mossy={weathered} aged={aged}");
    }

    // The mossy stumps reach only 16 mm below the pivot. Follow part of the slope,
    // then sink until the whole foot is covered.
    internal static (float seat, Quaternion lean) SeatAged(RackRelief relief, float x, float z, float width, float height, float foot = AgedFoot)
    {
        var (up, drop) = relief.Rest(x, z, foot * width, .6f, MaxStumpSlope);
        float cover = (foot == AgedFoot ? .002f : .006f) + (relief.Hills == null ? 0 : .012f);
        return (relief.Height(x, z) - Mathf.Max(0, drop + cover - .016f * height * up.y), Quaternion.FromToRotation(Vector3.up, up));
    }

    const float AgedFoot = .39f;  // The widest root of either model, from its pivot.

    // The mixed-woodland stumps, which reach 16 mm below the pivot too: the girth in centimetres each
    // model stands for at its own size, and how far its widest root lies from the pivot.
    internal static readonly Dictionary<string, (float dbh, float foot)> Shallow = new()
    {
        ["MixedWoodland/StumpPineFresh"] = (30.5f, .33f),
        ["MixedWoodland/StumpPineWeathered"] = (33.5f, .367f),
        ["MixedWoodland/StumpBirchFresh"] = (30.5f, .254f),
        ["MixedWoodland/StumpBirchWeathered"] = (30.5f, .253f),
        ["MixedWoodland/StumpAlderFresh"] = (35f, .297f),
        ["MixedWoodland/StumpAlderWeathered"] = (35f, .289f),
        ["MixedWoodland/StumpOakFresh"] = (72.5f, .815f),
        ["MixedWoodland/StumpOakWeathered"] = (70f, .761f),
        ["MixedWoodland/StumpBeechFresh"] = (69.5f, .807f),
        ["MixedWoodland/StumpBeechWeathered"] = (66.5f, .699f),
    };

    // Gameplay calibration, not a decay rate: a cut looks fresh for its first
    // two years. Older Sitka cuts take one of two rotting, mossy stumps. Every
    // other species keeps its own weathered model, which shows the right end
    // grain. Oak and beech have two models of each age and take either.
    internal const float FreshForYears = 2;
    internal static string Model(string id, string species, bool old)
    {
        bool other = (WoodlandSpruce.Variation(id + "/stump") & 1) != 0;
        if (species is "Pine" or "Birch" or "Alder" || other && species is "Oak" or "Beech")
            return "MixedWoodland/Stump" + species + (old ? "Weathered" : "Fresh");
        return !old ? "RackStumps/Stump_" + species + "_Clean" :
            species != "Sitka" ? "RackStumps/Stump_" + species + "_Mossy" : "AgedWood/Stump" + (other ? "B" : "A");
    }
}
