using System.Runtime.CompilerServices;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;

[assembly: InternalsVisibleTo("SitkaP1.Core.Tests")] // ScenarioTwoHillsideTests drives the real launch route.

namespace SitkaP1.Ui;

/// <summary>
/// <c>GET api/multi/scenario-two</c>: what the Scenario 2 woodland now on screen is (version, systems, species shares) and,
/// for the hillside version, its ground per 2.5 m cell and its two starting extraction racks. Read-only and Core's own values;
/// any other woodland is answered with a 409 notice. The ordinary view carries none of this, so its bytes do not change.
/// </summary>
internal sealed partial class PlayerApi
{
    private Task ReadScenarioTwoAsync(HttpContext context)
    {
        if (context.Request.Query.Count > 0)
            return WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest",
                "scenario-two does not accept query parameters; nothing changed");
        MultiAreaFence fence;
        ScenarioTwoReadout? scenario;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            fence = FenceOf(active.Adapter.Read());
            scenario = active.Session.ReadScenarioTwo();
        }
        if (scenario is null)
            return WriteJsonAsync(context, StatusCodes.Status409Conflict, new MultiReadOnlyRefusalPayload(fence,
                new Notice("ScenarioTwoOnly", "this woodland is not Scenario 2 — Working Mixed Forest")));
        return WriteJsonAsync(context, StatusCodes.Status200OK, ProjectScenarioTwo(fence, scenario));
    }

    private static MultiScenarioTwoPayload ProjectScenarioTwo(MultiAreaFence fence, ScenarioTwoReadout s) => new(fence, s.PresetId,
        s.Version, s.Title, s.Badge, s.AreaHa, s.WidthM, s.LengthM, s.RackCount, s.StartAgeYears, s.StartingStems, s.LivingStems,
        s.Systems, s.Species.Select(p => new MultiScenarioTwoSpeciesDto(p.SpeciesId, p.Label, p.StartingStems, p.StartingPercent,
            p.LivingStems, p.LivingPercent, p.Site)).ToArray(),
        s.CreationRacks.Select(CreationRackDto).ToArray(), s.Ground);

    // A rack that was already clear when the woodland was created, in the same shape as a rack the player has cut.
    private static MultiCreationExtractionRackDto CreationRackDto(CreationExtractionRack r) => new(r.CentreXM, r.CentreXM - r.WidthM / 2,
        r.CentreXM + r.WidthM / 2, 0, r.LengthM, r.WidthM, r.Access);

    private sealed record MultiScenarioTwoPayload(MultiAreaFence Fence, string PresetId, int Version, string Title, string Badge,
        double AreaHa, int WidthM, int LengthM, int RackCount, int StartAgeYears, int StartingStems, int LivingStems,
        ScenarioTwoSystems Systems, IReadOnlyList<MultiScenarioTwoSpeciesDto> Species,
        IReadOnlyList<MultiCreationExtractionRackDto> CreationRacks,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ScenarioTwoGround? Ground);

    private sealed record MultiScenarioTwoSpeciesDto(string SpeciesId, string Label, int StartingStems, double StartingPercent,
        int LivingStems, double LivingPercent,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ScenarioTwoSpeciesSite? Site);

    private sealed record MultiCreationExtractionRackDto(
        [property: JsonPropertyName("centreXM")] double CentreXM,
        [property: JsonPropertyName("westXM")] double WestXM,
        [property: JsonPropertyName("eastXM")] double EastXM,
        [property: JsonPropertyName("southZM")] double SouthZM,
        [property: JsonPropertyName("northZM")] double NorthZM,
        double WidthM,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ExtractionRackAccess? Access);
}
