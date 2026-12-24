using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

// The rack walk already draws every solid thing twice: once for its depth, which the soft corner shadows
// need, and once for its colour. This lets the second drawing use the first ("depth priming"), so leaves
// hidden behind nearer leaves are no longer lit and shaded. The picture stays the same.
//
// A solid material needs a DepthNormals pass, or it would vanish. Things that must stay out of the depth
// drawing, like the tools in the player's hand, use a render queue above 2500.
public sealed class RackDepthFirst : MonoBehaviour
{
    UniversalRenderer active;
    DepthPrimingMode before;

    void OnEnable()
    {
        RenderPipelineManager.beginCameraRendering += Begin;
        RenderPipelineManager.endCameraRendering += End;
    }

    void OnDisable()
    {
        RenderPipelineManager.beginCameraRendering -= Begin;
        RenderPipelineManager.endCameraRendering -= End;
        Restore();
    }

    // Only for this walk's own camera, and only while it draws. The project's renderer settings stay as they are.
    void Begin(ScriptableRenderContext context, Camera eye)
    {
        if (eye.cameraType != CameraType.Game || eye.GetUniversalAdditionalCameraData().scriptableRenderer is not UniversalRenderer used) return;
        Restore();
        active = used;
        before = active.depthPrimingMode;
        active.depthPrimingMode = DepthPrimingMode.Forced;
    }

    void End(ScriptableRenderContext context, Camera eye) => Restore();

    void Restore()
    {
        if (active != null) active.depthPrimingMode = before;
        active = null;
    }
}
