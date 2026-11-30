using System.Globalization;
using SitkaP1.Core.SpeciesWave2;

namespace SitkaP1.Core.CustomWoodlandBuilder;

/// <summary>
/// Canonical JSON for one custom builder recipe inside the Save v3 <c>genesisRecipe</c> object. Every floating-point
/// value is stored as its exact IEEE-754 bit pattern, so a painted cell, a chamfer or a mix percentage round-trips
/// without a decimal-formatting approximation. The codec never builds or repairs a recipe; the builder validates it.
/// </summary>
internal static class CustomWoodlandRecipeCodec
{
    private static readonly string[] Keys =
    {
        "template",
        "widthM",
        "depthM",
        "armWidthM",
        "armDepthM",
        "southWidthM",
        "northWidthM",
        "streamSlantM",
        "southWest",
        "southEast",
        "northEast",
        "northWest",
        "laneCount",
        "moisturePattern",
        "uniformClass",
        "corridorWidthM",
        "hollowRadiusM",
        "paintOverrides",
        "deerBrowsing",
        "speciesMix",
        "startAgeYears",
        "stockingStemsPerHectare",
        "edgeSeedTreeCount",
        "seed",
    };

    private static readonly string[] OverrideKeys = { "cellX", "cellZ", "moisture" };
    private static readonly string[] MixKeys = { "speciesId", "percent" };

    internal static void Write(CanonicalWriter writer, string key, CustomWoodlandRecipe recipe)
    {
        ArgumentNullException.ThrowIfNull(writer);
        ArgumentNullException.ThrowIfNull(recipe);

        WoodlandShapeSpec shape = recipe.Boundary;
        MoisturePatternSpec pattern = recipe.MoisturePattern;

        writer.BeginObject(key)
            .Str("template", shape.Template.ToString())
            .Str("widthM", Hex(shape.WidthM))
            .Str("depthM", Hex(shape.DepthM))
            .Str("armWidthM", Hex(shape.ArmWidthM))
            .Str("armDepthM", Hex(shape.ArmDepthM))
            .Str("southWidthM", Hex(shape.SouthWidthM))
            .Str("northWidthM", Hex(shape.NorthWidthM))
            .Str("streamSlantM", Hex(shape.StreamSlantM))
            .Str("southWest", Hex(shape.Corners.SouthWest))
            .Str("southEast", Hex(shape.Corners.SouthEast))
            .Str("northEast", Hex(shape.Corners.NorthEast))
            .Str("northWest", Hex(shape.Corners.NorthWest))
            .Int("laneCount", recipe.LaneCount)
            .Str("moisturePattern", pattern.Kind.ToString())
            .Str("uniformClass", pattern.UniformClass.ToString())
            .Str("corridorWidthM", Hex(pattern.CorridorWidthM))
            .Str("hollowRadiusM", Hex(pattern.HollowRadiusM));

        writer.BeginArray("paintOverrides");
        foreach (MoisturePaintOverride painted in recipe.PaintOverrides)
        {
            writer.BeginObject()
                .Int("cellX", painted.CellX)
                .Int("cellZ", painted.CellZ)
                .Str("moisture", painted.Moisture.ToString())
                .EndObject();
        }
        writer.EndArray();

        writer.Str("deerBrowsing", recipe.DeerBrowsing.ToString());

        writer.BeginArray("speciesMix");
        foreach (SpeciesMixEntry entry in recipe.SpeciesMix)
        {
            writer.BeginObject()
                .Str("speciesId", entry.SpeciesId)
                .Str("percent", Hex(entry.Percent))
                .EndObject();
        }
        writer.EndArray();

        writer.Int("startAgeYears", recipe.StartAgeYears)
            .Int("stockingStemsPerHectare", recipe.StockingStemsPerHectare)
            .Int("edgeSeedTreeCount", recipe.EdgeSeedTreeCount)
            .Str("seed", recipe.Seed.ToString("x16", CultureInfo.InvariantCulture))
            .EndObject();
    }

