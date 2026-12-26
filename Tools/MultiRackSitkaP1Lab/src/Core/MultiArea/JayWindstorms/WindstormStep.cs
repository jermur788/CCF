using System.Globalization;
using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Core;

internal sealed class WindstormStep : IAnnualStep
{
    internal static readonly WindstormStep Instance = new();
    private WindstormStep() { }

    // Same cap and three-year half-life as the frozen Unity opening layer.
    private const float OpeningCap = 2f;
    private static readonly float AnnualOpeningDecay = MathF.Pow(0.5f, 1f / 3f);

    public string Name => "Windstorm";

    public void Run(YearInProgress progress)
    {
        var state = progress.JayWindstorms;
        if (state?.Options.StormModel != StormModelVersion.WindthrowV1) return;
        int yearAfter = checked(progress.Year + 1);
        var stage5 = progress.Start.Stage5!;
        int seed = unchecked((int)progress.WoodlandSeed);

        // Pre-validate cheap equivalents of BuildContexts (LightFields) and StormAdapter.Validate before the
        // occurrence roll so calm years keep every refusal (and zero RNG draws on refusal) without computing light
        // or storm contexts. Any non-finite position/crown/opening falls back to the full context path.
        StormResult result;
        if (!TryPrevalidate(progress, stage5, state, yearAfter))
        {
            var inputs = progress.BuildStage5Inputs(progress.WorkingAreas.Select(area => area.State.Trees).ToArray());
            var contexts = BuildContexts(stage5, inputs, state.RecentOpenings, terrain: progress.TerrainEcology);
            result = StormAdapter.Resolve(new StormRequest(state.Options.StormModel, yearAfter,
                seed, contexts, state.LastResolvedStormYear)
                { TerrainSiteHazard = progress.TerrainEcology is not null });
        }
        else
        {
            var rng = new NaturalProcessRandom();
            if (!StormAdapter.RollStormOccurs(rng, yearAfter, seed))
            {
                progress.JayWindstorms = state with
                {
                    LastResolvedStormYear = yearAfter,
                    RecentOpenings = DecayOpenings(state.RecentOpenings),
                };
                return;
            }

            var inputs = progress.BuildStage5Inputs(progress.WorkingAreas.Select(area => area.State.Trees).ToArray());
            var contexts = BuildContexts(stage5, inputs, state.RecentOpenings, terrain: progress.TerrainEcology);
            result = StormAdapter.ResolveTriggered(new StormRequest(state.Options.StormModel, yearAfter,
                seed, contexts, state.LastResolvedStormYear)
                { TerrainSiteHazard = progress.TerrainEcology is not null }, rng);
        }
        if (result.Refusal is { } refusal)
            throw new P1Refusal(refusal.Code.ToString(), refusal.Detail);

        var openings = new Dictionary<WindOpeningCell, float>(state.RecentOpenings);
        var storms = state.Storms;
        if (result.Event is { } storm)
        {
            storms = Array.AsReadOnly(storms.Append(new ResolvedWindstorm(storm.Year, storm.SeverityLevel,
                (float)storm.DirectionDegrees)).ToArray());
            if (result.Victims.Count > 0)
            {
                var byId = result.Victims.ToDictionary(victim => victim.TreeId, StringComparer.Ordinal);
                var areas = progress.WorkingAreas.Select(area =>
                {
                    var trees = area.State.Trees.Select(tree =>
                    {
                        if (!byId.TryGetValue(tree.TreeId, out var victim)) return tree;
                        var wood = victim.Deadwood;
                        progress.Deadwood.Add(new FallenDeadwoodRecord(wood.DeadwoodId, tree.TreeId, area.AreaId,
                            progress.Phase2Start!.SpeciesIdOf(tree.TreeId), tree.XM, tree.ZM, yearAfter, victim.MortalityCause,
                            wood.DbhCm, wood.HeightM, FallenDeadwoodRecord.StemVolumeM3(wood.DbhCm, wood.HeightM)));
                        AddOpening(openings, CellAt(tree.XM, tree.ZM, stage5.Options.GridCellM), victim.Opening.RecentOpeningIncrement);
                        return tree with { Death = new AnnualDeath(tree.TreeId, yearAfter, victim.MortalityCause, "uprooted") };
                    }).ToArray();
                    return area with { State = area.State with { Trees = Array.AsReadOnly(trees) } };
                }).ToArray();
                progress.WorkingAreas = Array.AsReadOnly(areas);
                progress.Woodland = CrownModel.Woodland(areas.SelectMany(area => area.State.Trees));
            }
        }

        progress.JayWindstorms = state with
        {
            LastResolvedStormYear = yearAfter,
            Storms = storms,
            RecentOpenings = DecayOpenings(openings),
        };
    }

