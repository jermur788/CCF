using System.Text.RegularExpressions;

namespace SitkaP1.Ui.Calibration;

/// <summary>
/// Keeps provider keys out of everything the workbench hands back: model replies, error messages, the context bundle and
/// the casebook. Every configured key value is replaced, and anything shaped like a provider key is masked as well.
/// </summary>
internal sealed partial class CalibrationSecrets
{
    private readonly string[] values;

    internal CalibrationSecrets(IEnumerable<string?> secrets) =>
        values = secrets.Select(s => s?.Trim()).Where(s => !string.IsNullOrEmpty(s) && s!.Length >= 8).Select(s => s!).Distinct().ToArray();

    internal string Scrub(string? text)
    {
        if (string.IsNullOrEmpty(text)) return text ?? "";
        string result = text;
        foreach (string secret in values)
            result = result.Replace(secret, "[redacted]", StringComparison.Ordinal);
        return KeyShape().Replace(result, "[redacted]");
    }

    // Anthropic (sk-ant-…), OpenAI (sk-…, sk-proj-…) and similar bearer keys.
    [GeneratedRegex(@"\bsk-[A-Za-z0-9_\-]{16,}")]
    private static partial Regex KeyShape();
}
