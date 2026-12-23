using System;
using System.Linq;
using UnityEngine;

// What the walk guide says, built from the walk's state alone so it can be read and tested
// without a scene. Player-facing text says "Woodland Map" for the 2D game; code keeps
// "Management" for the server it talks to.
internal readonly struct RackGuide
{
    public readonly RackStep Step;
    public readonly string Title, Copy;
    public readonly string[] Checks;
    public readonly bool[] Done;
    // The guide's own goal is met: for the second half this is the Woodland Map's rule, not the counts.
    public readonly bool Ready;
    // The part of the rack the guide is asking about, in metres (x, z). Zero size when none.
    public readonly Rect Section;
    public bool HasSection => Section.width > 0 && Section.height > 0;

    public RackGuide(RackStep step, string title, string copy, string[] checks, bool[] done, bool ready, Rect section)
    {
        Step = step;
        Title = title;
        Copy = copy;
        Checks = checks;
        Done = done;
        Ready = ready;
        Section = section;
    }
}

internal static class RackCoach
{
    internal const string ReturnLabel = "Return to Woodland Map";
    internal const string ReturnHow = "Press Esc, then choose " + ReturnLabel + ".";

    // targets: the objective's counts, or null for free marking. half: the second-half report, or null.
    internal static RackGuide Build(RackStep step, RackCounts progress, RackCounts? targets, RackHalfReport half,
        bool replicate, Func<string, string> name, Func<string, string> markOf, Rect section)
    {
        string[] checks;
        bool[] done;
        bool ready;
        if (half != null)
        {
            bool kept = half.ClearedHabitat.Count == 0 && !half.HabitatUnknown;
            checks = new[] {
                $"Crop Trees with room to grow  {Math.Min(half.Marked, half.Target)}/{half.Target}",
                "First Habitat Tree kept",
                half.HalfHabitat || half.HabitatAvailable ? "Habitat Tree in this half" : "Habitat Tree here: none left to choose"
            };
            done = new[] { half.Marked >= half.Target, kept, half.HalfHabitat || !half.HabitatAvailable };
            ready = half.Complete;
        }
        else if (targets is RackCounts t)
        {
            checks = new[] { $"Crop  {progress.Crop}/{t.Crop}", $"Habitat  {progress.Habitat}/{t.Habitat}", $"Competitors  {progress.Fell}/{t.Fell}" };
            done = new[] { progress.Crop >= t.Crop, progress.Habitat >= t.Habitat, progress.Fell >= t.Fell };
            ready = done.All(d => d);
        }
        else
        {
            checks = new[] { $"Crop  {progress.Crop}", $"Habitat  {progress.Habitat}", $"Fell  {progress.Fell}" };
            done = new[] { false, false, false };
            ready = false;
        }
        var (title, copy) = Text(step, half, replicate, name, markOf);
        return new RackGuide(step, title, copy, checks, done, ready, half != null ? section : default);
    }

    static string List(System.Collections.Generic.IEnumerable<string> ids, Func<string, string> name) =>
        string.Join(", ", ids.Take(3).Select(name));

