using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core.Saves;

/// <summary>Version 3 woodland site block, independent of the species planted on the site.</summary>
internal sealed class WoodlandSiteFeatureBlockCodec : IFeatureBlockCodec
{
    public string BlockKey => SaveV3Format.SiteMoistureBlockKey;
    public int CurrentBlockVersion => 1;
    public bool CanRead(int blockVersion) => blockVersion == CurrentBlockVersion;

    public string Encode(MultiAreaRoot root) =>
        EncodeSetting(root.SiteMoisture ?? SiteMoistureSetting.Neutral);

    public MultiAreaRoot Decode(string canonicalBlockJson, int blockVersion, MultiAreaRoot root)
    {
        if (!CanRead(blockVersion))
            throw new P1Refusal("SaveBlockVersionUnsupported", "siteMoisture block version is not supported by this build");
        var node = StrictJson.Parse(Encoding.UTF8.GetBytes(canonicalBlockJson));
        var keys = J.Keys(node, "blocks.siteMoisture.data", "site", "contentHash");
        var site = ReadSetting(keys["site"], "siteMoisture.site");
        string hash = J.Str(keys["contentHash"], "siteMoisture.contentHash");
        if (hash.Length != 64 || hash.Any(c => c is not ((>= '0' and <= '9') or (>= 'a' and <= 'f'))))
            throw new P1Refusal("SaveSiteMoistureHashInvalid", "siteMoisture.contentHash must be 64 lowercase hex digits");

        string body = EncodeBody(site);
        if (canonicalBlockJson != WithHash(body, hash))
            throw new P1Refusal("SaveNotCanonical", "the siteMoisture block is not canonical");
        if (hash != Hash(body))
            throw new P1Refusal("SaveSiteMoistureHashMismatch", "the siteMoisture block does not match its contentHash");
        return root with { SiteMoisture = site };
    }

    // Version 1 species blocks use this exact setting shape too. Their original field order is kept for byte-compatible writes.
    internal static SiteMoistureSetting ReadSetting(JNode node, string path)
    {
        var keys = J.Keys(node, path, "mode", "wholeClass");
        return new SiteMoistureSetting(SiteMoistureSetting.ParseMode(J.Str(keys["mode"], path + ".mode")),
            SiteMoistureSetting.ParseClass(J.Str(keys["wholeClass"], path + ".wholeClass"))).RequireValid();
    }

    internal static CanonicalWriter WriteSetting(CanonicalWriter writer, SiteMoistureSetting site) =>
        writer.Str("mode", SiteMoistureSetting.ModeWire(site.Mode)).Str("wholeClass", SiteMoistureSetting.ClassWire(site.WholeClass));

    private static string EncodeBody(SiteMoistureSetting site) =>
        WriteSetting(new CanonicalWriter().BeginObject().BeginObject("site"), site.RequireValid()).EndObject().EndObject().ToString();

    private static string EncodeSetting(SiteMoistureSetting site)
    {
        string body = EncodeBody(site);
        return WithHash(body, Hash(body));
    }

    private static string WithHash(string body, string hash) => body[..^1] + ",\"contentHash\":\"" + hash + "\"}";
    private static string Hash(string body) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
}