    private static Dictionary<WindOpeningCell, float> DecayOpenings(IReadOnlyDictionary<WindOpeningCell, float> openings)
    {
        var decayed = new Dictionary<WindOpeningCell, float>();
        foreach (var pair in openings)
        {
            float value = pair.Value * AnnualOpeningDecay;
            if (value >= float.Epsilon) decayed[pair.Key] = value;
        }
        return decayed;
    }

    // Returns true when calm-year skip is safe (all reachable refusals checked in exact original order).
    // Returns false when a non-finite position/crown/opening needs full BuildContexts + StormAdapter.Resolve.
    private static bool TryPrevalidate(YearInProgress progress, MultiAreaStage5State stage5,
        MultiAreaJayWindstormsState state, int yearAfter)
    {
        CanopyLightEvaluator.RequireSupportedGrid(stage5.Options.GridCellM);
        if (progress.WorkingAreas.Count == 0)
            throw new P1Refusal("CanopyAreasRequired", "at least one area is required");

        // Mirrors CanopyLightEvaluator.LightFields duplicate-ID refusal (runs before StormAdapter.Validate).
        var seenAll = new HashSet<string>(StringComparer.Ordinal);
        foreach (var area in progress.WorkingAreas)
        {
            foreach (var tree in area.State.Trees)
            {
                if (tree is null) return false;
                if (!seenAll.Add(tree.TreeId))
                    throw new P1Refusal("CanopyTreeIdNotUnique", "tree IDs must be unique across the woodland: " + tree.TreeId);
            }
        }

        // Mirrors StormAdapter.Validate in exact order. EdgeFacing is always neutral from BuildContexts,
        // and duplicate living IDs were already refused above.
        if (yearAfter < 1)
            throw new P1Refusal(nameof(NaturalProcessRefusalCode.InvalidYear), NaturalProcessText.RefusalInvalidYear);
        if (state.LastResolvedStormYear is int last && last >= yearAfter)
            throw new P1Refusal(nameof(NaturalProcessRefusalCode.StormYearAlreadyResolved), NaturalProcessText.RefusalStormYearResolved);

        foreach (float opening in state.RecentOpenings.Values)
            if (!float.IsFinite(opening)) return false;

        var terrain = progress.TerrainEcology;
        foreach (var area in progress.WorkingAreas)
        {
            foreach (var tree in area.State.Trees)
            {
                if (!tree.IsLiving) continue;
                if (string.IsNullOrWhiteSpace(tree.TreeId) || area.AreaId is null ||
                    !float.IsFinite(tree.HeightM) || tree.HeightM <= 0f ||
                    !float.IsFinite(tree.DbhCm) || tree.DbhCm <= 0f)
                    throw new P1Refusal(nameof(NaturalProcessRefusalCode.InvalidTreeInput),
                        "invalid storm input for tree " + (tree.TreeId ?? "(null)"));
                if (!float.IsFinite(tree.XM) || !float.IsFinite(tree.ZM) ||
                    !float.IsFinite(tree.CrownRadiusM) || tree.CrownRadiusM < 0f)
                    return false;
                if (terrain is not null)
                {
                    float hazard = terrain.StormSiteHazardAt(tree.XM, tree.ZM);
                    if (!(hazard is >= StormVulnerability.MinTerrainSiteHazard and <= StormVulnerability.MaxTerrainSiteHazard))
                        throw new P1Refusal(nameof(NaturalProcessRefusalCode.StormSiteHazardNotNeutral),
                            NaturalProcessText.RefusalSiteNotNeutral);
                }
            }
        }
        return true;
    }

