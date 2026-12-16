using System.Diagnostics;
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using SitkaP1.Core;

internal sealed class CheckFailure(string description) : Exception(description);

internal static class Report
{
    internal static string Step = "";
    internal static readonly List<string> Comparisons = new();

    internal static void Compare(string name, string linux, string actual)
    {
        if (!Regex.IsMatch(actual, "^[0-9a-f]{64}$")) throw new CheckFailure("missing SHA-256");
        Comparisons.Add($"{name} {(linux == actual ? "same" : "different")} | actual {actual} | Linux {linux}");
    }

    internal static string WindowsError(string text) => Regex.Match(text, @"Windows error \d+").Value;

    internal static string Failure(Exception e)
    {
        // Only our own controlled text, never an exception message containing a path or capability.
        string detail = e switch
        {
            CheckFailure => e.Message,
            P1Refusal refusal => $"REFUSED {refusal.Code} {WindowsError(refusal.Message)}",
            System.ComponentModel.Win32Exception win => $"Windows error {win.NativeErrorCode}",
            _ when OperatingSystem.IsWindows() && (e.HResult >> 16 & 65535) == 0x8007 =>
                $"{e.GetType().Name} Windows error {e.HResult & 65535}",
            _ => $"{e.GetType().Name} ({e.HResult:x8})"
        };
        var location = new StackTrace(e, true).GetFrames()
            .Where(f => f.GetMethod()?.DeclaringType != typeof(Child) || f.GetMethod()?.Name == nameof(Child.ServerRoundTrip))
            .Select(f => (File: Path.GetFileName(f.GetFileName()), Line: f.GetFileLineNumber()))
            .FirstOrDefault(f => f.Line > 0 && f.File is "Program.cs" or "Child.cs" or "Fixtures.cs"
                or "Stage5GridStudy.cs" or "Phase2Tests.cs");
        return $"{Step} {detail.Trim()} at {location.File} line {location.Line}".TrimStart();
    }

    internal static void Require(bool ok, [CallerArgumentExpression(nameof(ok))] string condition = "")
    {
        if (!ok) throw new CheckFailure("expected " + condition);
    }
}
