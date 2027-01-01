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
    readonly Transform socket;
    readonly Quaternion correction;
    readonly Renderer beech, oak, boots;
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

    internal RackSpade(Camera camera)
    {
        this.camera = camera;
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
            part.enabled = part.name is not ("shoulder_braces" or "soil_slit");
        }
        boots = parts.Single(r => r.name == "lower_legs_and_boots");
        beech = parts.Single(r => r.name == "seedling_beech_hand");
        oak = parts.Single(r => r.name == "seedling_oak_hand");
        socket = Rig.GetComponentsInChildren<Transform>().Single(t => t.name == "Socket_Eye");
        var actions = Resources.LoadAll<AnimationClip>(Model);
        AnimationClip Clip(string name) => actions.Single(c => c.name == "Planting_Generic|Anim_" + name);
        clips = new[] { Clip("Spade_Idle"), Clip("Spade_Walk"), Clip("Plant_Full"), Clip("Plant_Short"), Clip("Lift_Out") };
        // FBX forward is -Z. Solve the socket's local camera rotation just once.
        clips[0].SampleAnimation(Rig, 0);
        correction = Quaternion.Inverse(socket.rotation) * Quaternion.Euler(59, 180, 0);
        Rig.SetActive(false);
        RenderPipelineManager.beginCameraRendering += Begin;
        RenderPipelineManager.endCameraRendering += End;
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
        seconds += elapsed;
        if (!Working) seconds %= ClipFor(Playing).length;
    }

    internal void Sample(Motion motion, float time, string species)
    {
        sampledTime = time;
        Rig.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
        ClipFor(motion).SampleAnimation(Rig, time);
        beech.enabled = species == "beech";
        oak.enabled = species == "sessile-oak";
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

    internal void PoseView(Transform eye)
    {
        var root = Rig.transform;
        Quaternion localLook = Quaternion.Inverse(root.rotation) * socket.rotation * correction;
        Vector3 localEye = root.InverseTransformPoint(socket.position);
        if (Working)
        {
            // Centre the authored planting datum on the accepted ground point.
            // Ease in and back out during the standing ends of each action.
            Quaternion yaw = Quaternion.Euler(0, startLook.eulerAngles.y, 0);
            Quaternion facing = yaw * Quaternion.Euler(0, 180, 0);
            float reach = Playing == Motion.Full ? .756f : .521f;
            Vector3 feet = target - yaw * new Vector3(.004f, 0, reach);
            float remaining = ClipFor(Playing).length - sampledTime;
            float weight = Mathf.SmoothStep(0, 1, Mathf.Min(sampledTime, remaining) / .48f);
            eye.SetPositionAndRotation(Vector3.Lerp(eye.position, feet + facing * localEye, weight),
                Quaternion.Slerp(eye.rotation, facing * localLook, weight));
        }
        Quaternion rotation = eye.rotation * Quaternion.Inverse(localLook);
        // Let the tool fall below the horizon as the player looks up.
        // Keep the eye calibration unchanged while looking down to work.
        float lift = Working ? 0 : Mathf.InverseLerp(-.7f, .18f, eye.forward.y);
        float drop = Mathf.Max(lowered * 1.3f, lift * .39f);
        root.SetPositionAndRotation(eye.position - rotation * localEye - eye.up * drop, rotation);

        // Held equipment draws over the woodland. Bury only the portion
        // below the kit's soil plane, including the blade and root plug.
        Vector3 up = root.up;
        material.SetVector("_SoilPlane", new Vector4(up.x, up.y, up.z, .003f - Vector3.Dot(up, root.position)));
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
