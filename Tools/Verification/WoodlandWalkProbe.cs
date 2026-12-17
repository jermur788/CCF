#if UNITY_EDITOR
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.Rendering;

// Stage this file only for a graphics-enabled Editor run. Never include it in a Player.
public sealed class WoodlandWalkProbe : MonoBehaviour
{
    const int Width = 1280, Height = 720;
    const string Method = "WoodlandWalkProbe.Begin";
    static string Output => Environment.GetEnvironmentVariable("CCF_WALK_OUTPUT");
    static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;
    readonly List<string> report = new List<string>();
    readonly List<string> poses = new List<string> { "view,x,y,z,yaw,pitch,verticalFOV,width,height" };
    Camera eye;
    ForestPlayer player;
    CharacterController body;
    ForestSaveController saves;
    ForestTree subject;
    RenderTexture film;
    Keyboard keyboard;
    int renders;
    int errors;

    public static void Begin()
    {
        if (string.IsNullOrEmpty(Output) || !Directory.Exists(Output))
            throw new InvalidOperationException("Set CCF_WALK_OUTPUT to an empty evidence directory");
        EditorSceneManager.OpenScene("Assets/Scenes/ForestTest.unity");
        if (!Application.isBatchMode) GameView().Focus();
        EditorApplication.isPlaying = true;
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Install()
    {
        if (Environment.GetCommandLineArgs().Contains(Method))
            new GameObject("Disposable woodland walk").AddComponent<WoodlandWalkProbe>();
    }

    void Note(string line)
    {
        report.Add(line);
        Debug.Log("WALK " + line);
    }

    void Check(bool success, string label)
    {
        if (!success) throw new InvalidOperationException(label);
        Note("PASS " + label);
    }

    void CountErrors(string message, string trace, LogType type)
    {
        if (type == LogType.Error || type == LogType.Assert || type == LogType.Exception) errors++;
    }

    void Rendered(ScriptableRenderContext context, Camera camera)
    {
        if (camera == eye) renders++;
    }

    IEnumerator Start()
    {
        Application.logMessageReceived += CountErrors;
        var stack = new Stack<IEnumerator>();
        stack.Push(Walk());
        Exception failure = null;
        while (stack.Count > 0)
        {
            object current;
            try
            {
                if (!stack.Peek().MoveNext()) { stack.Pop(); continue; }
                current = stack.Peek().Current;
            }
            catch (Exception ex) { failure = ex; break; }
            if (current is IEnumerator child) stack.Push(child);
            else yield return current;
        }
        RenderPipelineManager.endCameraRendering -= Rendered;
        Application.logMessageReceived -= CountErrors;
        if (eye != null) { eye.targetTexture = null; eye.enabled = true; }
        if (film != null) { film.Release(); Destroy(film); }
        if (failure != null) { Debug.LogException(failure); report.Add("FAIL " + failure.Message); }
        File.WriteAllLines(Path.Combine(Output, "poses.csv"), poses);
        File.WriteAllLines(Path.Combine(Output, "report.txt"), report);
        bool success = failure == null && errors == 0;
        Debug.Log(success ? "WOODLAND_WALK_PASS" : "WOODLAND_WALK_FAIL");
        EditorApplication.ExitPlaymode();
        EditorApplication.Exit(success ? 0 : 1);
    }

    void Pose(Vector3 position, float yaw, float pitch)
    {
        body.enabled = false;
        player.transform.position = position - Vector3.up * 1.65f;
        player.RestoreLook(Quaternion.Euler(0, yaw, 0), pitch);
        body.enabled = true;
    }

    void Shot(string name, Vector3 position, float yaw, float pitch)
    {
        Pose(position, yaw, pitch);
        eye.Render();
        var previous = RenderTexture.active;
        var pixels = new Texture2D(Width, Height, TextureFormat.RGB24, false);
        try
        {
            RenderTexture.active = film;
            pixels.ReadPixels(new Rect(0, 0, Width, Height), 0, 0);
            File.WriteAllBytes(Path.Combine(Output, name + ".png"), pixels.EncodeToPNG());
        }
        finally { RenderTexture.active = previous; Destroy(pixels); }
        Vector3 p = eye.transform.position;
        Check(Vector3.Distance(p, position) < .001f, "pose " + name);
        poses.Add(FormattableString.Invariant($"{name},{p.x:R},{p.y:R},{p.z:R},{yaw:R},{pitch:R},{eye.fieldOfView:R},{Width},{Height}"));
    }

    // One explicit URP render per Play Mode frame. Include game updates and GPU back-pressure.
    // No disk or pixel readback, setup, shader warmup or PNG encoding in the timed interval.
    IEnumerator Measure(string name, Vector3 start, Vector3 end, float yaw, float pan, float pitch)
    {
        const int Warm = 36, Samples = 180;
        var ms = new double[Samples];
        int first = renders;
        double previous = 0;
        for (int i = -Warm; i < Samples; i++)
        {
            float t = Mathf.Max(0, i) / (Samples - 1f);
            Pose(Vector3.Lerp(start, end, t), yaw + pan * t, pitch);
            eye.Render();
            yield return null;
            double now = Time.realtimeSinceStartupAsDouble;
            if (i >= 0) ms[i] = (now - previous) * 1000;
            previous = now;
        }
        Check(renders - first == Samples + Warm, name + " one URP camera render per measured and warmup frame");
        File.WriteAllLines(Path.Combine(Output, name + "-ms.csv"), ms.Select(value => value.ToString("F4", Invariant)));
        Array.Sort(ms);
        Note(FormattableString.Invariant($"TIMING {name} n={Samples} mean={ms.Average():F2}ms median={ms[Samples / 2]:F2}ms p95={ms[(Samples * 95 / 100) - 1]:F2}ms fps={1000 / ms.Average():F1}"));
    }

    IEnumerator Walk()
    {
        Check(Application.unityVersion == "6000.6.0f1" && SystemInfo.graphicsDeviceType != GraphicsDeviceType.Null,
            "pinned Editor with graphics");
        for (int i = 0; i < 180 && !StandaloneSessionMenu.IsOpen; i++) yield return null;
        var menu = FindAnyObjectByType<StandaloneSessionMenu>();
        Check(menu && menu.StartupScreenActive && StandaloneSessionMenu.IsOpen, "normal startup");
        menu.StartNewScenario();
        var ui = FindAnyObjectByType<ScenarioOneUiRoot>();
        ui.Help.DismissScenarioIntroduction();
        ui.CloseAll();
        for (int i = 0; i < 8; i++) yield return null;
        player = FindAnyObjectByType<ForestPlayer>();
        body = player.GetComponent<CharacterController>();
        eye = Camera.main;
        saves = FindAnyObjectByType<ForestSaveController>();
        var ecology = FindAnyObjectByType<ForestEcologyController>();
        Check(player.enabled && eye && saves && ecology && ecology.EcologicalYear == 0, "fresh walking scene");
        var trees = FindObjectsByType<ForestTree>().Where(t => t.IsLiving).ToArray();
        Check(ecology.StandGeometryModelVersion == StandGeometryModel.Enlarged80 && trees.Length == 1344, "Enlarged80 with 1344 stems");
        Note($"GPU {SystemInfo.graphicsDeviceName} {SystemInfo.graphicsDeviceType} quality={QualitySettings.names[QualitySettings.GetQualityLevel()]} vSync={QualitySettings.vSyncCount} target={Application.targetFrameRate}");
        ScenarioHabitatPresentationVerification.VerifyActiveSitkaVisuals();
        Note("WORLD " + ScenarioReferenceArchive.CurrentWorldHash(saves.CaptureData()));
        Note("MODELS " + string.Join(" ", trees.GroupBy(t => t.ActiveVisualSource).OrderBy(g => g.Key).Select(g => g.Key + "=" + g.Count())));
        subject = trees.Where(t => t.transform.position.x < 1.4f && t.Diameter > 15f)
            .OrderBy(t => (t.transform.position - new Vector3(.8f, 0, -4.75f)).sqrMagnitude)
            .ThenBy(t => t.TreeId, StringComparer.Ordinal).First();
        Note(FormattableString.Invariant($"SUBJECT {subject.TreeId} height={subject.Height:R} dbh={subject.Diameter:R} crown={subject.CrownRadius:R}"));
        if (Environment.GetEnvironmentVariable("CCF_WALK_INPUT") == "1")
        {
            yield return Inputs(ui, menu);
            Check(errors == 0, "no Play Mode errors");
            yield break;
        }
        RenderPipelineManager.endCameraRendering += Rendered;
        film = new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGB32);
        film.Create();
        eye.enabled = false;
        eye.targetTexture = film;
        eye.aspect = (float)Width / Height;
        Vector3 path = new Vector3(2.985939f, 1.662f, -4.75f);
        Vector3 close = subject.transform.position + new Vector3(1.02f, 1.65f, -.34f);
        Vector3 edge = new Vector3(-35.4f, 1.663f, -27.4f);
        Pose(path, -16f, 0);
        for (int i = 0; i < 12; i++) { eye.Render(); yield return null; }
        Shot("01-stand", path, -16, 0);
        Shot("02-canopy", path, -69, -67);
        Shot("03-floor", close, -40, 44);
        Shot("04-edge", edge, 66, -4);
        Shot("05-bark", close, -59, 5);
        Shot("06-headland", new Vector3(-35.4f, 1.663f, 5), -32, 0);
        Shot("07-interior", new Vector3(-.43f, 1.662f, 5.25f), 68, 0);
        Shot("08-clearing", new Vector3(-2.772f, 1.662f, 11), 162, -5);
        Check(StandApproachPath.TryGetGate(out float gate), "road to south entrance");
        Shot("09-gate", new Vector3(gate, 1.662f, -44.5f), 5, -12);
        Shot("10-edge-out", edge + Vector3.right * 2f, -88, -3);
        Shot("11-shade", new Vector3(-.43f, 1.662f, 5.25f), 55, -65);
        if (Environment.GetEnvironmentVariable("CCF_WALK_LIFECYCLE") == "1")
            yield return Lifecycle(trees, ecology);
        else if (Environment.GetEnvironmentVariable("CCF_WALK_SHOTS_ONLY") != "1")
        {
            yield return Measure("path", new Vector3(1.655f, 1.662f, -9.75f), path, 21, -47, 0);
            yield return Measure("crowns", path, new Vector3(2.057f, 1.662f, .25f), -72, 81, -61);
            yield return Measure("edge", edge, edge + Vector3.forward * 6f, 82, -65, -3);
        }
        File.WriteAllLines(Path.Combine(Output, "poses.csv"), poses);
        Check(errors == 0, "no Play Mode errors");
    }

