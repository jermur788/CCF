using System.Security.Cryptography;
using System.Text;

namespace SitkaP1.Core;

internal static class SitkaVisualForm
{
    // Use the existing open-grown competition threshold. Neither recommendations nor marks describe geometry.
    internal static string? Resolve(MarteloscopeTreeAssessment? living, string species, double medianCi,
        bool hasFungi = false)
    {
        if (living is null || species != Phase2Species.SitkaId) return null;
        bool variantB = (SHA256.HashData(Encoding.UTF8.GetBytes(living.TreeId))[0] & 1) != 0;
        return living.DefectNote switch
        {
            DefectNotes.CoarseBranching => "Wolf",
            DefectNotes.ForkedStem => variantB ? "ForkedB" : "Forked",
            "Broken top" => "BrokenTop",
            _ when hasFungi => "Habitat",
            DefectNotes.StraightBole when living.CompetitionIndex == 0 ||
                living.CompetitionIndex < MarteloscopeCalibration.CoarseMaxCiRatio * medianCi => "CropReleased",
            _ => variantB ? "CropInteriorB" : "CropInterior",
        };
    }
}
