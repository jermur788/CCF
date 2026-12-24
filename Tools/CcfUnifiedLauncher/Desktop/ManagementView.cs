using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Microsoft.Win32;
using System.IO;

namespace Launcher;

internal sealed class ManagementView : WebView2
{
    private static bool loaderConfigured;
    private readonly TaskCompletionSource loaded = new(TaskCreationOptions.RunContinuationsAsynchronously);
    private readonly CancellationTokenSource removed = new();

    public ManagementView(string data)
    {
        if (!loaderConfigured)
        {
            CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(AppContext.BaseDirectory, "Browser"));
            loaderConfigured = true;
        }
        CreationProperties = new CoreWebView2CreationProperties
        {
            UserDataFolder = Path.Combine(data, "WebView"),
            IsInPrivateModeEnabled = true,
            AdditionalBrowserArguments = "--disable-background-networking --disable-component-update --no-proxy-server " +
                "--host-resolver-rules=\"MAP * ~NOTFOUND, EXCLUDE 127.0.0.1\""
        };
        AllowExternalDrop = false;
        SizeChanged += (_, _) =>
        {
            // Reserve the page's minimum 1280 by 720 CSS viewport, including on scaled screens.
            // Nine spare pixels of height stop the tutorial's second card overflowing by one.
            // WebView2 also enlarges the page by Windows' text size, which leaves it a smaller viewport.
            double room = Math.Min(ActualWidth / 1296, ActualHeight / 729) / WindowsTextSize();
            ZoomFactor = Math.Clamp(room, 0.25, 1);
        };
    }

    // Settings > Accessibility > Text size, from 1 to 2.25.
    private static double WindowsTextSize()
    {
        object? percent = Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Accessibility", "TextScaleFactor", 100);
        return percent is int value ? Math.Clamp(value / 100.0, 1, 2.25) : 1;
    }

    // Returns once the page has loaded. Throws if it can't load, or if this view is removed first.
    public async Task OpenAsync(SessionAddress address, Preferences preferences,
        Action<RackWalk> launch, Action failed, Action storageWarning, Action quit)
    {
        var limit = TimeSpan.FromSeconds(90);
        Task navigating = NavigateAsync(address, preferences, launch, failed, storageWarning, quit);
        await await Task.WhenAny(navigating, loaded.Task).WaitAsync(limit);
        await loaded.Task.WaitAsync(limit);
    }

    protected override void Dispose(bool disposing)
    {
        removed.Cancel();
        loaded.TrySetCanceled();
        base.Dispose(disposing);
    }

    private async Task NavigateAsync(SessionAddress address, Preferences preferences,
        Action<RackWalk> launch, Action failed, Action storageWarning, Action quit)
    {
        await BrowserStart.CreateAsync(() => EnsureCoreWebView2Async(), TimeSpan.FromSeconds(10), removed.Token);
        var web = CoreWebView2;
        var settings = web.Settings;
        settings.AreDevToolsEnabled = false;
        settings.AreDefaultContextMenusEnabled = false;
        settings.AreBrowserAcceleratorKeysEnabled = false;
        settings.IsZoomControlEnabled = false;
        settings.IsPinchZoomEnabled = false;
        settings.IsSwipeNavigationEnabled = false;
        settings.IsStatusBarEnabled = false;
        settings.IsBuiltInErrorPageEnabled = false;
        settings.IsPasswordAutosaveEnabled = false;
        settings.IsGeneralAutofillEnabled = false;
        settings.AreHostObjectsAllowed = false;
        // Ctrl + mouse wheel and Ctrl + plus / minus never zoom the page: only SizeChanged below sets ZoomFactor.
        // Only one local page can load. Never offer its private address to SmartScreen.
        settings.IsReputationCheckingRequired = false;

        web.NewWindowRequested += (_, e) => e.Handled = true;
        web.DownloadStarting += (_, e) => e.Cancel = true;
        web.LaunchingExternalUriScheme += (_, e) => e.Cancel = true;
        web.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
        web.FrameNavigationStarting += (_, e) => e.Cancel = true;
        // A reload would also restore the settings saved when this view opened, over newer ones.
        web.NavigationStarting += (_, e) =>
            e.Cancel = !address.IsPage(e.Uri) || e.NavigationKind == CoreWebView2NavigationKind.Reload;
        web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
        web.WebResourceRequested += (_, e) =>
        {
            // Embedded images are data URLs, with no network request or origin of their own.
            if (e.ResourceContext == CoreWebView2WebResourceContext.Image &&
                e.Request.Uri.StartsWith("data:image/", StringComparison.Ordinal)) return;
            if (!address.AllowsResource(e.Request.Uri))
                e.Response = web.Environment.CreateWebResourceResponse(null, 403, "Blocked", "");
        };
        web.WebMessageReceived += (_, e) =>
        {
            string source = e.Source;
            string json = e.WebMessageAsJson;
            Dispatcher.InvokeAsync(() =>
            {
                switch (RackWalk.Parse(address, source, json, out var rack))
                {
                    case PageMessage.Walk:
                        launch(rack!);
                        break;
                    case PageMessage.Preferences:
                        if (!preferences.Store(address, source, json)) storageWarning();
                        break;
                    case PageMessage.Quit:
                        quit();
                        break;
                }
            });
        };

        await web.AddScriptToExecuteOnDocumentCreatedAsync(preferences.Bootstrap(address));
        web.ProcessFailed += (_, e) =>
        {
            if (e.ProcessFailedKind is CoreWebView2ProcessFailedKind.BrowserProcessExited or
                CoreWebView2ProcessFailedKind.RenderProcessExited) Dispatcher.InvokeAsync(failed);
        };
        web.NavigationCompleted += (_, e) =>
        {
            if (e.IsSuccess) loaded.TrySetResult();
            else if (e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                Dispatcher.InvokeAsync(failed);
        };
        web.Navigate(address.Page);
    }
}
