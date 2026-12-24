using Launcher;
using System.Runtime.InteropServices;

// The desktop passes WebView2's own creation call to the same method. These checks pass stand-ins for it.
internal static class BrowserChecks
{
    public static async Task Run(Action<bool, string> check)
    {
        var plenty = TimeSpan.FromSeconds(30);
        var busy = new COMException("in use", BrowserStart.FolderInUse);

        int tries = 0;
        var error = await Failure(() => ++tries < 3 ? Task.FromException(busy) : Task.CompletedTask, plenty);
        check(error == null && tries == 3, "browser opens once the last one lets go of its folder");

        tries = 0;
        error = await Failure(() => { tries++; return Task.FromException(busy); }, TimeSpan.FromMilliseconds(250));
        check(error == busy && tries is > 1 and < 10, "a folder that stays in use is still reported");

        // 0x8007139F: a browser with other settings is running on the folder. 0x80070002: a file is missing.
        foreach (Exception permanent in new Exception[] { new COMException("other settings", unchecked((int)0x8007139F)),
                     new COMException("missing file", unchecked((int)0x80070002)), new FileNotFoundException("no runtime"),
                     new InvalidOperationException() })
        {
            tries = 0;
            error = await Failure(() => { tries++; return Task.FromException(permanent); }, plenty);
            check(error == permanent && tries == 1, $"no second try after {permanent.GetType().Name} 0x{permanent.HResult:X8}");
        }

        tries = 0;
        error = await Failure(() => ++tries == 1 ? Task.FromException(busy) : Task.FromException(denied), plenty);
        check(error == denied && tries == 2, "a different error while waiting is reported at once");

        using var closing = new CancellationTokenSource();
        tries = 0;
        var waiting = Failure(() => { tries++; return Task.FromException(busy); }, plenty, closing.Token);
        closing.Cancel();
        error = await waiting.WaitAsync(TimeSpan.FromSeconds(5));
        check(error is OperationCanceledException && tries == 1, "closing the window ends the wait without another browser");

        tries = 0;
        error = await Failure(() => { tries++; return Task.CompletedTask; }, plenty, closing.Token);
        check(error is OperationCanceledException && tries == 0, "a removed view never starts a browser");
    }

    private static readonly Exception denied = new COMException("no access", unchecked((int)0x80070005));

    private static async Task<Exception?> Failure(Func<Task> create, TimeSpan limit, CancellationToken removed = default)
    {
        try
        {
            await BrowserStart.CreateAsync(create, limit, removed);
            return null;
        }
        catch (Exception error) { return error; }
    }
}
