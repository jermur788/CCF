namespace SitkaP1.Core.Calibration;

// Silviculture Calibration Workbench, Phase 1: the plain-English read-out records of the diagnostic layer. Nothing here is
// saved, hashed or fed back into the simulation. Every verdict and number is read from the production rules (Marteloscope,
// CropCandidateSpacing, HabitatCandidateSelection, PlayerCompetitionDiagnostics and the Extrapolation engine).

/// <summary>The outcome of one checklist line.</summary>
internal enum GateOutcome
{
    Pass = 0,
    Fail = 1,
    Info = 2,
    NotApplicable = 3,
}

/// <summary>One ordered checklist line: a stable key, a short title, its outcome and a plain-English detail.</summary>
internal sealed record CalibrationGate(string Key, string Title, GateOutcome Outcome, string Detail);

/// <summary>The measured facts of one tree, as the engine holds them now.</summary>
internal sealed record CalibrationTreeFacts(
    string TreeId,
    string Label,
    string AreaId,
    string RackLabel,
    string SpeciesId,
    string SpeciesName,
    double XM,
    double ZM,
    double DbhCm,
    double HeightM,
    double CrownRadiusM,
    bool IsLiving,
    string StemForm,
    string QualityClass,
    string CrownClass,
    int DbhRank,
    int LivingCount,
    double RelativeHeight,
    bool IsCropMark,
    bool IsHabitatMark,
    bool IsPendingFell)
{
    /// <summary>The current marks in words ("Crop Tree", "Habitat Tree", "Pending Fell" or "No marks").</summary>
    internal string MarksText => IsCropMark ? "Retained Crop Tree" : IsHabitatMark ? "Retained Habitat Tree"
        : IsPendingFell ? "Pending Fell" : "No marks";
}

/// <summary>How a tree crowds one Crop Tree or Crop candidate in the same rack (the inspector's own Hegyi read-out).</summary>
internal sealed record CompetitorLink(string CropTreeId, string CropTreeLabel, bool CropIsRetained, double DistanceM,
    double SharePercent, string Strength, int Rank, int NeighbourCount);

/// <summary>The full explanation of one tree: facts, the Crop and Habitat checklists and its competitor role.</summary>
internal sealed record TreeExplanation(
    CalibrationTreeFacts Facts,
    IReadOnlyList<CalibrationGate> CropGates,
    string CropVerdict,
    string CropReason,
    bool ExplainedCropCandidate,
    bool ProductionCropCandidate,
    IReadOnlyList<CalibrationGate> HabitatGates,
    string HabitatVerdict,
    string HabitatReason,
    bool ExplainedHabitatCandidate,
    bool ProductionHabitatCandidate,
    IReadOnlyList<CompetitorLink> CompetitorOf,
    string CompetitorSummary,
    IReadOnlyList<CalibrationTopCompetitor> TopCompetitors);

/// <summary>One of the five competitors the game numbers on the map for this tree, with its trunk size.</summary>
internal sealed record CalibrationTopCompetitor(int Rank, string TreeId, string Label, double DbhCm, bool IsBigger);

/// <summary>One side-by-side row of a comparison.</summary>
internal sealed record ComparisonRow(string Metric, string A, string B);

/// <summary>Which tree the engine favours in one mode, and the exact gate, constraint or metric that decided it.</summary>
internal sealed record ComparisonVerdict(string Mode, string? WinnerTreeId, string DecidingKey, string Summary);

/// <summary>"Why A beat B": both explanations, the side-by-side rows and one verdict per mode.</summary>
internal sealed record TreeComparison(TreeExplanation A, TreeExplanation B, double DistanceM,
    IReadOnlyList<ComparisonRow> Rows, ComparisonVerdict Crop, ComparisonVerdict Habitat);

/// <summary>The kinds of in-memory change the workbench can make to its own isolated stand.</summary>
internal enum CalibrationMutationKind
{
    Crop = 0,
    Habitat = 1,
    PendingFell = 2,
    Clear = 3,
    Reset = 4,
}

/// <summary>One in-memory change. <see cref="TreeId"/> is null only for <see cref="CalibrationMutationKind.Reset"/>.</summary>
internal sealed record CalibrationMutation(CalibrationMutationKind Kind, string? TreeId);

