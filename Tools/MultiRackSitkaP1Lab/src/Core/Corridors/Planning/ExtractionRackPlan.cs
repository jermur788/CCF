namespace SitkaP1.Core.Corridors.Planning;

/// <summary>
/// Mode B: immutable extraction-rack plan for an established stand. Every operation returns a new plan (or the
/// same plan, unchanged, with a refusal reason).
/// <para>
/// Safety contract (D-064, including OPEN-3):
/// <list type="bullet">
/// <item>Confirming creates or reconciles PENDING removals only. It never approves and never executes felling.</item>
/// <item>Re-confirming after an edit reconciles pending removals; no tree is ever pending twice.</item>
/// <item>A rack with zero executed removals may be reopened and edited. Reopening cancels nothing. An edit that
/// would cancel approved-but-unexecuted work is refused unless consent is given, and always reports
/// RequiresConsentToCancelApprovedWork.</item>
/// <item>A rack with one or more executed removals is permanently geometry-locked (ActiveHarvested). Executed
/// removals are never reversed and an executed tree is never made pending again.</item>
/// <item>Crop Trees are never placed in a pending set and never reclassified; a Crop Tree inside a rack is a
/// warning only.</item>
/// </list>
/// </para>
/// <para>
/// Approval and execution happen in the Work Plan, outside this module. The Work Plan reports them back through
/// <see cref="ReportApprovedWork"/> and <see cref="ReportExecutedRemovals"/>; those calls record facts and do not
/// approve or execute anything themselves.
/// </para>
/// </summary>
public sealed class ExtractionRackPlan
{
    public const int MaxParallelSetCount = 50;

    private static readonly string[] NoIds = Array.Empty<string>();

    private readonly RackEntry[] entries;
    private readonly LivingStem[] stems;

    private ExtractionRackPlan(CorridorBoundaryPolygon boundary, LivingStem[] stems, RackEntry[] entries, int nextSequenceNumber)
    {
        Boundary = boundary;
        this.stems = stems;
        this.entries = entries;
        NextSequenceNumber = nextSequenceNumber;
        LivingStems = Array.AsReadOnly(stems);
        Corridors = Array.AsReadOnly(entries.Select(e => e.Record).ToArray());
    }

    public CorridorBoundaryPolygon Boundary { get; }

    /// <summary>The stem snapshot, sorted by TreeId (ordinal).</summary>
    public IReadOnlyList<LivingStem> LivingStems { get; }

    /// <summary>All corridors including cancelled ones, ordered by sequence number.</summary>
    public IReadOnlyList<CorridorRecord> Corridors { get; }

    /// <summary>The number the next created rack will use. Never decreases, so ids are never reused.</summary>
    public int NextSequenceNumber { get; }

    public static ExtractionRackPlan Create(CorridorBoundaryPolygon boundary, IEnumerable<LivingStem> livingStems)
    {
        ArgumentNullException.ThrowIfNull(boundary);
        return new ExtractionRackPlan(boundary, NormaliseStems(livingStems), Array.Empty<RackEntry>(), 1);
    }

    /// <summary>Replaces the stem snapshot (for example in a later year). Corridors and work tracking are kept.</summary>
    public ExtractionRackPlan WithLivingStems(IEnumerable<LivingStem> livingStems) =>
        new(Boundary, NormaliseStems(livingStems), entries, NextSequenceNumber);

    public CorridorRecord? Find(string corridorId)
    {
        int index = IndexOf(corridorId);
        return index < 0 ? null : entries[index].Record;
    }

    /// <summary>Tree ids currently handed to the Work Plan as pending (or approved) removals for this rack.</summary>
    public IReadOnlyList<string> GetConfirmedPendingTreeIds(string corridorId) => Lookup(corridorId, e => e.ConfirmedPending);

    /// <summary>Tree ids the Work Plan has reported as approved but not yet executed for this rack.</summary>
    public IReadOnlyList<string> GetApprovedUnexecutedTreeIds(string corridorId) => Lookup(corridorId, e => e.ApprovedUnexecuted);

    /// <summary>Tree ids the Work Plan has reported as executed (felled) for this rack.</summary>
    public IReadOnlyList<string> GetExecutedTreeIds(string corridorId) => Lookup(corridorId, e => e.Executed);

    // ------------------------------------------------------------------
    // Creating racks
    // ------------------------------------------------------------------

