using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // One immutable view, including every rack. No command, draft, or Work Plan is involved.
    private async Task ReadCrownLightAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiTreeRequest>(context, MultiTreeMembers);
        if (request is null) return;
        MultiAreaSessionView view;
        lock (multiHost.SyncLock) view = multiHost.Current.Adapter.Read();
        var refusal = ValidateFenceNotice(request.Fence!, view);
        var tree = view.Areas.FirstOrDefault(a => a.AreaId == request.AreaId)?.Trees
            .FirstOrDefault(t => t.TreeId == request.TreeId && t.IsLiving);
        if (refusal is not null || tree is null)
        {
            await WriteJsonAsync(context, StatusCodes.Status409Conflict, new MultiReadOnlyRefusalPayload(
                FenceOf(view), refusal ?? new Notice("UnknownTreeId", "Choose a living tree in the selected rack.")));
            return;
        }

        // Core evaluates both light fields at the same cell centres. The difference is for the display legend only.
        var result = PlantingSpotLightAnalyzer.Inspect(PlantingSpotStand.FromView(view),
            tree.XM, tree.ZM, new[] { tree.TreeId });
        if (!result.IsInsideStand)
        {
            await WriteJsonAsync(context, StatusCodes.Status409Conflict, new MultiReadOnlyRefusalPayload(
                FenceOf(view), new Notice(result.RefusalCode!, result.RefusalMessage!)));
            return;
        }
        var cells = result.LocalLightPatch.Select(c => new
        {
            areaId = c.RackId, c.Column, c.Row, c.CentreXM, c.CentreZM,
            now = c.CurrentLight, without = c.PreviewLight, gain = c.PreviewLight - c.CurrentLight,
        });
        await WriteJsonAsync(context, StatusCodes.Status200OK, new
        {
            fence = FenceOf(view), tree.TreeId, tree.CrownRadiusM, result.PatchCellM, cells,
        });
    }
}
