using System;
using System.Collections.Generic;
using UnityEngine;

#if UNITY_EDITOR
[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("Assembly-CSharp-Editor")]
#endif

// TabletPickInSection / TabletPickElsewhere: a tree was clicked on the tablet map, inside or outside
// the section the guide is asking about.
internal enum RackCommand { Fold, Explain, ShowHow, Guide, Retry, Crop, Habitat, Fell, CloseInspect, CycleHud, CycleHold, ToggleSize, ToggleGuide, TabletPickInSection, TabletPickElsewhere }
internal enum RackPage { Hidden, Folded, Recognise, Why, Mark, Correct, Check, Inspect }

internal enum FootHud { FieldFrame, MinimalSight, Hidden }
internal enum TabletHold { Portrait, Straight, Towards, Away }

// The Lens: which of the engine's suggestions the rings on the ground show. It never touches a mark or a competitor.
internal enum RackLens { Off, Crop, Habitat }

internal static class RackLenses
{
    // The first walk points out its own Crop Tree and Habitat Tree. Until both are done every other suggestion stays off.
    internal static bool Locked(RackStep step) =>
        step is RackStep.FirstInspect or RackStep.FirstCrop or RackStep.FirstRival or RackStep.HabitatInspect or RackStep.HabitatMark;

    // What a step shows before the player has touched the Lens. Only the two plain marking steps, whose text is about these
    // rings, show any. Everywhere else the Lens is there on demand.
    internal static RackLens Opening(RackStep step) =>
        step switch { RackStep.Crop => RackLens.Crop, RackStep.Habitat => RackLens.Habitat, _ => RackLens.Off };

    internal static RackLens Next(RackLens lens) =>
        lens switch { RackLens.Off => RackLens.Crop, RackLens.Crop => RackLens.Habitat, _ => RackLens.Off };

    internal static string Name(RackLens lens) =>
        lens switch { RackLens.Crop => "Crop Candidates", RackLens.Habitat => "Habitat Candidates", _ => "Off" };
}

// These choices live for one walk. Changing the grip never changes the HUD.
internal sealed class RackDisplay
{
    public FootHud Hud { get; private set; }
    public TabletHold Hold { get; private set; }
    public bool Raised { get; private set; }
    // The guide panel is folded to its slim "[M] Show guide" pill. It opens again whenever a new
    // guide step starts (FollowStep), so every step's explanation is seen at least once.
    public bool Collapsed { get; set; }
    RackStep? shownStep;
    // Raised tablet only: true while Tab has locked the cursor so WASD walks; false while the
    // cursor is free to use the map (WASD and the arrow keys pan it).
    public bool TabletWalk { get; set; }
    public bool ShowReticle(bool free) => !Raised && !free;
    // Null until the player presses L: the Lens then shows what the step opens with.
    RackLens? lens;
    public RackLens Lens(RackStep step) => RackLenses.Locked(step) ? RackLens.Off : lens ?? RackLenses.Opening(step);
    // False when the Lens may not be used now: under the raised tablet, or while the guide points out its own trees.
    public bool CycleLens(RackStep step)
    {
        if (Raised || RackLenses.Locked(step)) return false;
        lens = RackLenses.Next(Lens(step));
        return true;
    }

    readonly bool[] expanded = { true, true, true, false };
    public bool Expanded => expanded[(int)Hold];
    public void ToggleSize()
    {
        if (Raised) expanded[(int)Hold] = !Expanded;
    }

    public void Toggle()
    {
        Raised = !Raised;
        TabletWalk = false;
    }
    public void CycleHud() => Hud = (FootHud)(((int)Hud + 1) % 3);

    // A new step opens the panel even if the last one was folded. Counts or wording that change
    // inside the same step leave it as the player set it.
    public void FollowStep(RackStep step)
    {
        if (shownStep != step)
        {
            Collapsed = false;
            // A step whose text is about the suggested trees shows them again.
            if (RackLenses.Opening(step) != RackLens.Off) lens = null;
        }
        shownStep = step;
    }
    public void CycleHold() => Hold = (TabletHold)(((int)Hold + 1) % 4);
}

