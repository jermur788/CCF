using Microsoft.Web.WebView2.Core;
using System.ComponentModel;
using System.IO;
using System.Windows;

namespace Launcher;

public partial class Home : Window
{
    private readonly string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CCFSimulator");
    private readonly Children children;
    private ManagementView? view;
    private SessionAddress? session;
    private bool starting, closing, finished;
    private WindowState restoreState = WindowState.Maximized;

    public Home()
    {
        InitializeComponent();
        children = new Children(AppContext.BaseDirectory, data, WindowsLifetime.Interrupt);
        Loaded += (_, _) => ManageButton.Focus();
        StateChanged += (_, _) =>
        {
            if (WindowState != WindowState.Minimized) restoreState = WindowState;
        };
        Closing += ConfirmClose;
    }

    private void UpdateChoices()
    {
        WalkButton.IsEnabled = !children.Playing;
        RestartButton.IsEnabled = ManageButton.IsEnabled = !starting;
    }

    private async void Walk(object sender, RoutedEventArgs e) => await LaunchWalkAsync(null);

    private async Task LaunchWalkAsync(RackWalk? rack)
    {
        if (closing) return;
        var origin = session;
        const string opened = "The 3D woodland opens in its own window. Use Alt+Tab to switch windows.";
        try
        {
            var walk = children.WalkAsync(rack, () =>
            {
                if (closing) return;
                UpdateChoices();
                if (rack != null) ReturnToMap(origin);
                else if (MenuView.IsVisible) Activate();
            });
            UpdateChoices();
            if (rack == null && children.Playing) Status.Text = opened;
            var result = await walk;
            if (closing) return;
            if (rack == null && Status.Text == opened) Status.Text = "";

            string? notice = result switch
            {
                WalkResult.Busy => "A 3D walk is already open. Use Alt+Tab to return to it, or close it before starting another walk.",
                WalkResult.Missing => "To walk the stand, put the full 3D woodland build in the UnityPlayer folder next to CCFSimulator.exe.",
                WalkResult.StartFailed => "The 3D woodland couldn’t open. Check that the full 3D woodland build is in the UnityPlayer folder next to CCFSimulator.exe.",
                WalkResult.UnexpectedExit when rack != null => "The 3D woodland closed unexpectedly. Check the map before continuing.",
                WalkResult.UnexpectedExit => "The 3D woodland closed unexpectedly. Changes since your last save may be lost.",
                _ => null
            };
            if (notice == null) return;
            if (rack != null && (origin != session || view == null)) return;
            if (rack == null && result != WalkResult.UnexpectedExit) Status.Text = notice;
            else MessageBox.Show(this, notice, Title);
        }
        finally { UpdateChoices(); }
    }

    private void ReturnToMap(SessionAddress? origin)
    {
        if (WindowState == WindowState.Minimized) WindowState = restoreState;
        Activate();
        // Leave recovery or a replacement session alone if the original map failed.
        var browser = view;
        if (origin != session || browser == null) return;
        Management.Visibility = Visibility.Visible;
        MenuView.Visibility = Visibility.Collapsed;
        // Give the native WebView time to become visible after returning from the choices.
        Dispatcher.InvokeAsync(() =>
        {
            if (!closing && browser == view && Management.IsVisible) browser.Focus();
        }, System.Windows.Threading.DispatcherPriority.Input);
    }

    private async void Manage(object sender, RoutedEventArgs e)
    {
        if (starting || closing) return;
        if (!File.Exists(children.ServerFile))
        {
            Status.Text = "The map files are missing. Please unpack the whole simulator folder.";
            return;
        }
        bool newSession = session == null;
        starting = true;
        UpdateChoices();
        RestartButton.Visibility = Visibility.Collapsed;
        Status.Text = "Opening the woodland map…";
        try
        {
            if (session == null)
            {
                WindowsLifetime.LetChildrenHearInterrupt();
                var result = await children.StartServerAsync();
                if (closing) return;
                if (result.Address == null)
                {
                    Status.Text = result.Error;
                    return;
                }
                session = result.Address;
                WatchServer();
                if (session == null) return;
            }

            Status.Text = "";
            Management.Visibility = Visibility.Visible;
            MenuView.Visibility = Visibility.Collapsed;
            BackButton.Focus();
            if (view == null)
            {
                var browser = new ManagementView(data);
                view = browser;
                Host.Children.Add(browser);
                var address = session;
                await browser.OpenAsync(address, new Preferences(data), ShowChoices,
                    rack =>
                    {
                        if (browser == view && address == session) _ = LaunchWalkAsync(rack);
                    },
                    () => BrowserFailed(browser), () => Status.Text = "The simulator couldn’t save your tutorial progress and settings.");
            }
            if (Management.IsVisible) view?.Focus();
        }
        catch (WebView2RuntimeNotFoundException)
        {
            await StartFailed(newSession, "Install Microsoft Edge WebView2 Runtime to open the woodland map.");
        }
        catch (Exception)
        {
            await StartFailed(newSession, "The map couldn’t open. Check the game files and Microsoft Edge WebView2 Runtime.");
        }
        finally
        {
            starting = false;
            UpdateChoices();
            if (MenuView.IsVisible) ManageButton.Focus();
        }
    }

    private async Task StartFailed(bool newSession, string message)
    {
        if (closing || RestartButton.Visibility == Visibility.Visible) return;
        ShowChoices();
        RemoveBrowser();
        Status.Text = message;
        // An existing session can outlive a failed browser. Leave it available for retry.
        if (session != null && newSession)
        {
            session = null;
            await children.StopServerAsync();
        }
    }

    private void BrowserFailed(ManagementView browser)
    {
        if (closing || browser != view) return;
        ShowChoices();
        RemoveBrowser();
        Status.Text = "The map closed unexpectedly. Choose Manage the Woodland to reconnect. Some edits may be lost.";
    }

    private async void WatchServer()
    {
        if (!await children.WaitForServerExitAsync() || closing) return;
        session = null;
        ShowChoices();
        RemoveBrowser();
        Status.Text = "The map closed unexpectedly. Unsaved progress was lost. Reopen the map to load a saved game or start again.";
        RestartButton.Visibility = Visibility.Visible;
        RestartButton.Focus();
    }

    private void RemoveBrowser()
    {
        var old = view;
        view = null;
        Host.Children.Clear();
        old?.Dispose();
    }

    private void Back(object sender, RoutedEventArgs e) => ShowChoices();

    private void ShowChoices()
    {
        Management.Visibility = Visibility.Collapsed;
        MenuView.Visibility = Visibility.Visible;
        ManageButton.Focus();
    }

    private async void ConfirmClose(object? sender, CancelEventArgs e)
    {
        if (finished) return;
        e.Cancel = true;
        if (closing) return;
        if (children.HasSession && MessageBox.Show(this,
            "Closing the simulator ends the walk and closes the map. You’ll lose any unsaved changes. Close anyway?",
            "Close The Continuous Cover Forester?", MessageBoxButton.YesNo, MessageBoxImage.Warning, MessageBoxResult.No) != MessageBoxResult.Yes)
            return;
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
}
