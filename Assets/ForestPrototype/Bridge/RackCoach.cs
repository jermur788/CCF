using System;
using System.Linq;
using UnityEngine;

// What the walk guide says, built from the walk's state alone so it can be read and tested
// without a scene. Player-facing text says "Woodland Map" for the 2D game; code keeps
// "Management" for the server it talks to.

// The small drawing at the top of the guide panel, one per key idea (see RackInk.Diagram).
internal enum RackDiagram { None, CropForm, Competitors, Habitat, HalfMap }

// Short wording for a card item. Both views use the same Done flag.
internal readonly struct RackCheck
{
    public readonly string Label, Count;
    public RackCheck(string label, string count = null) => (Label, Count) = (label, count);
}

internal readonly struct RackGuide
{
    public readonly RackStep Step;
    public readonly string Title, Copy, Why;
    // The keys for this step on one line, so the panel can be read at a glance.
    public readonly string How;
    public readonly RackDiagram Diagram;
    // Something to put right first, or null.
    public readonly string Warning;
    // Which part of the first walk this is, 1 to 3. 0 on any other walk.
    public readonly int Part;
    public readonly string[] Checks;
    public readonly bool[] Done;
    readonly RackCheck[] shortChecks;
    public RackCheck ShortCheck(int index) => shortChecks == null ? new RackCheck(Checks[index]) : shortChecks[index];
    // The guide's own goal is met: for the second half this is the Woodland Map's rule, not the counts.
    public readonly bool Ready;
    // The part of the rack the guide is asking about, in metres (x, z). Zero size when none.
    public readonly Rect Section;
    public bool HasSection => Section.width > 0 && Section.height > 0;

    public RackGuide(RackStep step, string title, string copy, string[] checks, bool[] done, bool ready, Rect section,
        string how = null, RackDiagram diagram = RackDiagram.None, string warning = null, int part = 0, string why = null,
        RackCheck[] shortChecks = null)
    {
        this.shortChecks = shortChecks;
        Why = why;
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
// doing now. Nothing here is a forestry judgement: candidates, competitors and their ranks are the engine's.
internal static class RackCoach
{
    internal const string ReturnLabel = "Return to Stand Map";
    internal const string ReturnHow = "Press Esc, then choose " + ReturnLabel + ".";
    // The ground-ring key on the competitor steps, strongest first.
    internal const string RingKeyStrong = "Stronger competitor", RingKeyWeak = "Weaker";

// Only the historical EditMode fixtures use count-based lessons. Keep their copy out of the Player.
#if UNITY_EDITOR
    const string FrameworkSpacing = "5 to 7 metres", MatureSpacing = "about 10 to 12 metres";
    const string Spacing = "Look up to compare neighbouring crowns. At first thinning, space the framework of Crop Trees "
        + FrameworkSpacing + " apart. The target at maturity is " + MatureSpacing + ".";

#endif

    // The map and guide use the same short identifiers.
    internal static string Short(string name) => name.StartsWith("Rack ", StringComparison.Ordinal) && name.Contains(" · Tree ")
        ? "R" + name.Substring(5).Replace(" · Tree ", "-") : name.Substring(name.LastIndexOf('·') + 1).Trim();

#if UNITY_EDITOR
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

#endif

    internal const string SpacingGuide = "Aim for about 5–7 m at first thinning and 10–12 m at maturity.";
    internal static RackGuide Opening() => Introduction("R1-99");

    internal static RackGuide Introduction(string example) => new(RackStep.LookAround, "Choose a tree to keep",
        "A crown is the branches and needles above the trunk. A Crop Tree is one you keep to grow good timber.",
        null, null, false, default,
        "Press Enter to start. " + (example == null ? "Look for a strong crown." : $"Find {example} at the gold marker.") +
        " Walk with WASD and look around with the mouse.",
        why: "Look up to see whether neighbouring crowns are crowding the tree.");

    internal static RackGuide FirstGuide(RackFirstReport first, Func<string, string> name, string spray, RackLens lens = RackLens.Off)
    {
        string Tree(string id) => Short(name(id));
        string cropLens = lens switch {
            RackLens.On => "Crop Lens is on.",
            RackLens.Habitat => "Press F twice for Crop Lens.",
            _ => "Press F for Crop Lens."
        };
        string warning = first.WrongMark == null ? null :
            RackWalkHud.RecoveryText(Tree(first.Spotlight), RackStand.Label(first.WrongMark));
        string Can(string kind, string key) => kind == spray ? "Your can is ready. Left-click" : $"Press {key} and left-click";
        RackGuide Card(string title, string copy, string how, string why) =>
            new(first.Step, title, copy, null, null, first.Complete, default,
                warning == null ? how : "Right-click to correct a mistake, or choose another tree.",
                Diagram(first.Step, null), warning, first.Part, why);

        switch (first.Step)
        {
            case RackStep.FirstInspect:
            case RackStep.FirstCrop:
                return Card($"Keep {Tree(first.Starter)} for timber",
                    (first.Starter == RackFirstWalk.StarterCropTree ? "" : "The usual example is unavailable. ") +
                    "Look at its trunk and upper crown. Keep it as your first Crop Tree.",
                    (first.Step == RackStep.FirstInspect ? "Aim nearby and press E to inspect. " : "") +
                    $"{Can("CropTree", "C")} the trunk to paint it blue.",
                    "A Crop Tree is one you choose to grow on for timber. Marking records your choice. Nothing is cut here.");
            case RackStep.FirstRival:
                string tree = Tree(first.Crop);
                if (first.NoRival) return Card($"Leave {tree} standing",
                    "There’s no available rival here. Keep this tree and try another group.",
                    $"{cropLens} Check another Crop Tree. C and left-click keep a new one.",
                    "A free crown needs no cut. Look for an example where a neighbour is pressing in.");
                if (first.Awaiting) return Card($"Look up at {tree}", "The Stand Map is still ranking its rivals.",
                    $"{cropLens} Aim at the blue mark up close.", "The rankings come from this woodland.");
                return Card($"Give {tree} room",
                    "Which crowns press into it? Choose one rival to remove. A second is optional.",
                    $"{cropLens} Click the blue trunk to list rivals. {Can("PendingFell", "X")} your choice.",
                    "Removing a competing neighbour releases the crown. Deeper red means stronger competition. You decide which side needs space.");
            case RackStep.HabitatInspect:
            case RackStep.HabitatMark:
                return Card($"Find {Tree(first.HabitatTree)}",
                    (first.HabitatTree == RackFirstWalk.StarterHabitatTree ? "" : "The usual example is unavailable. ") +
                    (first.CoarseBranches ? "See the heavy side branches? This coarse branching gives the tree a spreading shape and can shelter wildlife." :
                        "Look at its shape and branches. A Habitat Tree can give wildlife shelter."),
                    (first.Step == RackStep.HabitatInspect ? "Follow the gold marker. Press E to inspect. " : "") +
                    $"{Can("HabitatTree", "H")} to protect this Habitat Tree.",
                    "Heavy branches and other unusual features can provide shelter even if a trunk makes poor timber.");
            case RackStep.OwnCrop:
                return Card(first.Own == 0 ? "Choose your own Crop Tree" : "Choose one more Crop Tree",
                    "Look for a full crown and a straight trunk. " + SpacingGuide,
                    $"{cropLens} Use E to inspect. {Can("CropTree", "C")} to keep it. Use X only if a rival needs removing.",
                    "Amber rings are suggestions. You can choose another tree. Leave free crowns alone.");
            case RackStep.Tablet:
                return Card("Check your marks", "Your draft has the trees you need for this example.",
                    "Press Tab to raise the Field Tablet. Look at how your marks are spaced.",
                    "The tablet shows the same trees from above.");
            case RackStep.TabletInspect:
                return Card("Look at the spacing", "Can you find the trees you marked on the tablet?",
                    "When you’re ready, press Esc to lower it.", "You can still change any mark before leaving.");
            case RackStep.Review:
                return Card("See your work from above",
                    "Next is the Stand Map. It shows the whole woodland and your draft marks from above.",
                    ReturnHow,
                    "Looking down on the same trees makes their spacing easier to judge.");
            case RackStep.Habitat:
                return Card("Keep a Habitat Tree", "The usual example is unavailable. Look for heavy branches or holes.",
                    "Inspect with E. Use H and left-click to keep it.", "A tree can provide shelter for wildlife.");
            default:
                return Card("Keep a Crop Tree", "The usual example is unavailable. Look for a strong crown.",
                    "Inspect with E. Use C and left-click to keep it.", SpacingGuide);
        }
    }

    // Under the Tree Inspector's readout for the two guided trees: what makes the tree a good choice, in the engine's own
    // terms, or null for any other tree. A fact the engine did not send is not claimed.
    internal static string InspectNote(RackFirstReport first, string id, string defect, string quality, string vigour)
    {
        if (id == first.Starter && first.Part == 1)
        {
            string why = (defect == "Straight bole" ? "\n•  Its trunk is straight, so it can make good timber." : "") +
                (quality == "ClassA" ? "\n•  Class A is the best timber quality." : "") +
                (vigour == "Dominant" ? "\n•  Dominant means its crown stands above most of its neighbours." :
                    vigour == "CoDominant" ? "\n•  Co-dominant means its crown shares the top of the canopy." : "");
            return why == "" ? "Compare the trunk with its neighbours." : "Why it is a strong Crop Tree" + why;
        }
        if (id == first.HabitatTree && first.Part == 2)
            return (defect == "Coarse branching" ? "Its heavy side branches make it poor timber, but they can give wildlife food or shelter. " :
                "The Stand Map suggests it as a Habitat Tree. ") +
                "Keep it for wildlife. It usually does not need releasing here.";
        return null;
    }

#if UNITY_EDITOR
    // The tablet map uses the Woodland Map's own colours, not the colours of the paint.
    const string MapWords = "North is up and the gold arrow is you. As on the Stand Map, gold rings are Crop Trees, " +
        "green rings Habitat Trees and dashed amber rings the planned removals. ";

    static string List(System.Collections.Generic.IEnumerable<string> ids, Func<string, string> name) =>
        string.Join(", ", ids.Take(3).Select(name));

    // How the competitor rings read, said the same way on every step that shows them.
    internal const string RingWords =
        "Turn on the Crop Lens with F and aim at the Crop Tree. Coloured rings on the ground mark its ranked competitors. The deeper the red, the stronger the competitor crowding " +
        "its crown; a lighter, softer red marks a weaker competitor. Left-click the Crop Tree itself to list and number them.";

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
            case RackStep.Explore: return ("Walk and look around", "Move with WASD. Turn with the mouse and look along the trunks.");
            case RackStep.Inspect: return ("Inspect a tree", "Aim at a trunk within 4 m. Press E to read its measurements and form. " +
                "Left-click a Crop Tree, painted with a blue ring, to see its ranked competitors.");
            case RackStep.Return: return ("Walk complete", ReturnHow);
            case RackStep.Free:
                return ("Mark as you choose", "There is no tutorial goal on this walk. Press C for a Crop Tree, H for a Habitat Tree " +
                    "or X for a tree to fell, then left-click its trunk. Left-click a Crop Tree to see its ranked competitors. Marks only change the draft Work Plan. " + ReturnHow);
            case RackStep.Crop:
                return (replicate ? "Choose another Crop Tree" : "Keep a Crop Tree",
                    "A Crop Tree is one you keep to grow on for good timber. Read the trees around you: look up for a full, " +
                    "balanced crown, then check for a straight trunk without a fork. Press F for the Crop Lens. Amber dashed rings on the " +
                    "ground show trees the Stand Map suggests you check. Marking records your choice; nothing is cut.");
            case RackStep.Competitors:
                return ("Give it room to grow",
                    "Competitors are neighbouring trees whose crowns crowd your Crop Tree and take its light. " + RingWords +
                    " Look up to see whose branches press into its crown, then mark one to remove. Approve locks the whole plan. Only Execute cuts trees.");
            case RackStep.Habitat:
                return ("Keep a Habitat Tree",
                    "A Habitat Tree stays standing for wildlife. Look for an older tree with holes, cracks, dead branches or " +
                    "heavy side limbs, which can give wildlife food or shelter. Cycle to Habitat Lens with F. Green dotted rings on the ground show trees " +
                    "the Stand Map suggests you check.");
            case RackStep.HalfCrop:
                return ("Choose Crop Trees in the second half", HalfCrop(half, name) + notes);
            case RackStep.HalfRival:
            {
                string crop = name(half.Unpaired[0]);
                bool waiting = half.AwaitingRivals.Contains(half.Unpaired[0]);
                if (half.NoRival.Contains(half.Unpaired[0]))
                    return ($"{crop} has no competitor to mark",
                        $"{crop} is a Crop Tree, but none of the trees the Stand Map ranks against it can be marked to fell here. " +
                        "You can right-click it to clear its mark and choose another tree, or keep it as it is and return." + notes);
                return ($"Give {crop} room to grow",
                    $"{crop} is a Crop Tree, but none of the trees crowding it is marked yet. " +
                    (waiting ? "The Stand Map is still ranking its competitors. " : "Look up at its crown, then at the ground. " + RingWords + " ") +
                    "Removing one lets more light reach your tree's crown, so its trunk can thicken." + notes);
            }
            case RackStep.HalfFix:
                return Fix(half, name, markOf, notes);
            case RackStep.HalfHabitat:
                return ("A Habitat Tree in this half too?",
                    "This is optional, and you can return whenever you like. A Habitat Tree here keeps shelter and food for wildlife in both halves: " +
                    "look for holes, forks or heavy side branches. Use E to inspect a tree. " +
                    "You can also press Tab to raise your Field Tablet and finish.");
            case RackStep.Tablet:
                return ready
                    ? ("Check the half on your Field Tablet",
                        "Your marks are in the draft, so you can return whenever you like. To see them from above first, raise the Field Tablet and find the half you have just marked." +
                        (half != null && !half.HalfHabitat && !half.HabitatAvailable
                            ? " No unmarked living tree is left in this half for a Habitat Tree, so you can finish without one." : "") + notes)
                    : ("Raise your Field Tablet [Tab]",
                        "Before you mark, get your bearings in Rack 1. The Field Tablet shows the rack from above: the first half " +
                        "already carries your Stand Map marks, and the half still to finish is outlined in dashed gold." + notes);
            case RackStep.TabletInspect:
                if (ready)
                    return ("Check the half you marked",
                        MapWords + "The dashed gold outline is the half you have just marked. Click a tree inside it to check " +
                        "its marks, or return whenever you like. Approve locks the whole plan. Only Execute cuts trees.");
                return ("Find the half still to mark",
                    MapWords + "The dashed gold outline is the second half. Click a tree inside it to check its status, " +
                    "then plan where to walk. Approve locks the whole plan. Only Execute cuts trees.");
            default:
                return ("Return to the Stand Map",
                    (half != null ? "Your marks in the second half of Rack 1 are in the draft, and the Stand Map suggests no more Crop Trees here. " : "Your Crop Tree, its competitors and a Habitat Tree are marked. ") +
                    ReturnHow + (half != null ? " There you check both halves of the rack from above." : "") + " Your marks stay in the draft Work Plan, and nothing has been cut." + notes);
        }
    }

    // Three states: the walk still asks for a Crop Tree, the player may well be finished with candidates left, or the engine
    // has run out of suggestions. The Woodland Map sets no number to mark, so none of them names one.
    static string HalfCrop(RackHalfReport half, Func<string, string> name)
    {
        const string look = "a vigorous tree with a straight trunk and a full crown";
        int left = half.Remaining.Count;
        if (half.Complete)
            return $"You decide when this half is finished, so you can return whenever you like. The Stand Map still suggests " +
                $"{(left == 1 ? "one Crop Candidate" : left + " Crop Candidates")} here: {List(half.Remaining, name)}{(left > 3 ? " and more" : "")}. Press F for the Crop Lens to ring {(left == 1 ? "it" : "them")} in amber. " +
                "They are only suggestions. For each one you keep, mark one or two competitors to fell.";
        if (left == 0)
            return "The Stand Map suggests no more Crop Candidates here. There is no set number to mark. " +
                $"Choose {look} yourself. {Spacing} Mark one or two competitors to fell for it.";
        return $"Choose {look}. Press F for the Crop Lens. Amber rings suggest Crop Candidates. " +
            Spacing + " Mark one or two competitors to fell for each. There is no set number of Crop Trees. Nearby rings turn dim.";
    }

    // The keys for the step, on one line. held: the can in the player's hand. Pressing that can's key
    // again would put it away, so the line then says it is ready instead of asking for the key.
    internal static string How(RackStep step, RackHalfReport half, bool ready = false, string held = null)
    {
        string kind = Kind(step, half);
        if (held != null && held == kind)
        {
            if (step == RackStep.OwnCrop) return "F  Crop Lens   ·   Blue can in hand   ·   Left-click  Spray";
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
        RackStep.OwnCrop => "F  Crop Lens   ·   C  Blue can   ·   Left-click  Spray",
        RackStep.FirstRival or RackStep.OwnRival => "Aim at a ringed trunk   ·   X  Orange can   ·   Left-click  Spray",
        RackStep.HabitatMark => "Aim at the trunk   ·   H  White can   ·   Left-click  Spray",
        RackStep.HalfCrop => "F  Crop Lens   ·   Aim at the trunk   ·   C  Blue can   ·   Left-click  Spray",
        RackStep.Crop => "Aim at the trunk   ·   C  Blue can   ·   Left-click  Spray",
        RackStep.HalfRival when Kind(step, half) == null => "Aim at the Crop Tree   ·   Right-click  Clear its mark",
        RackStep.Competitors or RackStep.HalfRival => "Aim at a ringed trunk   ·   X  Orange can   ·   Left-click  Spray",
        RackStep.Habitat or RackStep.HalfHabitat => "Aim at the trunk   ·   H  White can   ·   Left-click  Spray",
        RackStep.HalfFix => Kind(step, half) switch {
            "HabitatTree" => "H  White can   ·   Left-click  Spray",
            "PendingFell" => "X  Orange can   ·   Left-click  Spray",
            _ => "Right-click  Clear a mark   ·   C / H / X  Mark"
        },
        RackStep.Tablet => "Tab  Raise the Field Tablet",
        RackStep.TabletInspect => "Click a tree inside the dashed outline   ·   Wheel  Zoom   ·   Drag  Pan",
        RackStep.Free => "C / H / X  Choose a can   ·   Left-click  Spray   ·   Right-click  Clear",
        _ => ReturnHow
    };

#endif

    // One drawing per key idea; steps without one show none.
    internal static RackDiagram Diagram(RackStep step, RackHalfReport half) => step switch {
        RackStep.Crop or RackStep.HalfCrop or RackStep.FirstInspect or RackStep.FirstCrop or RackStep.OwnCrop => RackDiagram.CropForm,
        RackStep.Competitors or RackStep.HalfRival or RackStep.FirstRival or RackStep.OwnRival => RackDiagram.Competitors,
        RackStep.Habitat or RackStep.HalfHabitat or RackStep.HabitatInspect or RackStep.HabitatMark => RackDiagram.Habitat,
        RackStep.Tablet or RackStep.TabletInspect when half != null => RackDiagram.HalfMap,
        RackStep.HalfFix => Kind(step, half) switch {
            "HabitatTree" => RackDiagram.Habitat,
            "PendingFell" => RackDiagram.Competitors,
            _ => RackDiagram.None
        },
        _ => RackDiagram.None
    };

#if UNITY_EDITOR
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
                $"{name(id)} was the Habitat Tree in the first half and is no longer marked. It was kept for wildlife, and the Stand Map asks you to keep it protected. " +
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

#endif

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
