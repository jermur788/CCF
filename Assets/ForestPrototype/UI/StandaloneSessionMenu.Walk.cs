using System.Collections;
using UnityEngine;
using UnityEngine.UIElements;

// Walk-the-stand presentation of the session menu: the opening picture shown while the stand settles, and the short pause card
// behind Esc and F10. Pausing, input isolation and restoring the forest stay in Open() and Close().
public sealed partial class StandaloneSessionMenu
{
    private const string OpeningPicture = "CcfOpeningTitle";
    private const float OpeningFadeSeconds = 0.6f;

    public static readonly string[][] WalkControls =
    {
        new[] { "W A S D", "Walk. Hold Shift to run, Space to jump" },
        new[] { "Mouse", "Look around" },
        new[] { "E", "Inspect the tree you are looking at. E again closes the card" },
        new[] { "X", "Mark the tree for felling. X again removes the mark" },
        new[] { "C", "Mark it as a Crop Tree to keep. C again removes the mark" },
        new[] { "Esc", "Pause, controls and quit" },
    };

    private VisualElement opening;
    private VisualElement progressFill;

    private static GameObject deferredStand;

    // Let UI Toolkit draw before the costly stand activation and planting.
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    private static void HoldStandForTitle()
    {
        deferredStand = null;
        if (!WalkTheStand.Active) return;
        // Unity starts fading to its clear colour as the scene activates.
        // Leave the last titled buffer in place until the first UI frame.
        UnityEngine.Rendering.SplashScreen.Stop(UnityEngine.Rendering.SplashScreen.StopBehavior.StopImmediate);
        // In a Player the loading scene is not yet the active scene here.
        // Include inactive objects explicitly, before Unity dispatches Awake.
        var stand = FindAnyObjectByType<ForestStartingStand>(FindObjectsInactive.Include);
        if (!stand) return;
        deferredStand = stand.gameObject;
        deferredStand.SetActive(false);
    }

    // Covers the screen from the first frame, so nothing behind it is seen until the stand is ready to walk in.
    private void BuildOpeningScreen(VisualElement root)
    {
        opening = new VisualElement { name = "opening-screen" };
        opening.AddToClassList("opening-screen");
        var picture = Resources.Load<Texture2D>(OpeningPicture);
        if (picture != null) opening.style.backgroundImage = new StyleBackground(picture);
        else Debug.LogWarning("CCF_OPENING_PICTURE_MISSING");
        root.Add(opening);

        var track = new VisualElement();
        track.AddToClassList("opening-track");
        progressFill = new VisualElement();
        progressFill.AddToClassList("opening-fill");
        track.Add(progressFill);
        opening.Add(track);
        var version = StartupLabel(opening, DisplayVersion, 16, false, 0);
        version.style.position = Position.Absolute;
        version.style.right = 28;
        version.style.bottom = 20;
        version.style.color = Color.white;
        opening.RegisterCallback<GeometryChangedEvent>(change =>
        {
            Rect bar = OpeningBar(change.newRect.size);
            track.style.left = bar.x;
            track.style.top = bar.y;
            track.style.width = bar.width;
            track.style.height = bar.height;
        });
        Progress(4);
    }

    // The browser measures every offset in hundredths of the painting's width.
    // Keep the bar with its baked label through the native splash's centred crop.
    internal static Rect OpeningBar(Vector2 size)
    {
        float width = Mathf.Max(size.x, size.y * 16f / 9f);
        float unit = width / 100f;
        float left = (size.x - width) / 2;
        float bottom = (size.y + width * 9f / 16f) / 2;
        return new Rect(left + 19.7f * unit, bottom - 13f * unit, 29f * unit, .4f * unit);
    }

    private void Progress(float percent)
    {
        progressFill.style.width = Length.Percent(percent);
    }

    // Ask Unity for the same prefabs used by the floor and spawner.
    private static ResourceRequest[] RequestWoodland()
    {
        string[] names = { "ForestFloor", "SitkaInterior", "BankA", "BankB", "BankGap", "BankEnd", "HawthornA", "HawthornC" };
        return System.Array.ConvertAll(names, name => Resources.LoadAsync<GameObject>("Woodland/" + name));
    }

