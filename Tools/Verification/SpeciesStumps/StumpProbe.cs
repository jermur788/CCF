using System;
using System.Collections;
using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;

// Disposable Linux verification build only. Stage under ForestPrototype/Bridge,
// then remove this script and its .meta. Do not include in a release build.
public sealed class StumpProbe : MonoBehaviour
{
    static readonly string Output = Environment.GetEnvironmentVariable("CCF_STUMP_PROBE");

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Boot()
    {
        if (string.IsNullOrEmpty(Output)) return;
        // The linked walk disables the opening scene's other root objects.
        var host = new GameObject("Stump probe");
        DontDestroyOnLoad(host);
        host.AddComponent<StumpProbe>();
    }

    IEnumerator Start()
    {
        ForestPlayer player;
        do
        {
            yield return null;
            player = FindAnyObjectByType<ForestPlayer>();
        } while (!player || !player.enabled || !GameObject.Find("Rack stumps"));
        for (int i = 0; i < 80; i++) yield return null;

        var snapshot = JObject.Parse(File.ReadAllText(Path.Combine(Output, "snapshot.json")));
        var floor = FindAnyObjectByType<WoodlandFloor>();
        var root = GameObject.Find("Rack stumps").transform;
        var entries = (JArray)snapshot["stumps"];
        if (root.childCount != entries.Count) throw new InvalidDataException("Stump count");
        foreach (var item in entries)
        {
            string id = (string)item["treeId"];
            var stump = root.Find("Rack stump " + id);
            string species = (string)item["speciesId"] switch { "sessile-oak" => "Oak", "beech" => "Beech", _ => "Sitka" };
            string state = (int)snapshot["stand"]["year"] - (int)item["fellYear"] <= 2 ? "Clean" : "Mossy";
            var mesh = stump.GetComponent<MeshFilter>().sharedMesh;
            var renderer = stump.GetComponent<MeshRenderer>();
            float x = (float)item["xM"], z = (float)item["zM"];
            float ground = floor.SurfaceHeight(x, z);
            float dbh = (float)item["dbhCm"];
            float width = dbh / (species == "Sitka" ? 30 : 34);
            var scale = stump.localScale;
            float yaw = stump.eulerAngles.y;
            Debug.Log($"STUMP_CHECK {id} {mesh.name} dbh={dbh} ground={ground:F4} bottom={renderer.bounds.min.y:F4} scale={scale.ToString("F4")} yaw={yaw:F4}");
            if (mesh.name != $"Stump_{species}_{state}" || stump.GetComponentInChildren<Collider>() ||
                Vector3.Distance(stump.position, new Vector3(x, ground, z)) > .0001f ||
                renderer.bounds.min.y > ground - .05f || renderer.bounds.min.y < ground - .08f ||
                renderer.bounds.max.y < ground + .2f ||
                Mathf.Abs(width-scale.x) > .0001f || width != scale.z || scale.y < .74f || scale.y > 1.14f ||
                renderer.sharedMaterials.Any(m => !m.enableInstancing || !m.shader.isSupported ||
                    m.GetFloat("_Smoothness") < .04f || m.GetFloat("_Smoothness") > .16f))
                throw new InvalidDataException(id);
        }

        float eye = Camera.main.transform.position.y - player.transform.position.y;
        player.enabled = false;
        player.GetComponent<CharacterController>().enabled = false;
        var views = JArray.Parse(File.ReadAllText(Path.Combine(Output, "views.json")));
        foreach (var v in views)
        {
            Vector3 position = new Vector3((float)v[1], (float)v[2], (float)v[3]);
            Vector3 target = new Vector3((float)v[4], (float)v[5], (float)v[6]);
            player.transform.position = position - Vector3.up * eye;
            player.LookToward(target);
            for (int i = 0; i < 18; i++) yield return null;
            string file = (string)v[0] + ".png";
            Debug.Log($"STUMP_CAPTURE {file} eye={Camera.main.transform.position} target={target}");
            ScreenCapture.CaptureScreenshot(Path.Combine(Output, file));
            yield return new WaitForEndOfFrame();
            yield return null;
        }
        for (int i = 0; i < 30; i++) yield return null;
        Debug.Log("STUMP_PROBE_PASS");
        Application.Quit();
    }
}
