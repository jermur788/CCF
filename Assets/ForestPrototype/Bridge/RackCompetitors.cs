// A confirmed Crop Tree has a dedicated left click, even with a spray can in hand.
internal static class RackCompetitors
{
    // Furthest trunk a click can inspect. Spraying keeps its own 4 m reach.
    internal const float Reach = 25;

    // Whether a left click on this tree inspects it rather than spraying. intended is the mark the
    // player has already asked for, so a second click while the first travels means the same thing.
    internal static bool Inspects(string mark, string intended, bool buffer) =>
        !buffer && mark == "CropTree" && intended == "CropTree";
}
