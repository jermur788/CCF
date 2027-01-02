using System;
using System.Linq;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

// One complete Generic rig. Sample the authored hand, spade and plant tracks
// together so that independent prop tracks keep contact with the fingers.
internal sealed class RackSpade : IDisposable
{
    internal enum Motion { Idle, Walk, Full, Short, Lift }
    internal const float Near = .035f, VerticalFov = 62.197f;
    const string Model = "Planting/fp_planting_arms_rig";
    readonly AnimationClip[] clips;
    readonly Camera camera;
    readonly Material material;
    readonly Avatar avatar;
    readonly Transform socket, bar, whip;
    readonly Func<float, float, float> surfaceHeight;
    readonly Quaternion correction;
    readonly Renderer boots;
    readonly GameObject beech, oak;
    readonly MeshRenderer beechRoots, oakRoots;
    readonly MaterialPropertyBlock rootClip = new();
    internal readonly GameObject Rig;
    internal Motion Playing { get; private set; }
    internal bool Working => Playing is Motion.Full or Motion.Short or Motion.Lift;

    Vector3 target, lastPosition;
    Quaternion startLook;
    readonly bool logFrames = Environment.GetEnvironmentVariable("CCF_LOG_WALK_FRAMES") == "1";
    float seconds, lowered, sampledTime;
    string held;
    GameObject deferred;
    bool rendering;
    Pose before;
    float near, fov;

    internal RackSpade(Camera camera, Func<float, float, float> surfaceHeight = null)
    {
        this.camera = camera;
        this.surfaceHeight = surfaceHeight;
        Rig = Object.Instantiate(Resources.Load<GameObject>(Model));
        // Player clips need the Generic binding table even when sampled by
        // hand. Build it from this instance to keep skeleton path strings
        // out of the shipped Resources archive.
        if (!Rig.TryGetComponent<Animator>(out var animator)) animator = Rig.AddComponent<Animator>();
        avatar = AvatarBuilder.BuildGenericAvatar(Rig, "");
        animator.avatar = avatar;
        animator.enabled = false;
        material = new Material(Resources.Load<Material>("Planting/Field"));
        material.EnableKeyword("_PLANTING_SOIL");
        var parts = Rig.GetComponentsInChildren<SkinnedMeshRenderer>(true);
        foreach (var part in parts)
        {
            part.sharedMaterial = material;
            part.shadowCastingMode = ShadowCastingMode.Off;
            part.updateWhenOffscreen = true;
            part.enabled = part.name is not ("shoulder_braces" or "soil_slit" or
                "stock_whips" or "seedling_beech_hand" or "seedling_oak_hand");
        }
        boots = parts.Single(r => r.name == "lower_legs_and_boots");
        var bones = Rig.GetComponentsInChildren<Transform>();
        socket = bones.Single(t => t.name == "Socket_Eye");
        bar = bones.Single(t => t.name == "Spade");
        var actions = Resources.LoadAll<AnimationClip>(Model);
        AnimationClip Clip(string name) => actions.Single(c => c.name == "Planting_Generic|Anim_" + name);
        clips = new[] { Clip("Spade_Idle"), Clip("Spade_Walk"), Clip("Plant_Full"), Clip("Plant_Short"), Clip("Lift_Out") };
        // FBX forward is -Z. Solve the socket's local camera rotation just once.
        clips[0].SampleAnimation(Rig, 0);
        whip = bones.Single(t => t.name == "Whip");
        beech = RackPlantingStock.Create("beech", whip, true);
        oak = RackPlantingStock.Create("sessile-oak", whip, true);
        beechRoots = beech.GetComponentsInChildren<MeshRenderer>().Single(p => p.name == "Beech_Roots");
        oakRoots = oak.GetComponentsInChildren<MeshRenderer>().Single(p => p.name == "Oak_Roots");
        // The Whip bone points along local Z. Its grip finishes 141 mm
        // above the accepted point in the full, short and lift clips.
        foreach (var stock in new[] { beech, oak })
        {
            stock.transform.localRotation = Quaternion.Euler(90, 0, 0);
            stock.transform.localPosition = Vector3.back * (.141f + RackSaplings.SinkM);
        }
        var pouch = bones.Single(t => t.name == "Socket_PouchAttach");
        FillPouch(pouch, "beech", 1);
        FillPouch(pouch, "sessile-oak", -1);
        correction = Quaternion.Inverse(socket.rotation) * Quaternion.Euler(59, 180, 0);
        Rig.SetActive(false);
        RenderPipelineManager.beginCameraRendering += Begin;
        RenderPipelineManager.endCameraRendering += End;
    }

