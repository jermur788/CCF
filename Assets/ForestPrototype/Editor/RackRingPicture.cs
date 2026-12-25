using System;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using Object = UnityEngine.Object;

// Draws a far ring line with the real shader and measures how thick it comes out, in pixels.
//
// This needs a graphics device, so it is NOT one of the EditMode tests: those run with -nographics and cannot
// draw. RackRingTests checks the shader's own width rule there. Run this one by itself, without -nographics:
//   Unity -batchmode -force-vulkan -projectPath . -executeMethod RackRingPicture.Measure
// It ends with exit code 0 when every line is thick enough, 1 when one is not, and 2 when it could not draw.
public static class RackRingPicture
{
    const int Layer = 31;
    // The eye's height, and how far off the line lies: there a 3.5 cm line covers about a fifth of a pixel.
    const float Eye = 1.7f, Away = 25;

    public static void Measure()
    {
        int result = 2;
        try
        {
            if (SystemInfo.graphicsDeviceType == GraphicsDeviceType.Null) Debug.LogError("CCF_RING_PICTURE no graphics device: run without -nographics");
            else result = Thinnest(1280, 720) >= 1 && Thinnest(1920, 1080) >= 1 ? 0 : 1;
        }
        catch (Exception error) { Debug.LogException(error); }
        EditorApplication.Exit(result);
    }

    // The thinnest the line gets anywhere across the picture while the view tips by parts of a pixel.
    static float Thinnest(int width, int height)
    {
        var rings = new RingMesh();
        RackRings.Append(rings, new Vector3(0, 0, Away + 30), 30, RingKind.Crop, Color.white, (x, z) => 0);
        var mesh = new Mesh();
        rings.Fill(mesh);
        var line = new GameObject("Line", typeof(MeshFilter), typeof(MeshRenderer)) { layer = Layer };
        line.GetComponent<MeshFilter>().sharedMesh = mesh;
        line.GetComponent<MeshRenderer>().sharedMaterial = new Material(Resources.Load<Shader>("RackRing"));

        var eye = new GameObject("Eye").AddComponent<Camera>();
        eye.transform.position = Vector3.up * Eye;
        eye.fieldOfView = 60;
        eye.farClipPlane = 40;      // The near edge of the ring only, not the far one.
        eye.cullingMask = 1 << Layer;
        eye.clearFlags = CameraClearFlags.SolidColor;
        eye.backgroundColor = Color.black;
        eye.allowHDR = eye.allowMSAA = false;
        eye.GetUniversalAdditionalCameraData().renderPostProcessing = false;
        var target = new RenderTexture(width, height, 24, RenderTextureFormat.ARGBFloat, RenderTextureReadWrite.Linear);
        eye.targetTexture = target;
        var picture = new Texture2D(width, height, TextureFormat.RGBAFloat, false, true);

        float least = float.MaxValue, most = 0;
        const int Steps = 12;
        for (int step = 0; step < Steps; step++)
        {
            eye.transform.rotation = Quaternion.Euler(4 + 60f / height * step / Steps, 0, 0);
            eye.Render();
            RenderTexture.active = target;
            picture.ReadPixels(new Rect(0, 0, width, height), 0, 0);
            RenderTexture.active = null;
            var pixels = picture.GetPixels();
            // The middle of the picture, where the line runs straight across. All of a column's light is the line.
            for (int x = width * 3 / 8; x < width * 5 / 8; x++)
            {
                float thick = 0;
                for (int y = 0; y < height; y++) thick += pixels[y * width + x].g;
                least = Mathf.Min(least, thick);
                most = Mathf.Max(most, thick);
            }
        }
        Debug.Log(FormattableString.Invariant($"CCF_RING_PICTURE {width}x{height} device={SystemInfo.graphicsDeviceType} thinnest={least:F3} thickest={most:F3} pixels"));
        Object.DestroyImmediate(line);
        Object.DestroyImmediate(eye.gameObject);
        target.Release();
        return least;
    }
}