    // Exercise live display states against a captured world. Save files and
    // reference resources are never written by this probe.
    IEnumerator Lifecycle(ForestTree[] trees, ForestEcologyController ecology)
    {
        var before = saves.CaptureData();
        string hash = ScenarioReferenceArchive.CurrentWorldHash(before);
        var scatter = ecology.GetComponentInChildren<WoodlandFloor>();
        Check(scatter && scatter.scatterMeshes.Length == 11 && scatter.GetComponentsInChildren<Collider>().Length == 0,
            "floor, litter and boundary add no colliders");
        Check(scatter.GetComponent<MeshRenderer>().sharedMaterial.enableInstancing
            && scatter.scatterMaterial.enableInstancing && SystemInfo.supportsInstancing, "floor instancing enabled");
        var gate = GameObject.Find("Approach Gate Blocker");
        Check(gate && gate.GetComponent<BoxCollider>().enabled, "approach blocker remains active");
        Check(GameObject.Find("Ground").GetComponent<Collider>().enabled
            && GameObject.Find("Ground").GetComponent<Renderer>().forceRenderingOff, "physical ground retained");
        var forms = new Dictionary<string, int>();
        var styles = new Dictionary<string, (Quaternion turn, Vector4 style)>();
        var block = new MaterialPropertyBlock();
        float dbhError = 0, heightError = 0, radiusError = 0, pivotError = 0;
        foreach (var t in trees)
        {
            var form = t.GetComponentInChildren<WoodlandSpruce>();
            if (!form || form.parts.Length != 6 || form.GetComponent<LODGroup>().lodCount != 3)
                throw new InvalidOperationException("Missing spruce or LOD on " + t.TreeId);
            var proxy = t.transform.Find("Trunk");
            if (!proxy.GetComponent<Collider>().enabled || form.GetComponentsInChildren<Collider>().Length != 0
                || form.transform.parent.GetComponentsInChildren<Collider>().Length != 0)
                throw new InvalidOperationException("Incorrect collider on " + t.TreeId);
            if (!forms.ContainsKey(form.name)) forms[form.name] = 0;
            forms[form.name]++;
            form.parts[0].GetPropertyBlock(block);
            Vector4 data = block.GetVector("_TreeData");
            styles.Add(t.TreeId, (form.transform.localRotation, data));
            Vector3 scale = form.transform.lossyScale;
            float diameter = form.stemDiameter.Evaluate(1.3f / scale.y) * scale.x * data.x;
            dbhError = Mathf.Max(dbhError, Mathf.Abs(diameter - t.Diameter * .01f));
            heightError = Mathf.Max(heightError, Mathf.Abs(form.sourceHeight * scale.y - t.Height));
            radiusError = Mathf.Max(radiusError, Mathf.Abs(form.sourceRadius * scale.x - t.CrownRadius));
            foreach (Renderer part in form.parts)
            {
                pivotError = Mathf.Max(pivotError, Mathf.Abs(part.transform.position.y - t.transform.position.y));
                if (part.sharedMaterials.Any(m => !m.enableInstancing || !m.shader.isSupported))
                    throw new InvalidOperationException("Missing shader or instancing on " + part.name);
            }
        }
        Note("FORMS " + string.Join(" ", forms.OrderBy(pair => pair.Key).Select(pair => pair.Key + "=" + pair.Value)));
        Note(FormattableString.Invariant($"MAX_DELTA_METRES pivot={pivotError:R} height={heightError:R} crown={radiusError:R} profileDBH={dbhError:R}"));
        Check(forms.Count == 3 && dbhError < .0001f && heightError < .0001f && radiusError < .0001f && pivotError < .0001f,
            "soil pivots and configured source dimensions follow all 1344 live records");
        Check(styles.Values.Select(v => v.style).Distinct().Count() > 1300, "tree material variation");
        var leaves = trees[0].GetComponentInChildren<WoodlandSpruce>().parts[1].sharedMaterials[1];
        var texture = (TextureImporter)AssetImporter.GetAtPath(AssetDatabase.GetAssetPath(leaves.GetTexture("_BaseMap")));
        Check(leaves.GetFloat("_Cull") == 0 && leaves.IsKeywordEnabled("_ALPHATEST_ON") && texture.mipmapEnabled
            && texture.mipMapsPreserveCoverage && Mathf.Approximately(leaves.GetFloat("_Cutoff"), texture.alphaTestReferenceValue),
            "double-sided cutout and matching mip coverage threshold");
        string id = subject.TreeId;
        var close = subject.transform.position + new Vector3(1.02f, 1.65f, -.34f);
        Check(subject.TryPrune(2.5f, ecology.EcologicalYear) == null, "one recorded pruning lift");
        yield return null;
        var plantation = subject.GetComponentInChildren<PlantationTreeVisual>();
        Check(plantation && !subject.GetComponentInChildren<WoodlandSpruce>()
            && plantation.RetainedBranchCount < plantation.Base.branches.Length, "pruning shows the cut assembly only");
        ScenarioHabitatPresentationVerification.VerifyActiveSitkaVisuals();
        Shot("12-pruned", close, -59, 5);
        Check(saves.LoadData(before, false), "restore forest after pruning");
        yield return null; yield return null;
        Check(ScenarioReferenceArchive.CurrentWorldHash(saves.CaptureData()) == hash, "unchanged world after pruning restore");
        var scenario = FindAnyObjectByType<ScenarioOneManager>();
        foreach (int year in new[] { 20, 50, 100 })
        {
            Check(scenario.TryBeginReferencePreview(year), "verified reference preview " + year);
            for (int i = 0; i < 6; i++) yield return null;
            Check(ecology.StandGeometryModelVersion == StandGeometryModel.Legacy40 && !GameObject.Find("Approach Gate Blocker")
                && scatter.GetComponent<MeshFilter>().sharedMesh.bounds.size.x == 40, "floor and boundary follow Legacy40");
            var living = FindObjectsByType<ForestTree>().Where(t => t.IsLiving).ToArray();
            Note("PREVIEW " + year + " " + string.Join(" ", living.GroupBy(t => t.Species.SpeciesId)
                .OrderBy(g => g.Key).Select(g => g.Key + "=" + g.Count())));
            Shot("reference-" + year, eye.transform.position, player.transform.eulerAngles.y, player.LookPitch);
            Shot("reference-" + year + "-canopy", eye.transform.position, player.transform.eulerAngles.y, -56);
            scenario.EndReferencePreview();
            for (int i = 0; i < 5; i++) yield return null;
            Check(ecology.StandGeometryModelVersion == StandGeometryModel.Enlarged80 && GameObject.Find("Approach Gate Blocker")
                && scatter.GetComponent<MeshFilter>().sharedMesh.bounds.size.x == 80, "restored Enlarged80 floor and gate");
            Check(ScenarioReferenceArchive.CurrentWorldHash(saves.CaptureData()) == hash, "world restored after preview " + year);
        }
        var restored = FindObjectsByType<ForestTree>().Where(t => t.IsLiving).ToArray();
        foreach (var t in restored)
        {
            var form = t.GetComponentInChildren<WoodlandSpruce>();
            form.parts[0].GetPropertyBlock(block);
            var expected = styles[t.TreeId];
            if (form.transform.localRotation != expected.turn || block.GetVector("_TreeData") != expected.style)
                throw new InvalidOperationException("Tree style changed on restore " + t.TreeId);
        }
        ScenarioHabitatPresentationVerification.VerifyActiveSitkaVisuals();
        Check(restored.Length == styles.Count && restored.Any(t => t.TreeId == id), "all tree angles and tints stable on reload");
        Shot("13-restored", close, -59, 5);
    }

