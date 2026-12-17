using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// This part of the existing pause menu owns the walk's lifetime. Window close
// and Return to Management use the same path, including during startup.
public sealed partial class StandaloneSessionMenu
{
    RackSession bridge;
    RackStand rackStand;
    RackWalkHud rackHud;
    bool noticeShown;
    float quitStarted;
    bool windowClose;

    void ReturnToManagement()
    {
        bridge.BeginClose();
    }

    void StartBridge()
    {
        Application.runInBackground = true;
        bridge = new RackSession();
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
        rackHud = new RackWalkHud(document.rootVisualElement, aiming: !bridge.ObserveOnly);
        ShowRackHud(true);
    }

    void ShowRackHud(bool active)
    {
        var root = document.rootVisualElement;
        root.style.display = DisplayStyle.Flex;
        root.style.backgroundColor = active ? new StyleColor(Color.clear) : new StyleColor(StyleKeyword.Null);
        root.Q<ScrollView>(className: "session-scroll").style.display = active ? DisplayStyle.None : DisplayStyle.Flex;
        rackHud?.Show(active);
    }

    bool BridgeUpdate()
    {
        if (bridge.Ready && !bridge.Closing && !startupScreen && !IsOpen && rackHud != null)
            rackStand.UpdateHud(rackHud);
        if (!bridge.Closing && !bridge.Finished && bridge.Problem == null) return false;

        player.enabled = false;
        UnityEngine.Cursor.lockState = CursorLockMode.None;
        UnityEngine.Cursor.visible = true;
        // A launcher window close has a four-second deadline. Keep notices
        // open for menu returns, but bound the wait for an external close.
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
        else if (Keyboard.current?.escapeKey.wasPressedThisFrame == true) Application.Quit(0);
        return true;
    }

    void BridgeNotice(string message)
    {
        noticeShown = true;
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

    void RackControls() => ShowControls(new[] {
        WalkControls[0], WalkControls[1], WalkControls[2],
        new[] { "X", "Mark the tree for felling. X again removes the mark" },
        new[] { "C", "Mark it as a Crop Tree to keep. C again removes the mark" },
        new[] { "H", "Mark it as a Habitat Tree. H again removes the mark" },
        new[] { "Backspace", "Remove any mark. Management records your changes on return" },
        new[] { "Esc", "Pause or return to Management" }
    }, PauseCard);
}
