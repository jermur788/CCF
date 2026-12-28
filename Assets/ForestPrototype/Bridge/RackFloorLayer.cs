using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Trunk = RackUndergrowthSites.Trunk;
using Cut = RackUndergrowthSites.Cut;

// Presentation only. The floor shader and the small upright pieces read the same
// patches. Red and green hold oak and beech, blue moss. Alpha initially holds pine.
// At upload, use opposite sides of its midpoint for pine and wheel wear.
// They do not need to overlap because the rack buries the needle bed.
internal sealed class RackFloorLayer
{
    readonly Vector2 origin;
    readonly float density;
    readonly int columns, rows;
    readonly Color32[] pixels;
    Texture2D map;
    public readonly List<Cut> Cuts;

    public RackFloorLayer(Rect area, List<Trunk> trees, List<Cut> cuts)
    {
        Cuts = cuts;
        origin = area.min;
        density = Mathf.Min(4, 1024 / Mathf.Max(area.width, area.height));
        columns = Mathf.CeilToInt(area.width * density) + 1;
        rows = Mathf.CeilToInt(area.height * density) + 1;
        pixels = new Color32[columns * rows];
        foreach (var tree in trees)
        {
            if (!tree.living) continue;
            int channel = tree.species switch { "sessile-oak" => 0, "beech" => 1, "scots-pine" => 3, _ => -1 };
            if (channel < 0) continue;
            float radius = Mathf.Clamp(tree.crown + .9f, 1.2f, 9);
            Spread(tree.position, radius, channel);
        }
        foreach (var cut in cuts)
            if (cut.years >= RackStumps.FreshForYears) Spread(cut.position, .85f + cut.dbh * .008f, 2);
    }

    void Spread(Vector3 p, float radius, int channel)
    {
        float x = (p.x - origin.x) * density, z = (p.z - origin.y) * density, r = radius * density;
        for (int j = Mathf.Max(0, Mathf.CeilToInt(z - r)); j <= Mathf.Min(rows - 1, z + r); j++)
        for (int i = Mathf.Max(0, Mathf.CeilToInt(x - r)); i <= Mathf.Min(columns - 1, x + r); i++)
        {
            float dx = i - x, dz = j - z;
            float d = (dx * dx + dz * dz) / (r * r);
            int k = j * columns + i;
            pixels[k][channel] = System.Math.Max(pixels[k][channel], (byte)(255 * Mathf.SmoothStep(1, 0, d)));
        }
    }

    public Color32 At(float x, float z)
    {
        int i = Mathf.Clamp(Mathf.RoundToInt((x - origin.x) * density), 0, columns - 1);
        int j = Mathf.Clamp(Mathf.RoundToInt((z - origin.y) * density), 0, rows - 1);
        return pixels[j * columns + i];
    }

    // Broad folds carry smaller knolls. Keep the visual skin close to the walk collider.
    public static float Surface(float x, float z, float distance, float rise, float rut, float wheel)
    {
        float fold = Mathf.PerlinNoise(47 + x * .26f, 26 + z * .33f) - .5f;
        float knoll = Mathf.PerlinNoise(83 + x * .91f, 33 + z * .83f);
        float mound = Mathf.SmoothStep(0, 1, (knoll + fold * .45f - .46f) / .34f);
        rise = Mathf.Clamp(rise + .25f * fold + .124f * mound - .023f, -.115f, .215f);
        rut += .047f * wheel * (1 - Pressure(x, z));
        return Mathf.Lerp(rut, rise, Mathf.SmoothStep(0, 1, distance + .45f));
    }

    public static float Pressure(float x, float z) =>
        Mathf.Lerp(.25f, 1.1f, Mathf.InverseLerp(.25f, .73f, Mathf.PerlinNoise(53 + x * .42f, 87 + z * .41f)));

    internal static byte EncodeNeedles(float pine, float wear, float edge)
    {
        float value = Mathf.Lerp(-wear, pine, Mathf.SmoothStep(0, 1, (edge + .2f) / .6f));
        return (byte)(128 + Mathf.RoundToInt(127 * Mathf.Clamp(value, -1, 1)));
    }

    public void Bind(RackRelief ground, RackRegeneration report, Material litter)
    {
        for (int j = 0; j < rows; j++)
        for (int i = 0; i < columns; i++)
        {
            float x = origin.x + i / density, z = origin.y + j / density;
            float edge = ground.Distance(x, z);
            float patch = Mathf.PerlinNoise(x * .31f + 32, z * .28f + 76);
            float grain = Mathf.PerlinNoise(x * 1.35f + 14, z * 1.18f + 32);
            float shade = 0;
            if (report != null)
            {
                var (tone, known) = report.Brightness(x, z);
                shade = (.5f - tone) * known;
            }
            float cover = (patch - .34f) * 2.45f + (grain - .5f) * .85f + ground.Shelter(x, z) * .32f + shade * .32f;
            ref Color32 pixel = ref pixels[j * columns + i];
            float verge = Mathf.SmoothStep(0, 1, edge + .4f);
            pixel.b = (byte)(255 * Mathf.Clamp01(Mathf.Max(cover, pixel.b / 255f) * verge));
            float pine = pixel.a / 255f;
            float wear = edge < .4f ? Pressure(x, z) : 0;
            pixel.a = EncodeNeedles(pine, wear, edge);
        }
        map = new Texture2D(columns, rows, TextureFormat.RGBA32, false, true)
            { name = "Crown litter and moss", wrapMode = TextureWrapMode.Clamp };
        map.SetPixels32(pixels);
        map.Apply(false, true);
        var scale = new Vector2(density / columns, density / rows);
        litter.SetTexture("_FloorLayer", map);
        litter.SetTextureScale("_FloorLayer", scale);
        litter.SetTextureOffset("_FloorLayer", new Vector2(.5f / columns, .5f / rows) - Vector2.Scale(origin, scale));
    }

    public void Dispose() => CoreUtils.Destroy(map);
}