    internal static (string title, string copy) Text(RackStep step, RackHalfReport half, bool replicate,
        Func<string, string> name, Func<string, string> markOf)
    {
        string notes = "";
        if (half != null)
        {
            if (half.WrongHalf.Count > 0)
                notes += $" {List(half.WrongHalf, name)} {(half.WrongHalf.Count == 1 ? "is" : "are")} in the first half, so {(half.WrongHalf.Count == 1 ? "it does" : "they do")} not count for this half.";
            if (half.StrayFells.Count > 0)
                notes += $" {List(half.StrayFells, name)} {(half.StrayFells.Count == 1 ? "is" : "are")} marked to fell but crowd{(half.StrayFells.Count == 1 ? "s" : "")} none of your Crop Trees, so {(half.StrayFells.Count == 1 ? "it frees" : "they free")} no tree.";
        }
        switch (step)
        {
            case RackStep.Explore: return ("Walk and look around", "Move with WASD. Turn with the mouse and look along the stems.");
            case RackStep.Inspect: return ("Inspect a tree", "Aim at a trunk within 4 m. Press E to read its measurements and form.");
            case RackStep.Return: return ("Walk complete", ReturnHow);
            case RackStep.Free:
                return ("Mark as you choose", "There is no tutorial goal on this walk. Press C for a Crop Tree, H for a Habitat Tree " +
                    "or X for a tree to fell, then left-click its trunk. Marks only change the draft Work Plan. " + ReturnHow);
            case RackStep.Crop:
                return (replicate ? "Choose another Crop Tree" : "Keep a Crop Tree",
                    (replicate ? "Walk past your Woodland Map marks into the second half of the rack. " : "Start with a straight trunk and a full leafy top. ") +
                    "Keep a Crop Tree for good timber. Press C for blue, then left-click its trunk. Marks save your choices without cutting anything.");
            case RackStep.Competitors:
                return ("Give it room to grow",
                    "A Competitor is a tree whose branches crowd your Crop Tree and block its light. Look up to find them. Press X for orange, then left-click each trunk to plan to cut it.");
            case RackStep.Habitat:
                return ("Keep a Habitat Tree",
                    "A Habitat Tree gives wildlife food or shelter. Look for holes or big branches. Press H for white, then left-click the trunk to mark it to stay.");
            case RackStep.HalfCrop:
                return ($"Crop Trees with room to grow  {half.Marked}/{half.Target}",
                    "In this half of the rack, choose a vigorous tree with a straight stem and a full crown, about 5 to 7 m from your other Crop Trees. " +
                    "Amber dashed rings show the Woodland Map's Crop Candidates. Press C for blue and spray its trunk, then mark one of its rivals." + notes);
            case RackStep.HalfRival:
            {
                string crop = name(half.Unpaired[0]);
                bool waiting = half.AwaitingRivals.Contains(half.Unpaired[0]);
                return ($"Give {crop} room to grow",
                    $"{crop} is a Crop Tree, but none of the trees crowding it is marked yet. " +
                    (waiting ? "The Woodland Map is still ranking its competitors. " :
                        "Look up at its crown, then at the ground: rings crossed by four ticks show its ranked competitors, deep red for the strongest through to light coral for the weakest. ") +
                    "Press X for orange and spray one of them. Removing it lets more light reach your tree's crown, so its trunk can thicken." + notes);
            }
            case RackStep.HalfFix:
                return Fix(half, name, markOf, notes);
            case RackStep.HalfHabitat:
                return ("Keep a Habitat Tree in this half too",
                    "Your Rack 1 draft already passes the Woodland Map check. A Habitat Tree here keeps shelter and food for wildlife in both halves: " +
                    "look for holes, forks or heavy side branches. Green dotted rings show Habitat Candidates. Press H for white and spray it. " +
                    "You can also press T to open your Field Tablet and finish.");
            case RackStep.Tablet:
                return ("Press [T] to open your Field Tablet",
                    "Your marks are in the draft Work Plan. Press T to raise the Field Tablet and check them on the stand map before you go back." +
                    (half != null && !half.HalfHabitat && !half.HabitatAvailable
                        ? " No unmarked living tree is left in this half for a Habitat Tree, so you can finish without one." : "") + notes);
            case RackStep.TabletInspect:
                return ("Check your marks on the tablet",
                    "You are looking straight down on this rack in the live Work Plan. Blue rings are your Crop Trees and white triangles your Habitat Trees. " +
                    "Orange slashes are the pending removals: each one is a rival taken out to give a Crop Tree more light. " +
                    "Scroll to zoom, drag to pan and point at a tree to read it. Nothing is cut until you approve the plan.");
            default:
                return ("Return to the Woodland Map",
                    "You have checked your marks. " + ReturnHow + " They stay in the draft Work Plan, and nothing has been cut." + notes);
        }
    }

    static (string, string) Fix(RackHalfReport half, Func<string, string> name, Func<string, string> markOf, string notes)
    {
        if (half.ClearedHabitat.Count > 0)
        {
            string id = half.ClearedHabitat[0];
            string clear = markOf(id) switch {
                "PendingFell" => " Right-click it to clear the orange slashes first.",
                "CropTree" => " Right-click it to clear the blue ring first.",
                _ => ""
            };
            return ("Protect your Habitat Tree again",
                $"{name(id)} was the Habitat Tree in the first half and is no longer marked. It was kept for wildlife, and the Woodland Map still expects it. " +
                "Walk back to it, press H for white and spray its trunk." + clear + notes);
        }
        if (half.HabitatUnknown)
            return ("Keep a Habitat Tree in the first half",
                "The Woodland Map expects a protected Habitat Tree in the first half of this rack, and none is marked. Find a tree with holes or heavy branches there and mark it with H." + notes);
        if (half.DeadCrop)
            return ("Clear a Crop Tree that has died",
                "One of your Crop Trees is no longer living, so it cannot grow on. Aim at it and right-click to clear its mark." + notes);
        if (half.OldUnpaired.Count > 0)
        {
            string crop = name(half.OldUnpaired[0]);
            return ($"{crop} needs a rival again",
                $"{crop} was marked as a Crop Tree before this walk, and none of its ranked competitors is marked to fell now. " +
                "Mark one of the tick-ringed trees beside it with X so it keeps its release." + notes);
        }
        return ("The first half needs its Crop Trees",
            $"The Woodland Map counts {half.Target} Crop Trees in the first half of this rack, and it now has {half.FirstCount}. " +
            "Walk back and mark more there, each with a rival." + notes);
    }

    // Which marking key the guide is asking for, for the selector highlight.
    internal static string Kind(RackStep step, RackHalfReport half) => step switch {
        RackStep.Crop or RackStep.HalfCrop => "CropTree",
        RackStep.Habitat or RackStep.HalfHabitat => "HabitatTree",
        RackStep.Competitors or RackStep.HalfRival => "PendingFell",
        RackStep.HalfFix when half != null && (half.ClearedHabitat.Count > 0 || half.HabitatUnknown) => "HabitatTree",
        RackStep.HalfFix when half != null && half.OldUnpaired.Count > 0 => "PendingFell",
        _ => null
    };
}