    static void FillPouch(Transform pouch, string species, int side)
    {
        // Two small fans just inside the front rims, in the idle rig's
        // metre coordinates. The pouch socket carries them through the bend.
        for (int i = 0; i < 8; i++)
        {
            float across = i % 4 - 1.5f;
            float row = i / 4 - .5f;
            var tree = RackPlantingStock.Create(species, pouch).transform;
            tree.position = pouch.position + new Vector3(side * (.304f + .024f * across),
                -.185f + .012f * row, -.156f + .044f * row);
            // Lean the innermost oak away from the right sleeve.
            float lean = 5 + across * 4;
            if (species == "sessile-oak" && i == 0) lean += 12;
            tree.rotation = Quaternion.Euler(-9 + row * 12, 0, -side * lean) *
                Quaternion.Euler(0, i * 137, 0);
        }
    }

    internal AnimationClip ClipFor(Motion motion) => clips[(int)motion];

    internal void Start(Motion action, string species, Vector3 spot, GameObject draft)
    {
        Playing = action;
        seconds = lowered = 0;
        held = species;
        target = spot;
        lastPosition = camera.transform.position;
        startLook = camera.transform.rotation;
        // The Whip bone carries the tree until the end of the planting clip.
        // Reveal the accepted draft even if the player cuts the gesture short.
        deferred = draft;
        if (deferred) deferred.SetActive(false);
        Sample(action, 0, held);
        PoseView(camera.transform, moveCamera: false);
    }

    void Finish()
    {
        if (deferred) deferred.SetActive(true);
        deferred = null;
        Playing = Motion.Idle;
        seconds = lowered = 0;
    }

    public void Hide()
    {
        Finish();
        Rig.SetActive(false);
    }

    internal void Tick(string species, float elapsed)
    {
        var eye = camera.transform;
        bool moving = Rig.activeSelf && Vector3.Distance(lastPosition, eye.position) > .005f;
        lastPosition = eye.position;
        Rig.SetActive(true);
        if (Working && (seconds >= ClipFor(Playing).length || moving ||
            Quaternion.Angle(startLook, eye.rotation) > 10)) Finish();
        if (!Working)
        {
            held = species;
            var want = moving ? Motion.Walk : Motion.Idle;
            // There is no authored change of grip. Lower the entire rig out
            // of frame, switch while hidden, then raise the new grip.
            lowered = Mathf.MoveTowards(lowered, want == Playing ? 0 : 1, elapsed / .13f);
            if (lowered >= 1 && Playing != want)
            {
                Playing = want;
                seconds = 0;
            }
        }
        Sample(Playing, seconds, held);
        // URP collects ordinary MeshRenderers before beginCameraRendering.
        // Leave the stock at the rig's world pose, never at the sampling
        // origin. The camera itself must wait until the aiming ray is done.
        PoseView(eye, moveCamera: false);
        seconds += elapsed;
        if (!Working) seconds %= ClipFor(Playing).length;
    }

    internal void Sample(Motion motion, float time, string species)
    {
        sampledTime = time;
        Rig.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
        ClipFor(motion).SampleAnimation(Rig, time);
        bool carrying = motion is Motion.Full or Motion.Short or Motion.Lift;
        // The clip's local floor is at zero. Once seated, leave the tree
        // at the accepted point while the body eases back from the stroke.
        bool seated = whip.position.y <= .145f;
        if (deferred && seated && motion is Motion.Full or Motion.Short)
        {
            deferred.SetActive(true);
            carrying = false;
        }
        beechRoots.gameObject.SetActive(!seated);
        oakRoots.gameObject.SetActive(!seated);
        beech.SetActive(carrying && species == "beech");
        oak.SetActive(carrying && species == "sessile-oak");
        // Never show the in-place foot cycle sliding over a moving floor.
        boots.enabled = motion != Motion.Walk;
    }

