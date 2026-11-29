using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // POST api/multi/birch-alder/tree — strictly read-only site and native broadleaf detail of one exact tree for the inspector:
    // moisture class and the species' separate establishment/growth modifiers, and for a Downy birch or Common alder its growth
    // status and increment, pruning lifts and timber grade preview (with the quality-stem and heart-rot flags). Every number comes
    // from Core; the page computes nothing. 400 on malformed JSON or missing members; 409 with a typed refusal on a stale fence,
    // unknown or wrong-area tree.
    private async Task ReadMultiBirchAlderTreeAsync(HttpContext context)
    {
        var request = await ReadMultiRequestAsync<MultiTreeRequest>(context, MultiTreeMembers);
        if (request is null) return;
        BirchAlderTreeView? tree = null;
        Notice? refusal = null;
        try
        {
            lock (multiHost.SyncLock)
                tree = multiHost.Current.Session.ReadBirchAlderTree(request.Fence!, request.AreaId ?? "", request.TreeId ?? "");
        }
        catch (P1Refusal r)
        {
            refusal = new Notice(r.Code, r.Message);
        }
        await WriteJsonAsync(context, refusal is null ? StatusCodes.Status200OK : StatusCodes.Status409Conflict,
            new MultiBirchAlderTreePayload(tree, refusal));
    }

    private sealed record MultiBirchAlderTreePayload(BirchAlderTreeView? Tree, Notice? Refusal);
}
