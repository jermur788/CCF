using System.Collections.Immutable;
using System.Globalization;
using System.Runtime.CompilerServices;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using SitkaP1.Core.WoodlandImport;
using SitkaP1.Core.WoodlandImport.Inspection;
using SitkaP1.Core.WoodlandImport.Uploads;

namespace SitkaP1.Ui;

/// <summary>
/// Import Local Survey / Drone-LiDAR Woodland on <c>/multi</c>. The player's own survey file is read by the engine's
/// <see cref="LocalWoodlandUploadService"/> and shown on the existing read-only Year-0 survey screen
/// (MultiWoodlandInspection.cs), beside the two built-in plots. The file is held in memory for one request only: it is never
/// written to disk, and only the inspected plot is kept, until the inspection ends.
/// </summary>
/// <remarks>
/// It adds no route. Opening a survey is already the job of <c>POST …/woodland/inspection/load</c>, so that route now also
/// accepts a file (Content-Type application/octet-stream) next to its JSON request for a built-in plot. It therefore keeps
/// every existing guard: host, capability, Origin, the 3D edit lock, and the read-only inspection's fixed list of allowed POSTs.
/// The page sends the same file twice: <c>step=check</c> reads it and changes nothing, <c>step=open</c> shows one plot. The
/// server so never holds a half-finished upload, and one file's plot can never be opened under another file's name.
/// </remarks>
internal sealed partial class PlayerApi
{
    /// <summary>The largest survey file accepted. Only a survey upload gets this limit; every other body keeps MaxBodyBytes.</summary>
    internal const int MaxSurveyFileBytes = 16 * 1024 * 1024;

    private const string SurveyFileContentType = "application/octet-stream";
    private const string InspectionLoadRoute = "api/multi/woodland/inspection/load";
    private const string InspectionCurrentRoute = "api/multi/woodland/inspection/current";
    private const int MaxSurveyFileNameLength = 255;
    private const int MaxSurveyPlotIdLength = 200;
    private const int MaxListedSpecies = 8;
    private const int MaxSurveyNotes = 12;

    private const int MaxSurveyPlots = 200;

    // What the page's map can show, not a rule about woodlands. Browsers place shapes with 32-bit numbers, which are still good to
    // about 6 cm over this distance (MAX_SPAN_M in survey-map.js). A plot's place on the Earth does not count towards it, because
    // the engine first moves every plot to start at zero.
    private const double MaxMapSpanM = 1_000_000;

    // Map coordinates in metres stay far below this, even with a zone number in front. Beyond it the number is damaged, and moving
    // the plot to zero could no longer keep neighbouring trees apart.
    private const double MaxRecordedCoordinateM = 1_000_000_000;

    // The engine reads the whole archive again for each plot, so describing every plot of a big archive could take a minute.
    // Only as many plots as fit this many bytes of reading are described at once; the page asks for any other when it is picked.
    private const long MaxPlotReadingBytes = 16L * 1024 * 1024;

    // One file is read at a time: reading is heavy, and one player never needs two at once.
    private readonly SemaphoreSlim surveyReadGate = new(1, 1);

    // What the page needs to know about an uploaded plot beyond the shared inspection data. It is attached to the inspection
    // entry itself, so it can never describe a different survey, and it is freed with the entry when the inspection ends.
    private readonly ConditionalWeakTable<BuiltInWoodlandEntry, SurveyUploadDto> surveyUploads = new();

    /// <summary>Called right after AddWoodlandInspectionRoutes: the load and current routes now also cover uploaded surveys.</summary>
    private void ExtendInspectionRoutesForUploads()
    {
        routes[InspectionLoadRoute] = new("POST", LoadBuiltInOrUploadedSurveyAsync);
        routes[InspectionCurrentRoute] = new("GET", ReadCurrentSurveyAsync);
    }

    private Task LoadBuiltInOrUploadedSurveyAsync(HttpContext context) =>
        string.Equals(context.Request.ContentType, SurveyFileContentType, StringComparison.OrdinalIgnoreCase)
            ? ReadUploadedSurveyAsync(context)
            : LoadInspectionAsync(context);

