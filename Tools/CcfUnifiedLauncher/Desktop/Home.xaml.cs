using Microsoft.Web.WebView2.Core;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;

namespace Launcher;

public partial class Home : Window
{
    private readonly string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CCFSimulator");
    private readonly Children children;
    private ManagementView? view;
    private SessionAddress? session;
    private bool starting, closing, finished;
    private bool fullscreen = true, changingMode, f11Down, storageWarned;
    // The page's Quit button has already asked about unsaved work, so closing skips the desktop's own question once.
    private bool pageAskedToQuit;
    private WindowState restoreState = WindowState.Maximized;
    private WindowState windowedState = WindowState.Normal;

    public Home()
    {
        InitializeComponent();
        children = new Children(AppContext.BaseDirectory, data, WindowsLifetime.Interrupt);
        // WPF has now centred the window F11 returns to, on the monitor with the mouse. Fill that monitor.
        SourceInitialized += (_, _) => WindowState = WindowState.Maximized;
        // Wait for the first frame, so the opening message shows while the map starts.
        ContentRendered += OnFirstFrame;
        StateChanged += (_, _) => WindowStateChanged();
        PreviewKeyDown += ToggleOnF11;
        PreviewKeyUp += (_, e) => { if (e.Key == Key.F11) f11Down = false; };
        Deactivated += (_, _) => f11Down = false;
        Closing += ConfirmClose;
    }

    private async void OnFirstFrame(object? sender, EventArgs e)
    {
        // Showing the window after a walk can render content again. Startup runs once.
        ContentRendered -= OnFirstFrame;
        await OpenMapAsync();
    }

    private void ToggleOnF11(object sender, KeyEventArgs e)
    {
        if (e.Key != Key.F11) return;
        e.Handled = true;
        // Holding the key repeats it, and repeats from the page aren't marked. Wait for its release.
        if (f11Down) return;
        f11Down = true;
        // The browser waits for this handler to return. Resize it afterwards.
        Dispatcher.InvokeAsync(() =>
        {
            if (!closing && WindowState != WindowState.Minimized) SetFullscreen(!fullscreen);
        });
    }

    private void SetFullscreen(bool on)
    {
        changingMode = true;
        if (on) windowedState = WindowState;
        // Windows only covers the taskbar if the borders go before the window is maximised.
        WindowState = WindowState.Normal;
        WindowStyle = on ? WindowStyle.None : WindowStyle.SingleBorderWindow;
        ResizeMode = on ? ResizeMode.CanMinimize : ResizeMode.CanResize;
        WindowState = on ? WindowState.Maximized : windowedState;
        restoreState = WindowState;
        fullscreen = on;
        changingMode = false;
    }

    private void WindowStateChanged()
    {
        if (changingMode || WindowState == WindowState.Minimized) return;
        restoreState = WindowState;
        // Windows shortcuts such as Win+Down can restore a fullscreen window. Give it its borders back.
        if (fullscreen && WindowState == WindowState.Normal) Dispatcher.InvokeAsync(() =>
        {
            if (!fullscreen || WindowState != WindowState.Normal) return;
            windowedState = WindowState.Normal;
            SetFullscreen(false);
        });
    }

    private async Task LaunchWalkAsync(RackWalk rack)
    {
        if (closing) return;
        var origin = session;
        // Only the walk that starts calls back, so a refused request can't replace its window mode.
        bool wasFullscreen = fullscreen;
        var wasState = restoreState;
        var result = await children.WalkAsync(rack, () =>
        {
            if (!closing) ReturnToMap(origin, wasFullscreen, wasState);
        }, beforeStart: Hide);
        if (closing) return;

        string? notice = result switch
        {
            WalkResult.Missing => "To walk the stand, put the full 3D woodland build in the UnityPlayer folder next to CCFSimulator.exe.",
            WalkResult.StartFailed => "The 3D woodland couldn’t open. Check that the full 3D woodland build is in the UnityPlayer folder next to CCFSimulator.exe.",
            WalkResult.UnexpectedExit => "The 3D woodland closed unexpectedly. Check the map before continuing.",
            _ => null
        };
        if (notice == null || origin != session || view == null) return;
        MessageBox.Show(this, notice, Title);
        FocusContent();
    }

    private void ReturnToMap(SessionAddress? origin, bool wasFullscreen, WindowState wasState)
    {
        Show();
        Activate();
        // Find any open message box first. It must keep the keyboard, or Enter and Escape do nothing.
        nint front = GetLastActivePopup(new WindowInteropHelper(this).Handle);
        if (WindowState == WindowState.Minimized) WindowState = restoreState;
        // Leave an unchanged window alone, so it doesn't flicker.
        if (fullscreen != wasFullscreen || WindowState != wasState)
        {
            if (!wasFullscreen) windowedState = wasState;
            SetFullscreen(wasFullscreen);
        }
        SetForegroundWindow(front);
        // Leave recovery or a replacement session alone if the original map failed.
        var browser = view;
        if (origin != session || browser == null) return;
        // Give the native WebView time to become visible after the window returns.
        Dispatcher.InvokeAsync(() =>
        {
            if (!closing && browser == view && Host.IsVisible) browser.Focus();
        }, System.Windows.Threading.DispatcherPriority.Input);
    }