internal interface IRackHudView
{
    event Action<RackCommand> Command;
    void Show(bool visible);
    bool ContainsPointer(Vector2 screenPosition);
    void Render(in RackHudState state);
}

internal readonly struct RackCounts
{
    public readonly int Crop, Habitat, Fell;
    public RackCounts(int crop, int habitat, int fell) => (Crop, Habitat, Fell) = (crop, habitat, fell);
}

// Review is the last step: return to the Woodland Map. Tablet and TabletInspect are the Field
// Tablet lesson, which belongs to the second-half walk only (see RackTutorial). First, Habitat (Inspect, Mark) and
// Own are the first walk's steps (see RackFirstWalk).
internal enum RackStep { Explore, Inspect, Return, Crop, Competitors, Habitat, Review, Tablet, TabletInspect, Free, HalfCrop, HalfRival, HalfFix, HalfHabitat,
    FirstInspect, FirstCrop, FirstRival, HabitatInspect, HabitatMark, OwnCrop, OwnRival }

internal sealed class RackTutorial
{
    bool moved, looked, inspected;
    // Raising the tablet once the second half already passes skips the extra Habitat Tree request.
    // A player who marked first then still owes the tablet check (Oriented), never the request.
    public bool TabletOpened { get; private set; }
    // The second-half walk's tablet job: a tree clicked inside the half still to mark. A timer or
    // merely pointing never counts, so the player has really found the half on the map.
    public bool Oriented { get; private set; }

    public void Observe(bool walked, bool turned, bool inspectedTrunk)
    {
        moved |= walked;
        looked |= turned;
        inspected |= moved && looked && inspectedTrunk;
    }

    // marksDone: the whole half is finished, not merely enough for the Woodland Map.
    public void ObserveTablet(bool marksDone, bool raised)
    {
        if (marksDone && raised) TabletOpened = true;
    }

    // A click on a tree of the tablet map, while it is raised.
    public void ObserveTabletPick(bool raised, bool insideSection)
    {
        if (raised && insideSection) Oriented = true;
    }

    // Only net changes reported by Management advance the marking guide.
    // Clearing a mark can move the prompt back at any time. Without targets the
    // walk has no tutorial goal and the guide offers free marking.
    public RackStep Step(bool marking, RackCounts progress) => Step(marking, progress, new RackCounts(1, 1, 2), false);

    // The opening walk: read crowns and stems, mark the Crop Tree, its competitors and a Habitat
    // Tree, then go back to the Woodland Map. The Field Tablet is not part of this walk's lesson.
    public RackStep Step(bool marking, RackCounts progress, RackCounts? targets, bool raised)
    {
        if (!marking) return inspected ? RackStep.Return : moved && looked ? RackStep.Inspect : RackStep.Explore;
        if (!(targets is RackCounts t)) return RackStep.Free;
        if (progress.Crop < t.Crop) return RackStep.Crop;
        if (progress.Fell < t.Fell) return RackStep.Competitors;
        return progress.Habitat < t.Habitat ? RackStep.Habitat : RackStep.Review;
    }

    // The second half of Rack 1: the Woodland Map's rule decides, never the counts alone. The walk
    // opens with the Field Tablet job (find the half still to mark). Marking is never blocked: once
    // the player marks something the guide follows the marks, and a player who finishes first is
    // asked for the tablet job before the way back is offered.
    public RackStep Step(RackHalfReport half, bool raised)
    {
        RackStep Tablet() => raised ? RackStep.TabletInspect : RackStep.Tablet;
        if (!Oriented && half.Changed == 0) return Tablet();
        if (half.ClearedHabitat.Count > 0 || half.HabitatUnknown || half.DeadCrop) return RackStep.HalfFix;
        if (half.Unpaired.Count > 0) return RackStep.HalfRival;
        if (half.Marked < half.Target) return RackStep.HalfCrop;
        if (!half.Complete) return RackStep.HalfFix;
        // The Woodland Map's check passes from here on, so the player may return at any time. The
        // guide goes on through every Crop Candidate the engine still suggests in this half.
        if (half.Remaining.Count > 0) return RackStep.HalfCrop;
        // Asked for once, never required, and before a finisher's tablet check: raising the tablet
        // with the marks done moves on (to the check if it is still owed, otherwise to finishing).
        if (!half.HalfHabitat && half.HabitatAvailable && !TabletOpened && !raised) return RackStep.HalfHabitat;
        if (!Oriented) return Tablet();
        return RackStep.Review;
    }
}