    // POST …/load?step=check|open&fileName=<name>[&plot=<plot id>] with the file's bytes as the body.
    private async Task ReadUploadedSurveyAsync(HttpContext context)
    {
        if (!TryReadSurveyQuery(context.Request.Query, out bool open, out string fileName, out string? plotId, out string problem))
        {
            await WriteErrorAsync(context, StatusCodes.Status400BadRequest, "BadRequest", problem + "; nothing changed");
            return;
        }

        byte[]? file = await ReadSurveyFileAsync(context);
        if (file is null)
        {
            await WriteSurveyRefusalAsync(context, StatusCodes.Status413PayloadTooLarge, SurveyUploadWords.ForCode(UploadIssueCodes.UploadTooLarge));
            return;
        }

        if (!open)
        {
            SurveyCheckPayload check;
            await surveyReadGate.WaitAsync(context.RequestAborted);
            try { check = CheckSurveyFile(file, fileName, plotId); }
            finally { surveyReadGate.Release(); }
            if (check.Refusal is not null) await WriteSurveyRefusalAsync(context, StatusCodes.Status409Conflict, check.Refusal);
            else await WriteJsonAsync(context, StatusCodes.Status200OK, check);
            return;
        }

        LocalWoodlandUploadResult result;
        await surveyReadGate.WaitAsync(context.RequestAborted);
        try { result = ReadSurveyPlot(file, fileName, plotId); }
        finally { surveyReadGate.Release(); }
        if (RefusalOf(result, plotId) is { } refusal)
        {
            await WriteSurveyRefusalAsync(context, StatusCodes.Status409Conflict, refusal);
            return;
        }

        var entry = EntryForUpload(result, plotId);
        var upload = new SurveyUploadDto(FileOf(result), PlotOf(result, plotId), Math.Max(0, result.AvailablePlotIds.Count - 1), NotesOf(result));
        surveyUploads.Add(entry, upload);
        // Built before the commit, so a failure here leaves the current inspection as it was.
        var reply = new SurveyOpenPayload(BuildUploadedPayload(entry), InspectionStatusOf(entry), upload, null);
        // The player closed the page or gave up on this file: do not open a survey nobody is waiting for.
        if (context.RequestAborted.IsCancellationRequested) return;
        lock (multiHost.SyncLock) Volatile.Write(ref activeInspection, entry);
        await WriteJsonAsync(context, StatusCodes.Status200OK, reply);
    }

    // GET …/current — same reply as before for a built-in plot; an uploaded plot also carries its file details.
    private Task ReadCurrentSurveyAsync(HttpContext context)
    {
        var entry = Volatile.Read(ref activeInspection); // one read, so every part of the reply describes the same survey
        if (entry is null || !surveyUploads.TryGetValue(entry, out var upload) || context.Request.Query.Count > 0)
            return ReadCurrentInspectionAsync(context);
        return WriteJsonAsync(context, StatusCodes.Status200OK,
            new SurveyOpenPayload(BuildUploadedPayload(entry), InspectionStatusOf(entry), upload, null));
    }

    private static bool TryReadSurveyQuery(IQueryCollection query, out bool open, out string fileName, out string? plotId, out string problem)
    {
        open = false;
        fileName = "";
        plotId = null;
        problem = "a survey upload needs one step (check or open), one fileName and, for a file with several plots, one plot";
        if (query.Any(pair => pair.Key is not ("step" or "fileName" or "plot") || pair.Value.Count != 1)) return false;

        string step = query["step"].ToString();
        if (step is not ("check" or "open")) return false;
        open = step == "open";

        string rawName = query["fileName"].ToString();
        if (rawName.Length is 0 or > MaxSurveyFileNameLength) return false;
        // Browsers send only a name, but any folder part is dropped here as well, so a path can never be shown back.
        fileName = SurveyUploadWords.CleanText(rawName[(rawName.LastIndexOfAny(new[] { '/', '\\' }) + 1)..], MaxSurveyFileNameLength).Trim();
        if (fileName.Length == 0) return false;

        if (!query.ContainsKey("plot")) return true;
        plotId = query["plot"].ToString();
        return !string.IsNullOrWhiteSpace(plotId) && plotId.Length <= MaxSurveyPlotIdLength;
    }