    private IEnumerator PlantOpeningStand()
    {
        // Count completed requests, never elapsed time or estimated bandwidth.
        var requests = RequestWoodland();
        int loaded = 0;
        while (loaded < requests.Length)
        {
            loaded = 0;
            foreach (var request in requests)
                if (request.isDone) loaded++;
            Progress(8 + 7f * loaded / requests.Length);
            yield return null;
        }
        var stand = deferredStand.GetComponent<ForestStartingStand>();
        stand.DeferOpeningPlanting = true;
        deferredStand.SetActive(true);
        var scenario = deferredStand.GetComponent<ScenarioOneManager>();
        var ui = deferredStand.GetComponent<ScenarioOneUiRoot>();
        // The floor stamps tree bases in its first LateUpdate.
        var floor = deferredStand.GetComponentInChildren<WoodlandFloor>();
        if (floor) floor.enabled = false;
        // Start takes the baseline snapshot. It must see the complete forest.
        if (scenario) scenario.enabled = false;
        if (ui) ui.enabled = false;
        Progress(18);
        yield return null;
        using var planting = stand.OpeningPlanting;
        while (planting != null && planting.MoveNext())
        {
            Progress(18 + 57 * planting.Current);
            yield return null;
        }
        // The after-scene bootstrap couldn't see ecology while it was inactive.
        if (!FindAnyObjectByType<ScenarioProtectionVisuals>())
            new GameObject("Scenario protection visuals").AddComponent<ScenarioProtectionVisuals>();
        Progress(80);
        if (floor) floor.enabled = true;
        yield return null;
        Progress(85);
        if (scenario) scenario.enabled = true;
        yield return null;
        Progress(89);
        if (ui) ui.enabled = true;
        yield return null;
    }

    private IEnumerator PlayOpeningScreen()
    {
        var walker = FindAnyObjectByType<ForestPlayer>();
        if (RackSession.Requested)
        {
            foreach (GameObject root in walker.gameObject.scene.GetRootGameObjects())
                if (root != walker.gameObject && !root.GetComponent<Light>()) root.SetActive(false);
        }
        if (walker) walker.enabled = false;
        var saveController = FindAnyObjectByType<ForestSaveController>(FindObjectsInactive.Include);
        bool allowSave = saveController && saveController.enabled && !RackSession.Requested && !WalkTheStand.ObserveOnly;
        if (saveController) saveController.enabled = false;
        Camera view = Camera.main;
        int layers = view ? view.cullingMask : 0;
        if (view) view.cullingMask = 0;
        yield return null;
        Progress(8);
        yield return null;
        Debug.Log("CCF_OPENING_SCREEN_SHOWN picture=" + (opening.style.backgroundImage.value.texture != null));
        if (RackSession.Requested)
        {
            player = walker;
            StartBridge();
            while (!bridge.Ready) yield return null;
        }
        else if (deferredStand)
            yield return PlantOpeningStand();
        Progress(91);
        var cardScroll = document.rootVisualElement.Q<ScrollView>(className: "session-scroll");
        yield return StartCoroutine(OpenStartupWhenReady());
        if (IsOpen)
        {
            // Open recorded our temporary input guards. Restore them only
            // when Close hands control to the player after the fade.
            playerWasEnabled = walker != null;
            savesWereEnabled = allowSave;
            if (bridge != null)
            {
                RackHud();
                rackStand.PrepareHud(rackHud, display);
            }
            Progress(96);
            if (view) view.cullingMask = layers;
            yield return new WaitForEndOfFrame();
            Progress(100);
            yield return null;
            // The card and its dimmed backdrop belong to the pause menu; only the picture should fade.
            cardScroll.style.display = DisplayStyle.None;
            document.rootVisualElement.style.backgroundColor = Color.clear;
            float start = Time.realtimeSinceStartup;
            // The rack handoff keeps the painted title opaque until the first
            // forest frame is ready. Blending the bright sky through it washes out the art.
            while (!RackSession.Requested && Time.realtimeSinceStartup - start < OpeningFadeSeconds)
            {
                opening.style.opacity = 1f - (Time.realtimeSinceStartup - start) / OpeningFadeSeconds;
                yield return null;
            }
        }
        else
        {
            if (walker) walker.enabled = true;
            if (allowSave) saveController.enabled = true;
            if (view) view.cullingMask = layers;
        }
        if (IsOpen && Observing && bridge == null)
        {
            opening.style.display = DisplayStyle.None;
            yield return StartCoroutine(WelcomeCard());
        }
        document.rootVisualElement.style.backgroundColor = StyleKeyword.Null;
        cardScroll.style.display = StyleKeyword.Null;
        Close();
        opening.RemoveFromHierarchy();
        opening = null;
        var forms = FindObjectsByType<WoodlandSpruce>();
        int edge = System.Array.FindAll(forms, form => form.name.Contains("Edge")).Length;
        Debug.Log($"CCF_WALK_THE_STAND_STARTED spruce={forms.Length} edge={edge} standaloneRackTarget={ScenarioOneManager.RackPlanTargetCount}");
    }

