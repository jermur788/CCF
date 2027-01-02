using System.Text.Json;
using System.Text.Json.Nodes;

// The rack snapshot's "regeneration" member and the planted saplings of every species. Every expected value is read from the
// engine's own committed state (Harness.EngineRegeneration), not from a bridge or page DTO. Each kind of value must also
// occur at least once with a real, nonzero case, so an empty list can never pass as a match.
static class RegenerationTests
{
    private static readonly string[] RackKeys = ["stand", "rack", "bufferM", "fence", "workPlanApproved", "trees",
        "plantedSaplings", "stumps", "observeOnly", "walk", "objective", "progress", "rivalsOf", "regeneration", "plannedPlanting"];
    private static readonly string[] CellKeys = ["column", "row", "centreXM", "centreZM", "light", "bramble", "bracken", "bands"];
    private static readonly string[] BandKeys = ["speciesId", "heightM", "establishYear", "originYear", "abundance",
        "represented", "expectedBrowsedFraction", "browseAssessmentYear"];
    private static readonly string[] PlantKeys =
        ["id", "speciesId", "rackIndex", "inBuffer", "xM", "zM", "heightM", "establishYear"];

    // Written out here, not taken from the bridge. "rowan" stands for a species the bridge has never heard of.
    private static readonly Dictionary<string, string> PlantedNames = new()
    {
        ["sessile-oak"] = "SessileOak", ["beech"] = "EuropeanBeech", ["scots-pine"] = "ScotsPine",
        ["downy-birch"] = "DownyBirch", ["common-alder"] = "CommonAlder", ["sitka-spruce"] = "SitkaSpruce", ["rowan"] = "rowan",
    };

    private static JsonNode[] Items(JsonNode? list) => list!.AsArray().OfType<JsonNode>().ToArray();
    private static string Text(JsonNode node, string key) => node[key]!.GetValue<string>();
    private static float Number(JsonNode node, string key) => node[key]!.GetValue<float>();
    private static IEnumerable<string> Keys(JsonNode node) => node.AsObject().Select(p => p.Key);
    private static JsonNode Fence(JsonNode view) => JsonSerializer.SerializeToNode(new
    {
        sessionId = view["sessionId"], source = view["source"], planStateRevision = view["planStateRevision"],
    })!;

    // One woodland under test: the current page view, commands on it, and the kinds of value seen so far.
    private sealed class Stand(Harness h, JsonNode view)
    {
        public readonly HashSet<string> Seen = [];
        public JsonNode View = view;

        public async Task Do(string path, object body) => View = (await h.Call("multi/" + path, body))["view"]!;
        public Task Advance() => Do("year/advance", new { fence = Fence(View), consentToCancelWork = false });

        public async Task Execute()
        {
            await Do("plan/approve", new { fence = Fence(View) });
            await Do("plan/execute", new { fence = Fence(View), planId = View["approved"]!["planId"], executionKey = View["approved"]!["executionKey"] });
        }
    }

    public static async Task Run(Harness h)
    {
        int before = h.Checks;
        await SitkaOakAndBeechBands(h);
        await PineWoodland(h);
        await WetValley(h);
        Console.WriteLine($"PASS regeneration: ground cells, bands, natural plants and all planted species match the engine ({h.Checks - before} checks)");
    }

    private static async Task SitkaOakAndBeechBands(Harness h)
    {
        var stand = new Stand(h, (await h.Call("multi/view"))["view"]!);
        for (int year = 0; year <= 10; year++)
        {
            for (int rack = 0; rack < 2; rack++)
            {
                var snapshot = await CheckRack(h, stand, rack);
                h.Check(snapshot["regeneration"]!["naturalPlants"] is null, "a built-in stand has no natural pine, birch or alder to report");
            }
            if (year < 10) await stand.Advance();
        }
        // A Fell brightens the floor at once, before any new year. The snapshot must show the canopy as it is now.
        var mixed = stand.View["areas"]![1]!;
        var marked = Items(mixed["cropTreeIds"]).Concat(Items(mixed["habitatTreeIds"])).Select(id => id.ToString()).ToHashSet();
        foreach (var tree in Items(mixed["trees"]).Where(t => (bool)t["isLiving"]! && !marked.Contains(Text(t, "treeId"))).Take(12))
            await stand.Do("pending/add", new { fence = Fence(stand.View), areaId = mixed["areaId"], treeId = tree["treeId"], reason = "Light check." });
        await stand.Execute();
        stand.Seen.Remove("light differs from last yearly step");
        await CheckRack(h, stand, 1);
        h.Check(stand.Seen.Contains("light differs from last yearly step"), "light is the current canopy, not the last yearly step");
        h.SetCover(1, 0, .3f, .1f);
        var cover = (await CheckRack(h, stand, 1))["regeneration"]!["cells"]![0]!;
        h.Check(Number(cover, "bramble") == .3f && Number(cover, "bracken") == .1f, "bramble and bracken are not mixed up");
        foreach (string kind in new[] { "light", "bramble", "bracken" }.Concat(new[] { "sitka-spruce", "sessile-oak", "beech" }
                     .SelectMany(s => new[] { "represented", "remainder", "assessed", "not yet assessed", "browsed" }.Select(k => s + " " + k))))
            h.Check(stand.Seen.Contains(kind), "exercised: " + kind);
        Console.WriteLine("PASS regeneration bands, light, bramble and bracken over ten years and one Fell");
    }

