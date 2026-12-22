using System.Globalization;

namespace SitkaP1.Core.Terrain.Tests;

/// <summary>Minimal dependency-free test runner in the style of the other standalone Core module suites.</summary>
internal static class TestRunner
{
    private sealed record TestCase(string Suite, string Name, Action Body);

    private static readonly List<TestCase> Cases = new();

    public static void Add(string suite, string name, Action body) => Cases.Add(new TestCase(suite, name, body));

    public static void True(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException("Assertion failed: " + message);
    }

    public static void Eq<T>(T expected, T actual, string message)
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual))
            throw new InvalidOperationException($"Assertion failed ({message}): expected '{expected}', got '{actual}'.");
    }

    /// <summary>Bit-for-bit double equality (so -0.0 and +0.0 differ, and NaN equals only the same NaN).</summary>
    public static void BitEq(double expected, double actual, string message)
    {
        if (BitConverter.DoubleToInt64Bits(expected) != BitConverter.DoubleToInt64Bits(actual))
            throw new InvalidOperationException(string.Create(CultureInfo.InvariantCulture,
                $"Assertion failed ({message}): expected exactly {expected:R}, got {actual:R}."));
    }

    public static void ApproxEq(double expected, double actual, double tolerance, string message)
    {
        if (!double.IsFinite(actual) || Math.Abs(expected - actual) > tolerance)
            throw new InvalidOperationException(string.Create(CultureInfo.InvariantCulture,
                $"Assertion failed ({message}): expected {expected:R} +/- {tolerance:R}, got {actual:R}."));
    }

    /// <summary>Passes only when the action throws exactly <typeparamref name="TException"/> (not a subclass).</summary>
    public static void Throws<TException>(Action action, string message) where TException : Exception
    {
        try
        {
            action();
        }
        catch (Exception ex)
        {
            if (ex.GetType() != typeof(TException))
                throw new InvalidOperationException($"Assertion failed ({message}): expected {typeof(TException).Name}, got {ex.GetType().Name}: {ex.Message}");
            return;
        }
        throw new InvalidOperationException($"Assertion failed ({message}): expected {typeof(TException).Name}, nothing was thrown.");
    }

    /// <summary>Runs every registered check (or one suite). Returns 0 only when at least one check ran and none failed.</summary>
    public static int RunAll(string? onlySuite)
    {
        int passed = 0, failed = 0;
        var suites = new SortedDictionary<string, (int Passed, int Failed)>(StringComparer.Ordinal);
        var started = DateTime.UtcNow;
        foreach (var tc in Cases)
        {
            if (onlySuite is not null && tc.Suite != onlySuite) continue;
            suites.TryGetValue(tc.Suite, out var counts);
            try
            {
                tc.Body();
                passed++;
                counts.Passed++;
                Console.WriteLine($"PASS [{tc.Suite}] {tc.Name}");
            }
            catch (Exception ex)
            {
                failed++;
                counts.Failed++;
                Console.WriteLine($"FAIL [{tc.Suite}] {tc.Name}: {ex.GetType().Name}: {ex.Message}");
            }
            suites[tc.Suite] = counts;
        }

        Console.WriteLine("---");
        foreach (var kv in suites)
            Console.WriteLine(string.Create(CultureInfo.InvariantCulture,
                $"SUITE {kv.Key}: {kv.Value.Passed}/{kv.Value.Passed + kv.Value.Failed} passed, {kv.Value.Failed} failed"));
        double seconds = (DateTime.UtcNow - started).TotalSeconds;
        Console.WriteLine(string.Create(CultureInfo.InvariantCulture,
            $"TERRAIN-SUMMARY checks={passed + failed} passed={passed} failed={failed} suites={suites.Count} seconds={seconds:F1}"));

        if (passed + failed == 0)
        {
            Console.WriteLine("FAIL no checks ran");
            return 2;
        }
        return failed == 0 ? 0 : 1;
    }
}
