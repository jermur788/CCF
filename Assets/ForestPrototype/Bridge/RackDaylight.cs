using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// Bright cloud cover for the walk. The weak, high light gives bark and foliage
// some shape while the engine grid controls the light reaching the ground.
// Appearance only: the trees' real light, growth and marks are the engine's.
//
// The scene file is shared with the older scenarios, so the walk sets this look when it starts and puts
// the scene's own look back when it ends. No scene or profile file is changed.
public sealed class RackDaylight : MonoBehaviour
{
    // Haze: how thick, and its colour. The far trees fade towards this colour.
    internal const float Haze = .0075f;
    internal static readonly Color HazeColour = new(.6404f, .673f, .6872f);
    internal const float Sun = .42f;
    // The finished picture: exposure in stops, then contrast and colour strength in percent.
    internal const float Exposure = .45f, Contrast = 7, Saturation = 2;

    float haze, sunBefore, shadowBefore;
    Color hazeColour, sky, horizon, earth, sunColour;
    Quaternion direction;
    Material sceneSky, clouds;
    Light sun;
    Volume picture;

    static readonly int Floor = Shader.PropertyToID("_RackFloorLight");
    static readonly int Mapping = Shader.PropertyToID("_RackFloorMapping");
    Texture previousFloor, walkFloor;
    Vector4 previousMapping, walkMapping;

    internal void BindFloor(Texture floor, Vector2 scale, Vector2 offset)
    {
        walkFloor = floor;
        walkMapping = new Vector4(scale.x, scale.y, offset.x, offset.y);
        if (isActiveAndEnabled) ApplyFloor();
    }

    void ApplyFloor()
    {
        Shader.SetGlobalTexture(Floor, walkFloor);
        Shader.SetGlobalVector(Mapping, walkMapping);
    }

    // Stock URP Lit pieces and fresh stumps use the same maps as the woodland
    // shader. Share one walk-only copy per source, keeping instancing intact.
    readonly Dictionary<Material, Material> wood = new();

    internal Material FloorWood(Material source)
    {
        if (!source || source.shader.name != "Universal Render Pipeline/Lit") return source;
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
        ApplyFloor();
        (haze, hazeColour) = (RenderSettings.fogDensity, RenderSettings.fogColor);
        sun = RenderSettings.sun;
        sceneSky = RenderSettings.skybox;
        sky = RenderSettings.ambientSkyColor;
        horizon = RenderSettings.ambientEquatorColor;
        earth = RenderSettings.ambientGroundColor;
        RenderSettings.ambientSkyColor = new Color(.89f, .93f, .98f);
        RenderSettings.ambientEquatorColor = new Color(.68f, .70f, .69f);
        RenderSettings.ambientGroundColor = new Color(.44f, .43f, .38f);
        if (sceneSky && sceneSky.HasProperty("_MainTex") && sceneSky.GetTexture("_MainTex") is Texture2D panorama)
        {
            clouds = new Material(Resources.Load<Shader>("RackOvercast")) { mainTexture = panorama };
            RenderSettings.skybox = clouds;
        }
        (RenderSettings.fogDensity, RenderSettings.fogColor) = (Haze, HazeColour);
        if (sun)
        {
            (sunBefore, shadowBefore, sunColour, direction) = (sun.intensity, sun.shadowStrength, sun.color, sun.transform.localRotation);
            sun.transform.rotation = Quaternion.Euler(76, -32, 0);
            sun.intensity = Sun;
            sun.color = new Color(1, .99f, .96f);
            sun.shadowStrength = .32f;
        }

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
        if (sun)
            (sun.intensity, sun.shadowStrength, sun.color, sun.transform.localRotation) = (sunBefore, shadowBefore, sunColour, direction);
        RenderSettings.ambientSkyColor = sky;
        RenderSettings.ambientEquatorColor = horizon;
        RenderSettings.ambientGroundColor = earth;
        RenderSettings.skybox = sceneSky;
        CoreUtils.Destroy(clouds);
        if (!picture) return;
        CoreUtils.Destroy(picture.profile);
        CoreUtils.Destroy(picture);
    }
}
