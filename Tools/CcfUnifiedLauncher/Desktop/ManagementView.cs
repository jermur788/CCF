using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using System.IO;

namespace Launcher;

internal sealed class ManagementView : WebView2
{
    private static bool loaderConfigured;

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
            ZoomFactor = Math.Clamp(Math.Min(ActualWidth / 1280, ActualHeight / 720), 0.25, 1);
        };
    }

    public async Task OpenAsync(SessionAddress address, Preferences preferences, Action back,
        Action<RackWalk> launch, Action failed, Action storageWarning)
    {
        await EnsureCoreWebView2Async();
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
                    case PageMessage.Home:
                        back();
                        break;
                    case PageMessage.Walk:
                        launch(rack!);
                        break;
                    case PageMessage.Preferences:
                        if (!preferences.Store(address, source, json)) storageWarning();
                        break;
                }
            });
        };

        // The back shortcut works even when Tab is inside a page dialog. Leave F6,
        // access keys and every other page shortcut to the simulator.
        await web.AddScriptToExecuteOnDocumentCreatedAsync(preferences.Bootstrap(address) + """
            window.addEventListener('keydown', event => {
              if (event.altKey && event.key === 'Home') {
                event.preventDefault();
                window.chrome.webview.postMessage('home');
              }
            }, true);
            """);
        web.ProcessFailed += (_, e) =>
        {
            if (e.ProcessFailedKind is CoreWebView2ProcessFailedKind.BrowserProcessExited or
                CoreWebView2ProcessFailedKind.RenderProcessExited) Dispatcher.InvokeAsync(failed);
        };
        web.NavigationCompleted += (_, e) =>
        {
            if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
                Dispatcher.InvokeAsync(failed);
        };
        web.Navigate(address.Page);
    }
}
