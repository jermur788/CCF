using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// This part of the existing pause menu owns the walk's lifetime. Window close
// and Return to Management use the same path, including during startup.
public sealed partial class StandaloneSessionMenu
{
    RackSession bridge;
    RackStand rackStand;
    IRackHudView rackHud;
    bool freePointer;
    bool noticeShown;
    float quitStarted;
    bool windowClose;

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
        rackHud.Command += rackStand.Command;
        ShowRackHud(true);
    }

    void ShowRackHud(bool active)
    {
        var root = document.rootVisualElement;
        root.style.display = DisplayStyle.Flex;
        root.style.backgroundColor = active ? new StyleColor(Color.clear) : new StyleColor(StyleKeyword.Null);
        root.Q<ScrollView>(className: "session-scroll").style.display = active ? DisplayStyle.None : DisplayStyle.Flex;
        if (!active) rackStand?.SuspendInput();
        if (active && rackHud != null && freePointer) player.enabled = false;
        rackHud?.Show(active);
    }

    void UpdateRackPointer()
    {
        var keyboard = Keyboard.current;
        var mouse = Mouse.current;
        if (keyboard?.escapeKey.wasPressedThisFrame == true) return;
        // Disabling the walker uses its normal cursor release and recapture
        // hooks, including the two frames of warp protection on re-enable.
        if (!Application.isFocused) freePointer = true;
        else if (keyboard?.tabKey.wasPressedThisFrame == true) freePointer = !freePointer;
        else if (freePointer && mouse?.leftButton.wasPressedThisFrame == true &&
            !rackHud.ContainsPointer(mouse.position.ReadValue())) freePointer = false;
        if (player.enabled == freePointer)
        {
            rackStand.SuspendInput();
            player.enabled = !freePointer;
        }
        rackStand.UpdateHud(rackHud, freePointer);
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
        // Leave time for native shutdown within the launcher deadline.
        if (windowClose && Time.realtimeSinceStartup - quitStarted > 1.45f)
        {
            Application.wantsToQuit -= RequestReturn;
            bridge.Dispose();
            Application.Quit(0);
            return true;
        }
        if (!bridge.Finished) return true;
        if (bridge.Problem == null) Application.Quit(0);
        else if (!noticeShown) BridgeNotice(bridge.Problem);
        else if (Keyboard.current?.escapeKey.wasPressedThisFrame == true ||
            Keyboard.current?.f10Key.wasPressedThisFrame == true ||
            Time.realtimeSinceStartup - quitStarted > 3.5f) Application.Quit(0);
        return true;
    }

    void BridgeNotice(string message)
    {
        noticeShown = true;
        quitStarted = Time.realtimeSinceStartup;
        StopAllCoroutines();
        opening?.RemoveFromHierarchy();
        RemoveWelcome();
        ShowRackHud(false);
        card.Clear();
        Text("Return to Management", 30);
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
            WalkControls[0], WalkControls[1], WalkControls[2],
            new[] { "Tab", "Free the cursor for buttons or return to looking. A click in the woodland also returns." }
        };
        if (bridge.CanMark)
        {
            rows.Add(new[] { "C / H / X", "Crop (blue), Habitat (white), Fell (orange). Aim to mark now. Repeat to clear." });
            rows.Add(new[] { "Left-click", "Spray the selected colour. Press its key away from a tree to put it away." });
            rows.Add(new[] { "Right-click", "Clear the aimed mark. Backspace or U also clears." });
            rows.Add(new[] { "Draft", "Confirmed marks go to Management. Habitat marks are session-only and disappear on reload." });
        }
        rows.Add(new[] { "Esc / F10", "Pause with Esc. F10 returns directly to Management." });
        ShowControls(rows, PauseCard);
    }
}
