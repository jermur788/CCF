using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;

// What Management's engine reports about young trees and the forest floor of the walked rack: the
// rack snapshot's "regeneration" member, read once when the rack is planted. Nothing here grows,
// lights or judges anything. A value the engine does not have is null here too, never zero.
//
// The floor is scenery, so odd data must never stop the walk: an odd item is left out and counted,
// and only a member that cannot be read at all is ignored as a whole.
internal sealed class RackRegeneration
{
    // One natural Sitka spruce, oak or beech band of a cell. Abundance is an abstract amount, not a
    // number of stems. Represented is false for the engine's tiny remainder, which is not shown.
    internal readonly struct Band
    {
        public readonly string Species;
        public readonly float HeightM, Abundance;
        public readonly int EstablishYear, OriginYear;
        public readonly bool Represented;
        public Band(string species, float heightM, int establishYear, int originYear, float abundance, bool represented) =>
            (Species, HeightM, EstablishYear, OriginYear, Abundance, Represented) =
            (species, heightM, establishYear, originYear, abundance, represented);
    }

    internal sealed class Cell
    {
        public int Column, Row;
        public Vector2 Centre;
        // Light is a modelled index of the current canopy, not a measured percentage.
        public float? Light, Bramble, Bracken;
        public readonly List<Band> Bands = new();
    }

    // One natural Scots pine, downy birch or common alder, which the engine tracks by itself.
    internal readonly struct NaturalPlant
    {
        public readonly string Id, Species;
        public readonly float X, Z, HeightM;
        public NaturalPlant(string id, string species, float x, float z, float heightM) =>
            (Id, Species, X, Z, HeightM) = (id, species, x, z, heightM);
    }

    public readonly List<Cell> Cells = new();
    public readonly List<NaturalPlant> Plants = new();
    // The side of a cell in metres: the engine's own, or else the spacing of the cells. 0 if neither is known.
    public float CellM { get; private set; }
    // Items of a species this build has no model for, and items that could not be read.
    public int Unknown { get; private set; }
    public int Odd { get; private set; }

    readonly Dictionary<(int column, int row), Cell> lattice = new();
    Vector2 corner;

    // Null when an older Management sends nothing: the walk then looks as it always has.
    public static RackRegeneration Read(JToken token)
    {
        if (token == null || token.Type == JTokenType.Null) return null;
        if (token is not JObject data || data["cells"] is not JArray cells)
        {
            Debug.Log("CCF_RACK_REGENERATION ignored: it could not be read");
            return null;
        }
        var read = new RackRegeneration();
        foreach (var item in cells) read.AddCell(item);
        read.Lay(read.Optional(data["gridCellM"], .5f, 20));
        if (data["naturalPlants"] is JArray plants)
        {
            var ids = new HashSet<string>();
            foreach (var item in plants) read.AddPlant(item, ids);
        }
        else if (data["naturalPlants"] is { Type: not JTokenType.Null }) read.Odd++;
        return read;
    }

    void AddCell(JToken item)
    {
        if (item is not JObject || !Whole(item["column"], out int column) || !Whole(item["row"], out int row) ||
            !Number(item["centreXM"], -5000, 5000, out float x) || !Number(item["centreZM"], -5000, 5000, out float z) ||
            lattice.ContainsKey((column, row)))
        {
            Odd++;
            return;
        }
        var cell = new Cell {
            Column = column, Row = row, Centre = new Vector2(x, z), Light = Optional(item["light"], 0, 1),
            Bramble = Optional(item["bramble"], 0, 1), Bracken = Optional(item["bracken"], 0, 1)
        };
        lattice.Add((column, row), cell);
        Cells.Add(cell);
        if (item["bands"] is JArray bands) foreach (var band in bands) AddBand(cell, band);
        else if (item["bands"] is { Type: not JTokenType.Null }) Odd++;
    }

