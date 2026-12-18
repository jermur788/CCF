using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    private sealed record QuickMarkRequest(MultiAreaFence? Fence, string? Scope, int? RackIndex = null, string? PreviewKey = null);

    private void AddQuickMarkRoutes()
    {
        var members = MultiFenceMembers.Append("scope").ToArray();
        routes.Add("api/multi/quick-mark/preview", new("POST", context => PreviewQuickMarkAsync(context, members)));
        routes.Add("api/multi/quick-mark/stage", new("POST", context =>
            MultiCommandAsync<QuickMarkRequest>(context, members, StageQuickMark)));
    }

    private static void RequireQuickMarkWoodland(MultiSessionState active)
    {
        if (active.Recipe?.RectangularBoundaryCellOwnership != true && active.Recipe?.CustomWoodland is null &&
            !IsScenarioOneReplicaState(active))
            throw new P1Refusal("QuickMarkUnavailable", "Quick-Mark is available in Woodland Builder free-play woodlands only.");
    }

    private async Task PreviewQuickMarkAsync(HttpContext context, string[] members)
    {
        var request = await ReadMultiRequestAsync<QuickMarkRequest>(context, members);
        if (request is null) return;
        object payload;
        int status = StatusCodes.Status200OK;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            try
            {
                RequireQuickMarkWoodland(active);
                payload = active.Session.PreviewQuickMark(request.Fence!, request.Scope, request.RackIndex);
            }
            catch (P1Refusal refusal)
            {
                status = StatusCodes.Status409Conflict;
                payload = new MultiReadOnlyRefusalPayload(FenceOf(active.Adapter.Read()), new Notice(refusal.Code, refusal.Message));
            }
        }
        await WriteJsonAsync(context, status, payload);
    }

    private static MultiAreaCommandResult StageQuickMark(MultiSessionState active, QuickMarkRequest request)
    {
        try
        {
            RequireQuickMarkWoodland(active);
            return active.Session.StageQuickMark(request.Fence!, request.Scope, request.RackIndex, request.PreviewKey);
        }
        catch (P1Refusal refusal)
        {
            return new(active.Adapter.Read(), null, null, refusal.Code, refusal.Message);
        }
    }
}