    // Reads the body under this request's own limit. Returns null when the file is larger than MaxSurveyFileBytes.
    private static async Task<byte[]?> ReadSurveyFileAsync(HttpContext context)
    {
        if (context.Request.ContentLength > MaxSurveyFileBytes) return null;
        // Above our own limit, so this method (not the web server) notices and explains an oversized file. The extra megabyte is
        // for uploads sent in chunks: the web server also counts the bytes that mark each chunk.
        var limit = context.Features.Get<IHttpMaxRequestBodySizeFeature>();
        if (limit is { IsReadOnly: false }) limit.MaxRequestBodySize = MaxSurveyFileBytes + 1024 * 1024;

        using var file = new MemoryStream();
        var chunk = new byte[64 * 1024];
        while (true)
        {
            int allowed = Math.Min(chunk.Length, MaxSurveyFileBytes + 1 - (int)file.Length);
            int read = await context.Request.Body.ReadAsync(chunk.AsMemory(0, allowed), context.RequestAborted);
            if (read == 0) return file.ToArray();
            file.Write(chunk, 0, read);
            if (file.Length > MaxSurveyFileBytes) return null;
        }
    }

    private static LocalWoodlandUploadResult ReadSurveyPlot(byte[] file, string fileName, string? plotId) =>
        new LocalWoodlandUploadService().Upload(new MemoryStream(file, writable: false), fileName,
            choices: new LocalWoodlandUploadChoices { TargetPlotId = plotId });

    // step=check: what is in the file, plot by plot. Every number comes from the engine's own reading of that plot.
    private static SurveyCheckPayload CheckSurveyFile(byte[] file, string fileName, string? plotId)
    {
        var whole = ReadSurveyPlot(file, fileName, plotId);
        if (!whole.RequiresPlotSelection)
        {
            return RefusalOf(whole, plotId) is { } refusal
                ? new SurveyCheckPayload(null, Array.Empty<SurveyPlotDto>(), refusal)
                : new SurveyCheckPayload(FileOf(whole), new[] { PlotOf(whole, plotId) }, null);
        }

        var ids = whole.AvailablePlotIds;
        if (ids.Count > MaxSurveyPlots)
        {
            return new SurveyCheckPayload(null, Array.Empty<SurveyPlotDto>(), new SurveyRefusalDto("SurveyTooManyPlots",
                "The file holds too many plots",
                FormattableString.Invariant($"This file holds {ids.Count} plots. CCF can list up to {MaxSurveyPlots}. ") +
                "Export fewer plots, then try again.", Array.Empty<string>()));
        }

        var plots = new SurveyPlotDto[ids.Count];
        plots[0] = ReadListedPlot(file, fileName, ids[0], out long bytesPerPlot);
        int described = (int)Math.Clamp(MaxPlotReadingBytes / Math.Max(1, bytesPerPlot), 1, ids.Count);
        Parallel.For(1, ids.Count, new ParallelOptions { MaxDegreeOfParallelism = 3 }, i =>
            plots[i] = i < described || !CanNamePlot(ids[i])
                ? ReadListedPlot(file, fileName, ids[i], out _)
                : UnreadPlot(ids[i], SurveyUploadWords.CleanText(ids[i], MaxSurveyPlotIdLength), canOpen: true, reason: null));
        return new SurveyCheckPayload(FileOf(whole), plots, null);
    }

    private static bool CanNamePlot(string id) =>
        id != LocalWoodlandUploadService.UnpatternedPlotLabel && id.Length <= MaxSurveyPlotIdLength;

    private static SurveyPlotDto ReadListedPlot(byte[] file, string fileName, string id, out long bytesRead)
    {
        bytesRead = file.Length;
        if (id == LocalWoodlandUploadService.UnpatternedPlotLabel)
            return UnreadPlot(null, "Trees with no plot name", canOpen: false, "The file does not say which plot these trees belong to, so CCF cannot open them.");
        if (!CanNamePlot(id))
            return UnreadPlot(null, SurveyUploadWords.CleanText(id, 60), canOpen: false, "This plot’s name is too long for CCF to open.");
        var result = ReadSurveyPlot(file, fileName, id);
        bytesRead = Math.Max(bytesRead, result.ImportResult.Stand?.ArchiveUncompressedBytes ?? 0);
        return PlotOf(result, id);
    }