    internal static CustomWoodlandRecipe Read(JNode node, string what)
    {
        var map = J.Keys(node, what, Keys);

        var template = ParseEnum<WoodlandBoundaryTemplate>(J.Str(map["template"], what + ".template"), what + ".template");
        double widthM = ReadDouble(map["widthM"], what + ".widthM");
        double depthM = ReadDouble(map["depthM"], what + ".depthM");
        double armWidthM = ReadDouble(map["armWidthM"], what + ".armWidthM");
        double armDepthM = ReadDouble(map["armDepthM"], what + ".armDepthM");
        double southWidthM = ReadDouble(map["southWidthM"], what + ".southWidthM");
        double northWidthM = ReadDouble(map["northWidthM"], what + ".northWidthM");
        double streamSlantM = ReadDouble(map["streamSlantM"], what + ".streamSlantM");
        var corners = new CornerAdjustments(
            ReadDouble(map["southWest"], what + ".southWest"),
            ReadDouble(map["southEast"], what + ".southEast"),
            ReadDouble(map["northEast"], what + ".northEast"),
            ReadDouble(map["northWest"], what + ".northWest"));

        WoodlandShapeSpec shape = template switch
        {
            WoodlandBoundaryTemplate.Rectangle => WoodlandShapeSpec.Rectangle(widthM, depthM, corners),
            WoodlandBoundaryTemplate.LShape => WoodlandShapeSpec.LShape(widthM, depthM, armWidthM, armDepthM, corners),
            WoodlandBoundaryTemplate.TaperedWedge => WoodlandShapeSpec.TaperedWedge(southWidthM, northWidthM, depthM, corners),
            WoodlandBoundaryTemplate.AngledStreamEdge => WoodlandShapeSpec.AngledStreamEdge(widthM, depthM, streamSlantM, corners),
            _ => throw new P1Refusal("CustomWoodlandInvalid", what + ".template is not a supported field shape"),
        };

        int laneCount = ReadInt(map["laneCount"], what + ".laneCount");
        var patternKind = ParseEnum<MoisturePatternKind>(J.Str(map["moisturePattern"], what + ".moisturePattern"),
            what + ".moisturePattern");
        var uniformClass = ParseEnum<SiteMoistureClass>(J.Str(map["uniformClass"], what + ".uniformClass"),
            what + ".uniformClass");
        double corridorWidthM = ReadDouble(map["corridorWidthM"], what + ".corridorWidthM");
        double hollowRadiusM = ReadDouble(map["hollowRadiusM"], what + ".hollowRadiusM");
        MoisturePatternSpec pattern = patternKind switch
        {
            MoisturePatternKind.Uniform => MoisturePatternSpec.Uniform(uniformClass),
            MoisturePatternKind.RidgeAndSlope => MoisturePatternSpec.RidgeAndSlope(),
            MoisturePatternKind.StreamCorridor => MoisturePatternSpec.StreamCorridor(corridorWidthM),
            MoisturePatternKind.WetHollowBogPocket => MoisturePatternSpec.WetHollowBogPocket(hollowRadiusM),
            _ => throw new P1Refusal("CustomWoodlandInvalid", what + ".moisturePattern is not supported"),
        };

        var overrides = new List<MoisturePaintOverride>();
        JArr overrideArray = J.Arr(map["paintOverrides"], what + ".paintOverrides");
        for (int i = 0; i < overrideArray.Items.Count; i++)
        {
            var item = J.Keys(overrideArray.Items[i], what + $".paintOverrides[{i}]", OverrideKeys);
            overrides.Add(new MoisturePaintOverride(
                ReadInt(item["cellX"], what + $".paintOverrides[{i}].cellX"),
                ReadInt(item["cellZ"], what + $".paintOverrides[{i}].cellZ"),
                ParseEnum<SiteMoistureClass>(J.Str(item["moisture"], what + $".paintOverrides[{i}].moisture"),
                    what + $".paintOverrides[{i}].moisture")));
        }

        var deer = ParseEnum<DeerBrowsePreset>(J.Str(map["deerBrowsing"], what + ".deerBrowsing"), what + ".deerBrowsing");

        var mix = new List<SpeciesMixEntry>();
        JArr mixArray = J.Arr(map["speciesMix"], what + ".speciesMix");
        for (int i = 0; i < mixArray.Items.Count; i++)
        {
            var item = J.Keys(mixArray.Items[i], what + $".speciesMix[{i}]", MixKeys);
            mix.Add(new SpeciesMixEntry(
                J.Str(item["speciesId"], what + $".speciesMix[{i}].speciesId"),
                ReadDouble(item["percent"], what + $".speciesMix[{i}].percent")));
        }

        int startAge = ReadInt(map["startAgeYears"], what + ".startAgeYears");
        int stocking = ReadInt(map["stockingStemsPerHectare"], what + ".stockingStemsPerHectare");
        int edgeTrees = ReadInt(map["edgeSeedTreeCount"], what + ".edgeSeedTreeCount");
        if (!ulong.TryParse(J.Str(map["seed"], what + ".seed"), NumberStyles.HexNumber, CultureInfo.InvariantCulture,
                out ulong seed))
            throw new P1Refusal("CustomWoodlandInvalid", what + ".seed must be 16 hexadecimal digits");

        return new CustomWoodlandRecipe(shape, laneCount, pattern, overrides.AsReadOnly(), deer, mix.AsReadOnly(),
            startAge, stocking, edgeTrees, seed);
    }

    private static string Hex(double value) => BitConverter.DoubleToInt64Bits(value).ToString("x16", CultureInfo.InvariantCulture);

    private static double ReadDouble(JNode node, string what)
    {
        string text = J.Str(node, what);
        if (!long.TryParse(text, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out long bits))
            throw new P1Refusal("CustomWoodlandInvalid", what + " must be 16 hexadecimal digits");
        return BitConverter.Int64BitsToDouble(bits);
    }

    private static int ReadInt(JNode node, string what)
    {
        long value = J.Int(node, what);
        if (value is < int.MinValue or > int.MaxValue)
            throw new P1Refusal("CustomWoodlandInvalid", what + " is out of range");
        return (int)value;
    }

    private static T ParseEnum<T>(string text, string what) where T : struct, Enum
    {
        if (Enum.TryParse(text, ignoreCase: false, out T value) && Enum.IsDefined(value))
            return value;
        throw new P1Refusal("CustomWoodlandInvalid", what + " is not a supported value: " + text);
    }
}