    private static async Task PineWoodland(Harness h)
    {
        var stand = await Preset(h, "fm-064-scots-pine-sitka-two-zone-v1");
        // Natural pine needs a bright gap in one of the engine's good seed years.
        while (!(bool)(await h.Call("multi/view"))["ecology"]!["scotsPine"]!["nextYearIsGoodSeedYear"]!) await stand.Advance();
        await OpenGlade(stand);
        await stand.Execute();
        await stand.Advance();
        await CheckRack(h, stand, 0);
        await CheckRack(h, stand, 1);
        h.Check(stand.Seen.Contains("natural scots-pine") && stand.Seen.Contains("natural in buffer"), "exercised: natural Scots pine, in the rack and in the buffer");
        Console.WriteLine("PASS natural Scots pine");
    }

    private static async Task WetValley(Harness h)
    {
        var stand = await Preset(h, "fm-064-wet-valley-birch-alder-v1");
        // Year 0 is a good seed year for birch here and year 1 for alder, which also needs cleared ground.
        await OpenGlade(stand);
        await stand.Execute();
        await stand.Advance();
        var open = Items(h.EngineRegeneration()["sitka"]![0]!["cells"]).Where(InGlade).ToArray();
        foreach (var cell in open)
        {
            await stand.Do("clear/add", new { fence = Fence(stand.View), areaId = "MA-A", column = cell["column"], row = cell["row"] });
            await stand.Do("spot-clear/add", new { fence = Fence(stand.View), areaId = "MA-A", xM = cell["centreXM"], zM = cell["centreZM"] });
        }
        // Every species a player can plant. The engine itself refuses Sitka spruce.
        string[] species = ["sessile-oak", "beech", "scots-pine", "downy-birch", "common-alder"];
        for (int i = 0; i < species.Length; i++)
        {
            var at = new { x = Number(open[i * 3], "centreXM") + .9f, z = Number(open[i * 3], "centreZM") + .9f };
            await stand.Do("plant/add", new { fence = Fence(stand.View), areaId = "MA-A", speciesId = species[i], xM = at.x, zM = at.z });
            if (i % 2 == 0) await stand.Do("shelter/add", new { fence = Fence(stand.View), areaId = "MA-A", xM = at.x, zM = at.z });
        }
        var refused = await h.Call("multi/plant/add", new { fence = Fence(stand.View), areaId = "MA-A", speciesId = "sitka-spruce",
            xM = Number(open[1], "centreXM") + .9f, zM = Number(open[1], "centreZM") + .9f }, 409);
        h.Check(refused["refusal"]!["code"]!.ToString() == "Phase2SpeciesUnknown", "the engine does not plant Sitka spruce");
        await stand.Execute();

        var planted = Items((await CheckRack(h, stand, 0))["plantedSaplings"]);
        h.Check(planted.Select(p => Text(p, "species")).Order().SequenceEqual(species.Select(s => PlantedNames[s]).Order()) &&
            planted.Count(p => (bool)p["shelterActive"]!) == 3, "all five plantable species listed, three of them sheltered");
        for (int year = 2; year <= 10; year++)
        {
            await stand.Advance();
            await CheckRack(h, stand, 0);
            await CheckRack(h, stand, 1);
        }
        foreach (string kind in new[] { "natural downy-birch", "natural common-alder", "natural in buffer", "natural promoted left out",
                     "planted in buffer", "planted dead left out", "planted promoted left out" })
            h.Check(stand.Seen.Contains(kind), "exercised: " + kind);

        // A species that no command can plant today must still reach the 3D view, not disappear.
        var living = Items(h.EngineRegeneration()["planted"]).First(j => (bool)j["isActive"]!);
        h.CopyPlantedAs(Text(living, "juvenileId"), "PJ9001", "sitka-spruce");
        h.CopyPlantedAs(Text(living, "juvenileId"), "PJ9002", "rowan");
        var names = Items((await CheckRack(h, stand, 0))["plantedSaplings"]).ToDictionary(p => Text(p, "id"), p => Text(p, "species"));
        h.Check(names["PJ9001"] == "SitkaSpruce" && names["PJ9002"] == "rowan", "Sitka spruce and an unknown species are listed");
        Console.WriteLine("PASS natural birch and alder, planted saplings of every species");
    }

