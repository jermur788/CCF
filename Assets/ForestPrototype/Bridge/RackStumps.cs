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
        int buffer = 0, fallback = 0, weathered = 0;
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
            bool mossy = year - RackStand.Number(item, "fellYear") > 2;
            if (mossy) weathered++;
            string model = "Stump_" + species + (mossy ? "_Mossy" : "_Clean");
            if (!prefabs.TryGetValue(model, out var prefab))
            {
                prefab = Resources.Load<GameObject>("RackStumps/" + model);
                if (!prefab) throw new InvalidOperationException("Missing " + model);
                prefabs.Add(model, prefab);
            }
            float yaw = (WoodlandSpruce.Variation(id) & 65535) * (360f / 65536);
            float width = dbh / (species == "Sitka" ? 30f : 34f);
            float variation = (WoodlandSpruce.Variation(id + "/cut") % 101) * .001f - .05f;
            float height = Mathf.Clamp(.65f + .35f * width + variation, .74f, 1.14f);
            // The six stump models extend 7 cm below the pivot. Sink the
            // downhill edge only where that skirt cannot cover the drop.
            float seat = ground.SurfaceHeight(x, z);
            float radius = (species == "Sitka" ? .26f : .39f) * width;
            for (int i = 0; i < 12; i++)
            {
                float angle = i * Mathf.PI / 6;
                float rim = ground.SurfaceHeight(x + radius * Mathf.Cos(angle), z + radius * Mathf.Sin(angle));
                seat = Mathf.Min(seat, rim + .055f * height);
            }
            var position = new Vector3(x, seat, z);
            var stump = Object.Instantiate(prefab, position, Quaternion.Euler(0, yaw, 0), parent);
            stump.name = "Rack stump " + id;
            stump.transform.localScale = new Vector3(width, height, width);
        }
        Debug.Log($"CCF_BRIDGE_STUMPS count={stumps.Count} buffer={buffer} fallback={fallback} mossy={weathered}");
    }
}
