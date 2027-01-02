using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.SceneManagement;
using UnityEngine.UIElements;

// Standalone session controls only. Forest/save behaviour stays in existing APIs.
// The startup/title screen (StandaloneSessionMenu.Startup.cs) is a second card on this same menu, so it
// shares the pause, input-isolation and restore logic below instead of duplicating it.
public sealed partial class StandaloneSessionMenu : MonoBehaviour
{
    [Serializable] public sealed class Identity { public string buildId; public string gitSha; }
    public static bool IsOpen { get; private set; }
    private UIDocument document;
    private PanelSettings settings;
    private VisualElement card;
    private ForestPlayer player;
    private ForestSaveController saves;
    private ScenarioOneUiRoot forestUi;
    private bool playerWasEnabled, savesWereEnabled, uiWasEnabled;
    private float previousTimeScale;
    private Identity identity;
    private string sessionNote;
    public Identity BuildIdentity => identity;
    static string VersionLabel => ShortVersion(Application.version);
    internal static string ShortVersion(string version) =>
        Version.TryParse(version, out var number) ? $"v{number.Major}.{number.Minor}" : "";

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void Bootstrap()
    {
#if UNITY_EDITOR
        // Normal Editor Play follows the Player startup flow. Disposable verification must explicitly
        // request direct scene entry; this bypass is compiled out of Players.
        if (Environment.GetEnvironmentVariable("CCF_TEST_DIRECT_ENTRY") == "1") return;
#endif
        var host = new GameObject("Standalone session menu");
        DontDestroyOnLoad(host);
        host.AddComponent<StandaloneSessionMenu>().ShowStartupScreen();
    }

