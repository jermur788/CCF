using System.Diagnostics;
using System.Globalization;
using System.Text.Json;

namespace Launcher;

public enum PageMessage { Ignore, Preferences, Walk }

public sealed class RackWalk
{
    private static readonly string[] Fields = ["type", "bridgeUrl", "rackIndex", "observeOnly", "walkKind"];

    internal string BridgeUrl { get; }
    internal int Index { get; }
    private readonly bool observeOnly;
    private readonly string? kindArgument;

    private RackWalk(SessionAddress address, int index, bool observeOnly, string? kindArgument)
    {
        BridgeUrl = address.Root + "api/unity-bridge/";
        Index = index;
        this.observeOnly = observeOnly;
        this.kindArgument = kindArgument;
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

            if (!message.TryGetProperty("type", out var type) ||
                type.ValueKind != JsonValueKind.String || !type.ValueEquals("ccf-walk-rack-3d") ||
                !message.TryGetProperty("bridgeUrl", out var url) || url.ValueKind != JsonValueKind.String ||
                !message.TryGetProperty("rackIndex", out var rack) || rack.ValueKind != JsonValueKind.Number ||
                !rack.TryGetInt32(out int index) || index < 0 || rack.GetRawText()[0] == '-')
                return PageMessage.Ignore;

            // Match raw JSON so escaped spellings are rejected. Only our constants reach the command line.
            bool observeOnly = true;
            string? kindArgument = null;
            if (message.TryGetProperty("walkKind", out var kind))
            {
                switch (kind.GetRawText())
                {
                    case "\"intro\"":
                        kindArgument = "--ccf-walk-kind=intro";
                        break;
                    case "\"rack\"":
                        kindArgument = "--ccf-walk-kind=rack";
                        observeOnly = !message.TryGetProperty("observeOnly", out var observe) ||
                            observe.ValueKind != JsonValueKind.False;
                        break;
                    default: return PageMessage.Ignore;
                }
            }

            var request = new RackWalk(address, index, observeOnly, kindArgument);
            if (!url.ValueEquals(request.BridgeUrl)) return PageMessage.Ignore;
            walk = request;
            return PageMessage.Walk;
        }
        catch (JsonException) { return PageMessage.Ignore; }
        catch (InvalidOperationException) { return PageMessage.Ignore; }
    }

    public void AddArguments(ProcessStartInfo info)
    {
        info.ArgumentList.Add("--ccf-bridge-url=" + BridgeUrl);
        info.ArgumentList.Add("--ccf-bridge-rack=" + Index.ToString(CultureInfo.InvariantCulture));
        if (observeOnly) info.ArgumentList.Add("--observe-only");
        if (kindArgument != null) info.ArgumentList.Add(kindArgument);
    }
}