    static EditorWindow GameView() =>
        EditorWindow.GetWindow(typeof(EditorWindow).Assembly.GetType("UnityEditor.GameView"));

    IEnumerator KeyStroke(Key key)
    {
        InputSystem.QueueStateEvent(keyboard, new KeyboardState(key));
        yield return null; yield return null;
        InputSystem.QueueStateEvent(keyboard, new KeyboardState());
        yield return null; yield return null;
    }

    // Capture only Unity's Game view, including the actual UI and any tree band.
    IEnumerator RecordControls(string name)
    {
        yield return new WaitForEndOfFrame();
        var image = ScreenCapture.CaptureScreenshotAsTexture();
        try { File.WriteAllBytes(Path.Combine(Output, name + ".png"), image.EncodeToPNG()); }
        finally { Destroy(image); }
        yield return null;
    }

    IEnumerator Inputs(ScenarioOneUiRoot ui, StandaloneSessionMenu menu)
    {
        var game = GameView();
        game.Show();
        game.Focus();
        game.Repaint();
        for (int i = 0; i < 80 && !Application.isFocused; i++) yield return null;
        Note($"FOCUS focused={Application.isFocused} view={EditorWindow.focusedWindow?.GetType().Name}");
        Check(Application.isFocused && EditorWindow.focusedWindow == game, "focused interactive Game view");
        keyboard = Keyboard.current ?? InputSystem.AddDevice<Keyboard>();
        eye.enabled = true;
        Cursor.lockState = CursorLockMode.Locked;
        Pose(new Vector3(2.986f, 1.72f, -4.75f), 0, 0);
        yield return null; yield return null;
        Vector3 from = player.transform.position;
        Note($"INPUT focused={Application.isFocused} cursor={Cursor.lockState} controller={body.enabled}");
        InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.W));
        for (int i = 0; i < 90 && player.transform.position.z - from.z < .75f; i++) yield return null;
        InputSystem.QueueStateEvent(keyboard, new KeyboardState());
        yield return null; yield return null;
        Check(player.transform.position.z > from.z + .45f, "W moves the walking controller");
        Pose(subject.transform.position + new Vector3(1.15f, 1.73f, 0), -90, 0);
        yield return null; yield return null;
        Physics.SyncTransforms();
        Check(Physics.Raycast(eye.transform.position, eye.transform.forward, out var hit, 2)
            && hit.collider.GetComponentInParent<ForestTree>() == subject, "aim ray hits the trunk");
        yield return KeyStroke(Key.X);
        Check(subject.IsMarkedForFell && ForestTreeMarkingManager.Instance.IsMarked(subject), "X marks the aimed tree");
        yield return RecordControls("harvest-mark");
        yield return KeyStroke(Key.X);
        Check(!subject.IsMarkedForFell, "X clears the mark");
        yield return KeyStroke(Key.C);
        Check(subject.IsCropTree, "C retains the aimed tree");
        yield return RecordControls("crop-mark");
        yield return KeyStroke(Key.C);
        Check(!subject.IsCropTree, "C clears the crop mark");
        yield return KeyStroke(Key.F10);
        Check(StandaloneSessionMenu.IsOpen && !menu.StartupScreenActive && Time.timeScale == 0 && !player.enabled
            && !saves.enabled && !ui.enabled, "F10 pauses and isolates forest input");
        yield return RecordControls("session-menu");
        yield return KeyStroke(Key.F10);
        Check(!StandaloneSessionMenu.IsOpen && Time.timeScale == 1 && player.enabled && saves.enabled && ui.enabled,
            "F10 resumes the walk");
        for (int i = 0; i < 30; i++) body.Move(new Vector3(-.06f, -.003f, 0));
        float distance = player.transform.position.x - subject.transform.position.x;
        Note(FormattableString.Invariant($"COLLISION stopped {distance:F3}m from axis, controller radius {body.radius:F3}m"));
        Check(distance > body.radius - body.skinWidth - .01f && distance < body.radius + .25f, "physical trunk blocks the controller");
        ForestSaveData original = saves.CaptureData();
        string hash = ScenarioReferenceArchive.CurrentWorldHash(original);
        int felled = 0;
        void Observe(ForestTree tree) { if (tree == subject) felled++; }
        ForestTree.Felled += Observe;
        try { subject.Fell(); subject.Fell(); }
        finally { ForestTree.Felled -= Observe; }
        yield return null;
        Check(felled == 1 && subject.IsStump && !subject.transform.Find("PolishedVisual").gameObject.activeSelf
            && subject.transform.Find("StumpVisual").gameObject.activeSelf, "one felling, one stump, no live crown");
        Check(saves.LoadData(original, false), "restore captured stand in memory");
        yield return null; yield return null;
        Check(ScenarioReferenceArchive.CurrentWorldHash(saves.CaptureData()) == hash, "world hash unchanged after restore");
    }
}
#endif
