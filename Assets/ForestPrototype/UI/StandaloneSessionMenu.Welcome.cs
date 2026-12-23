using System.Collections;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// The short notice an observe-only walk opens with. It runs inside the opening state, so walking, saving, the pause menu and
// time itself are still held, and it ends before Close() hands control to the player.
public sealed partial class StandaloneSessionMenu
{
    private const string IntroTitle = "Explore the Stand (Look Only)";
    private const string IntroBody = "Walk the plantation at eye level and notice how dark and crowded it is. "
        + "Look at the stems: most are straight, a few fork or carry heavy side branches. This walk is for looking. "
        + "Later in Stage 1 you'll come back to Rack 1 with a spray can and mark trees yourself. "
        + "Press Esc and choose Continue to Woodland Map when you're ready.";
    private const string RackTitle = "Walking This Rack (Look Only)";
    private const string RackBody = "Explore the woodland at eye level. Press E to inspect a tree. "
        + "Press Esc and choose Return to Woodland Map when you're ready.";

    private VisualElement welcome;

    // The visit can be made view-only by the launch flag or by the Woodland Map's snapshot.
    private bool Observing => bridge?.ObserveOnly ?? WalkTheStand.ObserveOnly;

    private IEnumerator WelcomeCard()
    {
        var root = document.rootVisualElement;
        root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        welcome = UiKit.Box("walk-welcome");
        root.Add(welcome);
        var panel = UiKit.Box("walk-welcome-card");
        welcome.Add(panel);
        UiKit.Add(panel, WalkTheStand.IntroWalk ? IntroTitle : RackTitle, "title", "walk-welcome-title");
        UiKit.Add(panel, WalkTheStand.IntroWalk ? IntroBody : RackBody, "body", "walk-welcome-body");
        bool start = false;
        // The button takes no keyboard focus. The keys are read below, so one press counts once.
        panel.Add(UiKit.Button("Start Walking", () => start = true, true, "btn-primary", "walk-welcome-start"));
        Debug.Log("CCF_WALK_WELCOME_SHOWN kind=" + (WalkTheStand.IntroWalk ? "intro" : "rack"));

        float shown = Time.realtimeSinceStartup;
        // A closing walk keeps its card until the Player exits or a notice replaces it.
        while (!start || bridge != null && (bridge.Closing || bridge.Finished))
        {
            welcome.style.opacity = Mathf.Clamp01((Time.realtimeSinceStartup - shown) / .3f);
            yield return null;
            // Only a new press counts, so a key still held from loading does nothing.
            var keys = Keyboard.current;
            if (keys != null && Application.isFocused && (keys.spaceKey.wasPressedThisFrame || keys.enterKey.wasPressedThisFrame
                || keys.numpadEnterKey.wasPressedThisFrame || keys.escapeKey.wasPressedThisFrame)) start = true;
        }
        RemoveWelcome();
    }

    private void RemoveWelcome()
    {
        welcome?.RemoveFromHierarchy();
        welcome = null;
    }
}
