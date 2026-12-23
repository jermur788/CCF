using System;
using UnityEngine;

#if UNITY_EDITOR
[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("Assembly-CSharp-Editor")]
#endif

internal enum RackCommand { Fold, Explain, ShowHow, Guide, Retry, Previous, Next, Crop, Habitat, Fell, CloseInspect, CycleHud, CycleHold, ToggleSize, ToggleGuide, TreeTips, TabletUsed }
internal enum RackPage { Hidden, Folded, Recognise, Why, Mark, Correct, Check, Inspect }

internal enum FootHud { FieldFrame, MinimalSight, Hidden }
internal enum TabletHold { Portrait, Straight, Towards, Away }

// These choices live for one walk. Changing the grip never changes the HUD.
internal sealed class RackDisplay
{
    public FootHud Hud { get; private set; }
    public TabletHold Hold { get; private set; }
    public bool Raised { get; private set; }
    public bool Collapsed { get; set; }
    public bool TreeTips { get; set; }
    // Raised tablet only: true while Tab has locked the cursor so WASD walks; false while the
    // cursor is free to use the map (WASD and the arrow keys pan it).
    public bool TabletWalk { get; set; }
    public bool ShowReticle(bool free) => !Raised && !free;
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

// Review is the last step: return to the Woodland Map. Tablet and TabletInspect lead to it.
internal enum RackStep { Explore, Inspect, Return, Crop, Competitors, Habitat, Review, Tablet, TabletInspect, Free, HalfCrop, HalfRival, HalfFix, HalfHabitat }

internal sealed class RackTutorial
{
    bool moved, looked, inspected;
    // The tablet check starts only once the marks are done. Raising it earlier does not count,
    // and lowering it part-way keeps the time already spent.
    internal const float TabletSeconds = 2.5f;
    float tabletTime;
    public bool TabletOpened { get; private set; }
    public bool TabletChecked { get; private set; }

    public void Observe(bool walked, bool turned, bool inspectedTrunk)
    {
        moved |= walked;
        looked |= turned;
        inspected |= moved && looked && inspectedTrunk;
    }

    public void ObserveTablet(bool marksDone, bool raised, float seconds, bool usedMap)
    {
        if (!marksDone || !raised) return;
        TabletOpened = true;
        tabletTime += seconds;
        TabletChecked |= usedMap || tabletTime >= TabletSeconds;
    }

    RackStep Finish(bool raised) => TabletChecked ? RackStep.Review : raised ? RackStep.TabletInspect : RackStep.Tablet;

    // Only net changes reported by Management advance the marking guide.
    // Clearing a mark can move the prompt back at any time. Without targets the
    // walk has no tutorial goal and the guide offers free marking.
    public RackStep Step(bool marking, RackCounts progress) => Step(marking, progress, new RackCounts(1, 1, 2), false);

    public RackStep Step(bool marking, RackCounts progress, RackCounts? targets, bool raised)
    {
        if (!marking) return inspected ? RackStep.Return : moved && looked ? RackStep.Inspect : RackStep.Explore;
        if (!(targets is RackCounts t)) return RackStep.Free;
        if (progress.Crop < t.Crop) return RackStep.Crop;
        if (progress.Fell < t.Fell) return RackStep.Competitors;
        return progress.Habitat < t.Habitat ? RackStep.Habitat : Finish(raised);
    }

    // The second half of Rack 1: the Woodland Map's rule decides, never the counts alone.
    public RackStep Step(RackHalfReport half, bool raised)
    {
        if (half.ClearedHabitat.Count > 0 || half.HabitatUnknown || half.DeadCrop) return RackStep.HalfFix;
        if (half.Unpaired.Count > 0) return RackStep.HalfRival;
        if (half.Marked < half.Target) return RackStep.HalfCrop;
        if (!half.Complete) return RackStep.HalfFix;
        // Asked for once, never required: opening the tablet moves on to finishing.
        if (!half.HalfHabitat && half.HabitatAvailable && !TabletOpened && !raised) return RackStep.HalfHabitat;
        return Finish(raised);
    }
}

// Esc closes what is open in the walk before it opens the pause menu.
internal enum RackEscape { Pause, CloseInspection, CloseNote }

internal static class RackKeys
{
    public static RackEscape Escape(bool inspecting, bool noteOpen) =>
        inspecting ? RackEscape.CloseInspection : noteOpen ? RackEscape.CloseNote : RackEscape.Pause;

