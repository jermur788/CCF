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
    readonly Transform socket;
    readonly Quaternion correction;
    readonly Renderer beech, oak, boots;
    internal readonly GameObject Rig;
    internal Motion Playing { get; private set; }
    internal bool Working => Playing is Motion.Full or Motion.Short or Motion.Lift;

    Vector3 target, lastPosition;
    Quaternion startLook;
    float seconds, lowered;
    string held;
    GameObject deferred;
    bool rendering;
    Pose before;
    float near, fov;

    internal RackSpade(Camera camera)
    {
        this.camera = camera;
        Rig = Object.Instantiate(Resources.Load<GameObject>(Model));
        Rig.GetComponent<Animator>().enabled = false;
        var material = Resources.Load<Material>("Planting/Field");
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
        if (eye != camera || !Rig.activeSelf) return;
        rendering = true;
        before = new Pose(eye.transform.position, eye.transform.rotation);
        near = eye.nearClipPlane;
        fov = eye.fieldOfView;
        eye.nearClipPlane = Near;
        eye.fieldOfView = VerticalFov;
        PoseView(eye.transform);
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
            float remaining = ClipFor(Playing).length - seconds;
            float weight = Mathf.SmoothStep(0, 1, Mathf.Min(seconds, remaining) / .48f);
            eye.SetPositionAndRotation(Vector3.Lerp(eye.position, feet + facing * localEye, weight),
                Quaternion.Slerp(eye.rotation, facing * localLook, weight));
        }
        Quaternion rotation = eye.rotation * Quaternion.Inverse(localLook);
        root.SetPositionAndRotation(eye.position - rotation * localEye - eye.up * (1.3f * lowered), rotation);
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
        if (!Rig) return;
        Hide();
        if (Application.isPlaying) Object.Destroy(Rig);
        else Object.DestroyImmediate(Rig);
    }
}
