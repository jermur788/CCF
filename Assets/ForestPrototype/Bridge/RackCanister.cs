using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

// The marking can in the player's hand. A model fixed in front of the camera:
// it has no collider, casts no shadow and never takes an aim. HeldTool.shader
// draws it in front of any trunk the player walks up to.
//
// The can and optional hand are siblings under SprayHandAnchor on the camera.
// Each prefab matches the mesh axes inside an identity root. The anchor axes are:
//   origin  the can model's own origin; the spray hole is at Nozzle, (0, 0.13, 0.043) m from it;
//   +Y      up the can, towards the nozzle;
//   +Z      the way the spray hole faces (the nozzle is the can's furthest +Z point), aimed
//           at the middle of the sight;
//   +X      to the can's right, completing Unity's left-handed axes;
//   scale   1: the can is modelled in metres, so a hand modelled at real size fits it.
// The anchor carries the raise, the aim and the spray kick; the can sits at the anchor with an
// identity local position and rotation (its own model scale is kept), and the paint mist stays at the nozzle.
internal sealed class RackCanister
{
    internal const string AnchorName = "SprayHandAnchor";
    // The middle of the spray hole and the way it points, in the model's metres.
    internal static readonly Vector3 Nozzle = new(0, .1295f, .0426f);
    // Held at arm's length. The foot of the can stays below the picture or the
    // Field Frame's lower band, as if gripped there.
    const float Depth = .46f;
    const float SpraySeconds = .4f, RaiseSeconds = .18f;

    readonly Camera eye = Camera.main;
    readonly GameObject anchor = new(AnchorName);
    readonly GameObject can;
    readonly MeshRenderer shell;
    readonly ParticleSystem mist;
    readonly Material mistInk;
    readonly Texture2D puff;
    string held;
    float raised, spraying;
    Vector3 target;

    // Blue marks a Crop Tree, white a Habitat Tree and orange a tree to fell.
    internal static string Model(string spray) => spray switch {
        "CropTree" => "CanisterBlue", "HabitatTree" => "CanisterWhite", "PendingFell" => "CanisterOrange", _ => null
    };

    static Color Paint(string spray) => spray switch {
        "CropTree" => new Color(.08f, .52f, 1f), "HabitatTree" => new Color(.97f, .96f, .90f), _ => new Color(1f, .36f, .035f)
    };

    public RackCanister() : this(Resources.Load<GameObject>("HeroTools/SprayHand")) { }

    internal RackCanister(GameObject hand)
    {
        anchor.transform.SetParent(eye.transform, false);
        can = Object.Instantiate(Resources.Load<GameObject>("HeroTools/SprayCanister"), anchor.transform, false);
        can.name = "Marking can";
        can.transform.SetLocalPositionAndRotation(Vector3.zero, Quaternion.identity);
        shell = can.GetComponentInChildren<MeshRenderer>();
        shell.shadowCastingMode = ShadowCastingMode.Off;
        if (hand) Object.Instantiate(hand, anchor.transform, false);

        var nozzle = new GameObject("Paint mist");
        nozzle.transform.SetParent(can.transform, false);
        nozzle.transform.localPosition = Nozzle;
        mist = nozzle.AddComponent<ParticleSystem>();
        mist.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
        var main = mist.main;
        main.playOnAwake = false;
        main.loop = false;
        main.duration = SpraySeconds;
        main.simulationSpace = ParticleSystemSimulationSpace.World;
        main.startSpeed = 8;
        main.startSize = new ParticleSystem.MinMaxCurve(.10f, .17f);
        main.startRotation = new ParticleSystem.MinMaxCurve(0, Mathf.PI * 2);
        main.maxParticles = 200;
        var emission = mist.emission;
        emission.rateOverTime = 320;
        var shape = mist.shape;
        shape.shapeType = ParticleSystemShapeType.Cone;
        shape.angle = 2.2f;
        shape.radius = .001f;
        // A thin jet at the nozzle that spreads and thins on its way to the bark.
        var size = mist.sizeOverLifetime;
        size.enabled = true;
        size.size = new ParticleSystem.MinMaxCurve(1, AnimationCurve.Linear(0, .07f, 1, 1));
        var colour = mist.colorOverLifetime;
        colour.enabled = true;
        var fade = new Gradient();
        fade.SetKeys(new[] { new GradientColorKey(Color.white, 0) },
            new[] { new GradientAlphaKey(.5f, 0), new GradientAlphaKey(.2f, .5f), new GradientAlphaKey(0, 1) });
        colour.color = fade;
        puff = Puff();
        mistInk = new Material(Resources.Load<Material>("HeroTools/SprayMist"));
        mistInk.SetTexture("_BaseMap", puff);
        var renderer = nozzle.GetComponent<ParticleSystemRenderer>();
        renderer.sharedMaterial = mistInk;
        // Drawn out along its flight, so the thin start of the jet has no gaps.
        renderer.renderMode = ParticleSystemRenderMode.Stretch;
        renderer.lengthScale = 1;
        renderer.velocityScale = .009f;
        renderer.shadowCastingMode = ShadowCastingMode.Off;
        renderer.receiveShadows = false;
        anchor.SetActive(false);
    }

