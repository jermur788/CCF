using SitkaP1.Core;

namespace SitkaP1.Demo1Rectangular.Tests;

internal sealed class TestRunner
{
    private readonly List<(string Name, Action Run)> cases = new();

    internal void Add(string name, Action run) => cases.Add((name, run));

    internal int Run()
    {
        int failed = 0;
        foreach (var (name, run) in cases)
        {
            try
            {
                run();
                Console.WriteLine($"PASS {name}");
            }
            catch (Exception exception)
            {
                failed++;
                Console.WriteLine($"FAIL {name}{Environment.NewLine}{exception}");
            }
        }

        Console.WriteLine($"{cases.Count - failed}/{cases.Count} passed, {failed} failed");
        return failed == 0 ? 0 : 1;
    }

    internal static void Check(bool condition, string message)
    {
        if (!condition)
            throw new InvalidOperationException(message);
    }

    internal static void Equal<T>(T expected, T actual, string message) =>
        Check(EqualityComparer<T>.Default.Equals(expected, actual), $"{message}. Expected {expected}, got {actual}.");

    internal static void Refuses(string code, Action action)
    {
        try
        {
            action();
        }
        catch (P1Refusal refusal)
        {
            Equal(code, refusal.Code, "Typed refusal");
            return;
        }

        throw new InvalidOperationException($"Expected refusal {code}.");
    }

    internal static void RejectsGeometry(string paramName, Action action)
    {
        try
        {
            action();
        }
        catch (ArgumentOutOfRangeException exception)
        {
            Equal(paramName, exception.ParamName, "Invalid geometry argument");
            return;
        }

        throw new InvalidOperationException($"Expected an out-of-range refusal for {paramName}.");
    }
}