    public RackEditResult AddRack(IReadOnlyList<CorridorPoint2D> centreline, double widthM = CorridorKindRules.ExtractionRackDefaultWidthM, int year = 0)
    {
        if (!CorridorKindRules.IsWidthAllowed(CorridorKind.ExtractionRack, widthM))
        {
            return Refuse(RackPlanReason.WidthOutOfRange);
        }
        CorridorGeometryResult geometry = CorridorGeometry.TryCreate(centreline, widthM);
        if (!geometry.Succeeded)
        {
            return Refuse(RackPlanReason.InvalidGeometry, geometry.Reason);
        }
        return AddDrafts(new[] { geometry.Geometry! }, year);
    }

    /// <summary>
    /// Adds <paramref name="count"/> straight parallel racks. Rack k passes through
    /// anchor + k x spacing x (right-hand perpendicular of the bearing) and spans the boundary's full extent along
    /// the bearing. Spacing outside 16-20 m is allowed and reported by <see cref="Validate"/> as advice.
    /// </summary>
    public RackEditResult AddParallelSet(
        CorridorPoint2D anchor,
        double orientationDegrees,
        double spacingM,
        int count,
        double widthM = CorridorKindRules.ExtractionRackDefaultWidthM,
        int year = 0)
    {
        if (!anchor.IsFinite || !double.IsFinite(orientationDegrees) || !double.IsFinite(spacingM) || spacingM <= 0.0
            || count < 1 || count > MaxParallelSetCount)
        {
            return Refuse(RackPlanReason.InvalidParallelSet);
        }
        if (!CorridorKindRules.IsWidthAllowed(CorridorKind.ExtractionRack, widthM))
        {
            return Refuse(RackPlanReason.WidthOutOfRange);
        }

        (double sin, double cos) = CorridorMath.SinCosDegrees(orientationDegrees);
        var geometries = new List<CorridorGeometry>(count);
        for (int k = 0; k < count; k++)
        {
            var origin = new CorridorPoint2D(anchor.X + k * spacingM * cos, anchor.Z - k * spacingM * sin);
            double tMin = double.PositiveInfinity, tMax = double.NegativeInfinity;
            foreach (CorridorPoint2D v in Boundary.Vertices)
            {
                double t = (v.X - origin.X) * sin + (v.Z - origin.Z) * cos;
                tMin = Math.Min(tMin, t);
                tMax = Math.Max(tMax, t);
            }
            var line = new[]
            {
                new CorridorPoint2D(origin.X + tMin * sin, origin.Z + tMin * cos),
                new CorridorPoint2D(origin.X + tMax * sin, origin.Z + tMax * cos),
            };
            CorridorGeometryResult geometry = CorridorGeometry.TryCreate(line, widthM);
            if (!geometry.Succeeded)
            {
                return Refuse(RackPlanReason.InvalidGeometry, geometry.Reason);
            }
            geometries.Add(geometry.Geometry!);
        }
        return AddDrafts(geometries, year);
    }

    // ------------------------------------------------------------------
    // Editing racks
    // ------------------------------------------------------------------

    public RackEditResult Move(string corridorId, double dxM, double dzM, bool consentToCancelApprovedWork = false) =>
        EditGeometry(corridorId, g => g.Translate(dxM, dzM), consentToCancelApprovedWork);

    /// <summary>Rotates clockwise (compass sense) about the rack's default pivot (midpoint of its first and last points).</summary>
    public RackEditResult Rotate(string corridorId, double degrees, bool consentToCancelApprovedWork = false) =>
        EditGeometry(corridorId, g => g.Rotate(degrees, g.DefaultPivot), consentToCancelApprovedWork);

    public RackEditResult Resize(string corridorId, double widthM, bool consentToCancelApprovedWork = false)
    {
        if (!CorridorKindRules.IsWidthAllowed(CorridorKind.ExtractionRack, widthM))
        {
            // Unknown or locked racks report that first, so the reason is the most useful one.
            int index = IndexOf(corridorId);
            if (index < 0)
            {
                return Refuse(RackPlanReason.UnknownCorridor);
            }
            RackPlanReason gate = EditGate(entries[index].Record);
            return Refuse(gate != RackPlanReason.Ok ? gate : RackPlanReason.WidthOutOfRange);
        }
        return EditGeometry(corridorId, g => g.WithWidth(widthM), consentToCancelApprovedWork);
    }

