using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// The clear look belongs to the rack walk alone. The older scenarios share the scene file, so the walk must
// put back exactly what it found.
public sealed class RackDaylightTests
{
    static (bool, float, Color, Color, Color, Color, float) Scene(Light sun) => (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor,
        RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor, sun.intensity);

    [Test]
    public void TheWalkSetsAClearLookAndPutsTheScenesOwnBack()
    {
        var kept = (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor, RenderSettings.ambientSkyColor,
            RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor, RenderSettings.sun);
        var light = new GameObject("Sun").AddComponent<Light>();
        var walk = new GameObject("Walk");
        walk.SetActive(false);
        try
        {
            // The shared scene's values (ForestTest.unity).
            light.type = LightType.Directional;
            light.intensity = 2.1f;
            RenderSettings.sun = light;
            (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor) = (true, .0115f, new Color(.67f, .75f, .81f));
            (RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor) =
                (new Color(.76f, .86f, .98f), new Color(.58f, .61f, .59f), new Color(.4f, .4f, .33f));
            var before = Scene(light);

            var day = walk.AddComponent<RackDaylight>();
            Call(day, "OnEnable");
            Assert.That(RenderSettings.fogDensity, Is.LessThan(.0115f * .7f), "less haze");
            Assert.That(RenderSettings.fog, Is.True, "but not none");
            Assert.That(light.intensity, Is.GreaterThanOrEqualTo(2.1f), "bright daylight");
            Assert.That(RenderSettings.ambientEquatorColor, Is.EqualTo(new Color(.58f, .61f, .59f)), "the light in the shade stays, so darks do not clip");
            var picture = walk.GetComponent<Volume>();
            Assert.That(picture.isGlobal, Is.True);
            Assert.That(picture.profile.components, Has.Count.EqualTo(1), "the project's bloom, tonemapping and vignette stay as they are");
            Assert.That(picture.profile.TryGet<ColorAdjustments>(out var colour), Is.True);
            Assert.That(colour.contrast.value, Is.InRange(1, 25));

            Call(day, "OnDisable");
            Assert.That(Scene(light), Is.EqualTo(before), "the scene's own look, exactly");
            Assert.That(walk.GetComponent<Volume>() == null, Is.True);
        }
        finally
        {
            Object.DestroyImmediate(walk);
            Object.DestroyImmediate(light.gameObject);
            (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor, RenderSettings.ambientSkyColor,
                RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor, RenderSettings.sun) = kept;
        }
    }

    // Edit-mode tests do not run a component's messages by themselves.
    static void Call(RackDaylight day, string message) =>
        typeof(RackDaylight).GetMethod(message, System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic).Invoke(day, null);
}
