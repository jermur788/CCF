using System.Collections;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// The short notice at the start of a first visit or an observation walk. It runs inside the opening state, so walking, saving, the pause menu and
// time itself are still held, and it ends before Close() hands control to the player.
public sealed partial class StandaloneSessionMenu
{
    private const string FirstTitle = "Welcome to Rack 1";
    private const string FirstBody = "Take a moment to look around with the mouse. Walk with W, A, S and D. "
        + "Look up at the crowns, then aim at a trunk and press E to inspect it. "
        + "The guide will take you through your first marks. Press Esc for help or to go back.";
    private const string IntroTitle = "Explore the Stand (Look Only)";
    private const string IntroBody = "Walk the plantation at eye level and notice how dark and crowded it is. "
        + "Look at the trunks. Most are straight. A few fork or have heavy side branches. This walk is for looking. "
        + "Later in Stage 1 you'll come back to Rack 1 with a spray can and mark trees yourself. "
        + "Press Esc and choose Continue to Woodland Map when you're ready.";
    private const string ThinnedBody = "The Work Plan has been carried out. Walk with W, A, S and D. "
        + "At a stump, look up. Is there more room around the Crop Tree’s crown? Look for white triangles on the Habitat Trees. "
        + "Press E to inspect a tree or Esc to go back.";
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
        bool first = bridge?.WelcomeFirstWalk == true;
        UiKit.Add(panel, first ? FirstTitle : WalkTheStand.IntroWalk ? IntroTitle : RackTitle, "title", "walk-welcome-title");
        UiKit.Add(panel, first ? FirstBody : bridge?.AfterThinning == true ? ThinnedBody :
            WalkTheStand.IntroWalk ? IntroBody : RackBody, "body", "walk-welcome-body");
        bool start = false;
        // The button takes no keyboard focus. The keys are read below, so one press counts once.
        var button = UiKit.Button(first ? "" : "Start Walking", () => start = true, true, "btn-primary", "walk-welcome-start");
        if (first) RackWalkHud.Prompt(button, "[Enter] Start walking");
        panel.Add(button);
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
