using Launcher;
using System.Globalization;

// A Linux host starts this right after the 3D player:  ccf-browser-focus --player-pid <pid>
// It remembers the browser window showing the map, waits until the player closes (normally or by crashing),
// then brings that window back once. It never opens a URL or a tab. It prints one result name and always
// exits with 0 after a valid request, so a focus problem can never disturb the walk or its save.
if (args.Length != 2 || args[0] != "--player-pid" ||
    !int.TryParse(args[1], NumberStyles.None, CultureInfo.InvariantCulture, out int pid) || pid <= 0)
{
    Console.Error.WriteLine("Usage: ccf-browser-focus --player-pid <pid>");
    return 2;
}

if (!OperatingSystem.IsLinux())
{
    Console.WriteLine("browser focus: " + FocusResult.NotLinux);
    return 0;
}

// The start time tells this player apart from a later process that reuses its number.
string? started = StartTime(pid);
if (started == null)
{
    Console.WriteLine("browser focus: PlayerNotRunning");
    return 0;
}

var result = await BrowserFocus.ForThisProcess().WatchAsync(() => StartTime(pid) == started, pid);
Console.WriteLine("browser focus: " + result);
return 0;

// Null once the process has gone or is only waiting for its parent to collect its exit code.
static string? StartTime(int pid)
{
    try
    {
        string stat = File.ReadAllText($"/proc/{pid}/stat");
        string[] fields = stat[(stat.LastIndexOf(')') + 2)..].Split(' ');
        return fields[0] is "Z" or "X" ? null : fields[19];
    }
    catch (IOException) { return null; }
    catch (UnauthorizedAccessException) { return null; }
    catch (ArgumentOutOfRangeException) { return null; }
    catch (IndexOutOfRangeException) { return null; }
}
