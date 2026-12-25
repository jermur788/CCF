using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// Clear, bright Irish daylight for the rack walk: less haze, more difference between sun and shade, and a
// little more contrast. Appearance only: the trees' real light, growth and marks are the engine's.
//
// The scene file is shared with the older scenarios, so the walk sets this look when it starts and puts
// the scene's own look back when it ends. No scene or profile file is changed.
public sealed class RackDaylight : MonoBehaviour
{
    // Haze: how thick, and its colour. The far trees fade towards this colour.
    internal const float Haze = .0055f;
    internal static readonly Color HazeColour = new(.60f, .71f, .80f);
    // Light from the sky, from the sides and from the ground: it fills the shade.
    internal static readonly Color Sky = new(.60f, .70f, .82f), Side = new(.43f, .46f, .44f), Ground = new(.27f, .27f, .22f);
    // The sun against that fill.
    internal const float Sun = 2.5f;
    // The finished picture: exposure in stops, then contrast and colour strength in percent.
    internal const float Exposure = .1f, Contrast = 10, Saturation = 6;

    bool hazeOn;
    float haze, sunBefore;
    Color hazeColour, sky, side, ground;
    Light sun;
    Volume picture;

    void OnEnable()
    {
        (hazeOn, haze, hazeColour) = (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor);
        (sky, side, ground) = (RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor);
        sun = RenderSettings.sun;
        sunBefore = sun ? sun.intensity : 0;

        (RenderSettings.fogDensity, RenderSettings.fogColor) = (Haze, HazeColour);
        (RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor) = (Sky, Side, Ground);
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
        (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor) = (hazeOn, haze, hazeColour);
        (RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor) = (sky, side, ground);
        if (sun) sun.intensity = sunBefore;
        if (!picture) return;
        CoreUtils.Destroy(picture.profile);
        CoreUtils.Destroy(picture);
    }
}