    /// <summary>Cancels a rack that has no executed removals. Its id is never reused.</summary>
    public RackEditResult Delete(string corridorId, bool consentToCancelApprovedWork = false)
    {
        int index = IndexOf(corridorId);
        if (index < 0)
        {
            return Refuse(RackPlanReason.UnknownCorridor);
        }
        RackEntry entry = entries[index];
        RackPlanReason gate = EditGate(entry.Record);
        if (gate != RackPlanReason.Ok)
        {
            return Refuse(gate);
        }
        string[] lost = entry.ApprovedUnexecuted;
        if (lost.Length > 0 && !consentToCancelApprovedWork)
        {
            return new RackEditResult(false, RackPlanReason.ConsentRequiredToCancelApprovedWork, this, NoIds, true, lost, CorridorGeometryReason.None);
        }
        RackEntry updated = entry with { Record = entry.Record.WithStatus(CorridorStatus.Cancelled, entry.Record.ConfirmedYear) };
        return new RackEditResult(true, RackPlanReason.Ok, Replace(index, updated), NoIds, lost.Length > 0, lost, CorridorGeometryReason.None);
    }

    /// <summary>Returns a Planned rack to Draft without changing geometry. Reopening cancels nothing.</summary>
    public RackEditResult Reopen(string corridorId)
    {
        int index = IndexOf(corridorId);
        if (index < 0)
        {
            return Refuse(RackPlanReason.UnknownCorridor);
        }
        RackEntry entry = entries[index];
        RackPlanReason gate = EditGate(entry.Record);
        if (gate != RackPlanReason.Ok)
        {
            return Refuse(gate);
        }
        if (entry.Record.Status == CorridorStatus.Draft)
        {
            return new RackEditResult(true, RackPlanReason.Ok, this, NoIds, false, NoIds, CorridorGeometryReason.None);
        }
        RackEntry updated = entry with { Record = entry.Record.WithStatus(CorridorStatus.Draft, entry.Record.ConfirmedYear) };
        return new RackEditResult(true, RackPlanReason.Ok, Replace(index, updated), NoIds, false, NoIds, CorridorGeometryReason.None);
    }

    // ------------------------------------------------------------------
    // Preview, validation and confirmation
    // ------------------------------------------------------------------

    /// <summary>Exact stems inside each non-cancelled rack. Crop Trees are listed and flagged, never altered.</summary>
    public IReadOnlyList<RackIntersectionPreview> PreviewIntersections()
    {
        var previews = new List<RackIntersectionPreview>();
        // Plan-wide, like AssignStemOwners: a stem felled through any rack is gone from every rack's preview.
        HashSet<string> executed = ExecutedTreeIds();
        foreach (RackEntry entry in entries)
        {
            if (entry.Record.Status == CorridorStatus.Cancelled)
            {
                continue;
            }
            LivingStem[] inside = StemsInside(entry.Record.Geometry, executed);
            string[] cropWarnings = inside.Where(s => s.IsCropTree).Select(s => s.TreeId).ToArray();
            previews.Add(new RackIntersectionPreview(entry.Record.Id, Array.AsReadOnly(inside), Array.AsReadOnly(cropWarnings)));
        }
        return previews.AsReadOnly();
    }