    // Null when the engine accepted the plot for viewing. A plot name sent for a file without plots is refused, not ignored.
    private static SurveyRefusalDto? RefusalOf(LocalWoodlandUploadResult result, string? plotId)
    {
        if (result.Inspection.Stand is null) return SurveyUploadWords.ForIssues(result.ImportResult.Issues);
        return plotId is not null && !result.AvailablePlotIds.Contains(plotId, StringComparer.Ordinal)
            ? SurveyUploadWords.ForCode("TargetPlotNotFound")
            : MapProblemOf(result.Inspection.ObservedYear0);
    }

    // Null when the map can show every recorded position. No tree is left out to make a plot fit: the whole plot is refused, and
    // the two positions furthest apart are named, because a damaged number shows up at one end.
    private static SurveyRefusalDto? MapProblemOf(ObservedYear0Section survey)
    {
        var places = survey.Trees.Where(tree => tree.PositionLocalM.Value is not null)
            .Select(tree => (At: tree.PositionLocalM.Value!.Value, Name: SurveyUploadWords.TreeAt(tree.SourceTreeId, tree.PositionLocalM.RawValue)))
            .Concat(survey.Boundary.VerticesLocalM.Select(corner => (At: corner, Name: "A corner of the plot boundary")))
            .ToArray();
        if (places.Length == 0) return null;

        var (west, east) = (places.MinBy(place => place.At.XM), places.MaxBy(place => place.At.XM));
        var (south, north) = (places.MinBy(place => place.At.YM), places.MaxBy(place => place.At.YM));
        double width = east.At.XM - west.At.XM, height = north.At.YM - south.At.YM;
        // "Not within the limit" rather than "over the limit", so a result that is not a number is refused too.
        if (!(Math.Max(width, height) <= MaxMapSpanM))
        {
            var ends = height > width ? new[] { south.Name, north.Name } : new[] { west.Name, east.Name };
            return SurveyUploadWords.ForCode("SurveyPositionsTooFarApart") with { Details = ends.Distinct(StringComparer.Ordinal).ToArray() };
        }

        return survey.CoordinateOrigin is { } origin && !(Math.Max(Math.Abs(origin.OriginXM), Math.Abs(origin.OriginYM)) <= MaxRecordedCoordinateM)
            ? SurveyUploadWords.ForCode("SurveyPositionsTooLarge") with { Details = new[] { places[0].Name } }
            : null;
    }

    private static SurveyFileDto FileOf(LocalWoodlandUploadResult result) => new(
        result.DisplayFileName,
        result.Format switch
        {
            WoodlandUploadFormat.GenericTreeListCsv => "Tree list",
            WoodlandUploadFormat.DroneLidarItdGeoJson or WoodlandUploadFormat.DroneLidarItdCsv => "Drone tree detection",
            WoodlandUploadFormat.IntegrateMarteloscopeZip => "Integrate+ / TreMs survey archive",
            _ => "Survey file",
        },
        result.Format.ToString(),
        result.BytesRead,
        result.StreamSha256!);

    private static SurveyPlotDto PlotOf(LocalWoodlandUploadResult result, string? plotId)
    {
        // A single-plot archive is opened without naming the plot, but its name is still shown.
        string label = plotId ?? (result.AvailablePlotIds.Count == 1 && result.AvailablePlotIds[0] != LocalWoodlandUploadService.UnpatternedPlotLabel
            ? result.AvailablePlotIds[0] : "All trees in the file");
        label = SurveyUploadWords.CleanText(label, MaxSurveyPlotIdLength);
        var view = result.Inspection;
        if (view.Stand is null) return UnreadPlot(plotId, label, canOpen: false, SurveyUploadWords.ForIssues(result.ImportResult.Issues).Title + ".");
        if (MapProblemOf(view.ObservedYear0) is { } problem)
            return UnreadPlot(plotId, label, canOpen: false, problem.Title + ". See: " + string.Join("; ", problem.Details) + ".");

        var trees = view.ObservedYear0.Trees;
        var species = view.SpeciesBreakdown.Species.OrderByDescending(row => row.TotalTrees)
            .ThenBy(row => row.RawName, StringComparer.Ordinal).ToArray();
        int unknownStatus = view.Stand.UnknownStatusStemCount;
        return new SurveyPlotDto(
            plotId, label, true, null, true,
            view.Stand.TreeCount,
            // The importer counts a tree of unknown status as living, to be safe; here the three groups are shown apart.
            view.Stand.LivingStemCount - unknownStatus, view.Stand.DeadStemCount, unknownStatus,
            trees.Count(tree => tree.PositionLocalM.Value is null),
            SizeTextOf(view.ObservedYear0.Boundary),
            species.Take(MaxListedSpecies).Select(row => new SurveySpeciesDto(
                string.IsNullOrWhiteSpace(row.RawName) ? null : row.RawName, row.TotalTrees)).ToArray(),
            Math.Max(0, species.Length - MaxListedSpecies),
            species.Skip(MaxListedSpecies).Sum(row => row.TotalTrees),
            EstimatesOf(trees),
            view.Notes.Any(note => note.Code == UploadIssueCodes.RemoteSensedCanopyProvenance));
    }

