using System.Runtime.CompilerServices;

namespace SitkaP1.Core.Tests;

// Local adapter for the linked scenarios. Record Linux numeric pins separately. The P0 binary
// pin, all behavioural assertions and same-machine repeatability remain hard requirements.
internal static class T
{
    private static readonly Dictionary<string, Action> Tests = new();
    public static void Add(string name, Action body) => Tests.Add(name, body);

    public static void Run(string prefix)
    {
        var test = Tests.Single(t => t.Key.StartsWith(prefix, StringComparison.Ordinal));
        var console = Console.Out;
        try
        {
            Console.SetOut(TextWriter.Null);
            test.Value();
        }
        finally { Console.SetOut(console); }
    }

    public static void Refuses(string code, Action action)
    {
        try { action(); }
        catch (P1Refusal e)
        {
            if (e.Code == code) return;
            throw new CheckFailure($"expected {code}, actual {e.Code} {Report.WindowsError(e.Message)}");
        }
        throw new CheckFailure($"expected {code}, actual success");
    }

    public static void True(bool ok, string what)
    {
        if (!ok) throw new CheckFailure(what);
    }

    public static void Eq<TValue>(TValue expected, TValue actual, string what,
        [CallerArgumentExpression(nameof(expected))] string expression = "")
    {
        if (expected is string reference && actual is string hash)
        {
            if (expression is "Model0FingerprintTests.PinnedSingleAreaHash" or "Model0FingerprintTests.PinnedMultiAreaHash"
                or "Stage4Tests.PinnedStage3CrownModel1Hash" or "Stage5Tests.PinnedStage4FullRunHash"
                or "Stage5Tests.PinnedStage5FullRunHash" or "PinnedFiveMetrePurityHash")
            {
                Report.Compare(expression, reference, hash);
                return;
            }
            if (what is "two runs identical" or "trees, Stage 5 bands, accounts, blocks and deadwood identical")
            {
                bool mixed = what == "two runs identical";
                var pin = Fixtures.Pins().GetProperty("anchors")[mixed ? 8 : 6].GetProperty("sha256").GetString()!;
                Report.Compare(mixed ? "P2-10 D-01" : "P2-03 M-08", pin, reference);
                if (reference != hash) throw new CheckFailure($"{what} expected {reference}, actual {hash}");
            }
        }
        True(EqualityComparer<TValue>.Default.Equals(expected, actual), what);
    }
}