    /// <summary>
    /// Hard checks (blocking at confirmation) and spacing advice (never blocking) for all non-cancelled racks,
    /// including harvested ones, which still physically exist.
    /// <para>
    /// minClearance(A, B) is the minimum Euclidean distance between the in-stand (clipped) centrelines of A and B,
    /// i.e. it is centreline-based, not edge-to-edge. A pair is rejected as overlapping when
    /// minClearance &lt; (WidthA + WidthB) / 2 (which equals widthM when both widths match); exactly equal is
    /// accepted (the strips touch but do not overlap). A rack whose in-stand centreline length is zero is rejected.
    /// </para>
    /// <para>
    /// Spacing advice is reported for every adjacent pair. Racks A and B are adjacent unless a third rack C is
    /// closer to both of them than they are to each other: minClearance(A, C) and minClearance(C, B) both below
    /// minClearance(A, B) - <see cref="CorridorTolerances.GeometryEpsilonM"/> (a relative-neighbourhood rule). The
    /// rule reads only the symmetric distance table, so it does not depend on rack order, and near-ties keep the pair.
    /// </para>
    /// </summary>
    public RackPlanValidation Validate()
    {
        const double eps = CorridorTolerances.GeometryEpsilonM;
        RackEntry[] active = entries.Where(e => e.Record.Status != CorridorStatus.Cancelled).ToArray();
        var clipped = active.Select(e => e.Record.Geometry.ClipCentreline(Boundary)).ToArray();
        var issues = new List<RackValidationIssue>();

        for (int i = 0; i < active.Length; i++)
        {
            double length = CorridorClipper.PolylinesLengthM(clipped[i]);
            if (length <= eps)
            {
                issues.Add(new RackValidationIssue(active[i].Record.Id, null, RackValidationIssueCode.ZeroClippedLength, length, eps));
            }
        }

        var distances = new double[active.Length, active.Length];
        for (int i = 0; i < active.Length; i++)
        {
            for (int j = i + 1; j < active.Length; j++)
            {
                double clearance = CorridorClipper.MinDistanceM(clipped[i], clipped[j]);
                distances[i, j] = clearance;
                distances[j, i] = clearance;
                if (double.IsPositiveInfinity(clearance))
                {
                    continue;
                }
                double required = (active[i].Record.WidthM + active[j].Record.WidthM) / 2.0;
                if (clearance < required - eps)
                {
                    issues.Add(new RackValidationIssue(
                        active[i].Record.Id, active[j].Record.Id, RackValidationIssueCode.OverlappingRacks, clearance, required));
                }
            }
        }

        // Spacing advice: every adjacent pair (no third rack clearly closer to both), each reported once.
        var readings = new List<RackSpacingReading>();
        for (int a = 0; a < active.Length; a++)
        {
            for (int b = a + 1; b < active.Length; b++)
            {
                double spacing = distances[a, b];
                if (double.IsPositiveInfinity(spacing))
                {
                    continue;
                }
                bool hiddenByThirdRack = false;
                for (int c = 0; c < active.Length && !hiddenByThirdRack; c++)
                {
                    hiddenByThirdRack = c != a && c != b
                        && distances[a, c] < spacing - eps
                        && distances[c, b] < spacing - eps;
                }
                if (!hiddenByThirdRack)
                {
                    readings.Add(new RackSpacingReading(
                        active[a].Record.Id, active[b].Record.Id, spacing, RecommendedRackSpacing.Classify(spacing)));
                }
            }
        }
        readings.Sort((x, y) =>
        {
            int bySequenceA = Sequence(x.CorridorIdA).CompareTo(Sequence(y.CorridorIdA));
            return bySequenceA != 0 ? bySequenceA : Sequence(x.CorridorIdB).CompareTo(Sequence(y.CorridorIdB));
        });

        return new RackPlanValidation(issues.AsReadOnly(), readings.AsReadOnly());
    }

    /// <summary>
    /// Confirms the plan atomically: when any hard validation issue exists nothing changes and the delta is empty.
    /// Otherwise Draft racks become Planned (ConfirmedYear = <paramref name="year"/>) and the pending removals of
    /// every rack are reconciled against its current geometry. Never approves, never executes.
    /// </summary>
    public RackConfirmResult ConfirmPlan(int year)
    {
        if (year < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(year), year, "Confirmation year must not be negative.");
        }
        if (entries.Any(e => e.Record.Status == CorridorStatus.Draft && year < e.Record.CreatedYear))
        {
            throw new ArgumentOutOfRangeException(nameof(year), year, "Confirmation year is earlier than a draft rack's creation year.");
        }
        RackPlanValidation validation = Validate();
        if (!validation.IsValid)
        {
            return new RackConfirmResult(false, this, validation, RackWorkOrderDelta.Empty);
        }

