// Walk-the-stand mode: the player goes straight into the forest on foot, to look at trees and mark them. The older Unity title
// menu, Stand Map, Work Plan, lessons and help pop-ups stay in the project but are not opened and their keys do nothing.
//
// A standalone Player is always in this mode, and normal Editor Play matches it. The Editor checks for the older screens ask for
// them with an environment variable; that route is compiled out of Players.
public static class WalkTheStand
{
    public static bool ObserveOnly { get; } =
        System.Array.IndexOf(System.Environment.GetCommandLineArgs(), "--observe-only") >= 0;

    // Why an observe-only walk was opened: straight after the briefing, or from a rack in Management. Anything else means a rack.
    // It only changes wording, and nothing at all in a normal walk.
    public static bool IntroWalk { get; } = System.Array.FindLast(System.Environment.GetCommandLineArgs(),
        arg => arg.StartsWith("--ccf-walk-kind", System.StringComparison.Ordinal)) == "--ccf-walk-kind=intro";

#if UNITY_EDITOR
    public static bool Active { get; } = !Requested("CCF_FULL_SCENARIO_UI")
        && !Requested("CCF_TEST_DIRECT_ENTRY") && !Requested("CCF_STARTUP_SCREEN");

    private static bool Requested(string name) => System.Environment.GetEnvironmentVariable(name) == "1";
#else
    public static bool Active => true;
#endif
}
