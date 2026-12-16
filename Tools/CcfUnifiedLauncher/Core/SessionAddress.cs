using System.Text.RegularExpressions;

namespace Launcher;

// Never echo the original lines, the address or a child exception to the player.
public sealed class SessionAddress
{
    private static readonly Regex Opening = new(
        @"\AOpen (http://127\.0\.0\.1:([1-9][0-9]{3,4})/s/[a-f0-9]{64}/)\z",
        RegexOptions.CultureInvariant);

    public string Root { get; }
    public string Page => Root + "multi";
    private SessionAddress(string root) => Root = root;

    public static SessionAddress? Parse(string opening, string second)
    {
        Match match = Opening.Match(opening);
        if (!match.Success || int.Parse(match.Groups[2].Value) is < 1024 or > 65535 or 5187)
            return null;

        var address = new SessionAddress(match.Groups[1].Value);
        return second == "Two-area MA-1 simulator: " + address.Page ||
               second == "Two-area MA-1-MIXED simulator: " + address.Page ? address : null;
    }

    public bool IsPage(string source) =>
        source == Page || source.StartsWith(Page + "#", StringComparison.Ordinal);

    public bool AllowsResource(string url)
    {
        if (!url.StartsWith(Root, StringComparison.Ordinal)) return false;
        // The bundled page requests simple relative paths. Refuse encoded separators and traversal.
        // Only the path needs this check. Lane queries contain encoded commas.
        string suffix = url[Root.Length..].Split('?', 2)[0];
        return !suffix.Contains("..") && !suffix.Contains('%') && !suffix.Contains('\\') &&
               Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.AbsoluteUri == url;
    }

    public static string Failure(int code, bool platformRefusal) => code switch
    {
        2 when platformRefusal => "This version of woodland management can’t safely open its files on Windows yet. You can still walk the 3D woodland.",
        2 => "Management couldn’t open the woodland or its saved games. Check the game files and your access to saved games.",
        3 => "Management couldn’t make a private connection on this computer. Please try again.",
        64 => "The management files don’t match the launcher. Please unpack a complete copy.",
        _ => "Management couldn’t start. Please try again or unpack a fresh copy."
    };
}