    // M shows or hides the "Show me more" note. It never touches the cursor.
    public static bool ToggleNote(RackDisplay display, bool teaching)
    {
        if (!teaching) return false;
        display.TreeTips = !display.TreeTips;
        return true;
    }

    // The note is on screen only on foot, during a lesson, and never over an inspection.
    public static bool NoteOpen(RackDisplay display, bool teaching, bool inspecting) =>
        display.TreeTips && teaching && !display.Raised && !inspecting;

    // Tab with the tablet raised swaps between using the map (cursor free) and walking (cursor locked).
    public static void ToggleTabletWalk(RackDisplay display)
    {
        if (display.Raised) display.TabletWalk = !display.TabletWalk;
    }

    public static bool TabletWalks(RackDisplay display) => display.Raised && display.TabletWalk;
    public static bool TabletPans(RackDisplay display) => display.Raised && !display.TabletWalk;
}

internal readonly struct RackHudState
{
    public readonly FootHud Hud;
    public readonly TabletHold Hold;
    public readonly bool Raised, Expanded, Reticle, Collapsed, TreeTips, TabletWalk;
    public readonly RackStep Step;
    public readonly string ReadOnlyReason, Eligibility, Inspection;
    public readonly System.Collections.Generic.IReadOnlyList<RackMapSummary> Summaries;
    public readonly int Occupied, Available, RackCount;
    public readonly bool Replicate, Marking, Teaching, Complete, Free, InReach, Sending;
    public readonly string Name, Species, Details, Form, Badge, Notice, Spray, LessonTree, LessonMark;
    public readonly RackPage Page;
    public readonly RackCounts Progress, Draft;
    public readonly RackMapSummary Map;
    public readonly Vector2 Position, Heading;
    // Strokes sprayed on this walk, and where the latest one lands.
    public readonly int Strokes;
    public readonly Vector3 Aimed;
    public readonly RackGuide Guide;
    // The engine's ranked rivals (rank 1 first) for each Crop Tree in the rack, for the tablet map.
    public readonly System.Collections.Generic.IReadOnlyDictionary<string, System.Collections.Generic.IReadOnlyList<string>> Rivals;

    public RackHudState(int occupied, int available, int rackCount, bool marking, bool teaching, bool complete,
        bool free, bool inReach, bool sending, string name, string species, string details, string form,
        string badge, string notice, string spray, string lessonTree, string lessonMark, RackPage page,
        RackCounts progress, RackCounts draft, RackMapSummary map, Vector2 position, Vector2 heading,
        RackDisplay display, System.Collections.Generic.IReadOnlyList<RackMapSummary> summaries,
        RackStep step, bool replicate, string readOnlyReason, string eligibility, string inspection,
        int strokes, Vector3 aimed, RackGuide guide = default,
        System.Collections.Generic.IReadOnlyDictionary<string, System.Collections.Generic.IReadOnlyList<string>> rivals = null)
    {
        Guide = guide;
        Rivals = rivals;
        Strokes = strokes;
        Aimed = aimed;
        Step = step;
        Replicate = replicate;
        ReadOnlyReason = readOnlyReason;
        Eligibility = eligibility;
        Inspection = inspection;
        Reticle = display.ShowReticle(free);
        Collapsed = display.Collapsed;
        TreeTips = display.TreeTips;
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
        Badge = badge;
        Notice = notice;
        Spray = spray;
        LessonTree = lessonTree;
        LessonMark = lessonMark;
        Page = page;
        Progress = progress;
        Draft = draft;
        Map = map;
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
    public static bool CanSpray(bool focused, bool locked, bool lockedLastFrame, bool inspecting, bool menuKey, bool tabletRaised = false) =>
        !tabletRaised && focused && locked && lockedLastFrame && !inspecting && !menuKey;

    public static string Equip(string spray, string key) => key == spray ? null : key;

    public static string Intent(string current, string spray, bool left, bool right)
    {
        if (right) return current == "" ? null : "";
        return left && spray != null && spray != current ? spray : null;
    }
}
