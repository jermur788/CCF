using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// Clear, bright Irish daylight for the rack walk: much less haze, a stronger sun and a little more
// contrast. The light that fills the shade stays as the scene has it, so dark crowns do not turn black.
// Appearance only: the trees' real light, growth and marks are the engine's.
//
// The scene file is shared with the older scenarios, so the walk sets this look when it starts and puts
// the scene's own look back when it ends. No scene or profile file is changed.
public sealed class RackDaylight : MonoBehaviour
{
    // Haze: how thick, and its colour. The far trees fade towards this colour.
    internal const float Haze = .0075f;
    internal static readonly Color HazeColour = new(.60f, .71f, .80f);
    internal const float Sun = 2.75f;
    // The finished picture: exposure in stops, then contrast and colour strength in percent.
    internal const float Exposure = .4f, Contrast = 9, Saturation = 3;

    float haze, sunBefore;
    Color hazeColour;
    Light sun;
    Volume picture;

    static readonly int Floor = Shader.PropertyToID("_RackFloorLight");
    static readonly int Mapping = Shader.PropertyToID("_RackFloorMapping");
    Texture previousFloor;
    Vector4 previousMapping;

    internal void BindFloor(Texture floor, Vector2 scale, Vector2 offset)
    {
        Shader.SetGlobalTexture(Floor, floor);
        Shader.SetGlobalVector(Mapping, new Vector4(scale.x, scale.y, offset.x, offset.y));
    }

    // Stock URP Lit pieces and fresh stumps use the same maps as the woodland
    // shader. Share one walk-only copy per source, keeping instancing intact.
    readonly Dictionary<Material, Material> wood = new();

    internal Material FloorWood(Material source)
    {
        if (source.shader.name != "Universal Render Pipeline/Lit") return source;
        if (wood.TryGetValue(source, out var copy)) return copy;
        copy = new Material(source) { shader = Shader.Find("CCF/Woodland/Spruce") };
        copy.SetFloat("_Smoothness", Mathf.Min(.15f, source.GetFloat("_Smoothness")));
        wood.Add(source, copy);
        return copy;
    }

    void OnDestroy()
    {
        foreach (var copy in wood.Values) CoreUtils.Destroy(copy);
    }

    void OnEnable()
    {
        previousFloor = Shader.GetGlobalTexture(Floor);
        previousMapping = Shader.GetGlobalVector(Mapping);
        (haze, hazeColour) = (RenderSettings.fogDensity, RenderSettings.fogColor);
        sun = RenderSettings.sun;
        sunBefore = sun ? sun.intensity : 0;
        (RenderSettings.fogDensity, RenderSettings.fogColor) = (Haze, HazeColour);
        if (sun) sun.intensity = Sun;

        // A volume of the walk's own, above the project's: it changes only the three values it names.
        picture = gameObject.AddComponent<Volume>();
        picture.isGlobal = true;
        picture.priority = 100;
        picture.profile = ScriptableObject.CreateInstance<VolumeProfile>();
        var colour = picture.profile.Add<ColorAdjustments>();
        colour.postExposure.Override(Exposure);
        colour.contrast.Override(Contrast);
        colour.saturation.Override(Saturation);
    }

    void OnDisable()
    {
        Shader.SetGlobalTexture(Floor, previousFloor);
        Shader.SetGlobalVector(Mapping, previousMapping);
        (RenderSettings.fogDensity, RenderSettings.fogColor) = (haze, hazeColour);
        if (sun) sun.intensity = sunBefore;
        if (!picture) return;
        CoreUtils.Destroy(picture.profile);
        CoreUtils.Destroy(picture);
    }
}
