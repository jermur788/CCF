using System.Collections;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// The short notice an observe-only walk opens with. It runs inside the opening state, so walking, saving, the pause menu and
// time itself are still held, and it ends before Close() hands control to the player.
public sealed partial class StandaloneSessionMenu
{
    private const string IntroTitle = "Explore the Stand (Observe Only)";
    private const string IntroBody = "Take a walk through the unthinned plantation at eye level to feel how dark and crowded it is. "
        + "Tree marking in 3D is temporarily disabled in this version—for now, all marking and thinning decisions happen in the management view. "
        + "Press Esc and choose Continue to Management whenever you're ready to begin.";
    private const string RackTitle = "Walking This Rack (Observe Only)";
    private const string RackBody = "Explore your woodland at eye level to see how your thinning and growth are opening up the stand. "
        + "Tree marking in 3D is temporarily unavailable while we finish building it—press Esc and choose Return to Management to mark trees and update your Work Plan.";

    private VisualElement welcome;

    // The visit can be made view-only by the launch flag or by Management's snapshot.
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
