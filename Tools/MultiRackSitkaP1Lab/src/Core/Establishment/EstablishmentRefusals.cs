namespace SitkaP1.Core.Establishment;

/// <summary>Every refusal code this module can raise (as <see cref="P1Refusal.Code"/>). A refused call changes nothing.</summary>
public static class EstablishmentRefusals
{
    public const string BoundaryInvalid = "EstabBoundaryInvalid";
    public const string SiteClassInvalid = "EstabSiteClassInvalid";
    public const string RackLayoutInvalid = "EstabRackLayoutInvalid";
    public const string NoRackFits = "EstabNoRackFits";
    public const string RegrowthSettingInvalid = "EstabRegrowthSettingInvalid";
    public const string UnknownSpecies = "EstabUnknownSpecies";
    public const string DuplicateSpecies = "EstabDuplicateSpecies";
    public const string PlantingNotAtYearZero = "EstabPlantingNotAtYearZero";
    public const string AlreadyPlanted = "EstabAlreadyPlanted";
    public const string PlantingLayoutInvalid = "EstabPlantingLayoutInvalid";
    public const string PlantingTooLarge = "EstabPlantingTooLarge";
    public const string PeriodOver = "EstabPeriodOver";
    public const string OutsideCleaningWindow = "EstabOutsideCleaningWindow";
    public const string OutsideThinningWindow = "EstabOutsideThinningWindow";
    public const string OperationInvalid = "EstabOperationInvalid";
    public const string UnknownStem = "EstabUnknownStem";
    public const string DuplicateStem = "EstabDuplicateStem";
    public const string StemNotLiving = "EstabStemNotLiving";
    public const string StemNotPlanted = "EstabStemNotPlanted";
    public const string StemInRack = "EstabStemInRack";
}
