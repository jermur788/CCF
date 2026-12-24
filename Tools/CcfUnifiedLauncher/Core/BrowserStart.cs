using System.Diagnostics;
using System.Runtime.InteropServices;

namespace Launcher;

public static class BrowserStart
{
    // "The requested resource is in use." A browser that has just closed keeps its data folder locked until Windows
    // has finished ending it, usually within a few seconds. Opening the simulator again in that time gets this error.
    public const int FolderInUse = unchecked((int)0x800700AA);

    // Tries again only for that error, and only until the limit. Every other failure goes straight to the caller.
    // Each try runs on the caller's thread, because the window owns the browser. Removing the view cancels the wait.
    public static async Task CreateAsync(Func<Task> create, TimeSpan limit, CancellationToken removed)
    {
        var waited = Stopwatch.StartNew();
        for (int pause = 100; ; pause = Math.Min(pause * 2, 1000))
        {
            removed.ThrowIfCancellationRequested();
            try
            {
                await create();
                return;
            }
            catch (COMException error) when (error.HResult == FolderInUse && waited.Elapsed < limit) { }
            await Task.Delay(pause, removed);
        }
    }
}