// Esc closes an open inspection first; otherwise it pauses at once. The guide panel never takes
// an Esc: it is open by default, and the way back must never need an extra press because of it.
internal enum RackEscape { Pause, CloseInspection }

internal static class RackKeys
{
    public static RackEscape Escape(bool inspecting) => inspecting ? RackEscape.CloseInspection : RackEscape.Pause;

    // M is the panel's single toggle: fold it to the "[M] Show guide" pill or open it again, on any
    // walk that shows the panel. It never touches the cursor.
    public static bool TogglePanel(RackDisplay display, bool teaching)
    {
        if (!GuideShown(display.Hud, teaching)) return false;
        display.Collapsed = !display.Collapsed;
        return true;
    }

    // Hiding the HUD with R also takes away a panel that has no lesson in it (free marking, or a
    // look-only walk). A lesson's panel stays, as it always has, and M can still fold it.
    public static bool GuideShown(FootHud hud, bool teaching) => teaching || hud != FootHud.Hidden;

    // Tab with the tablet raised swaps between using the map (cursor free) and walking (cursor locked).
    public static void ToggleTabletWalk(RackDisplay display)
    {
        if (display.Raised) display.TabletWalk = !display.TabletWalk;
    }

    public static bool TabletWalks(RackDisplay display) => display.Raised && display.TabletWalk;
    public static bool TabletPans(RackDisplay display) => display.Raised && !display.TabletWalk;
}

// A rank number over a competitor's trunk, as fractions of the screen from the bottom left.
internal readonly struct RankBadge
{
    public readonly int Rank;
    public readonly Vector2 At;
    // Another trunk stands between the player and this tree.
    public readonly bool Behind;
    public RankBadge(int rank, Vector2 at, bool behind = false) => (Rank, At, Behind) = (rank, at, behind);
}

// Facts about the inspected trunk stay together even when the player looks away.
internal sealed class RackInspection
{
    public readonly string Name, Species, Mark, Defect, Stem, Crown, Dbh, Height, Radius, Portrait;
    public readonly bool Living, Assessed;
    public readonly CompetitorCard Competitors;
    public readonly Dictionary<string, (string Dbh, string Distance)> Measurements = new();
    // Each listed competitor's badge, from the engine's form words and heights (the 2D game's rule).
    public readonly Dictionary<string, FieldTag> Tags = new();

    public RackInspection(string name, string species, string mark, bool living, float dbh, float height,
        string defect, string quality, string vigour, CompetitorCard competitors, float radius = float.NaN)
    {
        Name = name;
        Species = RackStand.Species(species);
        Mark = mark;
        Living = living;
        Assessed = living && (defect != null || quality != null || vigour != null);
        Defect = !living ? "Standing dead" : defect ?? "Form not assessed";
        Stem = quality?.Replace("Class", "Class ") ?? "—";
        Crown = vigour?.Replace("CoDominant", "Co-dominant") ?? "—";
        Dbh = FormattableString.Invariant($"{dbh:F1} cm");
        Height = RackStand.FormatHeight(height) + " m";
        Radius = float.IsFinite(radius) ? FormattableString.Invariant($"{radius:F1} m") : "—";
        // Walk snapshots do not carry pruning history.
        Portrait = PortraitPath(species, living, mark == "HabitatTree", mark == "CropTree", lifts: 0);
        Competitors = competitors;
    }

    internal static string Status(string mark) => mark switch {
        "HabitatTree" => "Habitat Tree", "PendingFell" => "Marked to fell", "ApprovedFell" => "Approved to fell",
        _ => RackStand.Label(mark) ?? "No mark"
    };

