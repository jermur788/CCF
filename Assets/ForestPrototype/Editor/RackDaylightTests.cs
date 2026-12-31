using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// The sky belongs to the rack walk alone. The older scenarios share the scene file, so the walk must
// put back exactly what it found.
public sealed class RackDaylightTests
{
    static (bool, float, Color, Color, Color, Color, float) Scene(Light sun) => (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor,
        RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor, sun.intensity);

    [Test]
    public void SkyColourLeavesTheDaylightCalibrationAlone()
    {
        Assert.That(RackDaylight.Sun, Is.EqualTo(.42f));
        Assert.That(RackDaylight.Haze, Is.EqualTo(.0075f));
        Assert.That(RackDaylight.HazeColour, Is.EqualTo(new Color(.6404f, .673f, .6872f)));
        Assert.That((RackDaylight.Exposure, RackDaylight.Contrast, RackDaylight.Saturation),
            Is.EqualTo((.45f, 7f, 2f)));
    }

    [Test]
    public void TheWalkSetsDiffuseLightAndPutsTheScenesOwnBack()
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
            light.transform.rotation = Quaternion.Euler(34, 15, 0);
            light.color = new Color(1, .92f, .86f);
            light.shadowStrength = .87f;
            var direction = light.transform.rotation;
            var sunColour = light.color;
            RenderSettings.sun = light;
            (RenderSettings.fog, RenderSettings.fogDensity, RenderSettings.fogColor) = (true, .0115f, new Color(.67f, .75f, .81f));
            (RenderSettings.ambientSkyColor, RenderSettings.ambientEquatorColor, RenderSettings.ambientGroundColor) =
                (new Color(.76f, .86f, .98f), new Color(.58f, .61f, .59f), new Color(.4f, .4f, .33f));
            var before = Scene(light);

            var day = walk.AddComponent<RackDaylight>();
            Call(day, "OnEnable");
            Assert.That(RenderSettings.fogDensity, Is.LessThan(.0115f * .7f), "less haze");
            Assert.That(RenderSettings.fog, Is.True, "but not none");
            Assert.That(light.intensity, Is.InRange(.1f, .6f));
            Assert.That(light.shadowStrength, Is.LessThan(.5f));
            Assert.That(Vector3.Dot(light.transform.forward, Vector3.down), Is.GreaterThan(.94f));
            Assert.That(RenderSettings.ambientEquatorColor, Is.Not.EqualTo(new Color(.58f, .61f, .59f)), "more diffuse fill");
            var picture = walk.GetComponent<Volume>();
            Assert.That(picture.isGlobal, Is.True);
            Assert.That(picture.profile.components, Has.Count.EqualTo(1), "the project's bloom, tonemapping and vignette stay as they are");
            Assert.That(picture.profile.TryGet<ColorAdjustments>(out var colour), Is.True);
            Assert.That(colour.contrast.value, Is.InRange(1, 25));

            Call(day, "OnDisable");
            Assert.That(Quaternion.Angle(light.transform.rotation, direction), Is.LessThan(.01f));
            Assert.That(light.color, Is.EqualTo(sunColour));
            Assert.That(light.shadowStrength, Is.EqualTo(.87f));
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

    [Test]
    public void TheWalkBorrowsThePanoramaAndRestoresTheSkyAndFloorBindings()
    {
        var sky = RenderSettings.skybox;
        var floor = Shader.GetGlobalTexture("_RackFloorLight");
        var mapping = Shader.GetGlobalVector("_RackFloorMapping");
        var walk = new GameObject("Overcast test");
        walk.SetActive(false);
        var day = walk.AddComponent<RackDaylight>();
        var source = new Material(Resources.Load<Shader>("RackOvercast")) { mainTexture = Texture2D.grayTexture };
        var camera = walk.AddComponent<Camera>();
        var settings = camera.GetUniversalAdditionalCameraData();
        settings.antialiasing = AntialiasingMode.SubpixelMorphologicalAntiAliasing;
        RenderSettings.skybox = source;
        try
        {
            Call(day, "OnEnable");
            try
            {
                Assert.That(RenderSettings.skybox, Is.Not.SameAs(source));
                Assert.That(RenderSettings.skybox.HasProperty("_CloudRange"), Is.True);
                // Linear shader input, before the walk's fixed exposure and tone curve.
                var range = RenderSettings.skybox.GetVector("_CloudRange");
                Assert.That(Mathf.InverseLerp(.235f, .42f, range.x), Is.InRange(.4f, .6f));
                Assert.That(Mathf.InverseLerp(.405f, 1.34f, range.y), Is.InRange(.4f, .6f));
                Assert.That(RackDaylight.HazeColour.r, Is.InRange(.638f, .662f));
                Assert.That(settings.antialiasing, Is.EqualTo(AntialiasingMode.SubpixelMorphologicalAntiAliasing));
                Assert.That(RenderSettings.skybox.mainTexture, Is.SameAs(source.mainTexture));
                Assert.That(Shader.GetGlobalVector("_RackFloorMapping"), Is.EqualTo(Vector4.zero));
            }
            finally { Call(day, "OnDisable"); }
            day.BindFloor(Texture2D.whiteTexture, new Vector2(.1f, .2f), Vector2.one);
            Call(day, "OnEnable");
            try
            {
                Assert.That(Shader.GetGlobalTexture("_RackFloorLight"), Is.SameAs(Texture2D.whiteTexture));
                Assert.That(Shader.GetGlobalVector("_RackFloorMapping"), Is.EqualTo(new Vector4(.1f, .2f, 1, 1)));
            }
            finally { Call(day, "OnDisable"); }
            Assert.That(RenderSettings.skybox, Is.SameAs(source));
            Assert.That(settings.antialiasing, Is.EqualTo(AntialiasingMode.SubpixelMorphologicalAntiAliasing));
            Assert.That(Shader.GetGlobalTexture("_RackFloorLight"), Is.EqualTo(floor));
            Assert.That(Shader.GetGlobalVector("_RackFloorMapping"), Is.EqualTo(mapping));
        }
        finally
        {
            RenderSettings.skybox = sky;
            Object.DestroyImmediate(walk);
            Object.DestroyImmediate(source);
        }
    }

    // Edit-mode tests do not run a component's messages by themselves.
    static void Call(RackDaylight day, string message) =>
        typeof(RackDaylight).GetMethod(message, System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic).Invoke(day, null);
}
