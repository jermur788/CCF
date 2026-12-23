using System.Text.Json;
using System.Text.Json.Nodes;

// Scenario 2 — Working Mixed Forest routes: the Starting Menu launch (woodland/new choice "scenario-2"), the read-only
// extraction rack options and the stage command, their refusals, and that every other woodland's payload stays as it was.
// The walk-lock guard of the stage route is covered by the registered POST inventory in Program.cs. Review round 2: every
// route that can put a staged rack's tree back (pending/add, Put back, Crop and Habitat swaps, the 3D walk) returns it to
// the rack with its remembered choice, and Approve then Execute records the rack.
internal static class ScenarioTwoApiTests
{
    private static JsonNode Fence(JsonNode v) => JsonSerializer.SerializeToNode(new
    {
        sessionId = v["sessionId"], source = v["source"], planStateRevision = v["planStateRevision"],
    })!;

    private static string? Code(JsonNode refusal) => (string?)refusal["refusal"]?["code"] ?? (string?)refusal["error"]?["code"];

    private static IEnumerable<JsonNode> Candidates(JsonNode options) =>
        options["sections"]!.AsArray().SelectMany(s => s!["candidates"]!.AsArray()).OfType<JsonNode>();

    private static JsonNode Candidate(JsonNode options, double centre) =>
        Candidates(options).Single(c => (double)c["centreXM"]! == centre);

    private static Dictionary<string, string> Choices(JsonNode payload) =>
        (payload["economy"]!["pendingFellDispositions"]?.AsArray() ?? new JsonArray()).OfType<JsonNode>()
            .ToDictionary(d => (string)d["treeId"]!, d => (string)d["disposition"]!);

    private static JsonNode Staged(JsonNode payload) => payload["economy"]!["extractionRacks"]!["staged"]!;

