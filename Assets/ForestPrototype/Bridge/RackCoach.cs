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
    // Something to put right first, or null.
    public readonly string Warning;
    // Which part of the first walk this is, 1 to 3. 0 on any other walk.
    public readonly int Part;
    public readonly string[] Checks;
    public readonly bool[] Done;
    // The guide's own goal is met: for the second half this is the Woodland Map's rule, not the counts.
    public readonly bool Ready;
    // The part of the rack the guide is asking about, in metres (x, z). Zero size when none.
    public readonly Rect Section;
    public bool HasSection => Section.width > 0 && Section.height > 0;

    public RackGuide(RackStep step, string title, string copy, string[] checks, bool[] done, bool ready, Rect section,
        string how = null, RackDiagram diagram = RackDiagram.None, string warning = null, int part = 0)
    {
        Warning = warning;
        Part = part;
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

    // How far apart the player is told to choose Crop Trees. The first walk's own choices, and the second half of the rack,
    // where the Woodland Map's card gives the same figure. The two differ on purpose for now: see the lane's handoff.
    internal const string FirstWalkSpacing = "about 10 to 12 metres", SecondHalfSpacing = "roughly 5 to 7 metres";

    // "Tree 99", without its rack, and "R1-99", the Woodland Map's name for it.
    internal static string Short(string name) => name.Substring(name.LastIndexOf('·') + 1).Trim();
    internal static string MapName(string name) => name.Replace("Rack ", "R").Replace(" · Tree ", "-");

    // targets: the objective's counts, or null for free marking. half: the second-half report, or null.
    internal static RackGuide Build(RackStep step, RackCounts progress, RackCounts? targets, RackHalfReport half,
        bool replicate, Func<string, string> name, Func<string, string> markOf, Rect section, string spray = null,
        RackFirstReport first = null)
    {
        if (first != null) return FirstGuide(first, name, spray);
        string[] checks;
        bool[] done;
        bool ready;
        if (half != null)
        {
            bool kept = half.ClearedHabitat.Count == 0 && !half.HabitatUnknown;
            checks = new[] {
                $"Crop Trees with a competitor to fell  {half.Marked}  (no set number)",
                "Your Habitat Tree still protected",
                half.HalfHabitat || half.HabitatAvailable ? "Habitat Tree in this half (optional)" : "Habitat Tree here: none left to choose"
            };
            done = new[] { half.Marked > 0 && half.Unpaired.Count == 0, kept, half.HalfHabitat || !half.HabitatAvailable };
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

    // The first walk's panel. It asks for no counts but its own: the Woodland Map's targets are met before step 3 begins.
    static RackGuide FirstGuide(RackFirstReport first, Func<string, string> name, string spray)
    {
        var (title, copy) = FirstText(first, id => Short(name(id)), id => MapName(name(id)));
        string warning = first.WrongMark == null ? null :
            RackWalkHud.RecoveryText(Short(name(first.Spotlight)), RackStand.Label(first.WrongMark));
        // A tree that must be cleared first needs no can.
        string how = warning != null ? "Aim at the trunk   ·   Right-click  Clear its mark" :
            first.NoRival ? "Aim at the Crop Tree   ·   Right-click  Clear its mark" : How(first.Step, null, held: spray);
        return new RackGuide(first.Step, title, copy,
            new[] { "A Crop Tree with a rival to fell", "A Habitat Tree", $"Crop Trees you choose, with rivals  {first.Own}/{RackFirstWalk.Asked}" },
            new[] { first.Released > 0, first.HabitatKept, first.Own >= RackFirstWalk.Asked }, first.Complete, default,
            how, Diagram(first.Step, null), warning, first.Part);
    }

    static (string, string) FirstText(RackFirstReport first, Func<string, string> name, Func<string, string> onMap)
    {
        string and = first.Second == null || !first.Offered ? "" :
            $" You may also mark a second rival, {name(first.Second)}." + (first.SecondIsHabitat ? " It is suggested as a Habitat Tree too, so leaving it is a fair choice." : "");
        switch (first.Step)
        {
            case RackStep.FirstInspect:
                return ($"Find {name(first.Starter)}",
                    $"{name(first.Starter)} ({onMap(first.Starter)} on the Woodland Map) would make a good Crop Tree: one you keep to grow for timber. " +
                    "Follow the gold marker to the tree with the gold ring round its base." +
                    (first.Taught.Count > 0 ? $" The red ring beside it is a rival, {name(first.Taught[0])}." : "") +
                    " Inspect the tree to see why it is a strong choice.");
            case RackStep.FirstCrop:
                return ($"Paint {name(first.Starter)} blue",
                    "The rings on the ground reach as far as the crowns above them. Where two rings overlap, the crowns are crowded and compete for light. " +
                    "Open ground between rings is room to grow. Mark this tree as your Crop Tree. Painting records your choice; nothing is cut.");
            case RackStep.FirstRival or RackStep.OwnRival:
            {
                string crop = name(first.Crop);
                if (first.NoRival)
                    return ($"{crop} has no rival to mark", $"None of the trees the Woodland Map ranks against {crop} can be marked to fell here. " +
                        "Right-click it to clear its mark, then choose another Crop Tree.");
                string chosen = first.Guided || first.Step == RackStep.OwnRival ? "" : $"You chose {crop} as your first Crop Tree, and that works too. ";
                if (first.Unsuggested) chosen += $"The Woodland Map did not suggest {crop}. If you did not mean to choose it, right-click it to clear its mark. ";
                if (first.Awaiting) return ($"Give {crop} room to grow", chosen + "The Woodland Map is still ranking the trees around it.");
                if (first.Guided && first.Taught.Count > 0)
                    return ($"Give {crop} room to grow", $"{name(first.Taught[0])}{(first.Taught.Count > 1 ? " and " + name(first.Taught[1]) + " are its strongest close rivals. Their crowns reach" : " is its strongest close rival. Its crown reaches")} " +
                        $"for the same light. Mark {name(first.Taught[0])} to fell. One rival is enough to go on, and you may mark a second. " +
                        "The deeper the red of a ring, the stronger the rival. Nothing is cut until the plan is approved.");
                return ($"Give {crop} room to grow", chosen + $"Mark one or two of its rivals to fell: the trees whose crowns press into it from the side. " +
                    "The deeper the red of a ring, the stronger the rival. Left-click the Crop Tree to list and number them.");
            }
            case RackStep.HabitatInspect:
                return ($"Find {name(first.HabitatTree)}",
                    $"Next, a tree to keep for wildlife: {name(first.HabitatTree)} ({onMap(first.HabitatTree)} on the Woodland Map). Follow the marker to the white ring and inspect the tree." + and + Kept(first, name));
            case RackStep.HabitatMark:
                return ($"Paint {name(first.HabitatTree)} white",
                    "A Habitat Tree is kept standing for wildlife structure, not for timber. Holes, cracks, dead limbs and heavy branches can give food or shelter. " +
                    "It normally does not need releasing here, so you need not mark its neighbours." + and + Kept(first, name));
            case RackStep.OwnCrop:
                return (first.Own == 0 ? "Now choose two Crop Trees yourself" : "Choose one more Crop Tree",
                    "Press L for the Lens. It rings the Woodland Map's Crop Candidates in amber. They are suggestions, and the choice is yours. Look for:\n" +
                    "•  a straight stem\n•  a strong upper crown\n" +
                    $"•  {FirstWalkSpacing} between your Crop Trees\n•  one or two upper-canopy rivals to release it from\n" +
                    "Rings near a new Crop Tree turn dim, so you can see the space it needs.");
            case RackStep.Review:
                return ("Return to the Woodland Map",
                    $"Your Crop Trees have rivals marked to fell, and a Habitat Tree is kept. {ReturnHow} There you check your marks from above, then finish the first half of {first.Rack}. " +
                    "Your marks stay in the draft Work Plan, and nothing has been cut.");
            // No suggested tree to point to: the ordinary words, as on any other walk.
            default: return Text(first.Step, null, false, name, _ => "");
        }
    }

    // The Woodland Map's own Habitat Tree card names the lesson's tree and takes no other.
    static string Kept(RackFirstReport first, Func<string, string> name) => first.OtherHabitat == null ? "" :
        $" You already keep {name(first.OtherHabitat)}, which is fine. The Habitat Tree card on the Woodland Map asks for {name(first.HabitatTree)} as well.";

    // Under the Tree Inspector's readout for the two guided trees: what makes the tree a good choice, in the engine's own
    // terms, or null for any other tree. A fact the engine did not send is not claimed.
    internal static string InspectNote(RackFirstReport first, string id, string defect, string quality, string vigour)
    {
        if (id == first.Starter && first.Part == 1)
        {
            string why = (defect == "Straight bole" ? "\n•  Its stem is straight, so it can make good timber." : "") +
                (quality == "ClassA" ? "\n•  Class A is the best timber quality." : "") +
                (vigour == "Dominant" ? "\n•  Dominant means its crown stands above most of its neighbours." :
                    vigour == "CoDominant" ? "\n•  Co-dominant means its crown shares the top of the canopy." : "");
            return (why == "" ? "The Woodland Map suggests it as a Crop Tree." : "Why it is a strong Crop Tree:" + why) +
                "\nThe rings on the ground show crown width. Overlapping rings mean crowded crowns; a gap means room to grow.";
        }
        if (id == first.HabitatTree && first.Part == 2)
            return (defect == "Coarse branching" ? "Its heavy side branches make it poor timber, but they can give wildlife food or shelter. " :
                "The Woodland Map suggests it as a Habitat Tree. ") +
                "It is kept for wildlife structure, and normally does not need releasing here.";
        return null;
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
                return ("Choose Crop Trees in the second half", HalfCrop(half, name) + notes);
            case RackStep.HalfRival:
            {
                string crop = name(half.Unpaired[0]);
                bool waiting = half.AwaitingRivals.Contains(half.Unpaired[0]);
                if (half.NoRival.Contains(half.Unpaired[0]))
                    return ($"{crop} has no competitor to mark",
                        $"{crop} is a Crop Tree, but none of the trees the Woodland Map ranks against it can be marked to fell here. " +
                        "You can right-click it to clear its mark and choose another tree, or keep it as it is and return." + notes);
                return ($"Give {crop} room to grow",
                    $"{crop} is a Crop Tree, but none of the trees crowding it is marked yet. " +
                    (waiting ? "The Woodland Map is still ranking its competitors. " : "Look up at its crown, then at the ground. " + RingWords + " ") +
                    "Removing one lets more light reach your tree's crown, so its trunk can thicken." + notes);
            }
            case RackStep.HalfFix:
                return Fix(half, name, markOf, notes);
            case RackStep.HalfHabitat:
                return ("A Habitat Tree in this half too?",
                    "This is optional, and you can return whenever you like. A Habitat Tree here keeps shelter and food for wildlife in both halves: " +
                    "look for holes, forks or heavy side branches. The Lens (L) rings any the Woodland Map suggests in green. " +
                    "You can also press T to raise your Field Tablet and finish.");
            case RackStep.Tablet:
                return ready
                    ? ("Check the half on your Field Tablet",
                        "Your marks are in the draft, so you can return whenever you like. To see them from above first, raise the Field Tablet and find the half you have just marked." +
                        (half != null && !half.HalfHabitat && !half.HabitatAvailable
                            ? " No unmarked living tree is left in this half for a Habitat Tree, so you can finish without one." : "") + notes)
                    : ("Raise your Field Tablet [T]",
                        "Before you mark, get your bearings in Rack 1. The Field Tablet shows the rack from above: the first half " +
                        "already carries your Woodland Map marks, and the half still to finish is outlined in dashed gold." + notes);
            case RackStep.TabletInspect:
                if (ready)
                    return ("Check the half you marked",
                        MapWords + "The dashed gold outline is the half you have just marked. Click a tree inside it to check " +
                        "its marks, or return whenever you like. Nothing is cut until you approve the plan.");
                return ("Find the half still to mark",
                    MapWords + "The dashed gold outline is the second half. Click a tree inside it to check its status, " +
                    "then plan where to walk. Nothing is cut until you approve the plan.");
            default:
                return ("Return to the Woodland Map",
                    (half != null ? "Your marks in the second half of Rack 1 are in the draft, and the Woodland Map suggests no more Crop Trees here. " : "Your Crop Tree, its competitors and a Habitat Tree are marked. ") +
                    ReturnHow + (half != null ? " There you check both halves of the rack from above." : "") + " Your marks stay in the draft Work Plan, and nothing has been cut." + notes);
        }
    }

    // Three states: the walk still asks for a Crop Tree, the player may well be finished with candidates left, or the engine
    // has run out of suggestions. The Woodland Map sets no number to mark, so none of them names one.
    static string HalfCrop(RackHalfReport half, Func<string, string> name)
    {
        const string look = "a vigorous tree with a straight stem and a full crown";
        int left = half.Remaining.Count;
        if (half.Complete)
            return $"You decide when this half is finished, so you can return whenever you like. The Woodland Map still suggests " +
                $"{(left == 1 ? "one Crop Candidate" : left + " Crop Candidates")} here: {List(half.Remaining, name)}{(left > 3 ? " and more" : "")}. Press L for the Lens to ring {(left == 1 ? "it" : "them")} in amber. " +
                "They are only suggestions. For each one you keep, mark one or two competitors to fell.";
        if (left == 0)
            return "The Woodland Map suggests no more Crop Candidates in this half. There is no set number to mark. " +
                $"To add a Crop Tree, choose {look} yourself, {SecondHalfSpacing} from your others, then mark one or two competitors to fell for it.";
        return $"In this half of the rack, choose {look}. Press L for the Lens: amber dashed rings then show every tree the Woodland Map suggests here, its Crop Candidates. " +
            "Mark one, then one or two competitors to fell for it. " +
            $"There is no set number to mark: spread them evenly, {SecondHalfSpacing} apart. Rings near a marked Crop Tree turn dim, so the total can fall.";
    }

    // The keys for the step, on one line. held: the can in the player's hand. Pressing that can's key
    // again would put it away, so the line then says it is ready instead of asking for the key.
    internal static string How(RackStep step, RackHalfReport half, bool ready = false, string held = null)
    {
        string kind = Kind(step, half);
        if (held != null && held == kind)
        {
            if (step == RackStep.OwnCrop) return "L  Lens   ·   Blue can in hand   ·   Left-click  Spray";
            string can = kind switch { "CropTree" => "Blue", "HabitatTree" => "White", _ => "Orange" };
            return $"{can} can in hand   ·   Aim at {(kind == "PendingFell" ? "a ringed" : "the")} trunk   ·   Left-click  Spray" + Leave(step, half, ready);
        }
        return Keys(step, half, ready) + Leave(step, half, ready);
    }

    // The Woodland Map goes on as soon as the walk brings back marks for this half, and the player decides when it is finished.
    // So the way back is on the panel from the first one.
    static string Leave(RackStep step, RackHalfReport half, bool ready) =>
        half != null && (ready || half.New > 0) && step is (RackStep.HalfCrop or RackStep.HalfRival or RackStep.HalfFix or RackStep.HalfHabitat) ? "\nEsc   " + ReturnLabel + " now, if you prefer" : "";

    static string Keys(RackStep step, RackHalfReport half, bool ready) => step switch {
        RackStep.Explore => "WASD  Move   ·   Mouse  Look",
        RackStep.Inspect => "Aim at a trunk within 4 m   ·   E  Inspect   ·   Left-click a Crop Tree  Its competitors",
        RackStep.FirstInspect or RackStep.HabitatInspect => "Aim at the trunk within 4 m   ·   E  Inspect",
        RackStep.FirstCrop => "Aim at the trunk   ·   C  Blue can   ·   Left-click  Spray",
        RackStep.OwnCrop => "L  Lens   ·   C  Blue can   ·   Left-click  Spray",
        RackStep.FirstRival or RackStep.OwnRival => "Aim at a ringed trunk   ·   X  Orange can   ·   Left-click  Spray",
        RackStep.HabitatMark => "Aim at the trunk   ·   H  White can   ·   Left-click  Spray",
        RackStep.HalfCrop => "L  Lens   ·   Aim at the trunk   ·   C  Blue can   ·   Left-click  Spray",
        RackStep.Crop => "Aim at the trunk   ·   C  Blue can   ·   Left-click  Spray",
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
        RackStep.Crop or RackStep.HalfCrop or RackStep.FirstInspect or RackStep.FirstCrop or RackStep.OwnCrop => RackDiagram.CropForm,
        RackStep.Competitors or RackStep.HalfRival or RackStep.FirstRival or RackStep.OwnRival => RackDiagram.Competitors,
        RackStep.Habitat or RackStep.HalfHabitat or RackStep.HabitatInspect or RackStep.HabitatMark => RackDiagram.Habitat,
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
                $"{name(id)} was the Habitat Tree in the first half and is no longer marked. It was kept for wildlife, and the Woodland Map asks you to keep it protected. " +
                "Walk back to it, press H for white and spray its trunk." + clear + notes);
        }
        if (half.HabitatUnknown)
            return ("Keep a Habitat Tree in the first half",
                "No Habitat Tree is marked in the first half of this rack. Find a tree with holes or heavy branches there and mark it with H." + notes);
        if (half.DeadCrop)
            return ("Clear a Crop Tree that has died",
                "One of your Crop Trees is no longer living, so it cannot grow on. Aim at it and right-click to clear its mark." + notes);
        if (half.OldUnpaired.Count > 0)
        {
            string crop = name(half.OldUnpaired[0]);
            return ($"{crop} has no competitor marked",
                $"{crop} was marked as a Crop Tree before this walk, and none of its ranked competitors is marked to fell now. " +
                "You can mark one or two of the red-ringed trees beside it to fell with X, or leave it as it is and return." + notes);
        }
        return ("Look again at the first half",
            $"The first half of this rack now has {(half.FirstCount == 0 ? "no Crop Trees" : half.FirstCount == 1 ? "1 Crop Tree" : half.FirstCount + " Crop Trees")}. " +
            "There is no set number to mark. You can walk back and choose Crop Trees there, with one or two competitors to fell for each, or return." + notes);
    }

    // Which marking key the guide is asking for, for the selector highlight.
    internal static string Kind(RackStep step, RackHalfReport half) => step switch {
        RackStep.Crop or RackStep.HalfCrop or RackStep.FirstCrop or RackStep.OwnCrop => "CropTree",
        RackStep.Habitat or RackStep.HalfHabitat or RackStep.HabitatMark => "HabitatTree",
        // A Crop Tree with nothing to fell beside it needs its own mark cleared, not another can.
        RackStep.HalfRival when half != null && half.Unpaired.Count > 0 && half.NoRival.Contains(half.Unpaired[0]) => null,
        RackStep.Competitors or RackStep.HalfRival or RackStep.FirstRival or RackStep.OwnRival => "PendingFell",
        RackStep.HalfFix when half != null && (half.ClearedHabitat.Count > 0 || half.HabitatUnknown) => "HabitatTree",
        RackStep.HalfFix when half != null && half.OldUnpaired.Count > 0 => "PendingFell",
        _ => null
    };
}
