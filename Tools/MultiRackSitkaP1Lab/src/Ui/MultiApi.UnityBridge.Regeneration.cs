using SitkaP1.Core;

namespace SitkaP1.Ui;

// The rack snapshot's "regeneration" member: what the engine already holds about young trees and the forest floor, so the
// 3D walk can draw the floor the simulation has. This file only copies engine values. It estimates nothing, and an engine
// value that does not exist is null, never zero.
//
// What the data cannot say, so a reader must not claim it:
//  - One snapshot has no recent height gain, so it cannot show that a band is growing or stalled.
//  - A band leaves the engine when it dies back and also when it is promoted to a tree. A band that is missing from a later
//    snapshot has therefore not necessarily died.
//  - Abundance is an abstract amount, not a number of stems. Merged bands blur age and height.
internal sealed partial class PlayerApi
{
    private sealed record BridgeRegeneration(double? GridCellM, IEnumerable<BridgeGroundCell> Cells,
        IEnumerable<BridgeNaturalPlant>? NaturalPlants);

    // Light is the engine's Modelled Light Index of the current canopy, not a measured light percentage.
    // Bramble and bracken are cover from 0 to 1. Bands are natural Sitka spruce, Sessile oak and European beech.
    private sealed record BridgeGroundCell(int Column, int Row, float CentreXM, float CentreZM,
        float Light, float? Bramble, float? Bracken, IEnumerable<BridgeBand>? Bands);

    // Represented is false for the engine's one tiny remainder band per species, which cannot become a tree as it stands.
    // ExpectedBrowsedFraction and BrowseAssessmentYear are null until the engine has assessed the band.
    private sealed record BridgeBand(string SpeciesId, float HeightM, int EstablishYear, int OriginYear, float Abundance,
        bool Represented, float? ExpectedBrowsedFraction, int? BrowseAssessmentYear);

    // xM and zM are written as they appear on the wire: the serialiser would turn XM into xm.
    private sealed record BridgeNaturalPlant(string Id, string SpeciesId, int RackIndex, bool InBuffer, float xM, float zM,
        float HeightM, int EstablishYear);

    private static BridgeRegeneration RegenerationOf(MultiAreaCompositeUiSnapshot snapshot, int index, double bufferM) =>
        new(snapshot.Stage5?.Options.GridCellM, GroundCells(snapshot, index), NaturalPlants(snapshot, index, bufferM));

    // The walked rack only. The three lists share one lattice order, as in Core's MultiAreaEcologyBuilder.
    private static IEnumerable<BridgeGroundCell> GroundCells(MultiAreaCompositeUiSnapshot snapshot, int index)
    {
        var ground = snapshot.Readout.Areas[index].Ground;
        var sitkaCells = snapshot.Stage5?.Areas[index].Cells;
        var broadleafCells = snapshot.Phase2?.Areas[index].Cells;
        for (int c = 0; c < ground.Count; c++)
        {
            // The canopy readout, not Stage5Cell.Light: that one is the light of the latest yearly step, before any later Fell.
            var cell = ground[c];
            var floor = sitkaCells?[c];
            yield return new BridgeGroundCell(cell.Column, cell.Row, cell.CentreXM, cell.CentreZM, cell.LightIndex,
                floor?.Bramble, floor?.Bracken,
                floor is null ? null : Bands(floor, broadleafCells?[c], snapshot.Stage5!.Options.GridCellM));
        }
    }

    private static IEnumerable<BridgeBand> Bands(Stage5Cell sitka, Phase2CellBands? broadleaves, double gridCellM)
    {
        float threshold = Stage5CellScale.For(gridCellM).Threshold;
        BridgeBand Band(string speciesId, float heightM, int establishYear, int originYear, float abundance,
            float browsedFraction, int assessmentYear) =>
            new(speciesId, heightM, establishYear, originYear, abundance, abundance >= threshold,
                assessmentYear < 0 ? null : browsedFraction, assessmentYear < 0 ? null : assessmentYear);

        foreach (var b in sitka.Bands)
            if (b.Density > 0f)
                yield return Band(Phase2Species.SitkaId, b.Height, b.EstablishYear, b.OriginYear, b.Density,
                    b.LastBrowsedFraction, b.LastBrowseAssessmentYear);
        foreach (var b in broadleaves?.Bands ?? [])
            if (b.Density > 0f)
                yield return Band(b.SpeciesId, b.Height, b.EstablishYear, b.OriginYear, b.Density,
                    b.LastBrowsedFraction, b.LastBrowseAssessmentYear);
    }

    // Living natural Scots pine, Downy birch and Common alder that are not yet trees, in the rack and the same edge buffer as
    // trees. The engine keeps these apart from planted juveniles, so nothing here is also in plantedSaplings.
    // Null on a built-in stand, where the engine has no natural regeneration of these species at all.
    private static IEnumerable<BridgeNaturalPlant>? NaturalPlants(MultiAreaCompositeUiSnapshot snapshot, int index, double bufferM)
    {
        var pine = snapshot.Ecology?.ScotsPine;
        var birchAlder = snapshot.Ecology?.BirchAlder;
        if (pine is null && birchAlder is null) return null;

        var areas = snapshot.View.Areas;
        var rackOf = RackIndexByAreaId(areas);
        var plants = new List<BridgeNaturalPlant>();
        void Add(string id, string speciesId, string areaId, float xM, float zM, float heightM, int establishYear)
        {
            int rack = rackOf[areaId];
            if (rack == index || WithinBuffer(xM, zM, areas[index].Polygon, bufferM))
                plants.Add(new(id, speciesId, rack, rack != index, xM, zM, heightM, establishYear));
        }
        foreach (var r in pine?.Recruits ?? [])
            Add(r.RecruitId, ScotsPineLive.SpeciesId, r.AreaId, r.XM, r.ZM, r.HeightM, r.EstablishYear);
        foreach (var r in birchAlder?.Recruits ?? [])
            Add(r.RecruitId, r.SpeciesId, r.AreaId, r.XM, r.ZM, r.HeightM, r.EstablishYear);
        return plants.OrderBy(p => p.Id, StringComparer.Ordinal);
    }

    private static Dictionary<string, int> RackIndexByAreaId(IReadOnlyList<MultiAreaAreaView> areas) =>
        areas.Select((area, i) => (area.AreaId, i)).ToDictionary(p => p.AreaId, p => p.i, StringComparer.Ordinal);

    // The name each species has in plantedSaplings. The 3D reader draws SessileOak and EuropeanBeech and skips, with a count
    // in its log, any name it does not know. So a species added to the engine later is sent under its engine ID instead of
    // disappearing here. The engine refuses to plant Sitka spruce today; its name is reserved so that all six are fixed.
    internal static string PlantedSpeciesName(string speciesId) => speciesId switch
    {
        Phase2Species.OakId => "SessileOak",
        Phase2Species.BeechId => "EuropeanBeech",
        Phase2Species.SitkaId => "SitkaSpruce",
        ScotsPineLive.SpeciesId => "ScotsPine",
        BirchAlderLive.BirchSpeciesId => "DownyBirch",
        BirchAlderLive.AlderSpeciesId => "CommonAlder",
        _ => speciesId,
    };
}
