using System.Text;
using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Core.Saves;

internal sealed class JayWindstormsFeatureBlockCodec : IFeatureBlockCodec
{
    public string BlockKey => SaveV3Format.JayWindstormsBlockKey;
    public int CurrentBlockVersion => 1;
    public bool CanRead(int blockVersion) => blockVersion == CurrentBlockVersion;

    public string Encode(MultiAreaRoot root)
    {
        var state = root.JayWindstorms ?? throw new P1Refusal("SaveRequiredBlockMissing", "Missing jay and windstorm state.");
        return Encode(state, root.Approved?.SalvageOrders ?? Array.Empty<WindthrowSalvageOrder>());
    }

    private static string Encode(MultiAreaJayWindstormsState state, IReadOnlyList<WindthrowSalvageOrder> approved)
    {
        var options = state.Options;
        var w = new CanonicalWriter().BeginObject()
            .Bool("jayAcornDispersal", options.JayAcornDispersal).Bool("nearbyOakWoodland", options.NearbyOakWoodland)
            .Str("nearbyOakWoodlandEdge", options.NearbyOakWoodlandEdge.ToString()).Int("stormModel", (int)options.StormModel)
            .IntOrNull("lastResolvedStormYear", state.LastResolvedStormYear).BeginArray("storms");
        foreach (var storm in state.Storms)
            w.BeginObject().Int("year", storm.Year).Int("severityLevel", storm.SeverityLevel)
                .F32("directionDegrees", F32.Bits(storm.DirectionDegrees)).EndObject();
        w.EndArray().BeginArray("jayMastYears");
        foreach (var mast in state.JayMastYears)
            w.BeginObject().Int("year", mast.Year).Int("onMapDiverted", mast.OnMapDiverted)
                .Int("onMapDelivered", mast.OnMapDelivered).Int("nearbyDelivered", mast.NearbyDelivered)
                .Int("nearbyExported", mast.NearbyExported).EndObject();
        w.EndArray().BeginArray("recentOpenings");
        foreach (var (cell, opening) in state.RecentOpenings.OrderBy(pair => pair.Key.Row).ThenBy(pair => pair.Key.Column))
            w.BeginObject().Int("column", cell.Column).Int("row", cell.Row).F32("opening", F32.Bits(opening)).EndObject();
        w.EndArray().StrArray("extractedDeadwoodIds", state.ExtractedDeadwoodIds.Order(StringComparer.Ordinal));
        WriteOrders(w, "pendingSalvage", state.PendingSalvage);
        WriteOrders(w, "approvedSalvage", approved);
        return w.EndObject().ToString();
    }

    private static void WriteOrders(CanonicalWriter w, string key, IReadOnlyList<WindthrowSalvageOrder> orders)
    {
        w.BeginArray(key);
        foreach (var order in orders)
            w.BeginObject().Str("deadwoodId", order.DeadwoodId).Str("choice", order.Choice.ToString()).EndObject();
        w.EndArray();
    }

    public MultiAreaRoot Decode(string canonicalBlockJson, int blockVersion, MultiAreaRoot root)
    {
        var (state, approved) = DecodeState(canonicalBlockJson, blockVersion);
        if (root.Stage4 is null || root.Phase2 is null)
            throw Invalid("Jay dispersal and windstorms require a Phase 2 save.");
        if (state.Options.StormModel == StormModelVersion.WindthrowV1)
        {
            if (state.LastResolvedStormYear != (root.EcologicalYear == 0 ? (int?)null : root.EcologicalYear))
                throw Invalid("The last resolved storm year must match the saved woodland year.");
        }
        else if (state.LastResolvedStormYear is not null || state.Storms.Count > 0 || state.RecentOpenings.Count > 0)
            throw Invalid("Storm Model 0 cannot contain resolved storms or recent openings.");

        if (!state.Storms.All(storm => storm.Year <= root.EcologicalYear) ||
            !state.JayMastYears.All(mast => mast.Year <= root.EcologicalYear && root.Phase2.Accounts[mast.Year - 1]
                .Mast.Any(record => record.SpeciesId == Phase2Species.OakId && record.Label == "good")))
            throw Invalid("Natural process history must agree with the saved annual records.");

        var eventYears = state.Storms.Select(storm => storm.Year).ToHashSet();
        var windwood = root.Stage4.Deadwood.Where(wood => wood.Cause == StormAdapter.WindthrowCause).ToArray();
        var windwoodIds = windwood.Select(StableId).ToHashSet(StringComparer.Ordinal);
        var victims = root.Areas.SelectMany(area => area.State.Trees)
            .Where(tree => tree.Death?.Cause == StormAdapter.WindthrowCause)
            .Select(tree => StormAdapter.DeadwoodIdFor(tree.TreeId, tree.Death!.EcologicalYear));
        if (windwood.Length != windwoodIds.Count || !windwoodIds.SetEquals(victims) ||
            windwood.Any(wood => !eventYears.Contains(wood.DeathYear)) ||
            !state.ExtractedDeadwoodIds.All(windwoodIds.Contains))
            throw Invalid("Each windthrow victim must have one deadwood record from a resolved storm.");

        var draft = state.PendingSalvage.Concat(approved).ToArray();
        if (state.PendingSalvage.Count > 0 && (approved.Count > 0 || root.Approved is not null) ||
            draft.Any(order => !windwoodIds.Contains(order.DeadwoodId) || state.ExtractedDeadwoodIds.Contains(order.DeadwoodId)))
            throw Invalid("Salvage draft orders must cover available windthrow deadwood.");
        var genesis = root.GenesisRecipe;
        if (genesis is not null && !genesis.EconomyEnabled && (draft.Length > 0 || state.ExtractedDeadwoodIds.Count > 0))
            throw Invalid("Salvage records require Money to be enabled.");
        return root with
        {
            GenesisRecipe = genesis is null ? null : genesis with { Recipe = genesis.Recipe with { JayWindstorms = state.Options } },
            JayWindstorms = state with { PendingSalvage = Array.AsReadOnly(draft) },
        };
    }

