using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Launcher;

// Start the lookup with the launch. Never adopt an ID first discovered at exit.
internal sealed class WalkRegistration
{
    private static readonly HttpClient Client = new(new HttpClientHandler
    {
        UseProxy = false, AllowAutoRedirect = false, UseCookies = false
    }) { Timeout = TimeSpan.FromSeconds(1), MaxResponseContentBufferSize = 64 * 1024 };

    private readonly RackWalk rack;
    private readonly Task<Guid?> registeredId;

    public WalkRegistration(RackWalk rack)
    {
        this.rack = rack;
        registeredId = ReadActiveIdAsync();
    }

    private async Task<Guid?> ReadActiveIdAsync()
    {
        try
        {
            using var response = await Client.GetAsync(rack.BridgeUrl + "walk").ConfigureAwait(false);
            if (response.StatusCode != HttpStatusCode.OK) return null;
            using var document = JsonDocument.Parse(await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false));
            var walk = document.RootElement;
            var fields = new HashSet<string>(StringComparer.Ordinal);
            if (walk.EnumerateObject().Any(field => !fields.Add(field.Name))) return null;
            if (walk.GetProperty("state").GetString() is not ("opening" or "walking") ||
                walk.GetProperty("rackIndex").GetInt32() != rack.Index ||
                !walk.GetProperty("walkId").TryGetGuid(out var id) || id == Guid.Empty)
                return null;
            return id;
        }
        catch (Exception) { return null; } // Includes older servers and unavailable or malformed replies.
    }

    public async Task ReleaseAsync(WalkRegistration? running = null)
    {
        try
        {
            if (await registeredId.ConfigureAwait(false) is not Guid id) return;
            if (running != null && running.rack.BridgeUrl == rack.BridgeUrl)
            {
                // A repeated page message must never release the player's own lease.
                var protectedId = await running.registeredId.ConfigureAwait(false);
                if (protectedId == id || (protectedId == null && running.rack.Index == rack.Index)) return;
            }
            if (await ReadActiveIdAsync().ConfigureAwait(false) != id) return;

            // Unity alone knows the private unlock lease. The server checks this ID again
            // under its lock in case the page has already registered another walk.
            using var request = new HttpRequestMessage(HttpMethod.Post, rack.BridgeUrl + "walk/cancel");
            request.Headers.Add("Origin", request.RequestUri!.GetLeftPart(UriPartial.Authority));
            request.Content = JsonContent.Create(new { walkId = id });
            using var response = await Client.SendAsync(request).ConfigureAwait(false);
        }
        catch (Exception) { } // Best effort only. The lease also expires after the last heartbeat.
    }
}
