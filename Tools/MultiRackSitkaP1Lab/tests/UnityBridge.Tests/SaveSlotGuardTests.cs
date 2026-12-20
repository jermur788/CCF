using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SitkaP1.Core.Phase1;

// 2D polish sweep (2026-12-20), through the real page routes (api/multi/save, api/multi/saves, api/multi/saves/recover,
// api/multi/woodland/new) on the in-process server the bridge tests already use (built-in MA-1-MIXED, Money Off):
// - N3: a built-in Save v3 slot is listed "valid" in its own open stand and "incompatible" (never "corrupt", no load, no
//   Restore backup) while another built-in stand, a Forest Maker woodland or the same stand with Money On is open;
// - N1: a primary naming a built-in stand this build does not have (a newer build's save) is listed "incompatible" with no
//   Restore backup, and the recover route refuses it with the primary left byte-for-byte unchanged; a damaged primary is
//   still offered and restored from its backup exactly as before.
static class SaveSlotGuardTests
{
    private const string Slot = "polish-guard";

    private static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    })!;

    private static async Task<JsonNode> CurrentFence(Harness h) => Fence((await h.Call("multi/view"))["view"]!);

    private static async Task<JsonNode> Listed(Harness h) =>
        (await h.Call("multi/saves"))["slots"]!.AsArray().OfType<JsonNode>().Single(s => s["slot"]!.ToString() == Slot);

    private static string Describe(JsonNode slot) =>
        $"status={slot["status"]} canLoad={slot["canLoad"]} recoverable={slot["recoverable"]} refusal={slot["refusalCode"]}";

    // Re-signs a Save v3 file after an edit before its outer checksum, so only the rule under test can refuse it.
    private static byte[] Reseal(byte[] valid, string from, string to)
    {
        string json = Encoding.UTF8.GetString(valid);
        int at = json.LastIndexOf(",\"checksum\":{", StringComparison.Ordinal);
        string body = json[..at];
        int first = body.IndexOf(from, StringComparison.Ordinal);
        if (first < 0 || body.IndexOf(from, first + 1, StringComparison.Ordinal) >= 0)
            throw new Exception("edit anchor must occur exactly once: " + from);
        body = body[..first] + to + body[(first + from.Length)..];
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
        // Keep the file's own checksum algorithm name; only the digest changes.
        string tail = json[at..];
        string alg = tail[..(tail.IndexOf("\"value\":\"", StringComparison.Ordinal) + "\"value\":\"".Length)];
        return Encoding.UTF8.GetBytes(body + alg + sum + "\"}}");
    }

    public static async Task Run(Harness h)
    {
        int before = h.Checks;
        string primary = Path.Combine(h.SlotDirectory, Slot + Phase1SaveSlots.Extension);
        string backup = primary + Phase1SaveSlots.BackupSuffix;

        // Two saves of the open MA-1-MIXED stand: the second keeps the first as the slot's verified backup.
        var first = await h.Call("multi/save", new { fence = await CurrentFence(h), slot = Slot, replaceExisting = false });
        h.Check(first["saved"]!["schemaVersion"]!.GetValue<int>() == 3, "N3 setup: the built-in stand saves as Save v3");
        await h.Call("multi/save", new { fence = await CurrentFence(h), slot = Slot, replaceExisting = true });
        h.Check(File.Exists(backup), "N3 setup: the slot has a backup");
        string text = File.ReadAllText(primary);
        h.Check(text.Contains("\"builtInStand\":", StringComparison.Ordinal) && text.Contains("\"standId\":\"ma-1-mixed\"", StringComparison.Ordinal),
            "N3 setup: the slot is a built-in stand save for ma-1-mixed");
        var own = await Listed(h);
        h.Check(own["status"]!.ToString() == "valid" && own["canLoad"]!.GetValue<bool>() && !own["recoverable"]!.GetValue<bool>(),
            "N3 own stand: the built-in v3 slot is listed valid and loadable (" + Describe(own) + ")");

        // N1: a newer build's built-in save (a stand key this build does not have), correctly signed.
        byte[] valid = File.ReadAllBytes(primary);
        byte[] newer = Reseal(valid, "\"standId\":\"ma-1-mixed\"", "\"standId\":\"ma-9\"");
        File.WriteAllBytes(primary, newer);
        var unknown = await Listed(h);
        h.Check(unknown["status"]!.ToString() == "incompatible" && unknown["refusalCode"]!.ToString() == "SaveBuiltInStandUnknown" &&
                !unknown["canLoad"]!.GetValue<bool>() && unknown["backupLoadable"]!.GetValue<bool>(),
            "N1 unknown stand: listed incompatible (not corrupt), not loadable, with a verified backup (" + Describe(unknown) + ")");
        h.Check(!unknown["recoverable"]!.GetValue<bool>(), "N1 unknown stand: Restore backup is not offered over a newer build's save");
        var refused = await h.Call("multi/saves/recover", new { slot = Slot }, status: 409);
        h.Check(refused["refusal"]!["code"]!.ToString() == "SlotPrimaryIncompatible",
            "N1 unknown stand: the recover route refuses with SlotPrimaryIncompatible (" + refused["refusal"]!["code"] + ")");
        h.Check(File.ReadAllBytes(primary).AsSpan().SequenceEqual(newer), "N1 unknown stand: the newer save is left byte-for-byte unchanged");

        // Control: a damaged primary is still offered and restored from its backup, exactly as before.
        File.WriteAllBytes(primary, valid.AsSpan(0, valid.Length / 2).ToArray());
        var damaged = await Listed(h);
        h.Check(damaged["status"]!.ToString() == "corrupt" && damaged["recoverable"]!.GetValue<bool>(),
            "N1 control: a damaged primary is listed corrupt and Restore backup is offered (" + Describe(damaged) + ")");
        await h.Call("multi/saves/recover", new { slot = Slot });
        h.Check(File.ReadAllBytes(primary).AsSpan().SequenceEqual(File.ReadAllBytes(backup)), "N1 control: the backup was restored over the damaged primary");
        h.Check((await Listed(h))["status"]!.ToString() == "valid", "N1 control: the restored slot is valid again");

        // N3: the same valid built-in v3 slot while other woodlands are open.
        var cases = new (string Label, object Extra, string Code)[]
        {
            ("another built-in stand (MA-1)", new { choice = "ma-1", economyEnabled = false }, "SaveBuiltInStandMismatch"),
            ("a Forest Maker woodland", new { choice = "preset", presetId = "fm-064-sitka-edge-broadleaves-v1", economyEnabled = false }, "SaveBuiltInStandMismatch"),
            ("the same stand with Money On", new { choice = "ma-1-mixed", economyEnabled = true }, "SaveEconomyRequiresV3"),
        };
        foreach (var (label, extra, code) in cases)
        {
            var body = JsonSerializer.SerializeToNode(extra)!.AsObject();
            body["fence"] = await CurrentFence(h);
            body["confirmDiscardUnsaved"] = true;
            await h.Call("multi/woodland/new", body);
            var listed = await Listed(h);
            h.Check(listed["status"]!.ToString() == "incompatible" && listed["refusalCode"]!.ToString() == code &&
                    !listed["canLoad"]!.GetValue<bool>() && !listed["recoverable"]!.GetValue<bool>(),
                $"N3 {label}: the built-in v3 slot is listed incompatible with {code}, no load, no Restore backup ({Describe(listed)})");
        }
        // Back in the slot's own stand (Money Off) it is valid again: nothing about the slot changed.
        var back = JsonSerializer.SerializeToNode(new { choice = "ma-1-mixed", economyEnabled = false })!.AsObject();
        back["fence"] = await CurrentFence(h);
        back["confirmDiscardUnsaved"] = true;
        await h.Call("multi/woodland/new", back);
        h.Check((await Listed(h))["status"]!.ToString() == "valid", "N3 own stand again: the slot is valid and loadable");
        Console.WriteLine($"PASS save slot guard: {h.Checks - before} checks");
    }
}