    private Button pauseReturn;

    private void PauseCard()
    {
        card.Clear();
        card.AddToClassList("startup-card");
        VisualElement column = StartupColumn();
        StartupLabel(column, "Paused", 34, true, 18);
        if (bridge?.CanMark == true)
        {
            string draft = bridge.CanPlant ? "Marks and plantings stay in the draft." : "Confirmed marks stay in the draft.";
            StartupLabel(column, "Spray: " + rackStand.Spray + ". " + draft, 18, false, 8);
        }
        Button resume = StartupButton(column, "Resume", Close, true);
        bool observe = Observing;
        if (bridge != null) StartupButton(column, "Settings", RackSettings, false);
        StartupButton(column, "Controls", bridge != null ? RackControls : observe ? ObserveControls : WalkControlsCard, false);
        string exit = observe && WalkTheStand.IntroWalk ? "Continue to Stand Map" : !observe && bridge == null ? "Quit" : RackCoach.ReturnLabel;
        bool locked = ReturnLocked;
        bool requested = bridge != null && !locked && (display.ReturnRequested ||
            bridge.WelcomeFirstWalk && rackStand.OpeningComplete);
        pauseReturn = PauseExit(column, exit, observe ? ContinueToManagement : bridge == null ? Quit : ReturnToManagement, requested);
        pauseReturn.SetEnabled(!locked);
        if (locked)
        {
            // The session card's hover style would otherwise light up even a disabled button.
            pauseReturn.pickingMode = PickingMode.Ignore;
            StartupLabel(column, OpeningNote, 18, false, 8);
        }
        StartupLabel(column, DisplayVersion, 15, false, 0);
        FocusWhenReady(resume);
    }

    internal const string ReturnUsedKey = "CCF.RackWalk.PromptedReturnUsed";

    internal static Button PauseExit(VisualElement column, string exit, System.Action leave, bool requested)
    {
        if (!requested || exit != RackCoach.ReturnLabel || PlayerPrefs.HasKey(ReturnUsedKey))
            return StartupButton(column, exit, leave, false);

        // Only this button counts. Resume, window close and F10 leave the aid available.
        var button = StartupButton(column, "→  " + exit, () =>
        {
            PlayerPrefs.SetInt(ReturnUsedKey, 1);
            PlayerPrefs.Save();
            leave();
        }, false);
        button.AddToClassList("prompted-return");
        return button;
    }

    private void ContinueToManagement()
    {
        // Do not re-enable the walker and recapture the mouse on destruction.
        playerWasEnabled = false;
        UnityEngine.Cursor.lockState = CursorLockMode.None;
        UnityEngine.Cursor.visible = true;
        if (bridge == null) Quit();
        else ReturnToManagement();
    }

    private void ObserveControls() => ShowControls(new[] {
        WalkControls[0], WalkControls[1], WalkControls[2], WalkControls[5]
    }, PauseCard);

    private void WalkControlsCard() => ShowControls(WalkControls, PauseCard);
}