    // Edit plan and undo for rack orders (review B1/B2): the two return routes, their refusals, and Policy A on Load.
    private static async Task ReturnRoutes(Harness h, JsonNode view)
    {
        var staged = await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 10 });
        var orders = staged["view"]!["pending"]!.AsArray().OfType<JsonNode>().ToArray();
        int n = orders.Length;
        string leave = (string)orders[2]["treeId"]!, keep = (string)orders[10]["treeId"]!;
        var payload = await h.Call("multi/economy/disposition", new { fence = Fence(staged["view"]!), areaId = "MA-A", treeId = leave, disposition = "LeaveAsDeadwood" });
        payload = await h.Call("multi/economy/disposition", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = keep, disposition = "KeepForUse" });
        // A mixed plan: one ordinary thinning order in Rack 2, kept for own use.
        var thin = payload["view"]!["areas"]!.AsArray().Single(a => (string)a!["areaId"]! == "MA-B")!["trees"]!.AsArray().OfType<JsonNode>()
            .First(t => (bool?)t["isLiving"] == true && Math.Abs((double)t["xm"]! - 34) > 3);
        string thinId = (string)thin["treeId"]!;
        payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = thinId, reason = "Thinning" });
        payload = await h.Call("multi/economy/disposition", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = thinId, disposition = "KeepForUse" });
        var before = Choices(payload);
        h.Check(before.Count == 3, "three non-sale choices before approval");
        h.Check(Code(await h.Call("multi/extraction-rack/return-to-draft", new { fence = Fence(payload["view"]!) }, 409)) == "WorkPlanNotApproved",
            "return-to-draft needs an approved plan");
        var approved = await h.Call("multi/plan/approve", new { fence = Fence(payload["view"]!) });
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(approved["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave } } }, 409)) == "WorkPlanAlreadyApproved", "return-orders refuses an approved plan");
        var draft = await h.Call("multi/extraction-rack/return-to-draft", new { fence = Fence(approved["view"]!) });
        var after = Choices(draft);
        h.Check(draft["view"]!["approved"] is null && draft["view"]!["pending"]!.AsArray().Count == n + 1 &&
            (bool)Staged(draft)["isComplete"]! && !(bool)Staged(draft)["approved"]!, "Edit plan: every order back in draft, rack whole");
        h.Check(after.Count == 3 && before.All(p => after[p.Key] == p.Value), "Edit plan: every felling choice back");

        // Remove Fell Mark & Set as Crop Tree, then its undo through return-orders.
        payload = await h.Call("multi/pending/remove", new { fence = Fence(draft["view"]!), areaId = "MA-A", treeId = leave });
        h.Check(Staged(payload)["returnableTrees"]!.AsArray().Any(t => (string)t!["treeId"]! == leave), "a removed rack tree is offered back");
        payload = await h.Call("multi/crop/mark", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = leave });
        h.Check(Staged(payload)["returnableTrees"] is null, "a Crop Tree is not offered back");
        var outside = payload["view"]!["areas"]!.AsArray()[0]!["trees"]!.AsArray().OfType<JsonNode>()
            .First(t => (bool?)t["isLiving"] == true && Math.Abs((double)t["xm"]! - 10) > 3);
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = (string)outside["treeId"]! } } }, 409)) == "RackOrderNotFromRack", "an arbitrary tree is refused");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave, disposition = "Burn", removeCropMark = true } } }, 409)) == "EconomyDispositionUnknown",
            "an unknown choice is refused");
        foreach (var loose in new[] { "SellAndExtract, KeepForUse", "0", "2", "keepforuse", " KeepForUse" })
            h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
                orders = new[] { new { areaId = "MA-A", treeId = leave, disposition = loose, removeCropMark = true } } }, 409)) == "EconomyDispositionUnknown",
                $"only the three exact choice names are accepted (\"{loose}\" refused)");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave } } }, 409)) == "CropTreeRetained", "a Crop Tree needs its undo");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A" } } }, 409)) == "UnknownTreeId", "a tree ID is required");
        h.Check(JsonNode.DeepEquals(Fence(payload["view"]!), Fence((await h.Call("multi/view"))["view"]!)), "refusals change nothing");
        var undone = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = leave, disposition = "LeaveAsDeadwood", removeCropMark = true } } });
        h.Check((bool)Staged(undone)["isComplete"]! && !undone["view"]!["areas"]![0]!["cropTreeIds"]!.AsArray().Any(id => (string)id! == leave) &&
            Choices(undone)[leave] == "LeaveAsDeadwood" && Choices(undone).Count == 3, "undo: order, choice and rack back; Crop mark off");

        // Save and Load keep every order but not the choices (Policy A): the save format is unchanged.
        await h.Call("multi/save", new { fence = Fence(undone["view"]!), slot = "s2-rack-return", replaceExisting = false });
        var loaded = await h.Call("multi/load", new { fence = Fence(undone["view"]!), slot = "s2-rack-return" });
        h.Check(loaded["view"]!["pending"]!.AsArray().Count == n + 1 && (bool)Staged(loaded)["isComplete"]! && Choices(loaded).Count == 0,
            "Load: every order back in draft, choices at Sell & Extract (Policy A)");

        // A rack tree taken out before saving: after Load its earlier choice is unknown, so the payload names none and it
        // comes back as Sell & Extract, whether put back or re-added by hand.
        payload = await h.Call("multi/economy/disposition", new { fence = Fence(loaded["view"]!), areaId = "MA-A", treeId = keep, disposition = "KeepForUse" });
        payload = await h.Call("multi/pending/remove", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = keep });
        h.Check((string?)Returnable(payload, keep)?["knownDisposition"] == "KeepForUse", "before saving: the removed tree's choice is known");
        await h.Call("multi/save", new { fence = Fence(payload["view"]!), slot = "s2-rack-out", replaceExisting = false });
        loaded = await h.Call("multi/load", new { fence = Fence(payload["view"]!), slot = "s2-rack-out" });
        var unknown = Returnable(loaded, keep);
        h.Check(unknown is not null && unknown["knownDisposition"] is null && !(bool)Staged(loaded)["isComplete"]!,
            "after Load: the removed tree is offered back with no known choice");
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(loaded["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = keep } } });
        h.Check((bool)Staged(payload)["isComplete"]! && !Choices(payload).ContainsKey(keep), "after Load: put back as Sell & Extract");
    }

    // Review round 3 (R3-1, N9), the owner's regression: stage the rack, set Keep for Own Use, take the order out, save, load,
    // then re-add with the destination the player confirmed on screen (the page asks because the payload names none). The
    // Habitat variant goes back through habitat/unmark then pending/add with the confirmed destination. Approve and Execute
    // must record the rack and retain exactly the Keep volume. N9: the Extend Treatment rollback leaves an unknown
    // destination unknown and a known one known.
    private static async Task UnknownAfterLoadReAdd(Harness h, JsonNode view)
    {
        var created = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "scenario-2", economyEnabled = false, confirmDiscardUnsaved = true });
        var payload = await h.Call("multi/extraction-rack/stage", new { fence = Fence(created["view"]!), centreXM = 10 });
        var orders = payload["view"]!["pending"]!.AsArray().OfType<JsonNode>().ToArray();
        string reason = (string)orders[0]["reason"]!;
        int n = orders.Length;
        string fellTree = (string)orders[5]["treeId"]!, habTree = (string)orders[9]["treeId"]!, knownTree = (string)orders[13]["treeId"]!;
        foreach (var id in new[] { fellTree, habTree, knownTree })
            payload = await h.Call("multi/economy/disposition", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = id, disposition = "KeepForUse" });
        async Task<JsonNode> Post(string route, string treeId) => await h.Call(route, new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId });

        // N9 / R4-1, known this session: the rollback after an attempted Sell & Extract puts back the Keep for Own Use it had.
        payload = await Post("multi/pending/remove", knownTree);
        h.ExtendRollbackOfFell("MA-A", knownTree, "Thinning", "SellAndExtract");
        payload = await h.Call("multi/view");
        h.Check((string?)Returnable(payload, knownTree)?["knownDisposition"] == "KeepForUse", "Extend rollback: a known destination stays known");
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!), orders = new[] { new { areaId = "MA-A", treeId = knownTree } } });

        // Out of the rack: one plain, one then marked as a Habitat Tree. Both destinations are known before saving.
        payload = await Post("multi/pending/remove", fellTree);
        payload = await Post("multi/pending/remove", habTree);
        payload = await Post("multi/habitat/mark", habTree);
        h.Check((string?)Returnable(payload, fellTree)?["knownDisposition"] == "KeepForUse" &&
            (string?)Held(payload, habTree)?["mark"] == "HabitatTree" && (string?)Held(payload, habTree)?["knownDisposition"] == "KeepForUse",
            "before saving: the removed and the held tree both carry their known Keep for Own Use");
        await h.Call("multi/save", new { fence = Fence(payload["view"]!), slot = "s2-unknown-readd", replaceExisting = false });
        payload = await h.Call("multi/load", new { fence = Fence(payload["view"]!), slot = "s2-unknown-readd" });
        h.Check(payload["view"]!["pending"]!.AsArray().Count == n - 2 && Returnable(payload, fellTree) is { } r && r["knownDisposition"] is null &&
            Held(payload, habTree) is { } hd && hd["knownDisposition"] is null, "after Load: both destinations are unknown, so the page must ask");

        // N9 / R4-1, unknown after Load: the rollback must not turn it into a known destination, attempted or default.
        h.ExtendRollbackOfFell("MA-A", fellTree, "Thinning", "SellAndExtract");
        payload = await h.Call("multi/view");
        h.Check(payload["view"]!["pending"]!.AsArray().Count == n - 2 && Returnable(payload, fellTree) is { } ru && ru["knownDisposition"] is null,
            "Extend rollback: an unknown destination stays unknown");

        // The confirmed destination is checked strictly and only for a tree going back into the rack.
        h.Check(Code(await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = fellTree, reason = "Owner-selected felling",
            disposition = "0" }, 409)) == "EconomyDispositionUnknown", "pending/add: a loose destination name is refused");
        var outside = payload["view"]!["areas"]!.AsArray()[1]!["trees"]!.AsArray().OfType<JsonNode>().First(t => (bool?)t["isLiving"] == true);
        h.Check(Code(await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = (string)outside["treeId"]!,
            reason = "Thinning", disposition = "KeepForUse" }, 409)) == "RackOrderNotFromRack", "pending/add: a destination for a tree outside the rack is refused");
        h.Check(JsonNode.DeepEquals(Fence(payload["view"]!), Fence((await h.Call("multi/view"))["view"]!)), "the refusals change nothing");

        // Fell this tree after the player confirmed Keep for Own Use (what the page sends: return-orders with that destination).
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = fellTree, disposition = "KeepForUse" } } });
        h.Check(ReasonOf(payload, fellTree) == reason && Choices(payload).GetValueOrDefault(fellTree) == "KeepForUse",
            "Fell this tree with the confirmed destination: back in the rack as Keep for Own Use");
        // The Habitat question with the confirmed destination: habitat/unmark, then pending/add carrying it.
        payload = await Post("multi/habitat/unmark", habTree);
        payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = habTree,
            reason = "Owner-selected felling", disposition = "KeepForUse" });
        h.Check(ReasonOf(payload, habTree) == reason && Choices(payload).GetValueOrDefault(habTree) == "KeepForUse" && (bool)Staged(payload)["isComplete"]!,
            "Habitat: designation removed and back in the rack as Keep for Own Use; the rack is whole");

        int livingBefore = Living(payload);
        long retainedBefore = (long)payload["economy"]!["retainedTimber"]!["retainedTimberCm3"]!;
        var harvest = payload["economy"]!["activeQuote"]!["harvestJob"]!;
        var kept = harvest["stemDispositions"]!.AsArray().OfType<JsonNode>().Where(d => (string)d["disposition"]! == "KeepForUse").ToArray();
        long keepVolume = kept.Sum(d => (long)d["stemVolumeCm3"]!);
        h.Check(kept.Length == 2 && kept.All(d => (string)d["treeId"]! is var id && (id == fellTree || id == habTree)) &&
            (long)harvest["retainedStemVolumeCm3"]! == keepVolume && keepVolume > 0, "the quote keeps exactly the two confirmed trees");
        var approved = await h.Call("multi/plan/approve", new { fence = Fence(payload["view"]!) });
        var executed = await h.Call("multi/plan/execute", new { fence = Fence(approved["view"]!), planId = approved["view"]!["approved"]!["planId"],
            executionKey = approved["view"]!["approved"]!["executionKey"] });
        var cut = executed["economy"]!["extractionRacks"]!["executed"]!.AsArray().OfType<JsonNode>().ToArray();
        h.Check(cut.Length == 1 && (int)cut[0]["fellCount"]! == n && Living(executed) == livingBefore - n &&
            (long)executed["economy"]!["retainedTimber"]!["retainedTimberCm3"]! - retainedBefore == keepVolume,
            "Execute records the rack, fells all " + n + " trees and retains exactly the confirmed Keep volume");
    }

    // Review round 4 (R4-1): Extend Treatment's accept checks every rackDispositions entry before its first write. On a real
    // preview that puts staged extraction rack trees back, a request naming Sell & Extract for a tree whose Keep for Own Use
    // is remembered plus a destination for an ordinary proposed removal is refused with nothing changed: the same view and
    // fence (so the preview stays valid), and the Keep still remembered and returned. Conflicting duplicates and a custom
    // woodland are refused the same way; a valid request and an ordinary Accept still work.
    private static async Task ExtendAcceptAtomic(Harness h, JsonNode view)
    {
        var created = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "scenario-2", economyEnabled = false, confirmDiscardUnsaved = true });
        var payload = await h.Call("multi/extraction-rack/stage", new { fence = Fence(created["view"]!), centreXM = 10 });
        var rackIds = payload["view"]!["pending"]!.AsArray().OfType<JsonNode>().Select(o => (string)o["treeId"]!).ToHashSet();
        foreach (var id in rackIds.Skip(1))
            payload = await h.Call("multi/pending/remove", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = id });
        var sample = payload["view"]!["areas"]!.AsArray()[1]!["trees"]!.AsArray().OfType<JsonNode>().Where(t => (bool?)t["isLiving"] == true).Take(35);
        foreach (var t in sample)
            payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = (string)t["treeId"]!, reason = "Thinning" });
        async Task<JsonNode> Preview() => await h.Call("multi/extend-treatment/preview", new { fence = Fence(payload["view"]!), sourceRackId = "MA-B", targetRackIds = new[] { "MA-A" } });
        var proposed = (await Preview())["targets"]![0]!["removals"]!.AsArray().OfType<JsonNode>().Select(r => (string)r["treeId"]!).ToArray();
        // The rack tree comes before the ordinary removal in the proposal's step order, so an Accept that checked entries only
        // as it wrote would already have put the rack tree back when the ordinary entry is refused (the reviewer's case).
        string keepTree = proposed.First(id => rackIds.Contains(id) && Returnable(payload, id) is not null);
        string ordinary = proposed.Last(id => !rackIds.Contains(id));
        h.Check(Array.IndexOf(proposed, keepTree) < Array.IndexOf(proposed, ordinary), "Extend set-up: the rack tree is felled before the ordinary removal");
        // Remember Keep for Own Use for the rack tree: back with Keep, then out again.
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!), orders = new[] { new { areaId = "MA-A", treeId = keepTree, disposition = "KeepForUse" } } });
        payload = await h.Call("multi/pending/remove", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = keepTree });
        payload = await h.Call("multi/view");
        h.Check((string?)Returnable(payload, keepTree)?["knownDisposition"] == "KeepForUse", "Extend set-up: the rack tree's Keep for Own Use is remembered");
        var preview = await Preview();
        h.Check(preview["targets"]![0]!["removals"]!.AsArray().Any(r => (string)r!["treeId"]! == keepTree), "Extend set-up: the preview fells that rack tree again");
        string before = payload.ToJsonString();
        async Task<string?> Refused(object[] items) => Code(await h.Call("multi/extend-treatment/accept", new { fence = Fence(payload["view"]!), sourceRackId = "MA-B",
            targetRackIds = new[] { "MA-A" }, previewKey = (string)preview["previewKey"]!, rackDispositions = items }, 409));
        bool Unchanged(JsonNode now) => now.ToJsonString() == before;

        string? code = await Refused([new { areaId = "MA-A", treeId = keepTree, disposition = "SellAndExtract" }, new { areaId = "MA-A", treeId = ordinary, disposition = "KeepForUse" }]);
        var after = await h.Call("multi/view");
        h.Check(code == "RackOrderNotFromRack", "Extend accept: a destination for an ordinary proposed removal is refused before anything is written (" + code + ")");
        h.Check(Unchanged(after) && JsonNode.DeepEquals(Fence(after["view"]!), Fence(payload["view"]!)), "Extend accept refusal: identical view and fence");
        h.Check((string?)Returnable(after, keepTree)?["knownDisposition"] == "KeepForUse", "Extend accept refusal: the Keep for Own Use is still remembered");
        code = await Refused([new { areaId = "MA-A", treeId = keepTree, disposition = "KeepForUse" }, new { areaId = "MA-A", treeId = keepTree, disposition = "LeaveAsDeadwood" }]);
        h.Check(code == "RackDispositionConflict" && Unchanged(await h.Call("multi/view")), "Extend accept: two different destinations for one tree are refused, nothing changed (" + code + ")");
        // The preview is still valid: a correct request with a destination for the rack tree is applied in one Accept.
        var accepted = await h.Call("multi/extend-treatment/accept", new { fence = Fence(payload["view"]!), sourceRackId = "MA-B", targetRackIds = new[] { "MA-A" },
            previewKey = (string)preview["previewKey"]!, rackDispositions = new[] { new { areaId = "MA-A", treeId = keepTree, disposition = "LeaveAsDeadwood" } } });
        h.Check(Choices(accepted).GetValueOrDefault(keepTree) == "LeaveAsDeadwood" && ReasonOf(accepted, keepTree) == ReasonOf(payload, rackIds.First()) &&
            ReasonOf(accepted, ordinary) is not null, "Extend accept with a valid destination after the refusals: applied as sent, in the rack");
        // The remembered Keep returns as Keep when no destination is sent (a fresh copy of the same set-up: undo the Accept by hand).
        payload = await h.Call("multi/pending/remove", new { fence = Fence(accepted["view"]!), areaId = "MA-A", treeId = keepTree });
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!), orders = new[] { new { areaId = "MA-A", treeId = keepTree, disposition = "KeepForUse" } } });
        payload = await h.Call("multi/pending/remove", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = keepTree });
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!), orders = new[] { new { areaId = "MA-A", treeId = keepTree } } });
        var line = payload["economy"]!["activeQuote"]!["harvestJob"]!["stemDispositions"]!.AsArray().OfType<JsonNode>().SingleOrDefault(d => (string)d["treeId"]! == keepTree);
        h.Check((string?)line?["disposition"] == "KeepForUse", "the remembered Keep for Own Use returns as Keep in the quote");

        // A custom woodland: any rackDispositions entry is refused with nothing changed; an ordinary Accept works as before.
        object Recipe() => new { widthM = 40, lengthM = 40, laneCount = 2, startAgeYears = 25, stemsPerHa = 1800, seed = 7, speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 };
        payload = await h.Call("multi/woodland/new", new { fence = Fence(payload["view"]!), choice = "custom", recipe = Recipe(), economyEnabled = true, confirmDiscardUnsaved = true });
        foreach (var t in payload["view"]!["areas"]!.AsArray()[1]!["trees"]!.AsArray().OfType<JsonNode>().Where(t => (bool?)t["isLiving"] == true).Take(8))
            payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = (string)t["treeId"]!, reason = "Thinning" });
        preview = await Preview();
        var last = (string)preview["targets"]![0]!["removals"]!.AsArray().Last()!["treeId"]!;
        payload = await h.Call("multi/view");
        before = payload.ToJsonString();
        code = await Refused([new { areaId = "MA-A", treeId = last, disposition = "KeepForUse" }]);
        h.Check(code == "ExtractionRackScenarioOnly" && Unchanged(await h.Call("multi/view")), "custom woodland: Extend accept with a destination is refused, nothing changed (" + code + ")");
        var ordinaryAccept = await h.Call("multi/extend-treatment/accept", new { fence = Fence(payload["view"]!), sourceRackId = "MA-B", targetRackIds = new[] { "MA-A" },
            previewKey = (string)preview["previewKey"]! });
        h.Check(ordinaryAccept["view"]!["pending"]!.AsArray().Count == 8 + preview["targets"]![0]!["removals"]!.AsArray().Count, "custom woodland: an ordinary Extend accept works as before");
    }

    private static JsonNode? Returnable(JsonNode payload, string treeId) =>
        (Staged(payload)["returnableTrees"]?.AsArray() ?? new JsonArray()).OfType<JsonNode>().SingleOrDefault(t => (string)t["treeId"]! == treeId);

    private static JsonNode? Held(JsonNode payload, string treeId) =>
        (Staged(payload)["heldTrees"]?.AsArray() ?? new JsonArray()).OfType<JsonNode>().SingleOrDefault(t => (string)t["treeId"]! == treeId);

    private static string? ReasonOf(JsonNode payload, string treeId) =>
        (string?)payload["view"]!["pending"]!.AsArray().OfType<JsonNode>().SingleOrDefault(o => (string)o["treeId"]! == treeId)?["reason"];

    private static int Living(JsonNode payload) =>
        payload["view"]!["areas"]!.AsArray().Sum(a => a!["trees"]!.AsArray().Count(t => (bool?)t!["isLiving"] == true));

    // Review round 2 (R2-1, R2-2): every route that can put a staged rack's tree back in the plan, each with a non-sale
    // choice, on one fresh Scenario 2 woodland; then Approve and Execute must record the rack with every tree felled and
    // the Keep for Own Use volume retained. `swap` runs the same routes with Keep and Leave exchanged.
    private static async Task PutBackRoutes(Harness h, JsonNode view, bool swap)
    {
        string label = swap ? " (Leave/Keep swapped)" : "";
        var created = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "scenario-2", economyEnabled = false, confirmDiscardUnsaved = true });
        var payload = await h.Call("multi/extraction-rack/stage", new { fence = Fence(created["view"]!), centreXM = 10 });
        var orders = payload["view"]!["pending"]!.AsArray().OfType<JsonNode>().ToArray();
        string rackReason = (string)orders[0]["reason"]!;
        int n = orders.Length, livingBefore = Living(payload);
        long retainedBefore = (long)payload["economy"]!["retainedTimber"]!["retainedTimberCm3"]!;
        var trees = Enumerable.Range(0, 7).Select(i => (string)orders[3 + 4 * i]["treeId"]!).ToArray();
        string Dest(int i) => (i % 2 == 0) != swap ? "KeepForUse" : "LeaveAsDeadwood";
        for (int i = 0; i < trees.Length; i++)
            payload = await h.Call("multi/economy/disposition", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = trees[i], disposition = Dest(i) });
        async Task<JsonNode> Post(string route, string treeId, object? extra = null) => await h.Call(route, extra ?? new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId });
        async Task Out(int i)
        {
            payload = await Post("multi/pending/remove", trees[i]);
            var offered = Returnable(payload, trees[i]);
            h.Check(offered is not null && (string?)offered["knownDisposition"] == Dest(i) && !(bool)Staged(payload)["isComplete"]!,
                $"route {i}: the removed tree is offered back with its choice ({Dest(i)}){label}");
        }
        void Back(int i, string route)
        {
            h.Check(ReasonOf(payload, trees[i]) == rackReason && Choices(payload).GetValueOrDefault(trees[i]) == Dest(i) &&
                Returnable(payload, trees[i]) is null && Held(payload, trees[i]) is null,
                $"{route}: back in the extraction rack with {Dest(i)}{label}");
        }

        // 0. Re-added by hand: the tree button, middle click, competitor ticks and the Spacebar all post pending/add.
        await Out(0);
        payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = trees[0], reason = "Owner-selected felling" });
        Back(0, "pending/add by hand");
        // 1. Put back with no choice named: the remembered one.
        await Out(1);
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!), orders = new[] { new { areaId = "MA-A", treeId = trees[1] } } });
        Back(1, "Put back");
        // 2. Set as Crop Tree, then Crop mark off and re-added by hand.
        await Out(2);
        payload = await Post("multi/crop/mark", trees[2]);
        h.Check((string?)Held(payload, trees[2])?["mark"] == "CropTree" && Returnable(payload, trees[2]) is null, $"a Crop Tree is held, not offered back{label}");
        payload = await Post("multi/crop/unmark", trees[2]);
        h.Check((string?)Returnable(payload, trees[2])?["knownDisposition"] == Dest(2), $"Crop mark off: offered back with its choice{label}");
        payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = trees[2], reason = "Thinning" });
        Back(2, "Crop off then pending/add");
        // 3. Marked as Habitat Tree, then the Habitat confirm (habitat/unmark then pending/add).
        await Out(3);
        payload = await Post("multi/habitat/mark", trees[3]);
        h.Check((string?)Held(payload, trees[3])?["mark"] == "HabitatTree", $"a Habitat Tree is held{label}");
        payload = await Post("multi/habitat/unmark", trees[3]);
        payload = await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-A", treeId = trees[3], reason = "Owner-selected felling" });
        Back(3, "Habitat off then pending/add");
        // 4. Crop Tree undone in one step (Z): Crop mark off and the order back, no choice named.
        await Out(4);
        payload = await Post("multi/crop/mark", trees[4]);
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = trees[4], removeCropMark = true } } });
        Back(4, "Crop undo through return-orders");
        // 5 and 6. A 3D walk: Clear Mark takes a tree out, Fell puts it back, with its choice (the walk proposals route).
        await h.Call("unity-bridge/walk", new { rackIndex = 0, fence = Fence(payload["view"]!) });
        string lease = (string)(await h.Call("unity-bridge/lock", new { }))["leaseId"]!;
        var fence = Fence(payload["view"]!);
        foreach (int i in new[] { 5, 6 })
        {
            var cleared = await h.Call("unity-bridge/proposals", new { leaseId = lease, fence, proposals = new[] { new { treeId = trees[i], mark = "ClearMark" } } });
            h.Check((int)cleared["accepted"]! == 1, $"walk Clear Mark takes rack tree {i} out{label}");
            var felled = await h.Call("unity-bridge/proposals", new { leaseId = lease, fence = cleared["fence"]!, proposals = new[] { new { treeId = trees[i], mark = "PendingFell" } } });
            h.Check((int)felled["accepted"]! == 1, $"walk Fell puts rack tree {i} back{label}");
            fence = felled["fence"]!;
        }
        await h.Call("unity-bridge/unlock", new { leaseId = lease });
        payload = await h.Call("multi/view");
        Back(5, "walk Clear Mark then Fell");
        Back(6, "walk Clear Mark then Fell");

        // Several trees put back at once, one Keep and one Leave, each with its own choice.
        await Out(0);
        await Out(1);
        payload = await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(payload["view"]!),
            orders = new[] { new { areaId = "MA-A", treeId = trees[0] }, new { areaId = "MA-A", treeId = trees[1] } } });
        Back(0, "Put back several");
        Back(1, "Put back several");

        // The whole rack again; a rack reason is still refused for any other tree.
        var staged = Staged(payload);
        h.Check((bool)staged["isComplete"]! && payload["view"]!["pending"]!.AsArray().Count == n && staged["returnableTrees"] is null &&
            staged["heldTrees"] is null && payload["view"]!["pending"]!.AsArray().All(o => (string)o!["reason"]! == rackReason),
            $"every route ends with the whole rack staged{label}");
        var outside = payload["view"]!["areas"]!.AsArray()[1]!["trees"]!.AsArray().OfType<JsonNode>().First(t => (bool?)t["isLiving"] == true);
        h.Check(Code(await h.Call("multi/pending/add", new { fence = Fence(payload["view"]!), areaId = "MA-B", treeId = (string)outside["treeId"]!, reason = rackReason }, 409))
            == "RackReasonReserved", "a rack reason cannot be added to another tree");
        var harvest = payload["economy"]!["activeQuote"]!["harvestJob"]!;
        long keepVolume = harvest["stemDispositions"]!.AsArray().OfType<JsonNode>()
            .Where(d => (string)d["disposition"]! == "KeepForUse").Sum(d => (long)d["stemVolumeCm3"]!);
        int keeps = Enumerable.Range(0, trees.Length).Count(i => Dest(i) == "KeepForUse");
        h.Check((int)harvest["felledStemCount"]! == n && (long)harvest["retainedStemVolumeCm3"]! == keepVolume && keepVolume > 0 &&
            harvest["stemDispositions"]!.AsArray().Count(d => (string)d!["disposition"]! == "KeepForUse") == keeps,
            $"the quote fells every rack tree and retains the Keep volume{label}");

        var approved = await h.Call("multi/plan/approve", new { fence = Fence(payload["view"]!) });
        var executed = await h.Call("multi/plan/execute", new { fence = Fence(approved["view"]!), planId = approved["view"]!["approved"]!["planId"],
            executionKey = approved["view"]!["approved"]!["executionKey"] });
        var cut = executed["economy"]!["extractionRacks"]!["executed"]!.AsArray().OfType<JsonNode>().ToArray();
        h.Check(cut.Length == 1 && (double)cut[0]["centreXM"]! == 10 && (int)cut[0]["fellCount"]! == n, $"Execute records the rack{label}");
        h.Check(Living(executed) == livingBefore - n, $"Execute fells all {n} rack trees{label}");
        h.Check((long)executed["economy"]!["retainedTimber"]!["retainedTimberCm3"]! - retainedBefore == keepVolume,
            $"Execute retains exactly the Keep for Own Use volume{label}");
    }

    internal static async Task Run(Harness h)
    {
        var view = (await h.Call("multi/view"))["view"]!;

        // Other woodlands: no extraction rack payload and both routes refuse.
        object Recipe() => new { widthM = 40, lengthM = 40, laneCount = 2, startAgeYears = 25, stemsPerHa = 1800, seed = 7,
            speciesMix = "PureSitka", oakPercent = 0, beechPercent = 0 };
        var custom = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "custom", recipe = Recipe(),
            economyEnabled = true, confirmDiscardUnsaved = true });
        view = custom["view"]!;
        h.Check(custom["economy"] is JsonObject econ && !econ.ContainsKey("extractionRacks"), "other woodland: no extractionRacks field");
        h.Check(Code(await h.Call("multi/extraction-rack/options", new { fence = Fence(view) }, 409)) == "ExtractionRackScenarioOnly",
            "options refuse outside Scenario 2");
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 10 }, 409)) == "ExtractionRackScenarioOnly",
            "stage refuses outside Scenario 2");
        h.Check(Code(await h.Call("multi/extraction-rack/return-to-draft", new { fence = Fence(view) }, 409)) == "ExtractionRackScenarioOnly",
            "return-to-draft refuses outside Scenario 2");
        h.Check(Code(await h.Call("multi/extraction-rack/return-orders", new { fence = Fence(view),
            orders = new[] { new { areaId = "MA-A", treeId = "MA-A-0001" } } }, 409)) == "ExtractionRackScenarioOnly",
            "return-orders refuses outside Scenario 2");
        var plain = view["areas"]!.AsArray()[0]!["trees"]!.AsArray().OfType<JsonNode>().First(t => (bool?)t["isLiving"] == true);
        var added = await h.Call("multi/pending/add", new { fence = Fence(view), areaId = "MA-A", treeId = (string)plain["treeId"]!, reason = "Thinning" });
        h.Check(added["view"]!["pending"]!.AsArray().Count == 1 && (string?)added["view"]!["pending"]![0]!["reason"] == "Thinning" &&
            !added["economy"]!.AsObject().ContainsKey("extractionRacks"), "other woodland: pending/add as before, no rack fields");
        var removed = await h.Call("multi/pending/remove", new { fence = Fence(added["view"]!), areaId = "MA-A", treeId = (string)plain["treeId"]! });
        h.Check(removed["view"]!["pending"]!.AsArray().Count == 0 && !removed["economy"]!.AsObject().ContainsKey("extractionRacks"),
            "other woodland: pending/remove as before");
        h.Check(Code(await h.Call("multi/pending/add", new { fence = Fence(removed["view"]!), areaId = "MA-A", treeId = (string)plain["treeId"]!,
            reason = "Thinning", disposition = "KeepForUse" }, 409)) == "ExtractionRackScenarioOnly", "other woodland: pending/add refuses a destination");
        view = removed["view"]!;

        // Scenario 2 keeps its own settings: any option sent with it is refused and the woodland is unchanged.
        var fixedSettings = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "scenario-2", economyEnabled = true,
            confirmDiscardUnsaved = true }, 409);
        h.Check(Code(fixedSettings) == "ScenarioTwoFixedSettings" && JsonNode.DeepEquals(Fence(view), Fence(fixedSettings["view"]!)),
            "Scenario 2 refuses sent options and changes nothing");

        var created = await h.Call("multi/woodland/new", new { fence = Fence(view), choice = "scenario-2", economyEnabled = false,
            confirmDiscardUnsaved = true });
        view = created["view"]!;
        h.Check((string?)created["recipe"]!["presetId"] == "working-mixed-forest-v1" && (bool)created["economyEnabled"]! &&
            view["areas"]!.AsArray().Count == 3, "Scenario 2 launches the engine preset with Money on");
        h.Check(created["economy"]!["extractionRacks"]!["executed"]!.AsArray().Count == 0 &&
            created["economy"]!["extractionRacks"]!["staged"] is null, "no extraction racks yet");

        h.Check(Code(await h.Call("multi/quick-mark/stage", new { fence = Fence(view), scope = "rack", rackIndex = 0, previewKey = "any" }, 409))
            == "QuickMarkUnavailable", "Quick Mark is not offered in Scenario 2");

        // Options: read-only, nine offered positions, the €2,500 minimum on each quote.
        var options = await h.Call("multi/extraction-rack/options", new { fence = Fence(view) });
        var all = Candidates(options).ToArray();
        h.Check(all.Length == 9 && all.All(c => (bool)c["allowed"]! && (bool)c["quote"]!["minimumFeeApplied"]! &&
            (int)c["quote"]!["stemCount"]! == c["trees"]!.AsArray().Count && (double)c["widthM"]! == 4), "nine allowed positions");
        h.Check(options["planNote"] is null && (double)options["minimumSpacingM"]! == 14, "empty plan, 14 m minimum spacing");
        h.Check(JsonNode.DeepEquals(Fence(view), Fence((await h.Call("multi/view"))["view"]!)), "options change nothing");
        h.Check(!JsonSerializer.Serialize(options).Contains("Extraction rack v1", StringComparison.Ordinal), "no engine reason strings");

        // Stage: only an offered centre, only with a current fence.
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 31 }, 409)) == "ExtractionRackNotOffered",
            "an unoffered centre is refused");
        var stale = Fence(view);
        view = (await h.Call("multi/crop/mark", new { fence = stale, areaId = "MA-A", treeId = "MA-A-0001" }))["view"]!;
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = stale, centreXM = 34 }, 409)) is "PlayerPlanStateStale" or "StaleFence",
            "a stale fence is refused");
        view = (await h.Call("multi/crop/unmark", new { fence = Fence(view), areaId = "MA-A", treeId = "MA-A-0001" }))["view"]!;
        var stems = (int)Candidate(options, 34)["quote"]!["stemCount"]!;
        var staged = await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 34 });
        view = staged["view"]!;
        var rack = staged["economy"]!["extractionRacks"]!["staged"]!;
        h.Check(view["pending"]!.AsArray().Count == stems && (int)rack["expectedCount"]! == stems && (bool)rack["isComplete"]! &&
            !(bool)rack["approved"]! && (double)rack["northZM"]! == 80, "stage adds the offered rack as Pending orders");
        options = await h.Call("multi/extraction-rack/options", new { fence = Fence(view) });
        h.Check(options["planNote"] is not null && Candidates(options).All(c => !(bool)c["allowed"]! &&
            (string?)c["refusalCode"] == "RackRequiresEmptyPlan"), "a non-empty plan refuses every position");

        // Approve and Execute through the ordinary gate: the engine records the rack.
        var approved = (await h.Call("multi/plan/approve", new { fence = Fence(view) }))["view"]!;
        var executed = await h.Call("multi/plan/execute", new { fence = Fence(approved), planId = approved["approved"]!["planId"],
            executionKey = approved["approved"]!["executionKey"] });
        view = executed["view"]!;
        var cut = executed["economy"]!["extractionRacks"]!["executed"]!.AsArray().Single()!;
        h.Check((double)cut["centreXM"]! == 34 && (int)cut["fellCount"]! == stems && (double)cut["westXM"]! == 32, "Execute records the rack");
        options = await h.Call("multi/extraction-rack/options", new { fence = Fence(view) });
        var sections = options["sections"]!.AsArray();
        h.Check((double?)sections[1]!["existingRackCentreXM"] == 34 && (string?)Candidate(options, 46)["refusalCode"] == "RackSpacingTooClose" &&
            (bool)Candidate(options, 50)["allowed"]!, "spacing against the cut rack");
        h.Check(Code(await h.Call("multi/extraction-rack/stage", new { fence = Fence(view), centreXM = 46 }, 409)) == "RackSpacingTooClose",
            "stage refuses a position too close to the cut rack");
        await ReturnRoutes(h, view);
        view = (await h.Call("multi/view"))["view"]!;
        await PutBackRoutes(h, view, swap: false);
        view = (await h.Call("multi/view"))["view"]!;
        await PutBackRoutes(h, view, swap: true);
        view = (await h.Call("multi/view"))["view"]!;
        await UnknownAfterLoadReAdd(h, view);
        view = (await h.Call("multi/view"))["view"]!;
        await ExtendAcceptAtomic(h, view);
        Console.WriteLine($"PASS Scenario 2 launch, extraction rack options, stage, return routes and refusals ({h.Checks} checks)");
    }
}
