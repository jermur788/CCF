using System.Diagnostics;
using System.Globalization;
using System.Text.Json;

namespace Launcher;

public enum PageMessage { Ignore, Home, Preferences, Walk }

public sealed class RackWalk
{
    internal string BridgeUrl { get; }
    internal int Index { get; }

    private RackWalk(SessionAddress address, int index)
    {
        BridgeUrl = address.Root + "api/unity-bridge/";
        Index = index;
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
            // Preference snapshots have none of the protocol fields. Never try to save a bad request.
            if (!message.TryGetProperty("type", out var type) &&
                !message.TryGetProperty("bridgeUrl", out _) && !message.TryGetProperty("rackIndex", out _))
                return PageMessage.Preferences;

            // Requiring all three names and counting entries also rejects duplicate JSON keys.
            if (message.EnumerateObject().Count() != 3 ||
                type.ValueKind != JsonValueKind.String || !type.ValueEquals("ccf-walk-rack-3d") ||
                !message.TryGetProperty("bridgeUrl", out var url) || url.ValueKind != JsonValueKind.String ||
                !message.TryGetProperty("rackIndex", out var rack) || rack.ValueKind != JsonValueKind.Number ||
                !rack.TryGetInt32(out int index) || index < 0 || rack.GetRawText()[0] == '-')
                return PageMessage.Ignore;

            var request = new RackWalk(address, index);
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
    }
}
