namespace SitkaP1.Core.Calibration.Tests;

/// <summary>
/// Minimal dependency-free test runner with the same assertion surface as <c>tests/Core.Tests/Runner.cs</c>, so the
/// Calibration checks read the same as when they lived in SitkaP1.Core.Tests. Ends with one fixed-format summary line.
/// </summary>
internal static class T
{
    private static readonly List<(string Name, Action Body)> Tests = new();

    public static void Add(string name, Action body) => Tests.Add((name, body));

    public static void Refuses(string code, Action a)
    {
        try { a(); }
        catch (P1Refusal e)
        {
            if (e.Code == code) return;
            throw new Exception($"expected refusal {code}, got {e.Code}: {e.Message}");
        }
        throw new Exception($"expected refusal {code}, but the call succeeded");
    }

    public static void True(bool ok, string what) { if (!ok) throw new Exception("assertion failed: " + what); }

    public static void Eq<TV>(TV expected, TV actual, string what)
    {
        if (!EqualityComparer<TV>.Default.Equals(expected, actual)) throw new Exception($"{what}: expected {expected}, got {actual}");
    }

    /// <summary>
    /// Runs every registered check, or only those whose name contains <paramref name="filter"/> (so independent groups can run
    /// in parallel processes). The summary line counts the checks that ran.
    /// </summary>
    public static int RunAll(string? filter = null)
    {
        int failed = 0;
        var selected = filter is null ? Tests : Tests.Where(t => t.Name.Contains(filter, StringComparison.Ordinal)).ToList();
        if (selected.Count == 0) throw new Exception("no check matches the filter '" + filter + "'");
        foreach (var (name, body) in selected)
        {
            try { body(); Console.WriteLine("PASS " + name); }
            catch (Exception e) { failed++; Console.WriteLine("FAIL " + name + " — " + e.Message); }
        }
        Console.WriteLine($"{selected.Count - failed}/{selected.Count} passed, {failed} failed");
        Console.WriteLine($"CALIBRATION-SUMMARY checks={selected.Count} passed={selected.Count - failed} failed={failed}" + (filter is null ? "" : " filter=\"" + filter + "\""));
        return failed == 0 ? 0 : 1;
    }
}