    private static async Task<Stand> Preset(Harness h, string presetId)
    {
        var stand = new Stand(h, (await h.Call("multi/view"))["view"]!);
        await stand.Do("woodland/new", new { fence = Fence(stand.View), choice = "preset", presetId, economyEnabled = false, confirmDiscardUnsaved = true });
        return stand;
    }

    private static bool InGlade(JsonNode cell) => Number(cell, "centreXM") is > 6 and < 16 && Number(cell, "centreZM") is > 28 and < 46;

    // Fell a patch across the first two racks, so its floor is bright in the middle and shaded at the edge.
    private static async Task OpenGlade(Stand stand)
    {
        foreach (var area in Items(stand.View["areas"]).Take(2))
            foreach (var tree in Items(area["trees"]).Where(t => (bool)t["isLiving"]! &&
                         Number(t, "xm") is > 4 and < 22 && Number(t, "zm") is > 27 and < 47))
                await stand.Do("pending/add", new { fence = Fence(stand.View), areaId = area["areaId"], treeId = tree["treeId"], reason = "Open a glade." });
    }

    // Read one rack and compare every regeneration value and planted sapling with the engine.
    private static async Task<JsonNode> CheckRack(Harness h, Stand stand, int index)
    {
        const double buffer = 25;
        var engine = h.EngineRegeneration();
        var rack = await h.Call($"unity-bridge/rack-snapshot?rack={index}");
        string where = $"rack {index}, year {rack["stand"]!["year"]}";
        void Check(bool ok, string label) => h.Check(ok, label + ", " + where);
        bool Same(JsonNode? actual, JsonNode? expected) => JsonNode.DeepEquals(actual, expected);
        Check(Keys(rack).SequenceEqual(RackKeys), "older rack fields keep their order and plannedPlanting is last");
        var regeneration = rack["regeneration"]!;
        Check(Keys(regeneration).SequenceEqual(["gridCellM", "cells", "naturalPlants"]) && (double)regeneration["gridCellM"]! == 2.5, "regeneration keys");

        var cells = Items(regeneration["cells"]);
        var canopy = Items(engine["canopy"]![index]!["light"]!["cells"]);
        var sitka = Items(engine["sitka"]![index]!["cells"]);
        var broadleaf = Items(engine["broadleaf"]![index]!["cells"]);
        Check(cells.Length > 0 && cells.Length == canopy.Length && cells.Length == sitka.Length && cells.Length == broadleaf.Length, "every ground cell");
        for (int c = 0; c < cells.Length; c++)
        {
            var cell = cells[c];
            Check(Keys(cell).SequenceEqual(CellKeys) && new[] { canopy[c], sitka[c], broadleaf[c] }.All(e =>
                    Same(cell["column"], e["column"]) && Same(cell["row"], e["row"])) &&
                Same(cell["centreXM"], sitka[c]["centreXM"]) && Same(cell["centreZM"], sitka[c]["centreZM"]), $"cell {c} place");
            Check(Same(cell["light"], canopy[c]["lightIndex"]) && Same(cell["bramble"], sitka[c]["bramble"]) &&
                Same(cell["bracken"], sitka[c]["bracken"]), $"cell {c} light, bramble and bracken");
            foreach (string key in new[] { "light", "bramble", "bracken" })
                if (Number(cell, key) > 0) stand.Seen.Add(key);
            if (!Same(cell["light"], sitka[c]["light"])) stand.Seen.Add("light differs from last yearly step");

            var bands = Items(cell["bands"]);
            var expected = Items(sitka[c]["bands"]).Select(b => (Species: "sitka-spruce", Band: b))
                .Concat(Items(broadleaf[c]["bands"]).Select(b => (Species: Text(b, "speciesId"), Band: b))).ToArray();
            Check(bands.Length == expected.Length, $"cell {c} sends each band separately");
            for (int b = 0; b < bands.Length; b++)
            {
                var (actual, (speciesId, band)) = (bands[b], expected[b]);
                // 0.0025 is the engine's 0.01 threshold for a 5 m cell on this 2.5 m grid.
                bool represented = Number(band, "density") >= .0025f, assessed = (int)band["lastBrowseAssessmentYear"]! >= 0;
                Check(Keys(actual).SequenceEqual(BandKeys) && Text(actual, "speciesId") == speciesId &&
                    Same(actual["heightM"], band["height"]) && Same(actual["establishYear"], band["establishYear"]) &&
                    Same(actual["originYear"], band["originYear"]) && Same(actual["abundance"], band["density"]) &&
                    (bool)actual["represented"]! == represented &&
                    Same(actual["expectedBrowsedFraction"], assessed ? band["lastBrowsedFraction"] : null) &&
                    Same(actual["browseAssessmentYear"], assessed ? band["lastBrowseAssessmentYear"] : null), $"cell {c} band {b}");
                stand.Seen.Add(speciesId + (represented ? " represented" : " remainder"));
                stand.Seen.Add(speciesId + (assessed ? " assessed" : " not yet assessed"));
                if (assessed && Number(actual, "expectedBrowsedFraction") > 0) stand.Seen.Add(speciesId + " browsed");
            }
        }

        // The preset racks are rectangles, so the distance to their bounds is the distance to the rack.
        var bounds = rack["rack"]!["bounds"]!;
        double Outside(JsonNode p, string low, string high, string axis) =>
            Math.Max(0, Math.Max((double)bounds[low]! - Number(p, axis), Number(p, axis) - (double)bounds[high]!));
        bool Near(JsonNode p) => Math.Pow(Outside(p, "minXM", "maxXM", "xm"), 2) + Math.Pow(Outside(p, "minZM", "maxZM", "zm"), 2) <= buffer * buffer;
        string areaId = Text(rack["rack"]!, "areaId");

        var recruits = Items(engine["pine"] ?? new JsonArray()).Select(r => (Species: "scots-pine", Plant: r))
            .Concat(Items(engine["birchAlder"] ?? new JsonArray()).Select(r => (Species: Text(r, "speciesId"), Plant: r))).ToArray();
        if (recruits.Any(r => r.Plant["promotedTreeId"] is not null)) stand.Seen.Add("natural promoted left out");
        var natural = Items(regeneration["naturalPlants"] ?? new JsonArray()).ToDictionary(p => Text(p, "id"));
        var expectedNatural = recruits.Where(r => (bool)r.Plant["isActive"]! && Near(r.Plant)).ToArray();
        Check(natural.Keys.ToHashSet().SetEquals(expectedNatural.Select(r => Text(r.Plant, "recruitId"))), "every living natural plant and no other");
        foreach (var (speciesId, plant) in expectedNatural)
        {
            var actual = natural[Text(plant, "recruitId")];
            bool inBuffer = Text(plant, "areaId") != areaId;
            Check(Keys(actual).SequenceEqual(PlantKeys) && Text(actual, "speciesId") == speciesId && (bool)actual["inBuffer"]! == inBuffer &&
                Text(stand.View["areas"]![(int)actual["rackIndex"]!]!, "areaId") == Text(plant, "areaId") &&
                Same(actual["xM"], plant["xm"]) && Same(actual["zM"], plant["zm"]) && Same(actual["heightM"], plant["heightM"]) &&
                Same(actual["establishYear"], plant["establishYear"]), "natural plant " + actual["id"]);
            stand.Seen.Add("natural " + speciesId);
            if (inBuffer) stand.Seen.Add("natural in buffer");
        }

        var saplings = Items(rack["plantedSaplings"]).ToDictionary(p => Text(p, "id"));
        var expectedPlanted = Items(engine["planted"]).Where(j => (bool)j["isActive"]! && Near(j)).ToArray();
        Check(saplings.Keys.ToHashSet().SetEquals(expectedPlanted.Select(j => Text(j, "juvenileId"))) && !saplings.Keys.Any(natural.ContainsKey),
            "every living planted sapling, and no natural plant counted as planted");
        if (Items(engine["planted"]).Any(j => !(bool)j["alive"]!)) stand.Seen.Add("planted dead left out");
        if (Items(engine["planted"]).Any(j => j["promotedTreeId"] is not null)) stand.Seen.Add("planted promoted left out");
        foreach (var juvenile in expectedPlanted)
        {
            var actual = saplings[Text(juvenile, "juvenileId")];
            Check(Text(actual, "species") == PlantedNames[Text(juvenile, "speciesId")] && Same(actual["xM"], juvenile["xm"]) &&
                Same(actual["zM"], juvenile["zm"]) && Same(actual["heightM"], juvenile["heightM"]), "planted " + actual["id"]);
            // The current 3D reader (RackSaplings.cs) ends the walk on any entry that breaks these rules, whatever its species.
            Check(Keys(actual).SequenceEqual(["id", "species", "xM", "zM", "heightM", "hasShelter", "shelterActive"]) &&
                Text(actual, "id").Length <= 256 && Text(actual, "species").Trim() != "" && Number(actual, "heightM") > 0 &&
                ((bool)actual["hasShelter"]! || !(bool)actual["shelterActive"]!), "3D reader rules for " + actual["id"]);
            if (Text(juvenile, "areaId") != areaId) stand.Seen.Add("planted in buffer");
        }
        return rack;
    }
}
