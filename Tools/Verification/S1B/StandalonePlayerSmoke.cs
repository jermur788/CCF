using System;
using System.Collections;
using System.IO;
using System.Linq;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.Rendering;

// Staged only in a separate diagnostic Player, never the tester candidate.
public sealed class S1BStandalonePlayerSmoke : MonoBehaviour
{
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void Bootstrap()
    {
#if !UNITY_EDITOR
        var args = Environment.GetCommandLineArgs();
        if (args.Contains("--ccf-smoke-save") || args.Contains("--ccf-smoke-load") || args.Contains("--ccf-woodland-walk"))
        {
            var host = new GameObject("S1-B diagnostic smoke"); DontDestroyOnLoad(host); host.AddComponent<S1BStandalonePlayerSmoke>();
        }
#endif
    }
    private string output;
    private IEnumerator Start()
    {
        var args = Environment.GetCommandLineArgs(); int i = Array.IndexOf(args, "--ccf-smoke-output");
        if (i < 0 || i + 1 >= args.Length) { Debug.LogError("S1B_SMOKE_FAIL missing output"); Application.Quit(1); yield break; }
        output = args[i + 1]; Directory.CreateDirectory(output);
        var run = args.Contains("--ccf-woodland-walk") ? Walk() : Run(args.Contains("--ccf-smoke-save"));
        while (true)
        {
            bool more; object current = null;
            try { more = run.MoveNext(); if (more) current = run.Current; }
            catch (Exception e) { Debug.LogException(e); Debug.LogError("S1B_SMOKE_FAIL " + e.Message); File.WriteAllText(Path.Combine(output,"failure.txt"),e.ToString()); Application.Quit(1); yield break; }
            if (!more) yield break;
            yield return current;
        }
    }
    private static void Check(bool value, string message) { if (!value) throw new Exception(message); Debug.Log("S1B_SMOKE_CHECK " + message); }
    private IEnumerator Capture(string name)
    {
        yield return new WaitForEndOfFrame(); var image = ScreenCapture.CaptureScreenshotAsTexture();
        File.WriteAllBytes(Path.Combine(output,name+".png"),image.EncodeToPNG()); Destroy(image);
    }
    // Optional on a separately stamped --smoke build. Keep the HUD and normal
    // presentation, compare the Editor routes, then hold W for a 35 m walk.
    private IEnumerator Walk()
    {
        Check(!Directory.EnumerateFileSystemEntries(output).Any(), "Empty timing directory");
        // On a cold start the first frame alone can take several seconds.
        // The menu accepts StartNewScenario only once it owns input.
        for (int i = 0; i < 180 && !StandaloneSessionMenu.IsOpen; i++) yield return null;
        var menu = FindAnyObjectByType<StandaloneSessionMenu>();
        Check(menu && menu.StartupScreenActive && StandaloneSessionMenu.IsOpen
            && menu.BuildIdentity.buildId.EndsWith("-SMOKE"), "Diagnostic startup");
        menu.StartNewScenario();
        var ui = FindAnyObjectByType<ScenarioOneUiRoot>();
        ui.Help.DismissScenarioIntroduction();
        ui.CloseAll();
        for (int i = 0; i < 15; i++) yield return null;
        var player = FindAnyObjectByType<ForestPlayer>();
        var body = player.GetComponent<CharacterController>();
        var keyboard = Keyboard.current ?? InputSystem.AddDevice<Keyboard>();
        var camera = Camera.main;
        var saves = FindAnyObjectByType<ForestSaveController>();
        string world = ScenarioReferenceArchive.CurrentWorldHash(saves.CaptureData());
        Check(Application.isFocused && player.enabled && camera && !StandaloneSessionMenu.IsOpen, "Focused walking session");
        Check(FindObjectsByType<ForestTree>().Count(tree => tree.IsLiving) == 1344, "Full starting stand");
        var report = new System.Collections.Generic.List<string>
        {
            menu.BuildIdentity.buildId + " " + menu.BuildIdentity.gitSha,
            $"{Application.platform} {SystemInfo.graphicsDeviceType} {SystemInfo.graphicsDeviceName}",
            $"{Screen.width}x{Screen.height} quality={QualitySettings.names[QualitySettings.GetQualityLevel()]} " +
                $"vSync={QualitySettings.vSyncCount} target={Application.targetFrameRate} world={world}"
        };
        void Pose(Vector3 position, float yaw, float pitch)
        {
            body.enabled = false;
            player.transform.position = position - Vector3.up * 1.65f;
            player.RestoreLook(Quaternion.Euler(0, yaw, 0), pitch);
            body.enabled = true;
        }

        int renders = 0;
        void Rendered(ScriptableRenderContext context, Camera eye) { if (eye == camera) renders++; }
        RenderPipelineManager.endCameraRendering += Rendered;
        Vector3 path = new Vector3(2.985939f, 1.662f, -4.75f);
        Vector3 edge = new Vector3(-35.4f, 1.663f, -27.4f);
        var routes = new[]
        {
            ("path", new Vector3(1.655f, 1.662f, -9.75f), path, 21f, -47f, 0f),
            ("crowns", path, new Vector3(2.057f, 1.662f, .25f), -72f, 81f, -61f),
            ("edge", edge, edge + Vector3.forward * 6f, 82f, -65f, -3f),
            ("walk", edge, edge + Vector3.forward * 35f, 0f, 0f, 0f)
        };
        foreach (var (name, start, end, yaw, pan, pitch) in routes)
        {
            Pose(start, yaw, pitch);
            for (int i = 0; i < 4; i++) yield return null;
            yield return Capture(name + "-hud");
            for (int i = 0; i < 36; i++) yield return null;
            bool walking = name == "walk";
            const int count = 180;
            var samples = new System.Collections.Generic.List<double>(walking ? 2048 : count);
            int before = renders;
            double previous = Time.realtimeSinceStartupAsDouble;
            if (walking) InputSystem.QueueStateEvent(keyboard, new KeyboardState(Key.W));
            for (int i = 0; i < (walking ? 3000 : count); i++)
            {
                if (walking && player.transform.position.z >= end.z) break;
                if (!walking)
                {
                    float t = i / (count - 1f);
                    Pose(Vector3.Lerp(start, end, t), yaw + pan * t, pitch);
                }
                yield return null;
                double now = Time.realtimeSinceStartupAsDouble;
                samples.Add((now - previous) * 1000);
                previous = now;
            }
            if (walking) InputSystem.QueueStateEvent(keyboard, new KeyboardState());
            Check(renders - before == samples.Count && Application.isFocused, name + " one render per frame");
            Check(!walking || player.transform.position.z >= end.z, "Route completed");
            File.WriteAllLines(Path.Combine(output, name + "-ms.csv"),
                samples.Select(value => value.ToString("F4", System.Globalization.CultureInfo.InvariantCulture)));
            samples.Sort();
            double avg = samples.Average();
            double p95 = samples[(int)Math.Ceiling(samples.Count * .95) - 1];
            report.Add(FormattableString.Invariant($"TIMING {name} n={samples.Count} mean={avg:F2}ms p95={p95:F2}ms fps={1000/avg:F1}"));
        }
        RenderPipelineManager.endCameraRendering -= Rendered;
        File.WriteAllLines(Path.Combine(output, "report.txt"), report);
        Debug.Log("S1B_PLAYER_WALK_PASS");
        menu.Quit();
    }