    void AddBand(Cell cell, JToken item)
    {
        if (item is not JObject || !Named(item["speciesId"], out string species) || !Number(item["heightM"], .001f, 100, out float height) ||
            !Whole(item["establishYear"], out int established) || !Whole(item["originYear"], out int origin) ||
            !Number(item["abundance"], 0, 1000, out float abundance) || item["represented"]?.Type != JTokenType.Boolean) Odd++;
        else if (RackYoungForms.Sapling(species) == null) Unknown++;
        else cell.Bands.Add(new Band(species, height, established, origin, abundance, (bool)item["represented"]));
    }

    void AddPlant(JToken item, HashSet<string> ids)
    {
        if (item is not JObject || !Named(item["id"], out string id) || !Named(item["speciesId"], out string species) ||
            !Number(item["xM"], -5000, 5000, out float x) || !Number(item["zM"], -5000, 5000, out float z) ||
            !Number(item["heightM"], .001f, 100, out float height) || !ids.Add(id)) Odd++;
        else if (RackYoungForms.Sapling(species) == null) Unknown++;
        else Plants.Add(new NaturalPlant(id, species, x, z, height));
    }

    // Find the grid the cells stand on, so that a point on the ground finds its cell.
    void Lay(float? size)
    {
        if (Cells.Count == 0) return;
        var first = Cells[0];
        if (size == null)
            foreach (var cell in Cells)
            {
                float spacing = cell.Column != first.Column ? (cell.Centre.x - first.Centre.x) / (cell.Column - first.Column) :
                    cell.Row != first.Row ? (cell.Centre.y - first.Centre.y) / (cell.Row - first.Row) : 0;
                if (spacing is < .5f or > 20) continue;
                size = spacing;
                break;
            }
        if (size == null) return;
        CellM = size.Value;
        corner = first.Centre - new Vector2(first.Column + .5f, first.Row + .5f) * CellM;
    }

    public Cell At(float x, float z) => CellM > 0 && lattice.TryGetValue(
        (Mathf.FloorToInt((x - corner.x) / CellM), Mathf.FloorToInt((z - corner.y) / CellM)), out var cell) ? cell : null;

    // How bright to draw the floor at a point, from 0 to 1, and how far that is known. Blends the
    // four nearest cells, and fades out over the last half cell where the reported ground ends.
    public (float tone, float known) Brightness(float x, float z)
    {
        if (CellM <= 0) return (0, 0);
        float u = (x - corner.x) / CellM - .5f, v = (z - corner.y) / CellM - .5f;
        int column = Mathf.FloorToInt(u), row = Mathf.FloorToInt(v);
        float tone = 0, known = 0;
        for (int j = 0; j <= 1; j++)
        for (int i = 0; i <= 1; i++)
        {
            if (!lattice.TryGetValue((column + i, row + j), out var cell) || cell.Light is not float light) continue;
            float weight = Mathf.Abs(1 - i - (u - column)) * Mathf.Abs(1 - j - (v - row));
            tone += weight * Tone(light);
            known += weight;
        }
        return known > 0 ? (tone / known, known) : (0, 0);
    }

    // A display curve only: the eye tells dim places apart better than bright ones.
    internal static float Tone(float light) => Mathf.Sqrt(light);

    float? Optional(JToken value, float least, float most)
    {
        if (value == null || value.Type == JTokenType.Null) return null;
        if (Number(value, least, most, out float number)) return number;
        Odd++;
        return null;
    }

    static bool Number(JToken value, float least, float most, out float number)
    {
        number = 0;
        if (value is not JValue { Value: double or long } plain) return false;
        number = Convert.ToSingle(plain.Value);
        return number >= least && number <= most;   // Also false for NaN.
    }

    static bool Whole(JToken value, out int number)
    {
        bool whole = value is JValue { Value: long and >= -100000 and <= 100000 };
        number = whole ? (int)value : 0;
        return whole;
    }

    static bool Named(JToken value, out string text)
    {
        text = value?.Type == JTokenType.String ? (string)value : null;
        return !string.IsNullOrWhiteSpace(text) && text.Length <= 256;
    }
}
