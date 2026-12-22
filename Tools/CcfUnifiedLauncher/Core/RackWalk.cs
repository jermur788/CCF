using System.Diagnostics;
using System.Globalization;
using System.Text.Json;

namespace Launcher;

public enum PageMessage { Ignore, Preferences, Walk, Quit }

public sealed class RackWalk
{
    private static readonly string[] Fields = ["type", "bridgeUrl", "rackIndex", "observeOnly", "walkKind", "tutorialStage"];
    public const string QuitType = "ccf-quit-app";

    internal string BridgeUrl { get; }
    internal int Index { get; }
    private readonly bool observeOnly;
    private readonly string? kindArgument;
    private readonly string? stageArgument;

    private RackWalk(SessionAddress address, int index, bool observeOnly, string? kindArgument, string? stageArgument)
    {
        BridgeUrl = address.Root + "api/unity-bridge/";
        Index = index;
        this.observeOnly = observeOnly;
        this.kindArgument = kindArgument;
        this.stageArgument = stageArgument;
    }

    public static PageMessage Parse(SessionAddress address, string source, string json, out RackWalk? walk)
    {
        walk = null;
        if (!address.IsPage(source)) return PageMessage.Ignore;
        try
        {
            using var document = JsonDocument.Parse(json);
            var message = document.RootElement;
            if (message.ValueKind != JsonValueKind.Object) return PageMessage.Ignore;
            // Preference snapshots have none of the protocol fields. Never try to save a bad request.
            if (!Fields.Any(name => message.TryGetProperty(name, out _))) return PageMessage.Preferences;

            var seen = new HashSet<string>(StringComparer.Ordinal);
            if (message.EnumerateObject().Any(field => !Fields.Contains(field.Name) || !seen.Add(field.Name)))
                return PageMessage.Ignore;

            // Quit (the Starting Menu's and Settings' Quit button) carries its type and nothing else. The page has already
            // asked about unsaved work; the desktop still asks itself while a 3D walk is open.
            if (message.TryGetProperty("type", out var type) && type.ValueKind == JsonValueKind.String &&
                type.ValueEquals(QuitType))
                return seen.Count == 1 ? PageMessage.Quit : PageMessage.Ignore;

            if (!message.TryGetProperty("type", out type) ||
                type.ValueKind != JsonValueKind.String || !type.ValueEquals("ccf-walk-rack-3d") ||
                !message.TryGetProperty("bridgeUrl", out var url) || url.ValueKind != JsonValueKind.String ||
                !message.TryGetProperty("rackIndex", out var rack) || rack.ValueKind != JsonValueKind.Number ||
                !rack.TryGetInt32(out int index) || index < 0 || rack.GetRawText()[0] == '-')
                return PageMessage.Ignore;

            // Only a plain false allows marking. Anything missing or malformed stays observe-only.
            bool observeOnly = !message.TryGetProperty("observeOnly", out var observe) ||
                observe.ValueKind != JsonValueKind.False;
            string? kindArgument = message.TryGetProperty("walkKind", out var kind) ? KindArgument(kind) : null;

            string? stageArgument = null;
            if (message.TryGetProperty("tutorialStage", out var stage))
            {
                if (observeOnly || kindArgument != "--ccf-walk-kind=rack") return PageMessage.Ignore;
                stageArgument = stage.GetRawText() switch
                {
                    "\"pocket\"" when index == 0 => "--ccf-tutorial-stage=pocket",
                    "\"replicate\"" => "--ccf-tutorial-stage=replicate",
                    _ => null
                };
                if (stageArgument is null) return PageMessage.Ignore;
            }

            // Contract 2 calls the opening walk "intro". The player calls it "observe".
            // A contradictory page flag must never enable spraying during this walk.
            var request = new RackWalk(address, index, observeOnly || kindArgument == "--ccf-walk-kind=observe", kindArgument, stageArgument);
            if (!url.ValueEquals(request.BridgeUrl)) return PageMessage.Ignore;
            walk = request;
            return PageMessage.Walk;
        }
        catch (JsonException) { return PageMessage.Ignore; }
        catch (InvalidOperationException) { return PageMessage.Ignore; }
    }

    // Text from the page never reaches the command line. Return one of our own constants, or nothing.
    // Comparing the raw JSON also copes with strings that can't be decoded.
    private static string? KindArgument(JsonElement kind) => kind.GetRawText() switch
    {
        "\"intro\"" or "\"observe\"" => "--ccf-walk-kind=observe",
        "\"rack\"" => "--ccf-walk-kind=rack",
        _ => null
    };

    public void AddArguments(ProcessStartInfo info)
    {
        info.ArgumentList.Add("--ccf-bridge-url=" + BridgeUrl);
        info.ArgumentList.Add("--ccf-bridge-rack=" + Index.ToString(CultureInfo.InvariantCulture));
        if (observeOnly) info.ArgumentList.Add("--observe-only");
        if (kindArgument != null) info.ArgumentList.Add(kindArgument);
        if (stageArgument != null) info.ArgumentList.Add(stageArgument);
    }
}
