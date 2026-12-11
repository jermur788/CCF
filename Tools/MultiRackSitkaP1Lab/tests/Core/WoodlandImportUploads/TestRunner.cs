using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core.WoodlandImport.Uploads.Tests;

/// <summary>
/// Minimal console test runner. Prints per-suite and TOTAL pass counts and a deterministic digest: SHA-256 over every
/// test's suite, name and outcome plus the values tests record (result hashes, readiness, counts), in registration order.
/// </summary>
internal static class TestRunner
{
    private sealed record TestCase(string Suite, string Name, Action Body);

    private static readonly List<TestCase> Cases = new();
    private static readonly List<string> Recorded = new();

    public static void Add(string suite, string name, Action body) =>
        Cases.Add(new TestCase(suite, name, body));

    /// <summary>Adds a deterministic value to the run digest.</summary>
    public static void Record(string key, string value) => Recorded.Add(key + "=" + value);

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

    public static void ApproxEq(double expected, double actual, double tolerance, string message)
    {
        if (!double.IsFinite(actual) || Math.Abs(expected - actual) > tolerance)
        {
            throw new InvalidOperationException(
                string.Create(System.Globalization.CultureInfo.InvariantCulture,
                    $"Assertion failed ({message}): expected {expected} ± {tolerance}, got {actual}."));
        }
    }

    public static int RunAll()
    {
        int totalPassed = 0;
        int totalFailed = 0;
        var suiteCounts = new SortedDictionary<string, (int Passed, int Failed)>(StringComparer.Ordinal);
        var digestInput = new StringBuilder();

        foreach (TestCase tc in Cases)
        {
            suiteCounts.TryGetValue(tc.Suite, out var counts);
            Recorded.Clear();
            string outcome;
            try
            {
                tc.Body();
                totalPassed++;
                counts.Passed++;
                outcome = "PASS";
                Console.WriteLine($"PASS [{tc.Suite}] {tc.Name}");
            }
            catch (Exception ex)
            {
                totalFailed++;
                counts.Failed++;
                outcome = "FAIL";
                Console.WriteLine($"FAIL [{tc.Suite}] {tc.Name}: {ex.Message}");
            }

            suiteCounts[tc.Suite] = counts;
            digestInput.Append(outcome).Append('|').Append(tc.Suite).Append('|').Append(tc.Name).Append('\n');
            foreach (string value in Recorded)
            {
                digestInput.Append("  ").Append(value).Append('\n');
            }
        }

        Console.WriteLine("---");
        foreach (var kv in suiteCounts)
        {
            Console.WriteLine($"SUITE {kv.Key}: {kv.Value.Passed}/{kv.Value.Passed + kv.Value.Failed} passed, {kv.Value.Failed} failed");
        }

        Console.WriteLine($"TOTAL: {totalPassed}/{totalPassed + totalFailed} passed, {totalFailed} failed");
        string digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(digestInput.ToString()))).ToLowerInvariant();
        Console.WriteLine($"DIGEST: {digest}");

        return totalFailed == 0 ? 0 : 1;
    }
}
