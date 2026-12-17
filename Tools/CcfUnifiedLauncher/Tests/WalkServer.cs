using Launcher;
using System.Collections.Concurrent;
using System.Net;
using System.Text;
using System.Text.Json;

// Only the two registration routes. The separate bundled-server tests use the real session.
internal sealed class WalkServer : IAsyncDisposable
{
    private readonly HttpListener listener = new();
    private readonly Task loop;
    private readonly string origin;
    private readonly string path;
    public SessionAddress Address { get; }
    public volatile string Reply = "{}";
    public volatile int GetStatus = 200, PostStatus = 200;
    public volatile bool Hang, HangPost;
    public volatile int Reads;
    public volatile bool InvalidRequest;
    public ConcurrentQueue<Guid> Cancels { get; } = new();

    public WalkServer()
    {
        // Bind directly in a high, unreserved range and retry occupied ports.
        for (int attempt = 0; ; attempt++)
        {
            origin = $"http://127.0.0.1:{Random.Shared.Next(20000, 30000)}";
            listener.Prefixes.Add(origin + "/");
            try { listener.Start(); break; }
            catch (HttpListenerException) when (attempt < 10)
            {
                listener.Close();
                listener = new HttpListener();
            }
        }
        var root = origin + "/s/" + new string('b', 64) + "/";
        Address = SessionAddress.Parse("Open " + root, "Two-area MA-1 simulator: " + root + "multi")!;
        path = root[origin.Length..] + "api/unity-bridge/walk";
        loop = ServeAsync();
    }

    public Guid Register(string state = "opening", int rackIndex = 7)
    {
        Guid walkId = Guid.NewGuid();
        Reply = JsonSerializer.Serialize(new { walkId, state, rackIndex, bufferM = 25, changes = Array.Empty<int>() });
        return walkId;
    }

    private async Task ServeAsync()
    {
        while (listener.IsListening)
        {
            var context = await listener.GetContextAsync();
            var request = context.Request;
            var response = context.Response;
            string body = "{}";
            if (request.HttpMethod == "GET" && request.RawUrl == path)
            {
                response.StatusCode = GetStatus;
                if (GetStatus == 302) response.RedirectLocation = origin + "/unexpected";
                body = Reply;
                Reads++;
            }
            else if (request.HttpMethod == "POST" && request.RawUrl == path + "/cancel")
            {
                using var json = await JsonDocument.ParseAsync(request.InputStream);
                var value = json.RootElement;
                if (request.Headers["Origin"] != origin || request.ContentType?.Split(';')[0] != "application/json" ||
                    value.EnumerateObject().Count() != 1 || !value.TryGetProperty("walkId", out var key) ||
                    !key.TryGetGuid(out var id))
                    InvalidRequest = true;
                else Cancels.Enqueue(id);
                response.StatusCode = PostStatus;
            }
            else InvalidRequest = true;

            if (Hang || (HangPost && request.HttpMethod == "POST")) continue; // Leave the connection open until the client times out.
            response.ContentType = "application/json";
            response.Close(Encoding.UTF8.GetBytes(body), false);
        }
    }

    public async ValueTask DisposeAsync()
    {
        listener.Close();
        try { await loop; }
        catch (HttpListenerException) { }
        catch (ObjectDisposedException) { }
    }
}