    // A plot in the list whose trees were not read: either it cannot be opened, or it is described when the player picks it.
    private static SurveyPlotDto UnreadPlot(string? plotId, string label, bool canOpen, string? reason) => new(
        plotId, label, canOpen, reason, false, 0, 0, 0, 0, 0, "", Array.Empty<SurveySpeciesDto>(), 0, 0, Array.Empty<SurveyEstimateDto>(), false);

    // A very small plot is never rounded down to "0 ha".
    private static string SizeTextOf(InspectedBoundary boundary) => boundary.AreaHa is double ha && boundary.AreaM2 is double m2
        ? (m2 < 1 ? "Less than 1 m²"
            : ha < 0.001 ? string.Create(CultureInfo.InvariantCulture, $"{m2:0.#} m²")
            : string.Create(CultureInfo.InvariantCulture, $"{ha:0.###} ha ({m2:#,0} m²)")) + ", from the boundary in the file"
        : "Not recorded (the file has no plot boundary)";

    // Exactly the values the engine marked Inferred, counted by measurement. Nothing is judged to be an estimate here.
    private static IReadOnlyList<SurveyEstimateDto> EstimatesOf(IReadOnlyList<InspectedTree> trees)
    {
        var counts = new (string Field, int Trees)[]
        {
            ("speciesName", trees.Count(tree => tree.SpeciesName.Provenance == FieldProvenance.Inferred)),
            ("vitalStatus", trees.Count(tree => tree.VitalStatus.Provenance == FieldProvenance.Inferred)),
            ("positionLocalM", trees.Count(tree => tree.PositionLocalM.Provenance == FieldProvenance.Inferred)),
            ("dbhCm", trees.Count(tree => tree.DbhCm.Provenance == FieldProvenance.Inferred)),
            ("heightM", trees.Count(tree => tree.HeightM.Provenance == FieldProvenance.Inferred)),
            ("crownRadiusM", trees.Count(tree => tree.CrownRadiusM.Provenance == FieldProvenance.Inferred)),
            ("ageYears", trees.Count(tree => tree.AgeYears.Provenance == FieldProvenance.Inferred)),
        };
        return counts.Where(count => count.Trees > 0)
            .Select(count => new SurveyEstimateDto(count.Field, InspectionDisplayLabels.Instance.Fields[count.Field], count.Trees)).ToArray();
    }

    // The engine's remarks about the file, one line per kind of remark.
    private static IReadOnlyList<string> NotesOf(LocalWoodlandUploadResult result) => result.Inspection.Notes
        .GroupBy(note => note.Code, StringComparer.Ordinal)
        .Take(MaxSurveyNotes)
        .Select(group => SurveyUploadWords.NoteText(group.Key, group.First().Message) +
            (group.Count() > 1 ? FormattableString.Invariant($" (and {group.Count() - 1} more like this)") : ""))
        .ToArray();

