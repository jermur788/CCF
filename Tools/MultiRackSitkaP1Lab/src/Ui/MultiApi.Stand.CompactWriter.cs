using System.Text.Json;
using SitkaP1.Core;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // An upper guess of the plain reply size, from row counts only. Each row is priced above the largest seen in any
    // woodland (PerfP1Tests checks that), so a reply it calls small really is small. It only picks the format: the plain
    // and compact replies hold the same data, and whichever is picked is final.
    private static long PlainLaneBytesCeiling(
        MultiAreaSessionView view,
        MultiCompactStage4Dto stage4,
        MultiCompactEcologyDto? ecology)
    {
        long bytes = 70_000 + 250L * (view.Pending.Count + (view.Approved?.Orders.Count ?? 0) +
            stage4.PendingPrunes.Count + stage4.ApprovedPrunes.Count) + 300L * stage4.PruneLog.Count;
        foreach (var area in view.Areas)
            bytes += 750L * area.Trees.Count + 95L * (area.MoistureCells?.Count ?? 0);
        foreach (var area in stage4.Areas)
            bytes += 100L * area.GroundCompact.Count + 350L * area.Canopy.FallenDeadwood.Count;
        if (ecology is not null)
            bytes += 40L * ecology.CellsCompact.Count + 350L * (ecology.Planted.Count + ecology.Shelters.Count +
                ecology.Patches.Count + ecology.PendingClear.Count + ecology.ApprovedClear.Count +
                ecology.PendingPlanting.Count + ecology.ApprovedPlanting.Count);
        foreach (var work in view.Events)
            foreach (var area in work.Areas) bytes += 900 + 500L * area.Fells.Count;
        foreach (var year in view.AnnualHistory)
            foreach (var area in year.Areas) bytes += 900 + 250L * area.NaturalDeaths.Count;
        return bytes;
    }

    // One compact lane reply, written once. The lists that trimming shortens (events, years, prune log) and what depends on
    // them (the two "truncated" flags, the shared strings) are left as gaps, so a shorter history re-encodes only those lists.
    private sealed class CompactLaneReply(byte[] body, IReadOnlyList<(int At, int Length)> gaps,
        MultiLaneTableCompaction.StringTable strings)
    {
        private readonly int bodyStrings = strings.Values.Count;

        internal byte[] Fill(IReadOnlyList<MultiAreaWorkEvent> events, IReadOnlyList<MultiAreaYearRecord> years,
            IReadOnlyList<MultiAreaPruneRecord> pruneLog, bool historyTruncated, bool pruneLogTruncated)
        {
            strings.KeepFirst(bodyStrings);
            byte[][] values =
            {
                Json(w => WriteListOrCompact(w, events, strings)),
                Json(w => WriteListOrCompact(w, years, strings)),
                Json(w => WriteListOrCompact(w, pruneLog, strings)),
                Json(w => w.WriteBooleanValue(historyTruncated)),
                pruneLogTruncated ? ",\"pruneLogTruncated\":true"u8.ToArray() : [],
                Json(w => MultiLaneTableCompaction.WriteStringsArray(w, strings)),
            };
            var reply = new MemoryStream(body.Length + values.Sum(v => v.Length));
            int from = 0;
            for (int g = 0; g < values.Length; g++)
            {
                reply.Write(body, from, gaps[g].At - from);
                reply.Write(values[g]);
                from = gaps[g].At + gaps[g].Length;
            }
            reply.Write(body, from, body.Length - from);
            return reply.ToArray();
        }

        private static byte[] Json(Action<Utf8JsonWriter> write)
        {
            using var stream = new MemoryStream();
            using (var w = new Utf8JsonWriter(stream)) write(w);
            return stream.ToArray();
        }
    }

    // Builds the exact lossless MultiLaneTableCompaction ($t:1 / $rows:1 / $strings / tablesCompacted:true) lane reply
    // directly from typed C# DTOs via Utf8JsonWriter on attempt 1, avoiding plain serialization and JsonNode parsing.
    private static CompactLaneReply WriteCompactLaneStand(
        MultiAreaFence fence,
        IReadOnlyList<string> requestedLanes,
        MultiProjectedSessionViewDto view,
        IReadOnlyDictionary<string, IReadOnlyList<MultiProjectedMapItemDto>> scenes,
        MultiCompactStage4Dto stage4,
        MultiCompactEcologyDto? ecology,
        IReadOnlyList<string>? pruneReasonTable,
        int totalRecordedYears,
        bool projectionCompacted,
        bool stage4Compacted,
        bool economyEnabled,
        MultiEconomySnapshotDto? economy,
        bool hasUnsavedProgress,
        MultiWoodlandRecipeDto? recipe)
    {
        var strings = new MultiLaneTableCompaction.StringTable();
        using var stream = new MemoryStream(196 * 1024);
        var gaps = new List<(int At, int Length)>();
        using (var w = new Utf8JsonWriter(stream))
        {
            void Gap(string name)
            {
                w.WritePropertyName(name);
                w.Flush();
                gaps.Add(((int)stream.Position, 4)); // the null below
                w.WriteNullValue();
            }

            w.WriteStartObject();

            w.WritePropertyName("fence");
            JsonSerializer.Serialize(w, fence, ResponseJson);

            w.WritePropertyName("requestedLanes");
            JsonSerializer.Serialize(w, requestedLanes, ResponseJson);

            w.WritePropertyName("view");
            WriteCompactLaneView(w, view, strings, Gap);

            w.WritePropertyName("scenes");
            WriteCompactLaneScenes(w, scenes, strings);

            w.WritePropertyName("stage4");
            WriteCompactLaneStage4(w, stage4, strings, Gap);

            w.WritePropertyName("ecology");
            if (ecology is null) w.WriteNullValue();
            else WriteCompactLaneEcology(w, ecology, strings);

            if (pruneReasonTable is not null)
            {
                w.WritePropertyName("pruneReasonTable");
                JsonSerializer.Serialize(w, pruneReasonTable, ResponseJson);
            }

            Gap("historyTruncated");
            w.WriteNumber("totalRecordedYears", totalRecordedYears);
            w.WriteBoolean("projectionCompacted", projectionCompacted);
            w.WriteBoolean("stage4Compacted", stage4Compacted);
            w.WriteBoolean("economyEnabled", economyEnabled);

            if (economy is not null)
            {
                w.WritePropertyName("economy");
                JsonSerializer.Serialize(w, economy, ResponseJson);
            }

            w.WriteBoolean("hasUnsavedProgress", hasUnsavedProgress);

            if (recipe is not null)
            {
                w.WritePropertyName("recipe");
                JsonSerializer.Serialize(w, recipe, ResponseJson);
            }

            w.Flush();
            gaps.Add(((int)stream.Position, 0)); // "pruneLogTruncated" is there only when true
            Gap("$strings");
            w.WriteBoolean("tablesCompacted", true);

            w.WriteEndObject();
        }
        return new CompactLaneReply(stream.ToArray(), gaps, strings);
    }

    private static void WriteListOrCompact<T>(Utf8JsonWriter w, IReadOnlyList<T> list, MultiLaneTableCompaction.StringTable strings)
    {
        // A short list can still hold long ones (a year's deaths, an order's Fells), so only an empty list skips the tables.
        if (list.Count == 0)
            JsonSerializer.Serialize(w, list, ResponseJson);
        else
            MultiLaneTableCompaction.WriteEncodedSubtree(w, list, strings, ResponseJson);
    }

    private static void WriteCompactLaneView(Utf8JsonWriter w, MultiProjectedSessionViewDto view, MultiLaneTableCompaction.StringTable strings,
        Action<string> gap)
    {
        w.WriteStartObject();
        w.WriteString("sessionId", view.SessionId);
        w.WriteNumber("planStateRevision", view.PlanStateRevision);
        w.WritePropertyName("source");
        JsonSerializer.Serialize(w, view.Source, ResponseJson);
        w.WritePropertyName("experiment");
        JsonSerializer.Serialize(w, view.Experiment, ResponseJson);

        w.WritePropertyName("areas");
        if (view.Areas.Count >= MultiLaneTableCompaction.MinTableRows)
        {
            MultiLaneTableCompaction.WriteEncodedSubtree(w, view.Areas, strings, ResponseJson);
        }
        else
        {
            w.WriteStartArray();
            for (int a = 0; a < view.Areas.Count; a++)
                WriteCompactLaneArea(w, view.Areas[a], strings);
            w.WriteEndArray();
        }

        w.WritePropertyName("pending");
        WriteListOrCompact(w, view.Pending, strings);

        w.WritePropertyName("approved");
        if (view.Approved is null) w.WriteNullValue();
        else MultiLaneTableCompaction.WriteEncodedSubtree(w, view.Approved, strings, ResponseJson);

        gap("events");
        gap("annualHistory");

        w.WritePropertyName("woodlandSummary");
        JsonSerializer.Serialize(w, view.WoodlandSummary, ResponseJson);

        if (view.ThinningCount != 0)
            w.WriteNumber("thinningCount", view.ThinningCount);

        if (view.Terrain is not null)
        {
            w.WritePropertyName("terrain");
            MultiLaneTableCompaction.WriteEncodedSubtree(w, view.Terrain, strings, ResponseJson);
        }

        w.WriteEndObject();
    }

    private static void WriteCompactLaneArea(Utf8JsonWriter w, MultiProjectedAreaViewDto area, MultiLaneTableCompaction.StringTable strings)
    {
        w.WriteStartObject();
        w.WriteString("areaId", area.AreaId);
        w.WriteString("label", area.Label);
        w.WriteString("stockingNote", area.StockingNote);
        w.WriteString("site", area.Site);
        w.WriteNumber("simulationSeed", area.SimulationSeed);
        w.WriteNumber("areaHa", area.AreaHa);
        w.WriteString("areaM2Exact", area.AreaM2Exact);

        w.WritePropertyName("polygon");
        WriteListOrCompact(w, area.Polygon, strings);

        w.WritePropertyName("extent");
        JsonSerializer.Serialize(w, area.Extent, ResponseJson);

        w.WritePropertyName("trees");
        WriteCompactTreesTable(w, area.Trees, strings);

        w.WritePropertyName("stand");
        JsonSerializer.Serialize(w, area.Stand, ResponseJson);

        w.WritePropertyName("cropTreeIds");
        JsonSerializer.Serialize(w, area.CropTreeIds, ResponseJson);

        if (area.MoistureCells is not null)
        {
            w.WritePropertyName("moistureCells");
            WriteCompactMoistureCellsTable(w, area.MoistureCells, strings);
        }

        if (area.DisplayLabel is null) w.WriteNull("displayLabel");
        else w.WriteString("displayLabel", area.DisplayLabel);

        w.WritePropertyName("habitatTreeIds");
        JsonSerializer.Serialize(w, area.HabitatTreeIds, ResponseJson);

        w.WriteEndObject();
    }

    private static void WriteCompactTreesTable(
        Utf8JsonWriter w,
        IReadOnlyList<MultiProjectedTreeDto> trees,
        MultiLaneTableCompaction.StringTable strings)
    {
        int n = trees.Count;
        if (n < MultiLaneTableCompaction.MinTableRows)
        {
            JsonSerializer.Serialize(w, trees, ResponseJson);
            return;
        }

        var treeId = new int[n];
        var xm = new float[n];
        var zm = new float[n];
        var ageYears = new int[n];
        var dbhCm = new float[n];
        var heightM = new float[n];
        var crownRadiusM = new float[n];
        var isLiving = new bool[n];

        bool anyDeath = false, anyElev = false, anyQuality = false, anyDefect = false, anyVigor = false;
        bool anyHabitat = false, anyCropCand = false, anyHabCand = false, anyVisualForm = false;

        for (int i = 0; i < n; i++)
        {
            var t = trees[i];
            treeId[i] = strings.IndexOf(t.TreeId);
            xm[i] = t.XM;
            zm[i] = t.ZM;
            ageYears[i] = t.AgeYears;
            dbhCm[i] = t.DbhCm;
            heightM[i] = t.HeightM;
            crownRadiusM[i] = t.CrownRadiusM;
            isLiving[i] = t.IsLiving;
            if (t.Death is not null) anyDeath = true;
            if (t.ElevationM != 0.0) anyElev = true;
            if (t.TimberQualityClass is not null) anyQuality = true;
            if (t.DefectNote is not null) anyDefect = true;
            if (t.CrownVigor is not null) anyVigor = true;
            if (t.IsHabitatTree) anyHabitat = true;
            if (t.IsCropCandidate) anyCropCand = true;
            if (t.IsHabitatCandidate) anyHabCand = true;
            if (t.SitkaVisualForm is not null) anyVisualForm = true;
        }

        var cols = new List<string>(17)
        {
            "treeId", "xm", "zm", "ageYears", "dbhCm", "heightM", "crownRadiusM", "isLiving"
        };
        var strCols = new List<int>(6) { 0 };

        if (anyDeath) cols.Add("death");
        if (anyElev) cols.Add("elevationM");
        if (anyQuality) { strCols.Add(cols.Count); cols.Add("timberQualityClass"); }
        if (anyDefect) { strCols.Add(cols.Count); cols.Add("defectNote"); }
        if (anyVigor) { strCols.Add(cols.Count); cols.Add("crownVigor"); }
        if (anyHabitat) cols.Add("isHabitatTree");
        if (anyCropCand) cols.Add("isCropCandidate");
        if (anyHabCand) cols.Add("isHabitatCandidate");
        if (anyVisualForm) { strCols.Add(cols.Count); cols.Add("sitkaVisualForm"); }

        w.WriteStartObject();
        w.WriteNumber("$t", 1);
        WriteColsAndStringCols(w, cols, n, strCols);

        w.WritePropertyName("$data");
        w.WriteStartArray();
        MultiLaneTableCompaction.WriteIntColumn(w, treeId);
        MultiLaneTableCompaction.WriteFloatColumn(w, xm);
        MultiLaneTableCompaction.WriteFloatColumn(w, zm);
        MultiLaneTableCompaction.WriteIntColumn(w, ageYears);
        MultiLaneTableCompaction.WriteFloatColumn(w, dbhCm);
        MultiLaneTableCompaction.WriteFloatColumn(w, heightM);
        MultiLaneTableCompaction.WriteFloatColumn(w, crownRadiusM);
        MultiLaneTableCompaction.WriteBoolColumn(w, isLiving);

        if (anyDeath)
        {
            var col = new MultiProjectedDeathDto?[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].Death;
            MultiLaneTableCompaction.WriteOptionalObjectColumn<MultiProjectedDeathDto>(w, col, ResponseJson);
        }
        if (anyElev)
        {
            var col = new double[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].ElevationM;
            MultiLaneTableCompaction.WriteOptionalNonZeroDoubleColumn(w, col);
        }
        if (anyQuality)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++)
                col[i] = trees[i].TimberQualityClass is { } q ? strings.IndexOf(q.ToString()) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        if (anyDefect)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++)
                col[i] = trees[i].DefectNote is { } d ? strings.IndexOf(d) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        if (anyVigor)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++)
                col[i] = trees[i].CrownVigor is { } v ? strings.IndexOf(v.ToString()) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        if (anyHabitat)
        {
            var col = new bool[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].IsHabitatTree;
            MultiLaneTableCompaction.WriteOptionalTrueColumn(w, col);
        }
        if (anyCropCand)
        {
            var col = new bool[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].IsCropCandidate;
            MultiLaneTableCompaction.WriteOptionalTrueColumn(w, col);
        }
        if (anyHabCand)
        {
            var col = new bool[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].IsHabitatCandidate;
            MultiLaneTableCompaction.WriteOptionalTrueColumn(w, col);
        }
        if (anyVisualForm)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++)
                col[i] = trees[i].SitkaVisualForm is { } f ? strings.IndexOf(f) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }

        w.WriteEndArray();
        w.WriteEndObject();
    }

    private static void WriteCompactMoistureCellsTable(
        Utf8JsonWriter w,
        IReadOnlyList<MultiAreaMoistureCell> cells,
        MultiLaneTableCompaction.StringTable strings)
    {
        int n = cells.Count;
        if (n < MultiLaneTableCompaction.MinTableRows)
        {
            JsonSerializer.Serialize(w, cells, ResponseJson);
            return;
        }

        var xm = new double[n];
        var zm = new double[n];
        var sizeM = new double[n];
        var moistureClass = new int[n];
        var cellX = new int[n];
        var cellZ = new int[n];
        for (int i = 0; i < n; i++)
        {
            var c = cells[i];
            xm[i] = c.XM;
            zm[i] = c.ZM;
            sizeM[i] = c.SizeM;
            moistureClass[i] = strings.IndexOf(c.MoistureClass);
            cellX[i] = c.CellX;
            cellZ[i] = c.CellZ;
        }

        w.WriteStartObject();
        w.WriteNumber("$t", 1);
        WriteColsAndStringCols(w, new[] { "xm", "zm", "sizeM", "moistureClass", "cellX", "cellZ" }, n, new[] { 3 });
        w.WritePropertyName("$data");
        w.WriteStartArray();
        MultiLaneTableCompaction.WriteDoubleColumn(w, xm);
        MultiLaneTableCompaction.WriteDoubleColumn(w, zm);
        MultiLaneTableCompaction.WriteDoubleColumn(w, sizeM);
        MultiLaneTableCompaction.WriteIntColumn(w, moistureClass);
        MultiLaneTableCompaction.WriteIntColumn(w, cellX);
        MultiLaneTableCompaction.WriteIntColumn(w, cellZ);
        w.WriteEndArray();
        w.WriteEndObject();
    }

    private static void WriteCompactLaneScenes(
        Utf8JsonWriter w,
        IReadOnlyDictionary<string, IReadOnlyList<MultiProjectedMapItemDto>> scenes,
        MultiLaneTableCompaction.StringTable strings)
    {
        w.WriteStartObject();
        foreach (var (areaId, items) in scenes)
        {
            w.WritePropertyName(areaId);
            WriteCompactSceneItemsTable(w, items, strings);
        }
        w.WriteEndObject();
    }

    private static void WriteCompactSceneItemsTable(
        Utf8JsonWriter w,
        IReadOnlyList<MultiProjectedMapItemDto> items,
        MultiLaneTableCompaction.StringTable strings)
    {
        int n = items.Count;
        if (n < MultiLaneTableCompaction.MinTableRows)
        {
            JsonSerializer.Serialize(w, items, ResponseJson);
            return;
        }

        var treeId = new int[n];
        var paintOrder = new int[n];
        var u = new double[n];
        var v = new double[n];
        var radiusM = new double[n];
        var status = new int[n];
        bool anyDeathYear = false, anyCrop = false, anyElev = false;

        for (int i = 0; i < n; i++)
        {
            var it = items[i];
            treeId[i] = strings.IndexOf(it.TreeId);
            paintOrder[i] = it.PaintOrder;
            u[i] = it.U;
            v[i] = it.V;
            radiusM[i] = it.RadiusM;
            status[i] = strings.IndexOf(it.Status.ToString());
            if (it.DeathYear.HasValue) anyDeathYear = true;
            if (it.IsCrop) anyCrop = true;
            if (it.ElevationM != 0.0) anyElev = true;
        }

        var cols = new List<string>(9) { "treeId", "paintOrder", "u", "v", "radiusM", "status" };
        var strCols = new[] { 0, 5 };
        if (anyDeathYear) cols.Add("deathYear");
        if (anyCrop) cols.Add("isCrop");
        if (anyElev) cols.Add("elevationM");

        w.WriteStartObject();
        w.WriteNumber("$t", 1);
        WriteColsAndStringCols(w, cols, n, strCols);
        w.WritePropertyName("$data");
        w.WriteStartArray();
        MultiLaneTableCompaction.WriteIntColumn(w, treeId);
        MultiLaneTableCompaction.WriteIntColumn(w, paintOrder);
        MultiLaneTableCompaction.WriteDoubleColumn(w, u);
        MultiLaneTableCompaction.WriteDoubleColumn(w, v);
        MultiLaneTableCompaction.WriteDoubleColumn(w, radiusM);
        MultiLaneTableCompaction.WriteIntColumn(w, status);
        if (anyDeathYear)
        {
            var col = new int?[n];
            for (int i = 0; i < n; i++) col[i] = items[i].DeathYear;
            MultiLaneTableCompaction.WriteNullableIntColumn(w, col);
        }
        if (anyCrop)
        {
            var col = new bool[n];
            for (int i = 0; i < n; i++) col[i] = items[i].IsCrop;
            MultiLaneTableCompaction.WriteOptionalTrueColumn(w, col);
        }
        if (anyElev)
        {
            var col = new double[n];
            for (int i = 0; i < n; i++) col[i] = items[i].ElevationM;
            MultiLaneTableCompaction.WriteOptionalNonZeroDoubleColumn(w, col);
        }
        w.WriteEndArray();
        w.WriteEndObject();
    }

    private static void WriteCompactLaneStage4(
        Utf8JsonWriter w,
        MultiCompactStage4Dto stage4,
        MultiLaneTableCompaction.StringTable strings,
        Action<string> gap)
    {
        w.WriteStartObject();
        w.WriteString("sessionId", stage4.SessionId);
        w.WriteNumber("ecologicalYear", stage4.EcologicalYear);
        w.WriteNumber("planStateRevision", stage4.PlanStateRevision);
        w.WritePropertyName("source");
        JsonSerializer.Serialize(w, stage4.Source, ResponseJson);
        w.WritePropertyName("models");
        JsonSerializer.Serialize(w, stage4.Models, ResponseJson);

        w.WritePropertyName("areas");
        if (stage4.Areas.Count >= MultiLaneTableCompaction.MinTableRows)
        {
            MultiLaneTableCompaction.WriteEncodedSubtree(w, stage4.Areas, strings, ResponseJson);
        }
        else
        {
            w.WriteStartArray();
            for (int a = 0; a < stage4.Areas.Count; a++)
            {
                var area = stage4.Areas[a];
                w.WriteStartObject();
                w.WriteString("areaId", area.AreaId);
                w.WritePropertyName("canopy");
                if (area.Canopy.FallenDeadwood.Count < MultiLaneTableCompaction.MinTableRows)
                    JsonSerializer.Serialize(w, area.Canopy, ResponseJson);
                else
                    MultiLaneTableCompaction.WriteEncodedSubtree(w, area.Canopy, strings, ResponseJson);
                w.WritePropertyName("trees");
                WriteCompactStage4TreesTable(w, area.Trees, strings);
                w.WritePropertyName("groundCompact");
                MultiLaneTableCompaction.WriteNumericRowTable(w, area.GroundCompact);
                w.WriteEndObject();
            }
            w.WriteEndArray();
        }

        w.WritePropertyName("pendingPrunes");
        WriteListOrCompact(w, stage4.PendingPrunes, strings);

        w.WritePropertyName("approvedPrunes");
        WriteListOrCompact(w, stage4.ApprovedPrunes, strings);

        gap("pruneLog");

        if (stage4.JayWindstorms is not null)
        {
            w.WritePropertyName("jayWindstorms");
            MultiLaneTableCompaction.WriteEncodedSubtree(w, stage4.JayWindstorms, strings, ResponseJson);
        }
        if (stage4.DeadwoodLifecycle is not null)
        {
            w.WritePropertyName("deadwoodLifecycle");
            MultiLaneTableCompaction.WriteEncodedSubtree(w, stage4.DeadwoodLifecycle, strings, ResponseJson);
        }

        w.WriteEndObject();
    }

    private static void WriteCompactStage4TreesTable(
        Utf8JsonWriter w,
        IReadOnlyList<MultiProjectedUiTreeDto> trees,
        MultiLaneTableCompaction.StringTable strings)
    {
        int n = trees.Count;
        if (n < MultiLaneTableCompaction.MinTableRows)
        {
            JsonSerializer.Serialize(w, trees, ResponseJson);
            return;
        }

        var treeId = new int[n];
        var lifeState = new int[n];
        var pruningLifts = new int[n];
        var maxPruningLifts = new int[n];
        var crownBaseHeightM = new float[n];
        var lastPruningYear = new int[n];
        var pruneEligible = new bool[n];

        bool anyDeathCause = false, anyDeathYear = false, anyRefusalCode = false, anyRefusalReason = false;
        bool anyNextTarget = false, anyNextYear = false, anyPlanState = false;

        for (int i = 0; i < n; i++)
        {
            var t = trees[i];
            treeId[i] = strings.IndexOf(t.TreeId);
            lifeState[i] = strings.IndexOf(t.LifeState.ToString());
            pruningLifts[i] = t.PruningLifts;
            maxPruningLifts[i] = t.MaxPruningLifts;
            crownBaseHeightM[i] = t.CrownBaseHeightM;
            lastPruningYear[i] = t.LastPruningYear;
            pruneEligible[i] = t.PruneEligible;
            if (t.DeathCause is not null) anyDeathCause = true;
            if (t.DeathYear.HasValue) anyDeathYear = true;
            if (t.PruneRefusalCode is not null) anyRefusalCode = true;
            if (t.PruneRefusalReason is not null) anyRefusalReason = true;
            if (t.NextPruneTargetM.HasValue) anyNextTarget = true;
            if (t.NextPruneEligibleYear.HasValue) anyNextYear = true;
            if (t.PrunePlanState is not null) anyPlanState = true;
        }

        var cols = new List<string>(14) { "treeId", "lifeState" };
        var strCols = new List<int>(6) { 0, 1 };
        if (anyDeathCause) { strCols.Add(cols.Count); cols.Add("deathCause"); }
        if (anyDeathYear) cols.Add("deathYear");
        cols.Add("pruningLifts");
        cols.Add("maxPruningLifts");
        cols.Add("crownBaseHeightM");
        cols.Add("lastPruningYear");
        cols.Add("pruneEligible");
        if (anyRefusalCode) { strCols.Add(cols.Count); cols.Add("pruneRefusalCode"); }
        if (anyRefusalReason) { strCols.Add(cols.Count); cols.Add("pruneRefusalReason"); }
        if (anyNextTarget) cols.Add("nextPruneTargetM");
        if (anyNextYear) cols.Add("nextPruneEligibleYear");
        if (anyPlanState) { strCols.Add(cols.Count); cols.Add("prunePlanState"); }

        w.WriteStartObject();
        w.WriteNumber("$t", 1);
        WriteColsAndStringCols(w, cols, n, strCols);
        w.WritePropertyName("$data");
        w.WriteStartArray();
        MultiLaneTableCompaction.WriteIntColumn(w, treeId);
        MultiLaneTableCompaction.WriteIntColumn(w, lifeState);
        if (anyDeathCause)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].DeathCause is { } s ? strings.IndexOf(s) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        if (anyDeathYear)
        {
            var col = new int?[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].DeathYear;
            MultiLaneTableCompaction.WriteNullableIntColumn(w, col);
        }
        MultiLaneTableCompaction.WriteIntColumn(w, pruningLifts);
        MultiLaneTableCompaction.WriteIntColumn(w, maxPruningLifts);
        MultiLaneTableCompaction.WriteFloatColumn(w, crownBaseHeightM);
        MultiLaneTableCompaction.WriteIntColumn(w, lastPruningYear);
        MultiLaneTableCompaction.WriteBoolColumn(w, pruneEligible);
        if (anyRefusalCode)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].PruneRefusalCode is { } s ? strings.IndexOf(s) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        if (anyRefusalReason)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].PruneRefusalReason is { } s ? strings.IndexOf(s) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        if (anyNextTarget)
        {
            var col = new float?[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].NextPruneTargetM;
            MultiLaneTableCompaction.WriteNullableFloatColumn(w, col);
        }
        if (anyNextYear)
        {
            var col = new int?[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].NextPruneEligibleYear;
            MultiLaneTableCompaction.WriteNullableIntColumn(w, col);
        }
        if (anyPlanState)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++) col[i] = trees[i].PrunePlanState is { } s ? strings.IndexOf(s) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        w.WriteEndArray();
        w.WriteEndObject();
    }

    private static void WriteCompactLaneEcology(
        Utf8JsonWriter w,
        MultiCompactEcologyDto eco,
        MultiLaneTableCompaction.StringTable strings)
    {
        w.WriteStartObject();
        w.WriteString("sessionId", eco.SessionId);
        w.WriteNumber("planStateRevision", eco.PlanStateRevision);
        w.WritePropertyName("source");
        JsonSerializer.Serialize(w, eco.Source, ResponseJson);
        w.WritePropertyName("models");
        JsonSerializer.Serialize(w, eco.Models, ResponseJson);
        w.WriteString("experimentId", eco.ExperimentId);
        w.WriteString("experimentBadge", eco.ExperimentBadge);
        w.WriteNumber("gridCellM", eco.GridCellM);

        w.WritePropertyName("speciesByTreeId");
        w.WriteStartObject();
        foreach (var (tid, sp) in eco.SpeciesByTreeId)
            w.WriteString(tid, sp);
        w.WriteEndObject();

        w.WritePropertyName("pruneStatusByTreeId");
        WriteCompactPruneStatusTable(w, eco.PruneStatusByTreeId, strings);

        w.WritePropertyName("areas");
        WriteListOrCompact(w, eco.Areas, strings);

        w.WritePropertyName("cellSchema");
        JsonSerializer.Serialize(w, eco.CellSchema, ResponseJson);

        w.WritePropertyName("cellsCompact");
        MultiLaneTableCompaction.WriteNumericRowTable(w, eco.CellsCompact);

        w.WritePropertyName("planted");
        WriteListOrCompact(w, eco.Planted, strings);

        w.WritePropertyName("shelters");
        WriteListOrCompact(w, eco.Shelters, strings);

        w.WritePropertyName("patches");
        WriteListOrCompact(w, eco.Patches, strings);

        w.WritePropertyName("pendingClear");
        WriteListOrCompact(w, eco.PendingClear, strings);

        w.WritePropertyName("approvedClear");
        WriteListOrCompact(w, eco.ApprovedClear, strings);

        w.WritePropertyName("pendingPlanting");
        WriteListOrCompact(w, eco.PendingPlanting, strings);

        w.WritePropertyName("approvedPlanting");
        WriteListOrCompact(w, eco.ApprovedPlanting, strings);

        if (eco.ScotsPine is not null)
        {
            w.WritePropertyName("scotsPine");
            MultiLaneTableCompaction.WriteEncodedSubtree(w, eco.ScotsPine, strings, ResponseJson);
        }
        if (eco.BirchAlder is not null)
        {
            w.WritePropertyName("birchAlder");
            MultiLaneTableCompaction.WriteEncodedSubtree(w, eco.BirchAlder, strings, ResponseJson);
        }

        w.WriteEndObject();
    }

    private static void WriteCompactPruneStatusTable(
        Utf8JsonWriter w,
        IReadOnlyDictionary<string, MultiCompactPruneStatusDto> map,
        MultiLaneTableCompaction.StringTable strings)
    {
        int n = map.Count;
        if (n < MultiLaneTableCompaction.MinTableRows)
        {
            JsonSerializer.Serialize(w, map, ResponseJson);
            return;
        }

        var keys = new int[n];
        var values = new MultiCompactPruneStatusDto[n];
        var speciesId = new int[n];
        var eligible = new bool[n];
        var lifts = new int[n];
        var maxLifts = new int[n];
        var minIntervalYears = new int[n];

        bool anyNextTarget = false, anyNextYear = false, anyRefusalCode = false, anyReasonIdx = false, anyPlanState = false;
        int idx = 0;
        foreach (var (tid, st) in map)
        {
            keys[idx] = strings.IndexOf(tid);
            values[idx] = st;
            speciesId[idx] = strings.IndexOf(st.SpeciesId);
            eligible[idx] = st.Eligible;
            lifts[idx] = st.Lifts;
            maxLifts[idx] = st.MaxLifts;
            minIntervalYears[idx] = st.MinIntervalYears;
            if (st.NextTargetM.HasValue) anyNextTarget = true;
            if (st.NextEligibleYear.HasValue) anyNextYear = true;
            if (st.RefusalCode is not null) anyRefusalCode = true;
            if (st.RefusalReasonIndex.HasValue) anyReasonIdx = true;
            if (st.PlanState is not null) anyPlanState = true;
            idx++;
        }

        var cols = new List<string>(10) { "speciesId", "eligible", "lifts", "maxLifts", "minIntervalYears" };
        var strCols = new List<int>(3) { 0 };
        if (anyNextTarget) cols.Add("nextTargetM");
        if (anyNextYear) cols.Add("nextEligibleYear");
        if (anyRefusalCode) { strCols.Add(cols.Count); cols.Add("refusalCode"); }
        if (anyReasonIdx) cols.Add("refusalReasonIndex");
        if (anyPlanState) { strCols.Add(cols.Count); cols.Add("planState"); }

        w.WriteStartObject();
        w.WriteNumber("$t", 1);
        WriteColsAndStringCols(w, cols, n, strCols);
        w.WritePropertyName("$data");
        w.WriteStartArray();
        MultiLaneTableCompaction.WriteIntColumn(w, speciesId);
        MultiLaneTableCompaction.WriteBoolColumn(w, eligible);
        MultiLaneTableCompaction.WriteIntColumn(w, lifts);
        MultiLaneTableCompaction.WriteIntColumn(w, maxLifts);
        MultiLaneTableCompaction.WriteIntColumn(w, minIntervalYears);
        if (anyNextTarget)
        {
            var col = new float?[n];
            for (int i = 0; i < n; i++) col[i] = values[i].NextTargetM;
            MultiLaneTableCompaction.WriteNullableFloatColumn(w, col);
        }
        if (anyNextYear)
        {
            var col = new int?[n];
            for (int i = 0; i < n; i++) col[i] = values[i].NextEligibleYear;
            MultiLaneTableCompaction.WriteNullableIntColumn(w, col);
        }
        if (anyRefusalCode)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++) col[i] = values[i].RefusalCode is { } s ? strings.IndexOf(s) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        if (anyReasonIdx)
        {
            var col = new int?[n];
            for (int i = 0; i < n; i++) col[i] = values[i].RefusalReasonIndex;
            MultiLaneTableCompaction.WriteNullableIntColumn(w, col);
        }
        if (anyPlanState)
        {
            var col = new int[n];
            for (int i = 0; i < n; i++) col[i] = values[i].PlanState is { } s ? strings.IndexOf(s) : -1;
            MultiLaneTableCompaction.WriteNullableIndexColumn(w, col);
        }
        w.WriteEndArray();
        w.WritePropertyName("$keys");
        MultiLaneTableCompaction.WriteIntColumn(w, keys);
        w.WriteEndObject();
    }

    private static void WriteColsAndStringCols(Utf8JsonWriter w, IReadOnlyList<string> cols, int count, IReadOnlyList<int> strCols)
    {
        w.WritePropertyName("$cols");
        w.WriteStartArray();
        for (int i = 0; i < cols.Count; i++) w.WriteStringValue(cols[i]);
        w.WriteEndArray();
        w.WriteNumber("$n", count);
        w.WritePropertyName("$s");
        w.WriteStartArray();
        for (int i = 0; i < strCols.Count; i++) w.WriteNumberValue(strCols[i]);
        w.WriteEndArray();
    }
}
