using Microsoft.AspNetCore.Http;

namespace SitkaP1.Ui.Calibration;

/// <summary>
/// Lets <c>GET /s/&lt;capability&gt;/api/calibration/explain/{treeId}</c> reach the exact-match route table as
/// <c>…/api/calibration/explain?tree={treeId}</c>. It only rewrites the path; every guard of the single terminal handler
/// (Host, capability, route and method, Origin) still runs on the rewritten request.
/// </summary>
internal static class CalibrationPathRewrite
{
    private const string Marker = "/api/calibration/explain/";

    internal static Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        string path = context.Request.Path.Value ?? "";
        int at = path.IndexOf(Marker, StringComparison.Ordinal);
        if (at > 0 && path.StartsWith("/s/", StringComparison.Ordinal) && path.IndexOf('/', 3) == at)
        {
            string tree = path[(at + Marker.Length)..];
            if (tree.Length > 0 && !tree.Contains('/'))
            {
                context.Request.Path = new PathString(path[..(at + Marker.Length - 1)]);
                context.Request.QueryString = QueryString.Create("tree", tree);
            }
        }
        return next(context);
    }
}