    internal static string PortraitPath(string species, bool living, bool habitat, bool crop, int lifts)
    {
        if (!living || species is not ("sitka-spruce" or "sessile-oak" or "beech" or "scots-pine" or "downy-birch" or "common-alder"))
            return null;
        string state = habitat ? "habitat" : crop ? "crop" : lifts > 0 ? "pruned" : "woodland";
        return $"TreePortraits/{species}-{state}";
    }
}

internal readonly struct RackHudState
{
    public readonly FootHud Hud;
    public readonly TabletHold Hold;
    public readonly bool Raised, Expanded, Reticle, Collapsed, TabletWalk;
    public readonly RackStep Step;
    public readonly string ReadOnlyReason, Eligibility;
    public readonly RackInspection Inspection;
    public readonly IReadOnlyList<RackMapSummary> Summaries;
    public readonly int Occupied, Available, RackCount;
    public readonly bool Replicate, Marking, Teaching, Complete, Free, InReach, Sending;
    public readonly string Name, Species, Details, Form, Badge, Notice, Spray, LessonTree, LessonMark;
    public readonly RackPage Page;
    public readonly RackCounts Progress, Draft;
    public readonly Vector2 Position, Heading;
    // Strokes sprayed on this walk, and where the latest one lands.
    public readonly int Strokes;
    public readonly Vector3 Aimed;
    public readonly RackGuide Guide;
    // The engine's ranked rivals (rank 1 first) for each Crop Tree in the rack, for the tablet map.
    public readonly IReadOnlyDictionary<string, IReadOnlyList<RackRank>> Ranks;
    // The clicked Crop Tree's competitor list, or null, and where its rank numbers stand on screen.
    public readonly CompetitorCard Competitors;
    public readonly IReadOnlyList<RankBadge> Badges;
    // Crop Candidates still to look at in the guide's section, for the tablet map.
    public readonly IReadOnlyList<string> Suggested;
    // What the Lens shows, or null where it cannot be used now.
    public readonly RackLens? Lens;
    // The marker to the guided tree, if the step has one.
    public readonly RackCue Cue;
    // What the guide says about the inspected tree, or null.
    public readonly string InspectNote;
    public readonly bool Previewing;
    // The id of the trunk in sight, or null, so the tablet can show it from the map's own facts.
    public readonly string Sighted;
    public string PreviewKey => Marking && Draft.Fell > 0 && !Raised && Competitors == null
        ? Previewing ? "Q Gap preview: on" : "Q Gap preview: off"
        : null;

    public RackHudState(int occupied, int available, int rackCount, bool marking, bool teaching, bool complete,
        bool free, bool inReach, bool sending, string name, string species, string details, string form,
        string badge, string notice, string spray, string lessonTree, string lessonMark, RackPage page,
        RackCounts progress, RackCounts draft, Vector2 position, Vector2 heading,
        RackDisplay display, IReadOnlyList<RackMapSummary> summaries,
        RackStep step, bool replicate, string readOnlyReason, string eligibility, RackInspection inspection,
        int strokes, Vector3 aimed, RackGuide guide = default,
        IReadOnlyDictionary<string, IReadOnlyList<RackRank>> ranks = null,
        CompetitorCard competitors = null, IReadOnlyList<RankBadge> badges = null,
        IReadOnlyList<string> suggested = null, RackLens? lens = null, RackCue cue = default,
        string inspectNote = null, bool previewing = false, string sighted = null)
    {
        Sighted = sighted;
        Lens = lens;
        Cue = cue;
        InspectNote = inspectNote;
        Previewing = previewing;
        Competitors = competitors;
        Badges = badges;
        Suggested = suggested;
        Guide = guide;
        Ranks = ranks;
        Strokes = strokes;
        Aimed = aimed;
        Step = step;
        Replicate = replicate;
        ReadOnlyReason = readOnlyReason;
        Eligibility = eligibility;
        Inspection = inspection;
        Reticle = display.ShowReticle(free);
        Collapsed = display.Collapsed;
        Hud = display.Hud;
        Hold = display.Hold;
        Raised = display.Raised;
        TabletWalk = display.TabletWalk;
        Expanded = display.Expanded;
        Summaries = summaries;
        Occupied = occupied;
        Available = available;
        RackCount = rackCount;
        Marking = marking;
        Teaching = teaching;
        Complete = complete;
        Free = free;
        InReach = inReach;
        Sending = sending;
        Name = name;
        Species = species;
        Details = details;
        Form = form;
        Badge = badge == "Marked to Fell" ? "Marked to fell" : badge;
        Notice = notice?.Replace("Marked to Fell", "Marked to fell");
        Spray = spray;
        LessonTree = lessonTree;
        LessonMark = lessonMark;
        Page = page;
        Progress = progress;
        Draft = draft;
        Position = position;
        Heading = heading;
    }
}