        Dictionary<string, int> owner = AssignStemOwners();
        HashSet<string> executed = ExecutedTreeIds();
        var updated = new RackEntry[entries.Length];
        var deltas = new List<CorridorWorkOrderDelta>();
        for (int i = 0; i < entries.Length; i++)
        {
            RackEntry entry = entries[i];
            bool cancelled = entry.Record.Status == CorridorStatus.Cancelled;
            string[] desired = cancelled
                ? NoIds
                : owner.Where(kv => kv.Value == i).Select(kv => kv.Key).OrderBy(id => id, StringComparer.Ordinal).ToArray();
            string[] toAdd = desired.Except(entry.ConfirmedPending, StringComparer.Ordinal).ToArray();
            string[] toRemove = entry.ConfirmedPending.Except(desired, StringComparer.Ordinal).ToArray();
            string[] unchanged = entry.ConfirmedPending.Intersect(desired, StringComparer.Ordinal).ToArray();
            string[] approvedToCancel = entry.ApprovedUnexecuted.Intersect(toRemove, StringComparer.Ordinal).ToArray();
            string[] cropConflicts = cancelled
                ? NoIds
                : StemsInside(entry.Record.Geometry, executed).Where(s => s.IsCropTree).Select(s => s.TreeId).ToArray();

            if (!cancelled || entry.ConfirmedPending.Length > 0)
            {
                deltas.Add(new CorridorWorkOrderDelta(
                    entry.Record.Id, Sorted(toAdd), Sorted(toRemove), Sorted(unchanged), Sorted(approvedToCancel), Sorted(cropConflicts)));
            }

            CorridorRecord record = entry.Record.Status == CorridorStatus.Draft
                ? entry.Record.WithStatus(CorridorStatus.Planned, year)
                : entry.Record;
            updated[i] = entry with
            {
                Record = record,
                ConfirmedPending = desired,
                // Withdrawn approvals are gone from the Work Plan once the delta is applied; nothing is ever added here.
                ApprovedUnexecuted = entry.ApprovedUnexecuted.Except(toRemove, StringComparer.Ordinal).ToArray(),
            };
        }

