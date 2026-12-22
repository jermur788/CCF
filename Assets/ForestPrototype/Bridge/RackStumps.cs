using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;
using Object = UnityEngine.Object;

// Scenery only. A harvested stump never enters the aim, collision or mark lists.
internal static class RackStumps
{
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

            // Management currently omits speciesId on stumps. Until it sends
            // this field, even felled oak and beech display as Sitka.
            string species = item["speciesId"]?.Value<string>() switch
            {
                "sessile-oak" => "Oak",
                "beech" => "Beech",
                "sitka-spruce" => "Sitka",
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
            bool old = model.StartsWith("AgedWood/", StringComparison.Ordinal);
            if (old) aged++;
            if (!prefabs.TryGetValue(model, out var prefab))
            {
                prefab = Resources.Load<GameObject>(model);
                if (!prefab) throw new InvalidOperationException("Missing " + model);
                prefabs.Add(model, prefab);
            }
            float yaw = (WoodlandSpruce.Variation(id) & 65535) * (360f / 65536);
            float width = dbh / (old ? model.EndsWith("A") ? 41.7f : 34.7f : species == "Sitka" ? 30f : 34f);
            float variation = (WoodlandSpruce.Variation(id + "/cut") % 101) * .001f - .05f;
            float height = Mathf.Clamp(.65f + .35f * width + variation, .74f, 1.14f);
            // The other stump models extend 7 cm below the pivot. Sink the
            // downhill edge only where that skirt cannot cover the drop.
            float seat = ground.SurfaceHeight(x, z);
            float radius = (species == "Sitka" ? .26f : .39f) * width;
            var lean = Quaternion.identity;
            if (old)
            {
                (seat, lean) = SeatAged(ground.Relief, x, z, width, height);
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
            stump.transform.localScale = new Vector3(width, height, width);
        }
        Debug.Log($"CCF_BRIDGE_STUMPS count={stumps.Count} buffer={buffer} fallback={fallback} mossy={weathered} aged={aged}");
    }

    // The mossy stumps reach only 16 mm below the pivot. Follow part of the slope,
    // then sink until the whole foot is covered.
    internal static (float seat, Quaternion lean) SeatAged(RackRelief relief, float x, float z, float width, float height)
    {
        var (up, drop) = relief.Rest(x, z, AgedFoot * width, .6f);
        return (relief.Height(x, z) - Mathf.Max(0, drop + .002f - .016f * height * up.y), Quaternion.FromToRotation(Vector3.up, up));
    }

    const float AgedFoot = .39f;  // The widest root of either model, from its pivot.

    // Gameplay calibration, not a decay rate: a cut looks fresh for its first
    // two years. Older Sitka cuts take one of two rotting, mossy stumps. Oak and
    // beech keep their own weathered models, which show the right end grain.
    internal const float FreshForYears = 2;
    internal static string Model(string id, string species, bool old) =>
        !old ? "RackStumps/Stump_" + species + "_Clean" :
        species != "Sitka" ? "RackStumps/Stump_" + species + "_Mossy" :
        "AgedWood/Stump" + ((WoodlandSpruce.Variation(id + "/stump") & 1) == 0 ? "A" : "B");
}