// Lesson navigation never edits a tree. Success follows the confirmed mark,
// including when it changes while the player is inspecting another stem.
internal sealed class RackLesson
{
    public string Tree { get; private set; }
    bool folded, explain, how, confirmed;
    string previous;

    public RackPage Page(bool teaching, bool inspecting, string mark)
    {
        if (inspecting) return RackPage.Inspect;
        if (!teaching) return RackPage.Hidden;
        if (folded) return RackPage.Folded;
        if (confirmed && !string.IsNullOrEmpty(mark))
            return mark == "CropTree" ? RackPage.Check : RackPage.Correct;
        return how ? RackPage.Mark : explain ? RackPage.Why : RackPage.Recognise;
    }

    public void Navigate(RackCommand command)
    {
        switch (command)
        {
            case RackCommand.Fold: folded = !folded; break;
            case RackCommand.Explain: explain = !explain; break;
            case RackCommand.ShowHow: how = true; explain = false; break;
            case RackCommand.Guide: how = explain = false; break;
            case RackCommand.Retry:
                previous = Tree;
                Tree = null;
                confirmed = how = explain = folded = false;
                break;
        }
    }

    // Aim can suggest an unmarked example. Only a reply to this walk's
    // gesture can pin feedback, even if the player looked away meanwhile.
    public void Follow(string id, string aimedMark)
    {
        if (confirmed) return;
        Tree = string.IsNullOrEmpty(aimedMark) && id != previous ? id : null;
    }

    public void Confirm(string id, string mark)
    {
        if (previous == id) previous = null;
        if (mark == "")
        {
            if (id != Tree) return;
            confirmed = false;
            how = true;
            return;
        }
        // Later work on neighbours must not replace the Crop Tree check.
        if (confirmed && id != Tree && mark != "CropTree") return;
        Tree = id;
        confirmed = true;
    }

    public void Refresh(string id)
    {
        if (Tree != id) return;
        Tree = null;
        confirmed = false;
    }
}

internal static class RackGestures
{
    // An open Tree Inspector is no reason to wait: it lies beside the view and follows what the player does (Inspected).
    public static bool CanSpray(bool focused, bool locked, bool lockedLastFrame, bool menuKey, bool tabletRaised = false) =>
        !tabletRaised && focused && locked && lockedLastFrame && !menuKey;

    // The tree an open Tree Inspector shows next. With a can in hand, or on a click, the aimed tree is the one that gets the
    // paint, so the readout may not go on describing another. Looking away, up into a crown for instance, keeps it.
    public static string Inspected(string inspected, string aimed, string spray, bool clicked) =>
        inspected != null && aimed != null && (spray != null || clicked) ? aimed : inspected;

    public static string Equip(string spray, string key) => key == spray ? null : key;

    // The can in hand after the Woodland Map confirms a mark. With the player's setting on, a new
    // Crop Tree hands over the Fell can, ready for its competitors. Nothing else switches: not a
    // refusal (it never gets here), a cleared or other mark, an undo, or a can the player has
    // already put away or swapped while the answer travelled.
    public static string AfterConfirm(string spray, string actual, bool undo, bool autoFell) =>
        autoFell && !undo && actual == "CropTree" && spray == "CropTree" ? "PendingFell" : spray;

    public static string Intent(string current, string spray, bool left, bool right)
    {
        if (right) return current == "" ? null : "";
        return left && spray != null && spray != current ? spray : null;
    }
}
