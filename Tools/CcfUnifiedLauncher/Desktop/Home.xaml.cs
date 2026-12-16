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

    public Home()
    {
        InitializeComponent();
        children = new Children(AppContext.BaseDirectory, data, WindowsLifetime.Interrupt);
        Loaded += (_, _) => WalkButton.Focus();
        Closing += ConfirmClose;
    }

    private void UpdateChoices()
    {
        WalkButton.IsEnabled = !children.Playing;
        RestartButton.IsEnabled = ManageButton.IsEnabled = !starting && !children.ManagementLocked;
    }

    private async void Walk(object sender, RoutedEventArgs e) => await LaunchWalkAsync(null);

    // The opening screen only starts independent walks. A future rack caller supplies its URL here.
    private async Task LaunchWalkAsync(Uri? bridge)
    {
        if (children.Playing || closing || (bridge != null && starting)) return;
        if (!File.Exists(children.PlayerFile))
        {
            Status.Text = "The 3D woodland is missing. Please unpack the full 3D build into the UnityPlayer folder.";
            return;
        }
        try
        {
            var walk = children.WalkAsync(bridge);
            if (children.ManagementLocked) ShowChoices();
            UpdateChoices();
            Status.Text = "The 3D woodland opens in its own window. Use Alt+Tab to switch windows.";
            int code = await walk;
            if (closing) return;
            if (code != 0)
                MessageBox.Show(this, "The 3D woodland closed unexpectedly. Changes since your last save may be lost.", Title);
            if (Status.Text.StartsWith("The 3D woodland opens", StringComparison.Ordinal)) Status.Text = "";
            if (MenuView.IsVisible) Activate();
        }
        catch (Exception)
        {
            Status.Text = "The 3D woodland couldn’t open. Please check that the full 3D build is in the UnityPlayer folder.";
        }
        finally { UpdateChoices(); }
    }

    private async void Manage(object sender, RoutedEventArgs e)
    {
        if (starting || closing || children.ManagementLocked) return;
        if (!File.Exists(children.ServerFile))
        {
            Status.Text = "The woodland management files are missing. Please unpack the complete simulator.";
            return;
        }
        bool newSession = session == null;
        starting = true;
        UpdateChoices();
        RestartButton.Visibility = Visibility.Collapsed;
        Status.Text = "Opening woodland management…";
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
                await browser.OpenAsync(session, new Preferences(data), ShowChoices,
                    () => BrowserFailed(browser), () => Status.Text = "Tutorial progress and settings couldn’t be kept for next time.");
            }
            if (Management.IsVisible) view?.Focus();
        }
        catch (WebView2RuntimeNotFoundException)
        {
            await StartFailed(newSession, "Microsoft Edge WebView2 Runtime is missing. Install it to use management. The 3D walk is still available.");
        }
        catch (Exception)
        {
            await StartFailed(newSession, "Management couldn’t open. Please check the game files and Microsoft Edge WebView2 Runtime.");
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
        Status.Text = "The map closed unexpectedly. Choose management again to reconnect. Unfinished edits may be lost.";
    }

    private async void WatchServer()
    {
        if (!await children.WaitForServerExitAsync() || closing) return;
        session = null;
        ShowChoices();
        RemoveBrowser();
        Status.Text = "Woodland management stopped unexpectedly. Unsaved progress is gone. Restart to open a saved game or start again.";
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
            "Closing the simulator ends both the walk and woodland management. Any unsaved changes will be lost. Close anyway?",
            "Close CCF Simulator?", MessageBoxButton.YesNo, MessageBoxImage.Warning, MessageBoxResult.No) != MessageBoxResult.Yes)
            return;
        closing = true;
        Title = "Closing CCF Simulator…";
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
