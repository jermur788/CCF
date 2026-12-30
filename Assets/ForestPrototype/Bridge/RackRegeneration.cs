using System;
using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using UnityEngine;

// What Management's engine reports about young trees and the forest floor of the walked rack: the
// rack snapshot's "regeneration" member, read once when the rack is planted. Nothing here grows,
// lights or judges anything. A value the engine does not have is null here too, never zero.
//
// The floor is scenery, so odd data must never stop the walk: an odd item is left out and counted,
// and moves nothing else. The member is ignored as a whole only if it cannot be read at all, or if
// its cells do not agree on one grid.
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
        public int Column, Row, Rack;
        public string AreaId;
        public RackMapSummary Footprint;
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
    // The side of a cell in metres: the engine's own, or else the one the cells agree on. 0 without cells.
    public float CellM { get; private set; }
    // Items of a species this build has no model for, and items that could not be read or contradict the rest.
    public int Unknown { get; private set; }
    public int Odd { get; private set; }

    // The farthest coordinate to accept. The engine's own limit is 10 km from its origin.
    const float Farthest = 20000;
    // How far a centre may be from its place on the grid. Rounding at 20 km is below 1 mm.
    const float CentreSlackM = .005f;

    readonly Dictionary<(int column, int row), Cell> lattice = new();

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
        if (!read.Lay(cells, read.Optional(data["gridCellM"], .5f, 20)))
        {
            Debug.Log("CCF_RACK_REGENERATION ignored: its cells do not stand on one grid");
            return null;
        }
        if (data["naturalPlants"] is JArray plants) foreach (var item in plants) read.AddPlant(item);
        else if (data["naturalPlants"] is { Type: not JTokenType.Null }) read.Odd++;
        return read;
    }

    // Merge only cells on the same lattice. Keep the original reading in
    // any overlap. Individual plants are already included in the tree buffer.
    public bool Include(RackRegeneration other, RackMapSummary map, string areaId)
    {
        if (other.CellM <= 0 || CellM > 0 && Mathf.Abs(other.CellM - CellM) > .00001f) return false;
        int previous = Cells.Count;
        foreach (var cell in other.Cells)
        {
            if (!map.Contains(cell.Centre) || lattice.ContainsKey((cell.Column, cell.Row))) continue;
            CellM = other.CellM;
            cell.Rack = map.Rack;
            cell.Footprint = map;
            cell.AreaId = areaId;
            lattice.Add((cell.Column, cell.Row), cell);
            Cells.Add(cell);
        }
        return Cells.Count > previous;
    }

    // The engine lays every rack on one grid from the world's origin: the centre of a cell is its
    // column and row, plus a half, times the cell's size. A cell that says otherwise is wrong in its
    // centre or its index, and nothing tells which, so it is left out before it can take another
    // cell's place. A cell whose own column and row ask for different sizes is wrong on any grid, so
    // it has no say in the size either. False if the cells speak for more than one grid with none
    // ahead, if they disagree with the size the engine states, or if more cells are wrong than right.
    bool Lay(JArray items, float? stated)
    {
        if (items.Count == 0) return true;
        var found = new List<(JToken item, int column, int row, float x, float z)>();
        var sizes = new List<float>();
        int readable = 0;
        foreach (var item in items)
        {
            if (item is not JObject || !Whole(item["column"], out int column) || !Whole(item["row"], out int row) ||
                !Number(item["centreXM"], -Farthest, Farthest, out float x) || !Number(item["centreZM"], -Farthest, Farthest, out float z))
            {
                Odd++;
                continue;
            }
            readable++;
            if (!OneSize(column, x, row, z))
            {
                Odd++;
                continue;
            }
            found.Add((item, column, row, x, z));
            sizes.Add(x / (column + .5f));   // The size this cell speaks for.
        }
        if (found.Count == 0) return false;
        // The middle one of all sizes is right as long as most of them are. The stated size counts as one more.
        if (stated is float own) sizes.Add(own);
        sizes.Sort();
        float size = sizes[sizes.Count / 2];
        if (size is < .5f or > 20 || stated is float said && Mathf.Abs(said - size) > 1e-6f * size) return false;
        CellM = stated ?? size;

        bool Fits(int index, float centre) => Math.Abs((index + .5) * CellM - centre) <= CentreSlackM;
        int right = 0;
        foreach (var (item, column, row, x, z) in found)
        {
            if (!Fits(column, x) || !Fits(row, z))
            {
                Odd++;
                continue;
            }
            right++;
            AddCell(item, column, row, new Vector2(x, z));
        }
        int agree = stated == null ? right : right + 1;
        return 2 * agree > sizes.Count && 2 * right >= readable;
    }

    // Whether some size of cell puts both coordinates where the column and the row say.
    static bool OneSize(int column, float x, int row, float z)
    {
        (double least, double most) Sizes(int index, float centre)
        {
            double half = index + .5, size = centre / half, slack = CentreSlackM / Math.Abs(half);
            return (size - slack, size + slack);
        }
        var (a, b) = (Sizes(column, x), Sizes(row, z));
        return a.least <= b.most && b.least <= a.most;
    }

    void AddCell(JToken item, int column, int row, Vector2 centre)
    {
        if (lattice.ContainsKey((column, row)))
        {
            Odd++;
            return;
        }
        var cell = new Cell {
            Column = column, Row = row, Centre = centre, Light = Optional(item["light"], 0, 1),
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

    void AddPlant(JToken item)
    {
        if (item is not JObject || !Named(item["id"], out string id) || !Named(item["speciesId"], out string species) ||
            !Number(item["xM"], -Farthest, Farthest, out float x) || !Number(item["zM"], -Farthest, Farthest, out float z) ||
            !Number(item["heightM"], .001f, 100, out float height)) Odd++;
        else if (RackYoungForms.Sapling(species) == null) Unknown++;
        else
        {
            // One id in one place is the same plant twice. In two places one id is wrong, but both plants are real.
            var same = Plants.FindAll(plant => plant.Id == id);
            if (same.Count > 0) Odd++;
            if (!same.Exists(plant => plant.X == x && plant.Z == z)) Plants.Add(new NaturalPlant(id, species, x, z, height));
        }
    }

    public Cell At(float x, float z) => CellM > 0 && lattice.TryGetValue(
        (Mathf.FloorToInt(x / CellM), Mathf.FloorToInt(z / CellM)), out var cell) ? cell : null;

    // The full stand from the snapshot, even if a neighbouring rack failed to load.
    // Only the drawn floor reaches beyond this rectangle, under the hedge bank.
    Rect? standBounds;
    Rect floorBounds;

    internal void SetFloorBounds(Rect stand, Rect floor)
    {
        standBounds = stand;
        floorBounds = floor;
    }

    public (float tone, float known) Brightness(float x, float z)
    {
        if (standBounds is Rect stand)
        {
            if (x < floorBounds.xMin - CentreSlackM || x > floorBounds.xMax + CentreSlackM ||
                z < floorBounds.yMin - CentreSlackM || z > floorBounds.yMax + CentreSlackM) return (0, 0);
            // Carry the edge reading through the floor margin. Stay just inside
            // the maximum because At assigns a grid line to the next cell.
            x = Mathf.Clamp(x, stand.xMin, stand.xMax - CentreSlackM);
            z = Mathf.Clamp(z, stand.yMin, stand.yMax - CentreSlackM);
        }
        if (At(x, z)?.Light == null) return (0, 0);
        float u = x / CellM - .5f, v = z / CellM - .5f;
        int column = Mathf.FloorToInt(u), row = Mathf.FloorToInt(v);
        float right = Mathf.SmoothStep(0, 1, u - column);
        float north = Mathf.SmoothStep(0, 1, v - row);
        // Blend only reported centres. The containing cell always contributes,
        // so missing neighbours cannot dilute its light with a neutral value.
        float tone = 0, weightSum = 0;
        for (int j = 0; j <= 1; j++)
        for (int i = 0; i <= 1; i++)
        {
            if (!lattice.TryGetValue((column + i, row + j), out var cell) || cell.Light is not float light)
                continue;
            float weight = (i == 0 ? 1 - right : right) * (j == 0 ? 1 - north : north);
            tone += weight * Tone(light);
            weightSum += weight;
        }
        return (tone / weightSum, 1);
    }

    // One fixed multiplier of linear colour after lighting, before fog.
    // The floor grid stores tone times coverage in blue and coverage in alpha.
    internal static float FloorGain(Color cover) => 1 - .90f * cover.a + 2.2f * cover.b;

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