/// <summary>One tree that entered or left a set, with its plain-English reason.</summary>
internal sealed record DeltaEntry(string Set, string Change, string TreeId, string Label, string Reason);

/// <summary>
/// Everything one change did to the candidate sets and the Extend preview. <see cref="Rules"/> names the rule values the change
/// was read under ("Live rules", or the moved What-If values), so a later slider move cannot make its reasons look current.
/// </summary>
internal sealed record DeltaSummary(
    string Action,
    string Headline,
    IReadOnlyList<DeltaEntry> Entries,
    int CropCandidatesBefore,
    int CropCandidatesAfter,
    int HabitatCandidatesBefore,
    int HabitatCandidatesAfter,
    string ExtendStatusBefore,
    string ExtendStatusAfter,
    string Rules = "Live rules");

/// <summary>
/// The What-If rules against the live rules at the same marks: which trees enter or leave each candidate set when the live
/// rules replace the What-If values. Inactive (no entries) when every slider is at its live value.
/// </summary>
internal sealed record RulesComparison(
    bool Active,
    IReadOnlyList<string> MovedTexts,
    string Headline,
    int CropCandidatesWhatIf,
    int CropCandidatesLive,
    int HabitatCandidatesWhatIf,
    int HabitatCandidatesLive,
    IReadOnlyList<DeltaEntry> Entries,
    string Short = "");

/// <summary>One species of the stand for the map legend.</summary>
internal sealed record CalibrationSpeciesCount(string SpeciesId, string Name, int LivingCount);

/// <summary>One labelled figure, for the source rack and (where it applies) the target rack.</summary>
internal sealed record ExtendFigureRow(string Metric, string Source, string Target);

/// <summary>One proposed or skipped tree of the Extend preview, with its reason.</summary>
internal sealed record ExtendProposalLine(string Kind, string TreeId, string Label, string Reason);

/// <summary>The plain-English Extend Treatment recipe, read from the real Extrapolation engine.</summary>
internal sealed record ExtendExplanation(
    string SourceAreaId,
    string SourceLabel,
    string TargetAreaId,
    string TargetLabel,
    string Status,
    string StatusMessage,
    IReadOnlyList<ExtendFigureRow> Pattern,
    string Comparability,
    IReadOnlyList<ExtendFigureRow> ComparabilityFigures,
    IReadOnlyList<string> Warnings,
    IReadOnlyList<string> Reasons,
    IReadOnlyList<ExtendProposalLine> Proposals,
    IReadOnlyList<string> Shortfalls,
    IReadOnlyList<ExtendFigureRow> Summary);

/// <summary>A map point in woodland metres (X east, Z north).</summary>
internal sealed record CalibrationPoint(double XM, double ZM);

/// <summary>One management rack of the map.</summary>
internal sealed record CalibrationMapRack(string AreaId, string Label, IReadOnlyList<CalibrationPoint> Polygon);

/// <summary>One cleared extraction rack strip of the map.</summary>
internal sealed record CalibrationMapStrip(string Label, double WestXM, double EastXM, double SouthZM, double NorthZM);

/// <summary>One living tree of the map with every ring the page may draw.</summary>
internal sealed record CalibrationMapTree(string TreeId, string Label, string AreaId, double XM, double ZM,
    double CrownRadiusM, double DbhCm, bool CropMark, bool HabitatMark, bool PendingFell, bool CropCandidate,
    bool HabitatCandidate, string? ExtendProposal, string SpeciesId = Phase2Species.SitkaId, string SpeciesName = "Sitka spruce");

/// <summary>The current state of the workbench stand for the page.</summary>
internal sealed record CalibrationSnapshot(
    string StandId,
    string Title,
    int LivingCount,
    int CropCandidateCount,
    int HabitatCandidateCount,
    int CropMarkCount,
    int HabitatMarkCount,
    int PendingFellCount,
    double MinXM,
    double MinZM,
    double MaxXM,
    double MaxZM,
    IReadOnlyList<CalibrationMapRack> Racks,
    IReadOnlyList<CalibrationMapStrip> ExtractionRacks,
    IReadOnlyList<CalibrationMapTree> Trees,
    string ExtendStatus,
    string ExtendSourceAreaId,
    string ExtendTargetAreaId,
    IReadOnlyList<CalibrationSpeciesCount>? Species = null,
    double AreaHa = 0);