    internal (MultiAreaJayWindstormsState State, IReadOnlyList<WindthrowSalvageOrder> Approved) DecodeState(string json, int version)
    {
        if (!CanRead(version))
            throw new P1Refusal("SaveBlockVersionUnsupported", "Unsupported jayWindstorms block version.");
        var fields = J.Keys(StrictJson.Parse(Encoding.UTF8.GetBytes(json)), BlockKey,
            "jayAcornDispersal", "nearbyOakWoodland", "nearbyOakWoodlandEdge", "stormModel", "lastResolvedStormYear",
            "storms", "jayMastYears", "recentOpenings", "extractedDeadwoodIds", "pendingSalvage", "approvedSalvage");
        var options = new JayWindstormsOptions(Bool(fields, "jayAcornDispersal"), Bool(fields, "nearbyOakWoodland"),
            EnumValue<OuterEdge>(fields, "nearbyOakWoodlandEdge"), (StormModelVersion)Int(fields, "stormModel")).RequireValid();
        if (options == JayWindstormsOptions.Off) throw Invalid("Omit the jayWindstorms block when both features are off.");

        var storms = Items(fields, "storms", item =>
        {
            var m = J.Keys(item, "storm", "year", "severityLevel", "directionDegrees");
            var storm = new ResolvedWindstorm(Int(m, "year"), Int(m, "severityLevel"), Float(m, "directionDegrees"));
            if (storm.Year < 1 || storm.SeverityLevel is < 0 or > 2 || storm.DirectionDegrees is < 0f or >= 360f)
                throw Invalid("Invalid windstorm year, severity or direction.");
            return storm;
        });
        var masts = Items(fields, "jayMastYears", item =>
        {
            var m = J.Keys(item, "mast", "year", "onMapDiverted", "onMapDelivered", "nearbyDelivered", "nearbyExported");
            var mast = new JayMastYear(Int(m, "year"), Int(m, "onMapDiverted"), Int(m, "onMapDelivered"),
                Int(m, "nearbyDelivered"), Int(m, "nearbyExported"));
            if (mast.Year < 1 || mast.OnMapDelivered < 0 || mast.OnMapDelivered > mast.OnMapDiverted ||
                mast.NearbyDelivered < 0 || mast.NearbyExported < 0 ||
                (!options.NearbyOakWoodland && (mast.NearbyDelivered != 0 || mast.NearbyExported != 0)))
                throw Invalid("Invalid jay mast counts.");
            return mast;
        });
        if (!Increasing(storms.Select(storm => storm.Year)) || !Increasing(masts.Select(mast => mast.Year)) ||
            (!options.JayAcornDispersal && masts.Count > 0))
            throw Invalid("Natural process history must have unique years in ascending order for enabled features.");

        var openings = new Dictionary<WindOpeningCell, float>();
        foreach (var item in J.Arr(fields["recentOpenings"], "recentOpenings").Items)
        {
            var m = J.Keys(item, "opening", "column", "row", "opening");
            float value = Float(m, "opening");
            if (value is <= 0f or > 2f || !openings.TryAdd(new WindOpeningCell(Int(m, "column"), Int(m, "row")), value))
                throw Invalid("Recent openings must be unique cells with an opening above zero and at most two.");
        }
        var ids = Items(fields, "extractedDeadwoodIds", item => J.Str(item, "deadwoodId"));
        var pending = ReadOrders(fields, "pendingSalvage");
        var approved = ReadOrders(fields, "approvedSalvage");
        var state = new MultiAreaJayWindstormsState(options)
        {
            LastResolvedStormYear = fields["lastResolvedStormYear"] is JNull ? null : Int(fields, "lastResolvedStormYear"),
            Storms = storms, JayMastYears = masts, RecentOpenings = openings,
            ExtractedDeadwoodIds = ids.ToHashSet(StringComparer.Ordinal), PendingSalvage = pending,
        };
        if (Encode(state, approved) != json)
            throw new P1Refusal("SaveNotCanonical", "The jayWindstorms block is not canonical.");
        return (state, approved);
    }

