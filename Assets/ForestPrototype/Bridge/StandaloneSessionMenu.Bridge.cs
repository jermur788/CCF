using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// This part of the existing pause menu owns the walk's lifetime. Window close
// and Return to Woodland Map use the same path, including during startup.
public sealed partial class StandaloneSessionMenu
{
    RackSession bridge;
    RackStand rackStand;
    IRackHudView rackHud;
    readonly RackDisplay display = new();
    Quaternion walkYaw;
    float walkPitch;
    CharacterController tabletWalker;
    bool freePointer;
    bool noticeShown;
    float quitStarted;
    bool windowClose;
    // Set on the frame Esc closed an inspection, so the same press does not also pause.
    int escapeHandledFrame = -1;
    bool EscapeHandled => escapeHandledFrame == Time.frameCount;

    void ReturnToManagement()
    {
        playerWasEnabled = false;
        player.enabled = false;
        UnityEngine.Cursor.lockState = CursorLockMode.None;
        UnityEngine.Cursor.visible = true;
        bridge.BeginClose();
    }

    void StartBridge()
    {
        Application.runInBackground = true;
        bridge = new RackSession();
        bridge.Diagnostic += message => Debug.Log(message);
        // Load the scenery while Management answers the first requests.
        var preload = RequestWoodland();
        Application.wantsToQuit += RequestReturn;
        _ = bridge.Walk(snapshot =>
        {
            rackStand = new RackStand(bridge, deferredStand.GetComponent<ForestTreeSpawner>(), preload);
            return rackStand.PlantRack(player, snapshot);
        }, Progress);
    }

    bool RequestReturn()
    {
        if (bridge.Finished) return true;
        windowClose = true;
        quitStarted = Time.realtimeSinceStartup;
        bridge.BeginClose(fromWindow: true);
        return false;
    }

    void RackHud()
    {
        rackHud = new RackWalkHud(document.rootVisualElement);
        tabletWalker = player.GetComponent<CharacterController>();
        rackHud.Command += command =>
        {
            if (IsOpen || bridge.Closing || !Application.isFocused) return;
            if (command == RackCommand.CycleHud) display.CycleHud();
            else if (command == RackCommand.CycleHold) display.CycleHold();
            else if (command == RackCommand.ToggleSize) display.ToggleSize();
            else if (command == RackCommand.ToggleGuide) display.Collapsed = !display.Collapsed;
            else if (command is RackCommand.TabletPickInSection or RackCommand.TabletPickElsewhere)
                rackStand.TabletPicked(command == RackCommand.TabletPickInSection, display);
            else if (!display.Raised) rackStand.Command(command);
        };
        ShowRackHud(true);
    }

    void ShowRackHud(bool active)
    {
        var root = document.rootVisualElement;
        root.style.display = DisplayStyle.Flex;
        root.style.backgroundColor = active ? new StyleColor(Color.clear) : new StyleColor(StyleKeyword.Null);
        root.Q<ScrollView>(className: "session-scroll").style.display = active ? DisplayStyle.None : DisplayStyle.Flex;
        if (!active)
        {
            rackStand?.SuspendInput();
            rackStand?.EndPreview();
        }
        if (active && rackHud != null && freePointer) player.enabled = false;
        rackHud?.Show(active);
    }

    void UpdateRackPointer()
    {
        var keyboard = Keyboard.current;
        var mouse = Mouse.current;
        if (keyboard?.escapeKey.wasPressedThisFrame == true)
        {
            // An open inspection closes first. Otherwise Esc pauses at once; the guide panel never takes it.
            if (Application.isFocused && rackStand.Escape(display)) escapeHandledFrame = Time.frameCount;
            return;
        }
        // Disabling the walker uses its normal cursor release and recapture
        // hooks, including the two frames of warp protection on re-enable.
        if (Application.isFocused && keyboard != null)
        {
            if (keyboard.rKey.wasPressedThisFrame) display.CycleHud();
            if (keyboard.gKey.wasPressedThisFrame) display.CycleHold();
            if (keyboard.bKey.wasPressedThisFrame) display.ToggleSize();
            if (keyboard.mKey.wasPressedThisFrame) RackKeys.TogglePanel(display, rackStand.Teaching);
            // Not under the tablet. The pause menu, the opening screen and the closing notice never get this far.
            if (keyboard.lKey.wasPressedThisFrame && !display.Raised) rackStand.CycleLens(display);
            if (keyboard.tKey.wasPressedThisFrame)
            {
                display.Toggle();
                rackStand.SuspendInput();
                if (display.Raised)
                {
                    walkYaw = player.transform.rotation;
                    walkPitch = player.LookPitch;
                }
                else player.RestoreLook(walkYaw, walkPitch);
                freePointer = display.Raised;
            }
        }
        if (display.Raised && Application.isFocused && keyboard?.tabKey.wasPressedThisFrame == true)
            RackKeys.ToggleTabletWalk(display);
        if (!Application.isFocused || display.Raised) freePointer = true;
        else if (keyboard?.tabKey.wasPressedThisFrame == true) freePointer = !freePointer;
        else if (freePointer && mouse?.leftButton.wasPressedThisFrame == true &&
            !rackHud.ContainsPointer(mouse.position.ReadValue())) freePointer = false;
        if (player.enabled == freePointer)
        {
            rackStand.SuspendInput();
            player.enabled = !freePointer;
        }
        // The walker stays disabled while the tablet is up. Tab locks the cursor for walking with
        // WASD, or frees it so the map can be zoomed, dragged and panned with WASD or the arrows.
        if (display.Raised)
        {
            bool walk = RackKeys.TabletWalks(display) && Application.isFocused;
            UnityEngine.Cursor.lockState = walk ? CursorLockMode.Locked : CursorLockMode.None;
            UnityEngine.Cursor.visible = !walk;
            if (walk && keyboard != null) WalkWithTablet(keyboard);
        }
        rackStand.UpdateHud(rackHud, freePointer, display);
    }

