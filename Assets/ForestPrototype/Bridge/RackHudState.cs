using System;
using UnityEngine;

#if UNITY_EDITOR
[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("Assembly-CSharp-Editor")]
#endif

internal enum RackCommand { Fold, Explain, ShowHow, Guide, Retry, Previous, Next, Crop, Habitat, Fell, CloseInspect, CycleHud, CycleHold, ToggleSize, ToggleGuide, TreeTips }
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
    public bool ShowReticle(bool free) => !Raised && !free;
    readonly bool[] expanded = { true, true, true, false };
    public bool Expanded => expanded[(int)Hold];
    public void ToggleSize()
    {
        if (Raised) expanded[(int)Hold] = !Expanded;
    }

    public void Toggle() => Raised = !Raised;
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

internal enum RackStep { Explore, Inspect, Return, Crop, Competitors, Habitat, Review }

internal sealed class RackTutorial
{
    bool moved, looked, inspected;

    public void Observe(bool walked, bool turned, bool inspectedTrunk)
    {
        moved |= walked;
        looked |= turned;
        inspected |= moved && looked && inspectedTrunk;
    }

    // Only net changes reported by Management advance the marking guide.
    // Clearing a mark can move the prompt back at any time.
    public RackStep Step(bool marking, RackCounts progress)
    {
        if (!marking) return inspected ? RackStep.Return : moved && looked ? RackStep.Inspect : RackStep.Explore;
        if (progress.Crop < 1) return RackStep.Crop;
        if (progress.Fell < 2) return RackStep.Competitors;
        return progress.Habitat < 1 ? RackStep.Habitat : RackStep.Review;
    }
}

internal readonly struct RackHudState
{
    public readonly FootHud Hud;
    public readonly TabletHold Hold;
    public readonly bool Raised, Expanded, Reticle, Collapsed, TreeTips;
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

    public RackHudState(int occupied, int available, int rackCount, bool marking, bool teaching, bool complete,
        bool free, bool inReach, bool sending, string name, string species, string details, string form,
        string badge, string notice, string spray, string lessonTree, string lessonMark, RackPage page,
        RackCounts progress, RackCounts draft, RackMapSummary map, Vector2 position, Vector2 heading,
        RackDisplay display, System.Collections.Generic.IReadOnlyList<RackMapSummary> summaries,
        RackStep step, bool replicate, string readOnlyReason, string eligibility, string inspection,
        int strokes, Vector3 aimed)
    {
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
