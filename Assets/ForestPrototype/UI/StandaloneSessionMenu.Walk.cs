using System.Collections;
using UnityEngine;
using UnityEngine.UIElements;

// Walk-the-stand presentation of the session menu: the opening picture shown while the stand settles, and the short pause card
// behind Esc and F10. Pausing, input isolation and restoring the forest stay in Open() and Close().
public sealed partial class StandaloneSessionMenu
{
    private const string OpeningPicture = "CcfOpeningLandscape";
    private const float OpeningSeconds = 2.5f;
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

    private static GameObject deferredStand;

    // Planting runs synchronously in ForestStartingStand.Awake. Hold the whole
    // state object so its siblings still see the normal Awake / Start order.
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
    private static void HoldStandForTitle()
    {
        deferredStand = null;
        if (!WalkTheStand.Active) return;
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
        VisualElement title = UiKit.Box("opening-title");
        UiKit.Add(title, "THE", "title", "opening-small");
        UiKit.Add(title, "Continuous\nCover", "title", "opening-main");
        UiKit.Add(title, "FORESTER", "title", "opening-small", "opening-last");
        opening.Add(title);
        root.Add(opening);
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
        Camera view = Camera.main;
        int layers = view ? view.cullingMask : 0;
        if (view) view.cullingMask = 0;
        yield return null;
        yield return null;
        Debug.Log("CCF_OPENING_SCREEN_SHOWN picture=" + (opening.style.backgroundImage.value.texture != null));
        float shown = Time.realtimeSinceStartup;
        if (view) view.cullingMask = layers;
        if (RackSession.Requested)
        {
            player = walker;
            StartBridge();
            while (!bridge.Ready) yield return null;
        }
        else if (deferredStand)
        {
            deferredStand.SetActive(true);
            // The after-scene bootstrap couldn't see ecology while it was inactive.
            if (!FindAnyObjectByType<ScenarioProtectionVisuals>())
                new GameObject("Scenario protection visuals").AddComponent<ScenarioProtectionVisuals>();
        }
        if (walker) walker.enabled = true;
        var cardScroll = document.rootVisualElement.Q<ScrollView>(className: "session-scroll");
        yield return StartCoroutine(OpenStartupWhenReady());
        if (IsOpen)
        {
            while (Time.realtimeSinceStartup - shown < OpeningSeconds) yield return null;
            // The card and its dimmed backdrop belong to the pause menu; only the picture should fade.
            cardScroll.style.display = DisplayStyle.None;
            document.rootVisualElement.style.backgroundColor = Color.clear;
            for (float faded = 0f; faded < OpeningFadeSeconds; faded += Mathf.Min(Time.unscaledDeltaTime, 0.05f))
            {
                opening.style.opacity = 1f - faded / OpeningFadeSeconds;
                yield return null;
            }
        }
        Close();
        opening.RemoveFromHierarchy();
        opening = null;
        document.rootVisualElement.style.backgroundColor = StyleKeyword.Null;
        cardScroll.style.display = StyleKeyword.Null;
        if (bridge != null) RackHud();
        var forms = FindObjectsByType<WoodlandSpruce>();
        int edge = System.Array.FindAll(forms, form => form.name.Contains("Edge")).Length;
        Debug.Log($"CCF_WALK_THE_STAND_STARTED spruce={forms.Length} edge={edge} standaloneRackTarget={ScenarioOneManager.RackPlanTargetCount}");
    }

    private void PauseCard()
    {
        card.Clear();
        card.AddToClassList("startup-card");
        VisualElement column = StartupColumn();
        StartupLabel(column, "Paused", 34, true, 18);
        Button resume = StartupButton(column, "Resume", Close, true);
        StartupButton(column, "Controls", bridge == null ? WalkControlsCard : RackControls, false);
        StartupButton(column, bridge == null ? "Quit" : "Return to Management", Quit, false);
        StartupLabel(column, identity.buildId, 15, false, 0);
        FocusWhenReady(resume);
    }

    private void WalkControlsCard() => ShowControls(WalkControls, PauseCard);
}
