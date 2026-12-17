using System.Collections;
using UnityEngine;
using UnityEngine.Rendering;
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
        // The engine may still be drawing its own splash (the same picture); count the time from when this one is visible.
        while (!SplashScreen.isFinished) yield return null;
        // The first full view of the forest takes seconds to prepare. Let this picture reach the screen before that starts.
        Camera view = Camera.main;
        int layers = view != null ? view.cullingMask : 0;
        if (view != null) view.cullingMask = 0;
        yield return null;
        yield return null;
        if (view != null) view.cullingMask = layers;
        Debug.Log("CCF_OPENING_SCREEN_SHOWN picture=" + (opening.style.backgroundImage.value.texture != null));
        float shown = Time.realtimeSinceStartup;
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
        Debug.Log("CCF_WALK_THE_STAND_STARTED");
    }

    private void PauseCard()
    {
        card.Clear();
        card.AddToClassList("startup-card");
        VisualElement column = StartupColumn();
        StartupLabel(column, "Paused", 34, true, 18);
        Button resume = StartupButton(column, "Resume", Close, true);
        StartupButton(column, "Controls", WalkControlsCard, false);
        StartupButton(column, "Quit", Quit, false);
        StartupLabel(column, identity.buildId, 15, false, 0);
        FocusWhenReady(resume);
    }

    private void WalkControlsCard() => ShowControls(WalkControls, PauseCard);
}
