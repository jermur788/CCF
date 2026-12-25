using System;
using System.Linq;
using UnityEngine;

// What the walk guide says, built from the walk's state alone so it can be read and tested
// without a scene. Player-facing text says "Woodland Map" for the 2D game; code keeps
// "Management" for the server it talks to.

// The small drawing at the top of the guide panel, one per key idea (see RackInk.Diagram).
internal enum RackDiagram { None, CropForm, Competitors, Habitat, HalfMap }

internal readonly struct RackGuide
{
    public readonly RackStep Step;
    public readonly string Title, Copy;
    // The keys for this step on one line, so the panel can be read at a glance.
    public readonly string How;
    public readonly RackDiagram Diagram;
    public readonly string[] Checks;
    public readonly bool[] Done;
    // The guide's own goal is met: for the second half this is the Woodland Map's rule, not the counts.
    public readonly bool Ready;
    // The part of the rack the guide is asking about, in metres (x, z). Zero size when none.
    public readonly Rect Section;
    public bool HasSection => Section.width > 0 && Section.height > 0;

    public RackGuide(RackStep step, string title, string copy, string[] checks, bool[] done, bool ready, Rect section,
        string how = null, RackDiagram diagram = RackDiagram.None)
    {
        Step = step;
        Title = title;
        Copy = copy;
        How = how;
        Diagram = diagram;
        Checks = checks;
        Done = done;
        Ready = ready;
        Section = section;
    }
}

// Every guide step's panel: title, explanation, keys and drawing, matched to what the player is
// doing now. Nothing here is a forestry judgement: candidates, rivals and their ranks are the engine's.
internal static class RackCoach
{
    internal const string ReturnLabel = "Return to Woodland Map";
    internal const string ReturnHow = "Press Esc, then choose " + ReturnLabel + ".";
    // The ground-ring key on the competitor steps, strongest first.
    internal const string RingKeyStrong = "Stronger competitor", RingKeyWeak = "Weaker";