    private IEnumerator Start()
    {
        var text = Resources.Load<TextAsset>("CCFBuildIdentity");
        identity = text != null ? JsonUtility.FromJson<Identity>(text.text) : new Identity { buildId = "UNSTAMPED DEVELOPMENT BUILD", gitSha = "unknown" };
        Debug.Log($"CCF_BUILD_ID {identity.buildId} git={identity.gitSha} Unity={Application.unityVersion}");
        Debug.Log($"CCF_DIAGNOSTICS os={SystemInfo.operatingSystem} cpu={SystemInfo.processorType} ramMB={SystemInfo.systemMemorySize} gpu={SystemInfo.graphicsDeviceName} graphics={SystemInfo.graphicsDeviceVersion} resolution={Screen.width}x{Screen.height}");
        settings = ScriptableObject.CreateInstance<PanelSettings>();
        settings.themeStyleSheet = Resources.Load<ThemeStyleSheet>("ScenarioOneUiTheme");
        settings.sortingOrder = 100;
        settings.scaleMode = PanelScaleMode.ScaleWithScreenSize;
        settings.referenceResolution = new Vector2Int(1600, 900);
        document = gameObject.AddComponent<UIDocument>();
        document.panelSettings = settings;
        var root = document.rootVisualElement;
        root.styleSheets.Add(Resources.Load<StyleSheet>("ScenarioOneUi"));
        root.AddToClassList("root");
        UiKit.EnsureReadableFont(root);
        root.AddToClassList("session-backdrop");
        var scroll = new ScrollView(ScrollViewMode.Vertical);
        scroll.AddToClassList("session-scroll");
        card = UiKit.Box("session-card", "panel");
        scroll.Add(card);
        root.Add(scroll);
        if (WalkTheStand.Active && startupScreen)
        {
            BuildOpeningScreen(root);
            yield return StartCoroutine(PlayOpeningScreen());
            yield break;
        }
        yield return null; yield return null;
        if (startupScreen) yield return StartCoroutine(OpenStartupWhenReady());
        else Open();
    }
    private void Update()
    {
        if (bridge != null && BridgeUpdate(Application.isFocused)) return;
        // The startup screen is left only through its own buttons, never by F10. In walk-the-stand mode Esc does the same as F10;
        // the older screens use Esc to step back, so there it stays theirs.
        Keyboard keyboard = Keyboard.current;
        if (!startupScreen && keyboard != null && (bridge == null && keyboard.f10Key.wasPressedThisFrame
            || (WalkTheStand.Active && keyboard.escapeKey.wasPressedThisFrame && !EscapeHandled)))
        {
            if (IsOpen) Close(); else Open();
        }
        if (document != null) UiKit.SetCompact(document.rootVisualElement);
        if (IsOpen) { UnityEngine.Cursor.lockState = CursorLockMode.None; UnityEngine.Cursor.visible = true; }
    }
    private static string SavePath => Path.Combine(Application.persistentDataPath, "forest-save.json");
    public void Open()
    {
        if (IsOpen || FindFirstObjectByType<ScenarioOneManager>()?.ReferencePreviewActive == true) return;
        player = FindFirstObjectByType<ForestPlayer>(); saves = FindFirstObjectByType<ForestSaveController>();
        forestUi = FindFirstObjectByType<ScenarioOneUiRoot>();
        if (player == null || (bridge == null && (saves == null || forestUi == null || forestUi.RootElement == null))) return;
        if (bridge != null) ShowRackHud(false);
        playerWasEnabled = player != null && player.enabled; savesWereEnabled = saves != null && saves.enabled;
        uiWasEnabled = forestUi != null && forestUi.enabled;
        previousTimeScale = Time.timeScale; Time.timeScale = 0;
        IsOpen = true;
        if (player != null) player.enabled = false;
        if (saves != null) saves.enabled = false;
        if (forestUi != null) { forestUi.enabled = false; forestUi.RootElement.style.display = DisplayStyle.None; }
        document.rootVisualElement.style.display = DisplayStyle.Flex;
        if (WalkTheStand.Active) { if (!startupScreen) PauseCard(); }
        else if (startupScreen) StartupCard();
        else MainCard();
    }
    public void Close()
    {
        if (!IsOpen) return;
        IsOpen = false; startupScreen = false; sessionNote = null; Time.timeScale = previousTimeScale;
        if (document != null && document.rootVisualElement != null) document.rootVisualElement.style.display = DisplayStyle.None;
        if (saves != null) saves.enabled = savesWereEnabled;
        if (forestUi != null) { forestUi.RootElement.style.display = DisplayStyle.Flex; forestUi.enabled = uiWasEnabled; }
        if (player != null) player.enabled = playerWasEnabled;
        if (rackHud != null && document && document.rootVisualElement != null) ShowRackHud(true);
    }
    private void Text(string text, int size = 20)
    {
        UiKit.Add(card, text, size >= 30 ? "title" : "body", "session-copy");
    }
    private Button ActionButton(string text, System.Action action, string kind = null)
    {
        var button = UiKit.Button(text, action, true, "session-action");
        // Session actions are keyboard navigable while all forest input is paused.
        button.focusable = true;
        if (kind != null) button.AddToClassList(kind);
        card.Add(button);
        return button;
    }
    private void MainCard()
    {
        card.Clear(); card.RemoveFromClassList("startup-card"); Text("CCF · Scenario One", 30); Text(VersionLabel);
        if (!string.IsNullOrEmpty(sessionNote)) Text(sessionNote);
        Text("Manage a small plantation toward continuous-cover forest over many years: mark and plan work, approve it, advance a year, read the Annual Review, then walk back and reassess. Choose your own forestry decisions.");
        ActionButton("Start a fresh Scenario One test…", () => Confirm("Discard current unsaved progress and start a fresh forest? Your saved file is retained until you choose Save.", Restart));
        ActionButton("Continue current forest [F10]", Close, "btn-primary");
        if (File.Exists(SavePath)) ActionButton("Load your same-build save", () => { Close(); saves?.Load(); });
        ActionButton("Save current forest and return…", () => {
            if (File.Exists(SavePath)) Confirm("Replace your existing forest save with the current forest? Use saves only with this build.", SaveAndClose);
            else SaveAndClose();
        });
        ActionButton("Reset tutorial/help progress…", () => Confirm(
            "Reset tutorial and help progress on this device? First-use screens and lesson steps start again for the next player. Your forest and your saved game are not changed.", ResetTeachingProgress));
        Text("F1 Help · O Learning · M Map · Tab Work Plan · F5 Save · F9 Load · F10 this menu. Learning introductions remain remembered on this device.");
        ActionButton("Quit CCF…", () => Confirm("Quit without saving automatically? Use Save first if you want to keep current progress.", Quit));
    }
    // For a facilitator handing the build to the next participant. Only the local help and lesson preferences are cleared.
    public void ResetTeachingProgress()
    {
        if (forestUi != null) forestUi.ResetTeachingProgress();
        sessionNote = "Tutorial and help progress reset on this device. Your forest and your saved game were not changed.";
        MainCard();
    }
    private void Confirm(string prompt, System.Action action)
    {
        card.Clear(); Text(VersionLabel); Text(prompt);
        ActionButton("Confirm", action, "btn-primary"); ActionButton("Cancel", MainCard);
    }
    public void SaveAndClose() { Close(); saves?.Save(); }
    public void Restart()
    {
        Close(); SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
        Debug.Log("CCF_SESSION_FRESH_TEST existingSaveRetained=True");
    }
    public void Quit() { Debug.Log("CCF_SESSION_NORMAL_QUIT"); Application.Quit(0); }
    private void OnDestroy()
    {
        if (bridge != null) Application.wantsToQuit -= RequestReturn;
        if (IsOpen) Close();
        if (settings != null) Destroy(settings);
    }
}