    // Only the rendered view follows the action. Never move the controller,
    // the aiming ray, or the position sent to the tablet and Stand Map.
    void Begin(ScriptableRenderContext context, Camera eye)
    {
        if (eye != camera || !Rig || !Rig.activeSelf) return;
        rendering = true;
        before = new Pose(eye.transform.position, eye.transform.rotation);
        near = eye.nearClipPlane;
        fov = eye.fieldOfView;
        eye.nearClipPlane = Near;
        eye.fieldOfView = VerticalFov;
        PoseView(eye.transform);
        if (logFrames)
            Debug.LogFormat(LogType.Log, LogOption.NoStacktrace, null, "CCF_SPADE {0} {1} {2:F2} {3} {4:F4}",
                Time.frameCount, Playing, sampledTime * 24, held, Rig.transform.InverseTransformPoint(socket.position).y);
    }

    internal void PoseView(Transform eye, bool moveCamera = true)
    {
        var root = Rig.transform;
        Quaternion localLook = Quaternion.Inverse(root.rotation) * socket.rotation * correction;
        Vector3 localEye = root.InverseTransformPoint(socket.position);
        // The socket looks 59 degrees down at rest. Only the player's yaw
        // belongs to the body. Pitch is free, even while easing into a stroke.
        Quaternion yaw = Quaternion.Euler(0, eye.eulerAngles.y, 0);
        Quaternion facing = yaw * Quaternion.Euler(0, 180, 0);
        Vector3 feet = eye.position - facing * localEye;
        float soil = eye.position.y - 1.68f;
        if (surfaceHeight != null)
        {
            // The imported blade ends 923 mm down the spade bone. Rest it
            // on the drawn litter, including on the downhill side of a slope.
            Vector3 tip = feet + facing * root.InverseTransformPoint(bar.TransformPoint(Vector3.back * .923f));
            var contact = Playing == Motion.Walk ? eye.position : tip;
            soil = surfaceHeight(contact.x, contact.z);
        }
        // On steep uphill banks bury more blade instead of lifting sleeves
        // through the eye. Keep the soil cut at the actual surface.
        feet.y = Mathf.Min(soil, eye.position.y - 1.54f);
        if (Working)
        {
            // Centre the authored planting datum on the accepted ground point.
            Quaternion plantingYaw = Quaternion.Euler(0, startLook.eulerAngles.y, 0);
            Quaternion plantingFacing = plantingYaw * Quaternion.Euler(0, 180, 0);
            float reach = Playing == Motion.Full ? .756f : .521f;
            Vector3 stance = target - plantingYaw * new Vector3(.004f, 0, reach);
            float remaining = ClipFor(Playing).length - sampledTime;
            float weight = Mathf.SmoothStep(0, 1, Mathf.Min(sampledTime, remaining) / .48f);
            if (moveCamera)
                eye.SetPositionAndRotation(Vector3.Lerp(eye.position, stance + plantingFacing * localEye, weight),
                    Quaternion.Slerp(eye.rotation, plantingFacing * localLook, weight));
            feet = Vector3.Lerp(feet, stance, weight);
            facing = Quaternion.Slerp(facing, plantingFacing, weight);
            soil = Mathf.Lerp(soil, target.y, weight);
        }
        root.SetPositionAndRotation(feet - Vector3.up * (lowered * 1.3f), facing);
        var plane = new Vector4(0, 1, 0, .003f - soil);
        material.SetVector("_SoilPlane", plane);
        if (Working)
        {
            rootClip.SetVector("_SoilPlane", plane);
            (held == "beech" ? beechRoots : oakRoots).SetPropertyBlock(rootClip);
        }
    }

    void End(ScriptableRenderContext context, Camera eye)
    {
        if (eye != camera || !rendering) return;
        eye.transform.SetPositionAndRotation(before.position, before.rotation);
        eye.nearClipPlane = near;
        eye.fieldOfView = fov;
        rendering = false;
    }

    public void Dispose()
    {
        RenderPipelineManager.beginCameraRendering -= Begin;
        RenderPipelineManager.endCameraRendering -= End;
        if (camera) End(default, camera);
        if (Rig) Hide();
        if (Application.isPlaying)
        {
            Object.Destroy(Rig);
            Object.Destroy(material);
            Object.Destroy(avatar);
        }
        else
        {
            Object.DestroyImmediate(Rig);
            Object.DestroyImmediate(material);
            Object.DestroyImmediate(avatar);
        }
    }
}