    // targets: the objective's counts, or null for free marking. half: the second-half report, or null.
    internal static RackGuide Build(RackStep step, RackCounts progress, RackCounts? targets, RackHalfReport half,
        bool replicate, Func<string, string> name, Func<string, string> markOf, Rect section, string spray = null)
    {
        string[] checks;
        bool[] done;
        bool ready;
        if (half != null)
        {
            bool kept = half.ClearedHabitat.Count == 0 && !half.HabitatUnknown;
            checks = new[] {
                $"Crop Trees with room to grow  {half.Marked}/{half.Full}" +
                    "  (no set number)",
                "First Habitat Tree kept",
                half.HalfHabitat || half.HabitatAvailable ? "Habitat Tree in this half" : "Habitat Tree here: none left to choose"
            };
            done = new[] { half.Marked >= half.Full, kept, half.HalfHabitat || !half.HabitatAvailable };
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
        var (title, copy) = Text(step, half, replicate, name, markOf, ready);
        return new RackGuide(step, title, copy, checks, done, ready, half != null ? section : default,
            How(step, half, ready, spray), Diagram(step, half));
    }

    // The tablet map uses the Woodland Map's own colours, not the colours of the paint.
    const string MapWords = "North is up and the gold arrow is you. As on the Woodland Map, gold halos with a C are Crop Trees, " +
        "green rings Habitat Trees and dashed amber rings the planned removals. ";

    static string List(System.Collections.Generic.IEnumerable<string> ids, Func<string, string> name) =>
        string.Join(", ", ids.Take(3).Select(name));

    // How the competitor rings read, said the same way on every step that shows them.
    internal const string RingWords =
        "Coloured rings on the ground mark its ranked competitors. The deeper the red, the stronger the competitor crowding " +
        "its crown; a lighter, softer red marks a weaker rival. Left-click the Crop Tree itself to list and number them.";

    internal static (string title, string copy) Text(RackStep step, RackHalfReport half, bool replicate,
        Func<string, string> name, Func<string, string> markOf, bool ready = false)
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
            case RackStep.Inspect: return ("Inspect a tree", "Aim at a trunk within 4 m. Press E to read its measurements and form. " +
                "Left-click a Crop Tree, painted with a blue ring, to see its ranked competitors.");
            case RackStep.Return: return ("Walk complete", ReturnHow);
            case RackStep.Free:
                return ("Mark as you choose", "There is no tutorial goal on this walk. Press C for a Crop Tree, H for a Habitat Tree " +
                    "or X for a tree to fell, then left-click its trunk. Left-click a Crop Tree to see its ranked competitors. Marks only change the draft Work Plan. " + ReturnHow);
            case RackStep.Crop:
                return (replicate ? "Choose another Crop Tree" : "Keep a Crop Tree",
                    "A Crop Tree is one you keep to grow on for good timber. Read the trees around you: look up for a full, " +
                    "balanced crown, then down the trunk for a straight, tall stem without a fork. Amber dashed rings on the " +
                    "ground show trees the Woodland Map suggests you check. Marking records your choice; nothing is cut.");
            case RackStep.Competitors:
                return ("Give it room to grow",
                    "Competitors are neighbouring trees whose crowns crowd your Crop Tree and take its light. " + RingWords +
                    " Look up to see whose branches press into its crown, then mark one to remove. Nothing is cut until the plan is approved.");
            case RackStep.Habitat:
                return ("Keep a Habitat Tree",
                    "A Habitat Tree stays standing for wildlife. Look for an older tree with holes, cracks, dead branches or " +
                    "heavy side limbs, which can give wildlife food or shelter. Green dotted rings on the ground show trees " +
                    "the Woodland Map suggests you check.");
            case RackStep.HalfCrop:
                return ($"Crop Trees with room to grow  {half.Marked}/{half.Full}", HalfCrop(half, name) + notes);
            case RackStep.HalfRival:
            {
                string crop = name(half.Unpaired[0]);
                bool waiting = half.AwaitingRivals.Contains(half.Unpaired[0]);
                if (half.NoRival.Contains(half.Unpaired[0]))
                    return ($"{crop} has no competitor to mark",
                        $"{crop} is a Crop Tree, but none of the trees the Woodland Map ranks against it can be marked to fell here. " +
                        "The Woodland Map only counts a Crop Tree with a marked competitor. Right-click it to clear its mark, then choose another tree." + notes);
                return ($"Give {crop} room to grow",
                    $"{crop} is a Crop Tree, but none of the trees crowding it is marked yet. " +
                    (waiting ? "The Woodland Map is still ranking its competitors. " : "Look up at its crown, then at the ground. " + RingWords + " ") +
                    "Removing one lets more light reach your tree's crown, so its trunk can thicken." + notes);
            }
            case RackStep.HalfFix:
                return Fix(half, name, markOf, notes);
            case RackStep.HalfHabitat:
                return ("Keep a Habitat Tree in this half too",
                    "Your Rack 1 draft already passes the Woodland Map check. A Habitat Tree here keeps shelter and food for wildlife in both halves: " +
                    "look for holes, forks or heavy side branches. Green dotted rings show Habitat Candidates. " +
                    "You can also press T to raise your Field Tablet and finish.");
            case RackStep.Tablet:
                return ready
                    ? ("Check the half on your Field Tablet",
                        "Your marks already pass the Woodland Map check. Before you go back, raise the Field Tablet and find the half you have just finished." +
                        (half != null && !half.HalfHabitat && !half.HabitatAvailable
                            ? " No unmarked living tree is left in this half for a Habitat Tree, so you can finish without one." : "") + notes)
                    : ("Raise your Field Tablet [T]",
                        "Before you mark, get your bearings in Rack 1. The Field Tablet shows the rack from above: the first half " +
                        "already carries your Woodland Map marks, and the half still to finish is outlined in dashed gold." + notes);
            case RackStep.TabletInspect:
                if (ready)
                    return ("Check the half you finished",
                        MapWords + "The dashed gold outline is the half you have just marked. Click a tree inside it to check " +
                        "its marks before you go back. Nothing is cut until you approve the plan.");
                return ("Find the half still to mark",
                    MapWords + "The dashed gold outline is the second half. Click a tree inside it to check its status, " +
                    "then plan where to walk. Nothing is cut until you approve the plan.");
            default:
                return ("Return to the Woodland Map",
                    (half != null ? "The second half of Rack 1 is drafted. " : "Your Crop Tree, its competitors and a Habitat Tree are marked. ") +
                    ReturnHow + " Your marks stay in the draft Work Plan, and nothing has been cut." + notes);
        }
    }

    // Three states: the walk still asks for a Crop Tree, the map's check passes with candidates left, or the engine
    // has run out of suggestions before the check passes. The Woodland Map sets no number to mark, so none of them names one.
    static string HalfCrop(RackHalfReport half, Func<string, string> name)
    {
        const string look = "a vigorous tree with a straight stem and a full crown";
        int left = half.Remaining.Count;
        if (half.Complete)
            return $"Your draft already passes the Woodland Map check, so you can return whenever you like. To finish the whole half, look at the " +
                $"{(left == 1 ? "last Crop Candidate" : left + " Crop Candidates")} still ringed in amber: {List(half.Remaining, name)}{(left > 3 ? " and more" : "")}. " +
                "Keep each one that has a straight stem and a full crown, then mark one of its competitors.";
        if (left == 0)
            return "The Woodland Map suggests no more Crop Candidates in this half. There is no set number to mark. " +
                $"To add a Crop Tree, choose {look} yourself, roughly 5 to 7 metres from your others, then mark one of its competitors.";
        return $"In this half of the rack, choose {look}. Amber dashed rings show every tree the Woodland Map suggests here, its Crop Candidates. " +
            "Mark one, then mark one of its competitors. " +
            "There is no set number to mark: spread them evenly, roughly 5 to 7 metres apart. The amber rings are only suggestions. Rings near your new Crop Trees go out as you mark, so the total can fall.";
    }

    // The keys for the step, on one line. held: the can in the player's hand. Pressing that can's key
    // again would put it away, so the line then says it is ready instead of asking for the key.
    internal static string How(RackStep step, RackHalfReport half, bool ready = false, string held = null)
    {
        string kind = Kind(step, half);
        if (held != null && held == kind)
        {
            string can = kind switch { "CropTree" => "Blue", "HabitatTree" => "White", _ => "Orange" };
            return $"{can} can in hand   ·   Aim at {(kind == "PendingFell" ? "a ringed" : "the")} trunk   ·   Left-click  Spray" + Leave(step, half, ready);
        }
        return Keys(step, half, ready) + Leave(step, half, ready);
    }

    // Once the map's check passes, the way back is always on the panel.
    static string Leave(RackStep step, RackHalfReport half, bool ready) =>
        ready && half != null && step is RackStep.HalfCrop ? "\nEsc   " + ReturnLabel + " now, if you prefer" : "";

    static string Keys(RackStep step, RackHalfReport half, bool ready) => step switch {
        RackStep.Explore => "WASD  Move   ·   Mouse  Look",
        RackStep.Inspect => "Aim at a trunk within 4 m   ·   E  Inspect   ·   Left-click a Crop Tree  Its competitors",
        RackStep.Crop or RackStep.HalfCrop => "Aim at the trunk   ·   C  Blue can   ·   Left-click  Spray",
        RackStep.HalfRival when Kind(step, half) == null => "Aim at the Crop Tree   ·   Right-click  Clear its mark",
        RackStep.Competitors or RackStep.HalfRival => "Aim at a ringed trunk   ·   X  Orange can   ·   Left-click  Spray",
        RackStep.Habitat or RackStep.HalfHabitat => "Aim at the trunk   ·   H  White can   ·   Left-click  Spray",
        RackStep.HalfFix => Kind(step, half) switch {
            "HabitatTree" => "H  White can   ·   Left-click  Spray",
            "PendingFell" => "X  Orange can   ·   Left-click  Spray",
            _ => "Right-click  Clear a mark   ·   C / H / X  Mark"
        },
        RackStep.Tablet => "T  Raise the Field Tablet",
        RackStep.TabletInspect => "Click a tree inside the dashed outline   ·   Wheel  Zoom   ·   Drag  Pan",
        RackStep.Free => "C / H / X  Choose a can   ·   Left-click  Spray   ·   Right-click  Clear",
        _ => ReturnHow
    };

    // One drawing per key idea; steps without one show none.
    internal static RackDiagram Diagram(RackStep step, RackHalfReport half) => step switch {
        RackStep.Crop or RackStep.HalfCrop => RackDiagram.CropForm,
        RackStep.Competitors or RackStep.HalfRival => RackDiagram.Competitors,
        RackStep.Habitat or RackStep.HalfHabitat => RackDiagram.Habitat,
        RackStep.Tablet or RackStep.TabletInspect => RackDiagram.HalfMap,
        RackStep.HalfFix => Kind(step, half) switch {
            "HabitatTree" => RackDiagram.Habitat,
            "PendingFell" => RackDiagram.Competitors,
            _ => RackDiagram.None
        },
        _ => RackDiagram.None
    };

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
                "Mark one of the red-ringed trees beside it with X so it keeps its release." + notes);
        }
        return ("Look again at the first half",
            $"The first half of this rack now has {(half.FirstCount == 0 ? "no Crop Trees" : half.FirstCount == 1 ? "1 Crop Tree" : half.FirstCount + " Crop Trees")}. " +
            "There is no set number to mark. Walk back and choose Crop Trees there where good trees have room to grow, each with a rival." + notes);
    }

    // Which marking key the guide is asking for, for the selector highlight.
    internal static string Kind(RackStep step, RackHalfReport half) => step switch {
        RackStep.Crop or RackStep.HalfCrop => "CropTree",
        RackStep.Habitat or RackStep.HalfHabitat => "HabitatTree",
        // A Crop Tree with nothing to fell beside it needs its own mark cleared, not another can.
        RackStep.HalfRival when half != null && half.Unpaired.Count > 0 && half.NoRival.Contains(half.Unpaired[0]) => null,
        RackStep.Competitors or RackStep.HalfRival => "PendingFell",
        RackStep.HalfFix when half != null && (half.ClearedHabitat.Count > 0 || half.HabitatUnknown) => "HabitatTree",
        RackStep.HalfFix when half != null && half.OldUnpaired.Count > 0 => "PendingFell",
        _ => null
    };
}