    static Texture2D Puff()
    {
        const int size = 64;
        var map = new Texture2D(size, size, TextureFormat.RGBA32, true) { name = "Paint mist", wrapMode = TextureWrapMode.Clamp };
        var pixels = new Color32[size * size];
        for (int y = 0; y < size; y++)
        for (int x = 0; x < size; x++)
        {
            float edge = new Vector2(x + .5f - size / 2, y + .5f - size / 2).magnitude / (size / 2f);
            float grain = Mathf.PerlinNoise(x * .31f, y * .31f);
            byte alpha = (byte)(255 * Mathf.SmoothStep(1, 0, edge) * Mathf.Lerp(.55f, 1, grain));
            pixels[y * size + x] = new Color32(255, 255, 255, alpha);
        }
        map.SetPixels32(pixels);
        map.Apply(true, true);
        return map;
    }

    // Show the can for the equipped colour, or nothing. Beside the Field Frame's
    // map it stands further in, so the map never covers the nozzle.
    public void Hold(string spray, bool besideMap, bool besideGuide = false)
    {
        if (!can) return;
        string model = Model(spray);
        if (model == null)
        {
            Hide();
            return;
        }
        if (held != spray)
        {
            shell.sharedMaterial = Resources.Load<Material>("HeroTools/" + model);
            held = spray;
            raised = 0;
        }
        anchor.SetActive(true);
        raised = Mathf.MoveTowards(raised, 1, Time.unscaledDeltaTime / RaiseSeconds);
        spraying = Mathf.MoveTowards(spraying, 0, Time.unscaledDeltaTime);
        float kick = spraying > 0 ? .006f * Mathf.Sin(Time.unscaledTime * 90) : 0;
        float view = 2 * Depth * Mathf.Tan(eye.fieldOfView * Mathf.Deg2Rad / 2);
        // Leave the right column clear even for the longest expanded lesson.
        float across = besideGuide ? .11f : besideMap ? .235f : .3f;
        var place = new Vector3(across * view * eye.aspect,
            (besideGuide ? -.25f : -.215f) * view - .5f * view * Mathf.SmoothStep(1, 0, raised), Depth + kick);
        // Point the spray hole at the middle of the sight, a little way off.
        var look = Quaternion.LookRotation(new Vector3(0, .02f, 2.4f) - place) * Quaternion.Euler(0, 0, 5);
        anchor.transform.SetLocalPositionAndRotation(place, look);
        if (spraying > 0) mist.transform.rotation = Quaternion.LookRotation(target - mist.transform.position);
    }

    public void Spray(string spray, Vector3 at)
    {
        if (!can || Model(spray) == null) return;
        target = at;
        spraying = SpraySeconds;
        var main = mist.main;
        main.startColor = Paint(spray);
        main.startLifetime = Mathf.Clamp((at - mist.transform.position).magnitude / 8, .05f, .5f);
        mist.transform.rotation = Quaternion.LookRotation(at - mist.transform.position);
        mist.Play();
    }

    public void Hide()
    {
        if (anchor) anchor.SetActive(false);
        held = null;
        spraying = 0;
    }

    public void Dispose()
    {
        // The camera and its children may already be gone at HUD detach.
        Object.Destroy(anchor);
        Object.Destroy(mistInk);
        Object.Destroy(puff);
    }
}