        var plan = new ExtractionRackPlan(Boundary, stems, updated, NextSequenceNumber);
        return new RackConfirmResult(true, plan, validation, new RackWorkOrderDelta(deltas.AsReadOnly()));
    }

    // ------------------------------------------------------------------
    // Reports from the Work Plan (facts only; this module never approves or executes)
    // ------------------------------------------------------------------

    /// <summary>Records which of the rack's pending removals the Work Plan has approved but not executed (replaces the previous set).</summary>
    public RackEditResult ReportApprovedWork(string corridorId, IEnumerable<string> approvedTreeIds)
    {
        ArgumentNullException.ThrowIfNull(approvedTreeIds);
        int index = IndexOf(corridorId);
        if (index < 0)
        {
            return Refuse(RackPlanReason.UnknownCorridor);
        }
        RackEntry entry = entries[index];
        if (entry.Record.Status == CorridorStatus.Cancelled)
        {
            return Refuse(RackPlanReason.CorridorCancelled);
        }
        string[] ids = approvedTreeIds.Distinct(StringComparer.Ordinal).OrderBy(id => id, StringComparer.Ordinal).ToArray();
        if (ids.Any(id => !entry.ConfirmedPending.Contains(id, StringComparer.Ordinal)))
        {
            return Refuse(RackPlanReason.TreeNotPending);
        }
        return new RackEditResult(true, RackPlanReason.Ok, Replace(index, entry with { ApprovedUnexecuted = ids }), NoIds, false, NoIds, CorridorGeometryReason.None);
    }

    /// <summary>
    /// Records executed (felled) removals. Each id must be approved for this rack. The rack becomes ActiveHarvested
    /// and permanently geometry-locked; the executed ids leave the pending and approved sets and can never become
    /// pending again.
    /// </summary>
    public RackEditResult ReportExecutedRemovals(string corridorId, IEnumerable<string> executedTreeIds)
    {
        ArgumentNullException.ThrowIfNull(executedTreeIds);
        int index = IndexOf(corridorId);
        if (index < 0)
        {
            return Refuse(RackPlanReason.UnknownCorridor);
        }
        RackEntry entry = entries[index];
        if (entry.Record.Status == CorridorStatus.Cancelled)
        {
            return Refuse(RackPlanReason.CorridorCancelled);
        }
        if (entry.Record.Status == CorridorStatus.Draft)
        {
            // Part 2 must not execute a rack's orders while it is reopened for editing.
            return Refuse(RackPlanReason.ExecutionReportWhileReopened);
        }
        string[] ids = executedTreeIds.Distinct(StringComparer.Ordinal).OrderBy(id => id, StringComparer.Ordinal).ToArray();
        if (ids.Length == 0)
        {
            return Refuse(RackPlanReason.EmptyReport);
        }
        if (ids.Any(id => !entry.ApprovedUnexecuted.Contains(id, StringComparer.Ordinal)))
        {
            return Refuse(RackPlanReason.TreeNotApproved);
        }
        RackEntry updated = entry with
        {
            Record = entry.Record.WithAdditionalExecutedRemovals(ids.Length),
            ConfirmedPending = entry.ConfirmedPending.Except(ids, StringComparer.Ordinal).ToArray(),
            ApprovedUnexecuted = entry.ApprovedUnexecuted.Except(ids, StringComparer.Ordinal).ToArray(),
            Executed = entry.Executed.Concat(ids).OrderBy(id => id, StringComparer.Ordinal).ToArray(),
        };
        return new RackEditResult(true, RackPlanReason.Ok, Replace(index, updated), NoIds, false, NoIds, CorridorGeometryReason.None);
    }

    // ------------------------------------------------------------------
    // Internals
    // ------------------------------------------------------------------

    private sealed record RackEntry(CorridorRecord Record, string[] ConfirmedPending, string[] ApprovedUnexecuted, string[] Executed);

    private RackEditResult AddDrafts(IReadOnlyList<CorridorGeometry> geometries, int year)
    {
        if (year < 0)
        {
            return Refuse(RackPlanReason.InvalidYear);
        }
        var added = new List<RackEntry>(geometries.Count);
        var ids = new List<string>(geometries.Count);
        int sequence = NextSequenceNumber;
        foreach (CorridorGeometry geometry in geometries)
        {
            string id = CorridorIdSequence.Format(CorridorKind.ExtractionRack, sequence++);
            CorridorRecordResult record = CorridorRecord.TryCreate(id, CorridorKind.ExtractionRack, CorridorStatus.Draft, geometry, year);
            if (!record.Succeeded)
            {
                return Refuse(record.Reason == CorridorRecordReason.WidthOutOfRange ? RackPlanReason.WidthOutOfRange : RackPlanReason.InvalidYear);
            }
            added.Add(new RackEntry(record.Record!, NoIds, NoIds, NoIds));
            ids.Add(id);
        }
        var plan = new ExtractionRackPlan(Boundary, stems, entries.Concat(added).ToArray(), sequence);
        return new RackEditResult(true, RackPlanReason.Ok, plan, ids.AsReadOnly(), false, NoIds, CorridorGeometryReason.None);
    }

    private RackEditResult EditGeometry(string corridorId, Func<CorridorGeometry, CorridorGeometryResult> change, bool consent)
    {
        int index = IndexOf(corridorId);
        if (index < 0)
        {
            return Refuse(RackPlanReason.UnknownCorridor);
        }
        RackEntry entry = entries[index];
        RackPlanReason gate = EditGate(entry.Record);
        if (gate != RackPlanReason.Ok)
        {
            return Refuse(gate);
        }
        CorridorGeometryResult geometry = change(entry.Record.Geometry);
        if (!geometry.Succeeded)
        {
            return Refuse(RackPlanReason.InvalidGeometry, geometry.Reason);
        }
        if (!CorridorKindRules.IsWidthAllowed(entry.Record.Kind, geometry.Geometry!.WidthM))
        {
            return Refuse(RackPlanReason.WidthOutOfRange);
        }

        // Approved work that the new geometry would no longer cover would be cancelled at the next confirmation.
        var stillCovered = new HashSet<string>(
            StemsInside(geometry.Geometry, ExecutedTreeIds()).Where(s => !s.IsCropTree).Select(s => s.TreeId), StringComparer.Ordinal);
        string[] lost = entry.ApprovedUnexecuted.Where(id => !stillCovered.Contains(id)).ToArray();
        if (lost.Length > 0 && !consent)
        {
            return new RackEditResult(false, RackPlanReason.ConsentRequiredToCancelApprovedWork, this, NoIds, true, lost, CorridorGeometryReason.None);
        }

        CorridorRecord record = entry.Record.WithGeometry(geometry.Geometry).WithStatus(CorridorStatus.Draft, entry.Record.ConfirmedYear);
        return new RackEditResult(true, RackPlanReason.Ok, Replace(index, entry with { Record = record }), NoIds, lost.Length > 0, lost, CorridorGeometryReason.None);
    }

    private static RackPlanReason EditGate(CorridorRecord record)
    {
        if (record.LockedAfterFirstExecution || record.ExecutedRemovalCount >= 1 || record.Status == CorridorStatus.ActiveHarvested)
        {
            return RackPlanReason.GeometryLockedAfterExecution;
        }
        if (record.Status == CorridorStatus.Cancelled)
        {
            return RackPlanReason.CorridorCancelled;
        }
        return RackPlanReason.Ok;
    }

    /// <summary>
    /// Gives each eligible stem (inside the stand, inside at least one non-cancelled rack, not a Crop Tree, not
    /// executed) exactly one owning rack, so no tree is ever pending twice. A rack that already holds the stem as
    /// pending keeps it while it still covers it; otherwise the lowest sequence number wins.
    /// </summary>
    private Dictionary<string, int> AssignStemOwners()
    {
        var covering = new List<int>[stems.Length];
        for (int s = 0; s < stems.Length; s++)
        {
            covering[s] = new List<int>();
        }
        HashSet<string> executed = ExecutedTreeIds();
        for (int i = 0; i < entries.Length; i++)
        {
            if (entries[i].Record.Status == CorridorStatus.Cancelled)
            {
                continue;
            }
            for (int s = 0; s < stems.Length; s++)
            {
                LivingStem stem = stems[s];
                if (!stem.IsCropTree && !executed.Contains(stem.TreeId) && IsInside(entries[i].Record.Geometry, stem))
                {
                    covering[s].Add(i);
                }
            }
        }

        var owner = new Dictionary<string, int>(StringComparer.Ordinal);
        for (int s = 0; s < stems.Length; s++)
        {
            if (covering[s].Count == 0)
            {
                continue;
            }
            string id = stems[s].TreeId;
            int keeper = covering[s].FirstOrDefault(i => entries[i].ConfirmedPending.Contains(id, StringComparer.Ordinal), -1);
            owner[id] = keeper >= 0 ? keeper : covering[s][0];
        }
        return owner;
    }

    /// <summary>Every tree id executed (felled) through any rack in the plan.</summary>
    private HashSet<string> ExecutedTreeIds() =>
        new(entries.SelectMany(e => e.Executed), StringComparer.Ordinal);

    private LivingStem[] StemsInside(CorridorGeometry geometry, HashSet<string> executed) =>
        stems.Where(s => !executed.Contains(s.TreeId) && IsInside(geometry, s)).ToArray();

    private bool IsInside(CorridorGeometry geometry, LivingStem stem) =>
        geometry.ContainsPoint(stem.Position) && Boundary.Contains(stem.Position);

    private int IndexOf(string corridorId)
    {
        for (int i = 0; i < entries.Length; i++)
        {
            if (string.Equals(entries[i].Record.Id, corridorId, StringComparison.Ordinal))
            {
                return i;
            }
        }
        return -1;
    }

    private int Sequence(string corridorId) => entries[IndexOf(corridorId)].Record.SequenceNumber;

    private IReadOnlyList<string> Lookup(string corridorId, Func<RackEntry, string[]> select)
    {
        int index = IndexOf(corridorId);
        return index < 0 ? NoIds : Array.AsReadOnly(select(entries[index]));
    }

    private ExtractionRackPlan Replace(int index, RackEntry entry)
    {
        var copy = (RackEntry[])entries.Clone();
        copy[index] = entry;
        return new ExtractionRackPlan(Boundary, stems, copy, NextSequenceNumber);
    }

    private RackEditResult Refuse(RackPlanReason reason, CorridorGeometryReason geometryReason = CorridorGeometryReason.None) =>
        new(false, reason, this, NoIds, false, NoIds, geometryReason);

    private static IReadOnlyList<string> Sorted(string[] ids) =>
        Array.AsReadOnly(ids.OrderBy(id => id, StringComparer.Ordinal).ToArray());

    private static LivingStem[] NormaliseStems(IEnumerable<LivingStem> livingStems)
    {
        ArgumentNullException.ThrowIfNull(livingStems);
        LivingStem[] list = livingStems.ToArray();
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (LivingStem stem in list)
        {
            if (stem is null || string.IsNullOrEmpty(stem.TreeId) || !seen.Add(stem.TreeId))
            {
                throw new ArgumentException("Every living stem needs a unique, non-empty TreeId.", nameof(livingStems));
            }
            if (!double.IsFinite(stem.X) || !double.IsFinite(stem.Z) || !double.IsFinite(stem.DbhCm) || stem.DbhCm < 0.0)
            {
                throw new ArgumentException($"Living stem {stem.TreeId} has a non-finite position or invalid DBH.", nameof(livingStems));
            }
        }
        return list.OrderBy(s => s.TreeId, StringComparer.Ordinal).ToArray();
    }
}
