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
    bool freePointer;
    bool noticeShown;
    float quitStarted;
    bool windowClose;
    // Set on the frame Esc closed an inspection, so the same press does not also pause.
    int escapeHandledFrame = -1;
    bool EscapeHandled => escapeHandledFrame == Time.frameCount;

    const string OpeningNote = "Finish the opening marks first.";
    bool ReturnLocked => rackStand?.ReturnLocked == true;

    void ReturnToManagement()
    {
        if (ReturnLocked) return;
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
        var overhead = new RackOverhead();
        StartCoroutine(overhead.Begin());
        Application.wantsToQuit += RequestReturn;
        _ = bridge.Walk(snapshot =>
        {
            rackStand = new RackStand(bridge, deferredStand.GetComponent<ForestTreeSpawner>(), preload) { Overhead = overhead };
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
        rackHud = new RackWalkHud(document.rootVisualElement, rackStand.Overhead);
        rackHud.Command += command =>
        {
            if (IsOpen || bridge.Closing || !Application.isFocused) return;
            if (command == RackCommand.CycleHud) display.CycleHud();
            else if (command == RackCommand.CycleLens) rackStand.CycleLens(display);
            else if (command == RackCommand.ReadPlan) bridge.ReadPlan();
            else if (command == RackCommand.ClearWaypoint) display.Waypoint.Clear();
            else if (command == RackCommand.DismissTabletHelp) display.DismissTabletHelp();
            else if (command == RackCommand.ToggleSize) display.ToggleSize();
            else if (command == RackCommand.ToggleGuide) RackKeys.TogglePanel(display, rackStand.Teaching);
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
            EndTabletLook(false);
            rackStand?.SuspendInput();
            rackStand?.EndPreview();
        }
        if (active && rackHud != null && freePointer) player.enabled = false;
        rackHud?.Show(active);
    }

    bool released;

    void OnApplicationFocus(bool focused)
    {
        if (bridge == null || rackHud == null || IsOpen || startupScreen || bridge.Closing) return;
        EndTabletLook(false);
        // A window switch can swallow the release half of a click or a drag.
        rackStand.SuspendInput();
        if (!focused)
        {
            player.enabled = false;
            UnityEngine.Cursor.lockState = CursorLockMode.None;
            UnityEngine.Cursor.visible = true;
        }
    }

    void UpdateRackPointer()
    {
        bool wasRaised = display.Raised;
        var keys = Keyboard.current;
        bool focused = Application.isFocused;
        if (focused && keys != null)
        {
            if (keys.escapeKey.wasPressedThisFrame)
            {
                if (display.Raised) rackStand.Lower(display);
                else if (!rackStand.Escape(display)) return;
                escapeHandledFrame = Time.frameCount;
            }
            else if (RackKeys.MapKey(keys.tabKey.wasPressedThisFrame, keys.altKey.isPressed))
            {
                rackStand.TabletKey(display, TabletPage.Map);
                released = false;
            }
            else if (keys.eKey.wasPressedThisFrame && rackStand.TabletKey(display, TabletPage.Tree))
                released = false;
            else if (!display.Raised && keys.vKey.wasPressedThisFrame) released = !released;

            if (keys.deleteKey.wasPressedThisFrame) display.Waypoint.Clear();
            if (display.TabletHelp && keys.enterKey.wasPressedThisFrame) display.DismissTabletHelp();
            if (keys.rKey.wasPressedThisFrame) display.CycleHud();
            if (keys.nKey.wasPressedThisFrame) RackPreferences.Toggle(RackPreferences.MiniKey);
            if (keys.bKey.wasPressedThisFrame) display.ToggleSize();
            if (keys.oKey.wasPressedThisFrame) display.ToggleObjectives();
            if (keys.mKey.wasPressedThisFrame) RackKeys.TogglePanel(display, rackStand.Teaching);
            if (keys.fKey.wasPressedThisFrame) rackStand.CycleLens(display);
            var mouse = Mouse.current;
            if (released && mouse?.leftButton.wasPressedThisFrame == true &&
                !rackHud.ContainsPointer(mouse.position.ReadValue())) released = false;
        }
        TabletPointer(wasRaised && focused && display.Raised && !display.Expanded);
        freePointer = RackKeys.FreePointer(display, focused, released);
        if (player.enabled == freePointer)
        {
            rackStand.SuspendInput();
            player.enabled = !freePointer;
        }
        if (freePointer)
        {
            UnityEngine.Cursor.lockState = display.Looking ? CursorLockMode.Locked : CursorLockMode.None;
            UnityEngine.Cursor.visible = !display.Looking;
            if (focused && keys != null && RackKeys.TabletWalks(display)) WalkWithTablet(keys);
        }
        rackStand.UpdateHud(rackHud, freePointer, display);
    }

    MapGesture worldPress;
    Vector2 beforeLook;
    int lookStarted;

    void EndTabletLook(bool restore)
    {
        worldPress.Cancel();
        if (!display.Looking) return;
        display.Looking = false;
        UnityEngine.Cursor.lockState = CursorLockMode.None;
        UnityEngine.Cursor.visible = true;
        if (restore) Mouse.current?.WarpCursorPosition(beforeLook);
    }

    void TabletPointer(bool held)
    {
        var mouse = Mouse.current;
        if (!held || mouse == null)
        {
            EndTabletLook(Application.isFocused && display.Raised);
            return;
        }

        // Ownership follows the press, even if a drag crosses the bezel.
        var point = mouse.position.ReadValue();
        if (!worldPress.Held)
        {
            bool right = mouse.rightButton.wasPressedThisFrame;
            if ((!right && !mouse.leftButton.wasPressedThisFrame) || rackHud.ContainsPointer(point)) return;
            beforeLook = point;
            worldPress.Press(point, right);
        }
        var button = worldPress.Right ? mouse.rightButton : mouse.leftButton;
        if (display.Looking)
        {
            // Locking can produce a synthetic jump to the centre on the following frame.
            if (Time.frameCount > lookStarted + 1) TurnWithTablet(mouse.delta.ReadValue());
            if (!button.isPressed) EndTabletLook(true);
            return;
        }

        // A short drag can finish on the frame that first crosses the threshold.
        var movement = worldPress.Hold(point);
        if (worldPress.Dragging)
        {
            TurnWithTablet(movement);
            display.Looking = true;
            lookStarted = Time.frameCount;
            if (!button.isPressed) EndTabletLook(true);
        }
        else if (!button.isPressed)
        {
            bool inspect = !worldPress.Right && button.wasReleasedThisFrame;
            if (worldPress.Release() && inspect) rackStand.OpenTree(display, rackStand.TrunkUnder(beforeLook));
        }
    }

    void TurnWithTablet(Vector2 movement)
    {
        Vector2 look = player.RackLook(movement);
        player.RestoreLook(player.transform.rotation * Quaternion.Euler(0, look.x, 0), player.LookPitch - look.y);
    }

    // ForestPlayer captures on every click, and gates movement on capture.
    // Keep its look disabled and use the same capsule and collision rules.
    void WalkWithTablet(Keyboard keys)
    {
        float x = keys.dKey.ReadValue() - keys.aKey.ReadValue();
        float z = keys.wKey.ReadValue() - keys.sKey.ReadValue();
        float speed = keys.leftShiftKey.isPressed || keys.rightShiftKey.isPressed ? 7f : 4f;
        var pace = player.transform.rotation * Vector3.ClampMagnitude(new Vector3(x, 0, z), 1) * speed;
        player.Travel(pace, false, Time.deltaTime);
    }

    bool BridgeUpdate(bool focused)
    {
        // Wait for the registered visit before accepting the shortcut. Window close is independent.
        if (bridge.Ready && !bridge.Finished && !bridge.Closing && focused &&
            Keyboard.current?.f10Key.wasPressedThisFrame == true) ReturnToManagement();
        if (IsOpen && pauseReturn?.panel != null && pauseReturn.enabledSelf == ReturnLocked)
            PauseCard();
        if (bridge.Ready && !bridge.Closing && !startupScreen && !IsOpen && rackHud != null)
            UpdateRackPointer();
        if (!bridge.Closing && !bridge.Finished && bridge.Problem == null) return false;

        player.enabled = false;
        UnityEngine.Cursor.lockState = CursorLockMode.None;
        UnityEngine.Cursor.visible = true;
        rackStand?.EndPreview();
        rackStand?.ClosePlanting();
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

    void RackSettings()
    {
        card.Clear();
        var column = StartupColumn();
        StartupLabel(column, "Settings", 34, true, 18);
        var sensitivity = new SliderInt(RackPreferences.Slowest, RackPreferences.Fastest)
        {
            name = "mouse-sensitivity", value = RackPreferences.Sensitivity
        };
        string Caption(int percent) => $"Mouse Sensitivity   {percent}%";
        var caption = StartupLabel(column, Caption(sensitivity.value), 21, true, 0);
        column.Add(sensitivity);
        sensitivity.RegisterValueChangedCallback(change =>
        {
            RackPreferences.Sensitivity = change.newValue;
            caption.text = Caption(change.newValue);
        });
        StartupButton(column, "Reset sensitivity to 100%", () => sensitivity.value = RackPreferences.Standard, false);

        StartupLabel(column, "Show the Crop Lens after spraying a Crop Tree.", 18, false, 8);
        void Change(string key)
        {
            RackPreferences.Toggle(key);
            RackSettings();
        }
        var auto = StartupButton(column, "Auto-show competitors   " + (RackPreferences.AutoShow ? "On" : "Off"),
            () => Change(RackPreferences.AutoKey), false);
        StartupButton(column, "Short planting   " + (RackPreferences.ShortPlanting ? "On" : "Off"),
            () => Change(RackPreferences.ShortKey), false);
        StartupButton(column, "Corner minimap   " + (RackPreferences.Minimap ? "On" : "Off"),
            () => Change(RackPreferences.MiniKey), false);
        StartupButton(column, "Back", PauseCard, true);
        FocusWhenReady(auto);
    }

    void RackControls()
    {
        var rows = new System.Collections.Generic.List<string[]> {
            WalkControls[0], WalkControls[1],
            new[] { "Tab / E", "Tab opens or lowers the tablet. E inspects a trunk within 4 m or closes Tree Info." },
            new[] { "Tablet", "Left-drag outside to look. Click a trunk to inspect. Drag the map to pan. Scroll to zoom." },
            new[] { "N", "Toggle the corner minimap. Click Expand or Collapse to resize the tablet. Delete clears a waypoint." },
            new[] { "V / R", "Free or lock the cursor on foot / cycle the HUD." },
            new[] { "M", "Open or close Why does this matter? on a guided walk." }
        };
        rows.Add(new[] { "Crop Tree", bridge.Year > 0 && bridge.CanMark
            ? "Stow the can and click a blue trunk for rival rings. For Habitat, choose white (H). Left-click within 4 m."
            : "Left-click a blue trunk to see rival rings even with Crop Lens off. This click never sprays." });
        rows.Add(new[] { "F", bridge.FirstWalk
            ? "Cycle lenses, including on the tablet. In Crop Lens, aim at a blue mark to compare rivals. Amber rings show suggestions."
            : "Cycle Crop Lens, Habitat Lens and Off. Amber rings suggest Crop Trees. Green dots suggest Habitat Trees." });
        if (bridge.CanMark)
        {
            if (bridge.CanPlant)
            {
                rows.Add(new[] { "P", "Equip or stow spade. Scroll for species. Left-click to plant. Right-click a ring to lift out." });
                rows.Add(new[] { "T", "Add browse shelter while planting. It protects the sapling from deer for 8 years." });
                if (bridge.SpotClearSupported)
                    rows.Add(new[] { "Y", "Clear undergrowth on about 1 m² around each new sapling." });
            }
            rows.Add(new[] { "C / H / X", "Equip Crop (blue), Habitat (white) or Fell (orange). Scroll to change cans. Press the same key to stow." });
            rows.Add(new[] { "Left-click", "Spray the selected colour on a trunk within 4 m, with the tablet lowered." });
            rows.Add(new[] { "Q", "Outline the crowns marked to fell on the ground. Press Q again to hide the outlines." });
            rows.Add(new[] { "Right-click", "Clear the aimed mark. Backspace or U undoes the last confirmed change." });
            rows.Add(new[] { "Draft", "Confirmed marks go to the Stand Map. Habitat marks are session-only and disappear on reload." });
        }
        rows.Add(new[] { "Esc", ReturnLocked ? OpeningNote : bridge.CanPlant
            ? "Close the tablet, stow the planting tool, then pause and choose Return to Stand Map."
            : "Close the tablet, then pause and choose Return to Stand Map." });
        ShowControls(rows, PauseCard);
    }
}
