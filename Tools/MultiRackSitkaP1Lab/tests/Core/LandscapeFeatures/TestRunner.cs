using System.Globalization;

namespace SitkaP1.Core.LandscapeFeatures.Tests;

internal static class TestRunner
{
    private sealed record TestCase(string Suite, string Name, Action Body);

    private static readonly List<TestCase> Cases = new();

    public static void Add(string suite, string name, Action body) =>
        Cases.Add(new TestCase(suite, name, body));

    public static void True(bool condition, string message)
    {
        if (!condition)
        {
            throw new InvalidOperationException("Assertion failed: " + message);
        }
    }

    public static void Eq<T>(T expected, T actual, string message)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
        {
            throw new InvalidOperationException($"Assertion failed ({message}): expected '{expected}', got '{actual}'.");
        }
    }

    public static void SeqEq(IEnumerable<string> expected, IEnumerable<string> actual, string message)
    {
        string e = string.Join(",", expected);
        string a = string.Join(",", actual);
        if (!string.Equals(e, a, StringComparison.Ordinal))
        {
            throw new InvalidOperationException($"Assertion failed ({message}): expected [{e}], got [{a}].");
        }
    }

    /// <summary>Passes only when <paramref name="action"/> throws exactly <typeparamref name="TException"/> (not a subclass).</summary>
    public static void Throws<TException>(Action action, string message) where TException : Exception
    {
        try
        {
            action();
        }
        catch (Exception ex)
        {
            if (ex.GetType() != typeof(TException))
            {
                throw new InvalidOperationException($"Assertion failed ({message}): expected {typeof(TException).Name}, got {ex.GetType().Name}.");
            }
            return;
        }
        throw new InvalidOperationException($"Assertion failed ({message}): expected {typeof(TException).Name}, nothing was thrown.");
    }

    public static void ApproxEq(double expected, double actual, double tolerance, string message)
    {
        if (!double.IsFinite(actual) || Math.Abs(expected - actual) > tolerance)
        {
            throw new InvalidOperationException(
                string.Create(
                    CultureInfo.InvariantCulture,
                    $"Assertion failed ({message}): expected {expected:R} +/- {tolerance:R}, got {actual:R}."));
        }
    }

    /// <summary>
    /// Runs every registered check in registration order. Prints one PASS/FAIL line per check, per-suite counts,
    /// a TOTAL line and finally one fixed-format summary line. Returns 0 only when every check passed.
    /// </summary>
    public static int RunAll(Func<string> fingerprint)
    {
        int totalPassed = 0;
        int totalFailed = 0;
        var suiteCounts = new SortedDictionary<string, (int Passed, int Failed)>(StringComparer.Ordinal);

        foreach (TestCase tc in Cases)
        {
            suiteCounts.TryGetValue(tc.Suite, out var counts);
            try
            {
                tc.Body();
                totalPassed++;
                counts.Passed++;
                Console.WriteLine($"PASS [{tc.Suite}] {tc.Name}");
            }
            catch (Exception ex)
            {
                totalFailed++;
                counts.Failed++;
                Console.WriteLine($"FAIL [{tc.Suite}] {tc.Name}: {ex.GetType().Name}: {ex.Message}");
            }
            suiteCounts[tc.Suite] = counts;
        }

        string print;
        try
        {
            print = fingerprint();
        }
        catch (Exception ex)
        {
            totalFailed++;
            print = "error";
            Console.WriteLine($"FAIL [fingerprint] {ex.GetType().Name}: {ex.Message}");
        }

        Console.WriteLine("---");
        foreach (var kv in suiteCounts)
        {
            Console.WriteLine(string.Create(
                CultureInfo.InvariantCulture,
                $"SUITE {kv.Key}: {kv.Value.Passed}/{kv.Value.Passed + kv.Value.Failed} passed, {kv.Value.Failed} failed"));
        }
        Console.WriteLine(string.Create(
            CultureInfo.InvariantCulture,
            $"TOTAL: {totalPassed}/{totalPassed + totalFailed} passed, {totalFailed} failed"));
        Console.WriteLine(string.Create(
            CultureInfo.InvariantCulture,
            $"LANDSCAPE-SUMMARY checks={totalPassed + totalFailed} passed={totalPassed} failed={totalFailed} suites={suiteCounts.Count} digest={print}"));

        return totalFailed == 0 ? 0 : 1;
    }
}
