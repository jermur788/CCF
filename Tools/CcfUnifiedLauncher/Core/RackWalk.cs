using System.Diagnostics;
using System.Globalization;
using System.Text.Json;

namespace Launcher;

public enum PageMessage { Ignore, Home, Preferences, Walk }

public sealed class RackWalk
{
    internal string BridgeUrl { get; }
    internal int Index { get; }

    private readonly (bool ObserveOnly, string WalkKind)? options;

    private RackWalk(SessionAddress address, int index, (bool ObserveOnly, string WalkKind)? options)
    {
        BridgeUrl = address.Root + "api/unity-bridge/";
        Index = index;
        this.options = options;
    }

    public static PageMessage Parse(SessionAddress address, string source, string json, out RackWalk? walk)
    {
        walk = null;
        if (!address.IsPage(source)) return PageMessage.Ignore;
        if (json == "\"home\"") return PageMessage.Home;
        try
        {
            using var document = JsonDocument.Parse(json);
            var message = document.RootElement;
            if (message.ValueKind != JsonValueKind.Object) return PageMessage.Ignore;
            bool hasObserve = message.TryGetProperty("observeOnly", out var observe);
            bool hasKind = message.TryGetProperty("walkKind", out var kind);
            // Preference snapshots have none of the protocol fields. Never try to save a bad request.
            bool hasType = message.TryGetProperty("type", out var type);
            if (!hasObserve && !hasKind && !hasType &&
                !message.TryGetProperty("bridgeUrl", out _) && !message.TryGetProperty("rackIndex", out _))
                return PageMessage.Preferences;

            (bool ObserveOnly, string WalkKind)? options = null;
            if (hasObserve || hasKind)
            {
                string? walkKind = kind.ValueKind == JsonValueKind.String ? kind.GetString() : null;
                if (observe.ValueKind is not (JsonValueKind.True or JsonValueKind.False) ||
                    walkKind is not ("intro" or "rack"))
                    return PageMessage.Ignore;
                options = (observe.GetBoolean(), walkKind);
            }

            // Requiring every name and counting entries also rejects duplicate JSON keys.
            if (message.EnumerateObject().Count() != (options.HasValue ? 5 : 3) ||
                type.ValueKind != JsonValueKind.String || !type.ValueEquals("ccf-walk-rack-3d") ||
                !message.TryGetProperty("bridgeUrl", out var url) || url.ValueKind != JsonValueKind.String ||
                !message.TryGetProperty("rackIndex", out var rack) || rack.ValueKind != JsonValueKind.Number ||
                !rack.TryGetInt32(out int index) || index < 0 || rack.GetRawText()[0] == '-')
                return PageMessage.Ignore;

            var request = new RackWalk(address, index, options);
            if (!url.ValueEquals(request.BridgeUrl)) return PageMessage.Ignore;
            walk = request;
            return PageMessage.Walk;
        }
        catch (JsonException) { return PageMessage.Ignore; }
        catch (InvalidOperationException) { return PageMessage.Ignore; }
    }

    internal void AddArguments(ProcessStartInfo info)
    {
        info.ArgumentList.Add("--ccf-bridge-url=" + BridgeUrl);
        info.ArgumentList.Add("--ccf-bridge-rack=" + Index.ToString(CultureInfo.InvariantCulture));
        if (options is { } choice)
        {
            info.ArgumentList.Add("--ccf-bridge-observe-only=" + (choice.ObserveOnly ? "true" : "false"));
            info.ArgumentList.Add("--ccf-bridge-walk-kind=" + choice.WalkKind);
        }
    }
}