    internal static MultiAreaRoot ProjectForV2(MultiAreaRoot root)
    {
        if (root.JayWindstorms is null) return root;
        var stage4 = root.Stage4!;
        var projected = stage4.Deadwood.Select((wood, index) => wood with { DeadwoodId = FallenDeadwoodRecord.IdFor(index + 1) }).ToArray();
        var approved = root.Approved;
        if (approved is not null && approved.Orders.Count == 0 && stage4.ApprovedPrunes.Count == 0 &&
            root.Stage5!.ApprovedClears.Count == 0 && root.Phase2!.ApprovedOrders.Count == 0)
            approved = null;
        return root with
        {
            Stage4 = stage4 with { Deadwood = Array.AsReadOnly(projected), NextDeadwoodNumber = projected.Length + 1 },
            Approved = approved,
        };
    }

    internal static MultiAreaRoot RestoreLiveDeadwoodIds(MultiAreaRoot root)
    {
        if (root.JayWindstorms is null) return root;
        var stage4 = root.Stage4!;
        var records = stage4.Deadwood.ToArray();
        int next = 1;
        for (int i = 0; i < records.Length; i++)
        {
            var wood = records[i];
            records[i] = wood with
            {
                DeadwoodId = wood.Cause == StormAdapter.WindthrowCause ? StableId(wood) : FallenDeadwoodRecord.IdFor(next++),
            };
        }
        var live = root with { Stage4 = stage4 with { Deadwood = Array.AsReadOnly(records), NextDeadwoodNumber = next } };
        var extractions = WindthrowWork.RecordedExtractions(live).ToArray();
        if (extractions.Length != root.JayWindstorms.ExtractedDeadwoodIds.Count ||
            !root.JayWindstorms.ExtractedDeadwoodIds.SetEquals(extractions.Select(item => item.DeadwoodId)))
            throw Invalid("Each extracted windthrow record must reconcile with one grouped harvest settlement.");
        return live;
    }

    private static string StableId(FallenDeadwoodRecord wood) => StormAdapter.DeadwoodIdFor(wood.TreeId, wood.DeathYear);
    private static P1Refusal Invalid(string message) => new("SaveInconsistent", message);
    private static bool Increasing(IEnumerable<int> values)
    {
        int previous = 0;
        foreach (int year in values)
        {
            if (year <= previous) return false;
            previous = year;
        }
        return true;
    }

    private static IReadOnlyList<WindthrowSalvageOrder> ReadOrders(Dictionary<string, JNode> fields, string key)
    {
        var orders = Items(fields, key, item =>
        {
            var m = J.Keys(item, key, "deadwoodId", "choice");
            var choice = EnumValue<SalvageChoice>(m, "choice");
            if (choice == SalvageChoice.LeaveAsFallenDeadwood)
                throw Invalid("Only extraction choices are salvage orders.");
            return new WindthrowSalvageOrder(J.Str(m["deadwoodId"], "deadwoodId"), choice);
        });
        var ids = orders.Select(order => order.DeadwoodId).ToArray();
        if (!ids.SequenceEqual(ids.Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal)))
            throw Invalid("Salvage order IDs must be unique and in ordinal order.");
        return orders;
    }

    private static IReadOnlyList<T> Items<T>(Dictionary<string, JNode> m, string key, Func<JNode, T> read) =>
        Array.AsReadOnly(J.Arr(m[key], key).Items.Select(read).ToArray());
    private static int Int(Dictionary<string, JNode> m, string key) =>
        J.Int(m[key], key) is >= int.MinValue and <= int.MaxValue and var n ? (int)n : throw Invalid(key + " is outside the Int32 range.");
    private static bool Bool(Dictionary<string, JNode> m, string key) =>
        m[key] is JBool b ? b.Value : throw Invalid(key + " must be true or false.");
    private static float Float(Dictionary<string, JNode> m, string key) => F32.FromBits(J.F32Bits(m[key], key));
    private static T EnumValue<T>(Dictionary<string, JNode> m, string key) where T : struct, Enum =>
        Enum.TryParse<T>(J.Str(m[key], key), out var value) && Enum.IsDefined(value) ? value : throw Invalid("Invalid " + key + ".");
}