    private async void Reopen(object sender, RoutedEventArgs e) => await OpenMapAsync();

    private async Task OpenMapAsync()
    {
        if (starting || closing || view != null || children.Playing) return;
        if (!File.Exists(children.ServerFile))
        {
            ShowFailure("The map files are missing. Please unpack the whole simulator folder, then try again.");
            return;
        }
        bool newSession = session == null;
        starting = true;
        RestartButton.Visibility = Visibility.Hidden;
        Status.Text = "Opening the woodland map…";
        ManagementView? browser = null;
        try
        {
            if (session == null)
            {
                WindowsLifetime.LetChildrenHearInterrupt();
                var result = await children.StartServerAsync();
                if (closing) return;
                if (result.Address == null)
                {
                    ShowFailure(result.Error ?? "The map couldn’t open. Please try again.");
                    return;
                }
                session = result.Address;
                WatchServer();
                if (session == null) return;
            }

            browser = new ManagementView(data);
            view = browser;
            Host.Children.Add(browser);
            var address = session;
            await browser.OpenAsync(address, new Preferences(data),
                rack =>
                {
                    if (browser == view && address == session) _ = LaunchWalkAsync(rack);
                },
                () => BrowserFailed(browser), WarnAboutStorage,
                () =>
                {
                    if (browser == view && address == session) QuitFromPage();
                });
            if (closing || browser != view) return;
            Host.Visibility = Visibility.Visible;
            StatusView.Visibility = Visibility.Collapsed;
            browser.Focus();
        }
        catch (WebView2RuntimeNotFoundException)
        {
            await StartFailed(browser, newSession, "Install Microsoft Edge WebView2 Runtime to open the woodland map, then try again.");
        }
        catch (Exception)
        {
            await StartFailed(browser, newSession, "The map couldn’t open. Check the game files and Microsoft Edge WebView2 Runtime.");
        }
        finally { starting = false; }
    }

    private async Task StartFailed(ManagementView? browser, bool newSession, string message)
    {
        // The browser or server handlers may have removed this view and explained why already.
        if (closing || browser != view) return;
        RemoveBrowser();
        // An existing session can outlive a failed browser. Leave it available for retry.
        if (session != null && newSession)
        {
            session = null;
            try { await children.StopServerAsync(); }
            catch (Exception) { /* Job teardown ends it with the simulator. */ }
            if (closing) return;
        }
        ShowFailure(message);
    }

    private void BrowserFailed(ManagementView browser)
    {
        if (closing || browser != view) return;
        RemoveBrowser();
        ShowFailure("The map closed unexpectedly. Reopen the map to reconnect. Some edits may be lost.");
    }

    private async void WatchServer()
    {
        if (!await children.WaitForServerExitAsync() || closing) return;
        session = null;
        RemoveBrowser();
        ShowFailure("The map closed unexpectedly. Unsaved progress was lost. Reopen the map to load a saved game or start again.");
    }

    private void RemoveBrowser()
    {
        var old = view;
        view = null;
        Host.Children.Clear();
        old?.Dispose();
    }

    private void ShowFailure(string message)
    {
        starting = false;
        Host.Visibility = Visibility.Hidden;
        StatusView.Visibility = Visibility.Visible;
        Status.Text = message;
        RestartButton.Visibility = Visibility.Visible;
        RestartButton.Focus();
    }

    // The map can fail behind a message box, which keeps the keyboard until it closes.
    private void FocusContent()
    {
        if (closing) return;
        if (RestartButton.IsVisible) RestartButton.Focus();
        else if (Host.IsVisible) view?.Focus();
    }

    private void WarnAboutStorage()
    {
        // The page stores settings often. Say this once, not on every change.
        if (storageWarned || closing) return;
        storageWarned = true;
        MessageBox.Show(this, "The simulator couldn’t save your tutorial progress and settings.", Title);
        FocusContent();
    }

    // Quit on the Starting Menu or in Settings. A 3D walk that is still open gets the desktop's usual question first.
    private void QuitFromPage()
    {
        if (closing) return;
        pageAskedToQuit = !children.Playing;
        Close();
    }

    private async void ConfirmClose(object? sender, CancelEventArgs e)
    {
        if (finished) return;
        e.Cancel = true;
        if (closing) return;
        bool alreadyAsked = pageAskedToQuit;
        pageAskedToQuit = false;
        if (children.HasSession && !alreadyAsked && MessageBox.Show(this,
            "Closing the simulator ends the walk and closes the map. You’ll lose any unsaved changes. Close anyway?",
            "Close The Continuous Cover Forester?", MessageBoxButton.YesNo, MessageBoxImage.Warning, MessageBoxResult.No) != MessageBoxResult.Yes)
        {
            FocusContent();
            return;
        }
        closing = true;
        Title = "Closing The Continuous Cover Forester…";
        IsEnabled = false;
        // Return from WPF's Closing callback before requesting the final close.
        await Task.Yield();
        try
        {
            try { RemoveBrowser(); }
            finally { await children.CloseAsync(); }
        }
        catch (Exception) { /* Job teardown is the final backstop. */ }
        finished = true;
        Close();
    }

    [DllImport("user32")] private static extern nint GetLastActivePopup(nint window);
    [DllImport("user32")] private static extern bool SetForegroundWindow(nint window);
}