    internal static WindOpeningCell CellAt(float x, float z, double grid) =>
        new((int)Math.Floor(x / grid), (int)Math.Floor(z / grid));

    internal static void AddOpening(Dictionary<WindOpeningCell, float> openings, WindOpeningCell cell, float increment) =>
        openings[cell] = MathF.Min(OpeningCap, openings.GetValueOrDefault(cell) + increment);

    internal static StormTreeInput[] BuildContexts(MultiAreaStage5State stage5, IReadOnlyList<Stage5AreaInput> inputs,
        IReadOnlyDictionary<WindOpeningCell, float> openings, IEnumerable<CanopyLightCell>? lightCells = null,
        WoodlandTerrainEcology? terrain = null)
    {
        double grid = stage5.Options.GridCellM;
        lightCells ??= Phase2Annual.ModelLight(inputs, grid).Values.SelectMany(cells => cells);
        var light = lightCells.ToDictionary(cell => new WindOpeningCell(cell.Column, cell.Row), cell => cell.LightIndex);
        var living = inputs.SelectMany(area => area.Trees.Where(tree => tree.IsLiving)
            .Select(tree => (area.AreaId, Tree: tree, Cell: CellAt(tree.XM, tree.ZM, grid)))).ToArray();
        var woodland = living.Select(item => item.Tree).OrderBy(tree => tree.TreeId, StringComparer.Ordinal).ToArray();
        var byCell = living.ToLookup(item => item.Cell, item => item.Tree.HeightM);
        var topByCell = new Dictionary<WindOpeningCell, float>();
        var contexts = new StormTreeInput[living.Length];
        for (int i = 0; i < living.Length; i++)
        {
            var (areaId, tree, cell) = living[i];
            if (!topByCell.TryGetValue(cell, out float top))
            {
                var heights = Neighbourhood(cell).SelectMany(neighbour => byCell[neighbour]).OrderDescending().ToArray();
                top = (float)heights.Take((int)Math.Ceiling(heights.Length * 0.2)).Average(height => (double)height);
                topByCell.Add(cell, top);
            }
            if (!light.TryGetValue(cell, out float cellLight))
                cellLight = CanopyLightEvaluator.LightIndexAt(tree.XM, tree.ZM, woodland);
            float size = (float)grid;
            float recent = 0f;
            foreach (var neighbour in Neighbourhood(cell))
            {
                if (!openings.TryGetValue(neighbour, out float opening)) continue;
                float dx = MathF.Max(0f, MathF.Abs(tree.XM - (neighbour.Column + 0.5f) * size) - size * 0.5f);
                float dz = MathF.Max(0f, MathF.Abs(tree.ZM - (neighbour.Row + 0.5f) * size) - size * 0.5f);
                recent = MathF.Max(recent, opening * Math.Clamp(1f - MathF.Sqrt(dx * dx + dz * dz) / size, 0f, 1f));
            }
            contexts[i] = new StormTreeInput(tree.TreeId, areaId,
                string.Create(CultureInfo.InvariantCulture, $"{cell.Column},{cell.Row}"),
                tree.HeightM, tree.DbhCm, top, cellLight, recent,
                terrain?.StormSiteHazardAt(tree.XM, tree.ZM) ?? StormVulnerability.NeutralSiteHazard);
        }
        return contexts;
    }

    private static IEnumerable<WindOpeningCell> Neighbourhood(WindOpeningCell cell)
    {
        for (int row = cell.Row - 1; row <= cell.Row + 1; row++)
            for (int column = cell.Column - 1; column <= cell.Column + 1; column++)
                yield return new WindOpeningCell(column, row);
    }
}