    private IEnumerator Run(bool savePhase)
    {
        yield return new WaitForSecondsRealtime(3);
        var menu = FindFirstObjectByType<StandaloneSessionMenu>();
        Check(menu != null && StandaloneSessionMenu.IsOpen && menu.StartupScreenActive, "Initial startup screen present");
        Check(menu.BuildIdentity.gitSha.Length == 40 && menu.BuildIdentity.buildId.Contains(menu.BuildIdentity.gitSha.Substring(0,7)), "Exact committed build identity");
        yield return Capture(savePhase ? "initial-startup-save" : "initial-startup-load");
        // Leave the title through its real buttons' handlers: Start New Scenario, or Continue for the saved forest.
        if (savePhase) menu.StartNewScenario();
        else { Check(menu.ContinueAvailable, "Continue offered for the saved forest"); menu.ContinueSavedForest(); }
        yield return null; yield return null;
        var ui = FindFirstObjectByType<ScenarioOneUiRoot>(); var saves = FindFirstObjectByType<ForestSaveController>(); var manager = ui.Manager;
        ui.CloseHelp(); ui.CloseAll(); yield return null;
        Check(!StandaloneSessionMenu.IsOpen && FindFirstObjectByType<ForestPlayer>().enabled, "Forest control restored");
        if (savePhase)
        {
            Check(manager.CurrentEcologicalYear == 0, "Fresh Scenario One year zero");
            ui.ShowHelp(MenuHelpView.Menu.WalkingHud); Check(ui.Help.IsOpen,"S1-A Help opens"); yield return Capture("help"); ui.CloseHelp();
            ui.ShowObjectives(); yield return Capture("learning"); ui.CloseAll();
            ui.ShowMap(); yield return Capture("map"); ui.CloseHelp(); ui.CloseAll();
            var trees = FindObjectsByType<ForestTree>(FindObjectsSortMode.None).Where(t=>t.IsLiving).OrderBy(t=>t.TreeId,StringComparer.Ordinal).ToArray();
            Check(trees.Length > 2,"Starting stand exists");
            ForestTreeMarkingManager.Instance.ToggleCropTree(trees[0]);
            ForestTreeMarkingManager.Instance.ToggleMark(trees[1]);
            ui.ShowWorkPlan(); ui.CloseHelp(); yield return Capture("work-plan");
            Check(manager.ApprovePendingWork(), "Chosen management work approved");
            Check(ui.AdvanceFromWorkPlan(), "First management cycle advanced"); yield return null; yield return null;
            Check(manager.CurrentEcologicalYear == 1 && manager.AnnualReports.Count == 1, "Annual report at year one");
            ui.CloseHelp(); yield return Capture("annual-review"); ui.AcknowledgeAnnualReview(); ui.CloseAll();
            yield return Capture("post-intervention-forest");
            Check(!trees[1].IsLiving,"Resolved felling changed chosen tree");
            saves.Save(); string path=Path.Combine(Application.persistentDataPath,"forest-save.json");
            Check(File.Exists(path),"Save file created");
            string hash=ScenarioReferenceArchive.WorldHash(saves.CaptureData()); File.WriteAllText(Path.Combine(output,"saved-world-hash.txt"),hash);
            File.WriteAllText(Path.Combine(output,"actual-save-path.txt"),path);
            File.WriteAllText(Path.Combine(output,"save-phase-pass.txt"),"Diagnostic Player API smoke; not human input/performance verification\n"+hash);
            Debug.Log("S1B_PLAYER_SAVE_PHASE_PASS hash="+hash);
        }
        else
        {
            yield return null; // Continue on the startup screen already loaded the save
            string expected=File.ReadAllText(Path.Combine(output,"saved-world-hash.txt"));
            string actual=ScenarioReferenceArchive.WorldHash(saves.CaptureData());Check(actual==expected,"Same executable process-relaunch restores exact forest state");
            yield return Capture("loaded-forest");
            ui.ShowWorkPlan(); ui.CloseHelp();Check(ui.AdvanceFromWorkPlan(),"Continue ordinary advance after reload");ui.CloseHelp();ui.CloseAll();
            Check(manager.CurrentEcologicalYear==2,"Continued to year two");
            string path=Path.Combine(Application.persistentDataPath,"forest-save.json");var bytes=File.ReadAllBytes(path);
            menu.Open();Check(StandaloneSessionMenu.IsOpen && Time.timeScale==0,"Session menu pauses controls");menu.Restart();
            yield return new WaitForSecondsRealtime(3);
            Check(FindFirstObjectByType<ScenarioOneManager>().CurrentEcologicalYear==0,"New-test route resets forest");
            Check(File.ReadAllBytes(path).SequenceEqual(bytes),"New-test route retains save bytes");
            yield return Capture("fresh-test-after-restart");
            File.WriteAllText(Path.Combine(output,"load-reset-phase-pass.txt"),"Same diagnostic executable, process relaunch, load/continue/reset PASS; environment must be labelled separately.\n");
            Debug.Log("S1B_PLAYER_LOAD_RESET_PHASE_PASS");
        }
        menu.Quit();
    }
}
