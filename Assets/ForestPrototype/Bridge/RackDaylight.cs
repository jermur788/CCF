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

    void OnEnable()
    {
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
        (RenderSettings.fogDensity, RenderSettings.fogColor) = (haze, hazeColour);
        if (sun) sun.intensity = sunBefore;
        if (!picture) return;
        CoreUtils.Destroy(picture.profile);
        CoreUtils.Destroy(picture);
    }
}