    // The shared survey screen is built around the built-in plots' entry record, so an uploaded plot is described with the same
    // record. Details that only published plots have (licence link, DOI, GBIF subset) stay blank, and the page hides them.
    private static BuiltInWoodlandEntry EntryForUpload(LocalWoodlandUploadResult result, string? plotId)
    {
        var view = result.Inspection;
        var stand = view.Stand!;
        var plot = PlotOf(result, plotId);
        string displayName = result.AvailablePlotIds.Count > 0 ? plot.Label + " — " + result.DisplayFileName : result.DisplayFileName;
        const string Changes = "CCF removed no tree and filled in no missing measurement. Positions were shifted together so the plot " +
            "starts at zero; the distances between trees are unchanged. If a drone file gives a crown area but no crown radius, the " +
            "radius is worked out from the area and marked as estimated.";
        return new BuiltInWoodlandEntry(result.ImportResult)
        {
            Definition = new BuiltInWoodlandDefinition(plotId ?? stand.PlotName, displayName, stand.CountryCode ?? "",
                result.DisplayFileName, result.StreamSha256!, stand.TreeCount, stand.TreeCount),
            TreeCount = stand.TreeCount,
            LivingStemCount = stand.LivingStemCount,
            SubsetOfGbifRecords = "",
            Readiness = view.Readiness,
            LicenceSummary = view.Attribution!.Licence,
            LicenceUrl = "",
            DatasetTitle = view.Attribution.DatasetTitle,
            Publisher = view.Attribution.Publisher,
            Citation = view.Attribution.Citation,
            Doi = "",
            DatasetKey = "",
            RetrievalDateUtc = "",
            ArchiveSha256 = result.StreamSha256!,
            ObservationDates = view.ProvenanceBoundary.ObservationDates,
            ModificationsDisclosure = Changes,
            Caveats = ImmutableList<string>.Empty,
            Disclosures = new InspectionDisclosures { ModificationsDisclosure = Changes, CoordinateInterpretationCaveat = "" },
            // A complete file can meet the engine's requirements for simulation, but this screen only shows it. Saying so here
            // keeps every read-only lock closed, so the player's own woodland cannot change while the survey is on screen.
            InspectionView = view with { CanAdvanceTime = false },
        };
    }

    private static InspectionPayloadDto BuildUploadedPayload(BuiltInWoodlandEntry entry) =>
        BuildInspectionPayload(entry) with { Labels = UploadedSurveyLabels };

    private static readonly InspectionDisplayLabels UploadedSurveyLabels = InspectionDisplayLabels.Instance with
    {
        Provenance = new Dictionary<string, string>(InspectionDisplayLabels.Instance.Provenance, StringComparer.Ordinal)
        {
            [nameof(FieldProvenance.Observed)] = "Recorded in the file",
            [nameof(FieldProvenance.Missing)] = "Not recorded in the file",
            [nameof(FieldProvenance.Inferred)] = "Estimated, not measured",
        },
        BannerTitle = "Looking at your survey — read-only",
        BannerLead = "These are the trees in your file, as they were recorded. Nothing here is simulated, and your own woodland is unchanged.",
    };

    private static Task WriteSurveyRefusalAsync(HttpContext context, int status, SurveyRefusalDto refusal) =>
        WriteJsonAsync(context, status, new SurveyRefusalPayload(refusal));

    private sealed record SurveyFileDto(string Name, string FormatLabel, string Format, long Bytes, string Sha256);

    private sealed record SurveySpeciesDto(string? Name, int Trees);

    private sealed record SurveyEstimateDto(string Field, string Label, int Trees);

    /// <param name="PlotId">The name to send back to open this plot; null when the file holds one plot (or it cannot be opened).</param>
    /// <param name="Described">False when the trees were not read yet, so the counts below mean nothing and are not shown.</param>
    /// <param name="Estimates">Measurements the engine marked as estimated, with the number of trees; empty when there are none.</param>
    private sealed record SurveyPlotDto(
        string? PlotId, string Label, bool CanOpen, string? CannotOpenReason, bool Described,
        int TreeCount, int LivingCount, int DeadCount, int UnknownStatusCount, int UnplottedCount,
        string SizeText, IReadOnlyList<SurveySpeciesDto> Species, int OtherSpeciesCount, int OtherSpeciesTrees,
        IReadOnlyList<SurveyEstimateDto> Estimates, bool DetectedFromAir);

    private sealed record SurveyUploadDto(SurveyFileDto File, SurveyPlotDto Plot, int OtherPlotCount, IReadOnlyList<string> Notes);

    private sealed record SurveyCheckPayload(SurveyFileDto? File, IReadOnlyList<SurveyPlotDto> Plots, SurveyRefusalDto? Refusal);

    private sealed record SurveyOpenPayload(InspectionPayloadDto? Current, InspectionStatusDto Inspection, SurveyUploadDto? Upload, Notice? Refusal);

    private sealed record SurveyRefusalPayload(SurveyRefusalDto Refusal);
}
