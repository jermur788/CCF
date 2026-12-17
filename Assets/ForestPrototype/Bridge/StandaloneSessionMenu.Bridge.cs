using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.UIElements;

// This part of the existing pause menu owns the walk's lifetime. Window close
// and Return to Management use the same path, including during startup.
public sealed partial class StandaloneSessionMenu
{
    RackSession bridge;
    RackStand rackStand;
    Label rackInfo;
    VisualElement rackHud;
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
        Application.wantsToQuit += RequestReturn;
        _ = bridge.Walk(snapshot =>
        {
            rackStand = new RackStand(bridge, deferredStand.GetComponent<ForestTreeSpawner>());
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
        rackHud = new VisualElement { pickingMode = PickingMode.Ignore };
        var root = document.rootVisualElement;
        root.Add(rackHud);
        rackHud.style.position = Position.Absolute;
        rackHud.style.left = rackHud.style.top = rackHud.style.right = rackHud.style.bottom = 0;
        rackHud.style.alignItems = Align.Center;
        rackHud.style.justifyContent = Justify.Center;
        var dot = new VisualElement();
        dot.style.width = dot.style.height = 5;
        dot.style.backgroundColor = Color.white;
        if (!bridge.ObserveOnly) rackHud.Add(dot);
        rackInfo = UiKit.Add(rackHud, "", "panel", "body");
        rackInfo.enableRichText = false;
        rackInfo.style.position = Position.Absolute;
        rackInfo.style.bottom = 20;
        rackInfo.style.unityTextAlign = TextAnchor.MiddleCenter;
        ShowRackHud(true);
    }

    void ShowRackHud(bool active)
    {
        var root = document.rootVisualElement;
        root.style.display = DisplayStyle.Flex;
        root.style.backgroundColor = active ? new StyleColor(Color.clear) : new StyleColor(StyleKeyword.Null);
        root.Q<ScrollView>(className: "session-scroll").style.display = active ? DisplayStyle.None : DisplayStyle.Flex;
        if (rackHud != null) rackHud.style.display = active ? DisplayStyle.Flex : DisplayStyle.None;
    }

    bool BridgeUpdate()
    {
        if (bridge.Ready && !bridge.Closing && !startupScreen && !IsOpen && rackInfo != null)
            rackInfo.text = rackStand.UpdateHud();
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
        new[] { "C / H", "Stage Crop Tree / Habitat Tree" },
        new[] { "X", "Stage Pending Fell. Management decides what happens." },
        new[] { "Backspace", "Clear the mark" },
        new[] { "Esc", "Pause or return to Management" }
    }, PauseCard);
}