    // ForestPlayer captures on every click, and gates movement on capture.
    // Keep its look disabled and use the same capsule and collision rules.
    void WalkWithTablet(Keyboard keys)
    {
        float x = keys.dKey.ReadValue() - keys.aKey.ReadValue();
        float z = keys.wKey.ReadValue() - keys.sKey.ReadValue();
        float speed = keys.leftShiftKey.isPressed || keys.rightShiftKey.isPressed ? 7f : 4f;
        var pace = walkYaw * Vector3.ClampMagnitude(new Vector3(x, 0, z), 1) * speed;
        if (player.Hilly) player.Travel(pace, false, Time.deltaTime);
        else tabletWalker.SimpleMove(pace);
    }

    bool BridgeUpdate()
    {
        if (!bridge.Finished && !bridge.Closing && Application.isFocused &&
            Keyboard.current?.f10Key.wasPressedThisFrame == true) ReturnToManagement();
        if (bridge.Ready && !bridge.Closing && !startupScreen && !IsOpen && rackHud != null)
            UpdateRackPointer();
        if (!bridge.Closing && !bridge.Finished && bridge.Problem == null) return false;

        player.enabled = false;
        UnityEngine.Cursor.lockState = CursorLockMode.None;
        UnityEngine.Cursor.visible = true;
        rackStand?.EndPreview();
        // Leave time for native shutdown within the launcher deadline.
        if (windowClose && Time.realtimeSinceStartup - quitStarted > 1.45f)
        {
            Application.wantsToQuit -= RequestReturn;
            bridge.Dispose();
            Application.Quit(0);
            return true;
        }
        if (!bridge.Finished) return true;
        if (bridge.Superseded || bridge.Problem == null) Application.Quit(0);
        else if (!noticeShown) BridgeNotice(bridge.Problem);
        else if (Keyboard.current?.escapeKey.wasPressedThisFrame == true ||
            Keyboard.current?.f10Key.wasPressedThisFrame == true ||
            Time.realtimeSinceStartup - quitStarted > NoticeTime(bridge.Problem, windowClose)) Application.Quit(0);
        return true;
    }

    // How long a closing message stays before the walk quits by itself. It is the last thing the
    // player reads here, so it has time to be read; a window already being closed must not linger.
    internal static float NoticeTime(string message, bool windowClose) =>
        windowClose ? 3.5f : Mathf.Max(3.5f, RackNotices.ShowTime(message));

    void BridgeNotice(string message)
    {
        noticeShown = true;
        quitStarted = Time.realtimeSinceStartup;
        StopAllCoroutines();
        opening?.RemoveFromHierarchy();
        RemoveWelcome();
        ShowRackHud(false);
        card.Clear();
        Text(RackCoach.ReturnLabel, 30);
        UiKit.Add(card, message, "body", "session-copy").enableRichText = false;
        FocusWhenReady(ActionButton("Exit", () =>
        {
            Application.wantsToQuit -= RequestReturn;
            Application.Quit();
        }, "btn-primary"));
        Debug.Log("CCF_BRIDGE_NOTICE");
    }

    void RackControls()
    {
        var rows = new System.Collections.Generic.List<string[]> {
            WalkControls[0], WalkControls[1],
            new[] { "E", "Inspect the aimed tree. Aim at another and press E to switch. On the same tree or empty ground, E closes the card." },
            new[] { "T", "Raise or lower the read-only tablet. Lower it to look and mark." },
            new[] { "Tablet map", "Wheel zooms, drag or WASD/arrows pan, point at a tree for its details. Tab locks the cursor so WASD walks." },
            new[] { "G / B / R", "Change hold / resize the raised tablet / cycle Field Frame, Minimal Sight or Hidden." },
            new[] { "Tab", "On foot: free the cursor for buttons or return to looking. A click in the woodland also returns." },
            new[] { "M", "Fold the guide panel to a slim pill, or open it again. A new step opens it. The cursor stays where it is." }
        };
        rows.Add(new[] { "Left on Crop Tree", "On a Crop Tree's trunk: list its ranked competitors and number them. It never sprays. Click again or Esc to close." });
        if (bridge.CanMark)
        {
            rows.Add(new[] { "C / H / X", "Equip Crop (blue), Habitat (white) or Fell (orange). Press the same key to stow." });
            rows.Add(new[] { "Left-click", "Spray the selected colour on a trunk within 4 m, also with the Tree Inspector open." });
            rows.Add(new[] { "L", "Lens: ring the Woodland Map's Crop Candidates, then its Habitat Candidates, then none. Marks and competitors stay." });
            rows.Add(new[] { "Q", "Preview the canopy gap above orange Fell marks. Q restores the trees. This shows no future growth or light levels." });
            rows.Add(new[] { "Right-click", "Clear the aimed mark; a Crop Tree too, before giving it another. Backspace or U undoes the last confirmed change." });
            rows.Add(new[] { "Draft", "Confirmed marks go to the Woodland Map. Habitat marks are session-only and disappear on reload." });
        }
        rows.Add(new[] { "Esc / F10", "Esc closes an open inspection or competitor list, otherwise pauses. F10 returns directly to the Woodland Map." });
        ShowControls(rows, PauseCard);
    }
}
