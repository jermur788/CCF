using System;
using System.Collections.Generic;
using UnityEngine;

#if UNITY_EDITOR
[assembly: System.Runtime.CompilerServices.InternalsVisibleTo("Assembly-CSharp-Editor")]
#endif

// TabletPickInSection / TabletPickElsewhere: a tree was clicked on the tablet map, inside or outside
// the section the guide is asking about.
internal enum RackCommand { Fold, Explain, ShowHow, Guide, Retry, Crop, Habitat, Fell, CloseInspect, CycleHud, ToggleSize, ToggleGuide, ReadPlan, CycleLens, ClearWaypoint, DismissTabletHelp, TabletPickInSection, TabletPickElsewhere }
internal enum RackPage { Hidden, Folded, Recognise, Why, Mark, Correct, Check, Inspect }

internal enum FootHud { FieldFrame, MinimalSight, Hidden }
internal enum TabletPage { Map, Tree, Plan }

internal enum RackLens { Off, On, Habitat }

internal static class RackLenses
{
    internal static string Name(RackLens lens) => lens switch {
        RackLens.On => "Crop Lens", RackLens.Habitat => "Habitat Lens", _ => "Lens: Off"
    };
}

// Display preferences stay on this device. They never enter a woodland save.
internal static class RackPreferences
{
    internal const string AutoKey = "CCF.RackWalk.AutoCompetitors";
    internal const string ShortKey = "CCF.RackWalk.ShortPlanting";
    internal static bool ShortPlanting => PlayerPrefs.GetInt(ShortKey, 0) != 0;
    internal const string MiniKey = "CCF.RackWalk.Minimap";
    internal static bool AutoShow => PlayerPrefs.GetInt(AutoKey, 1) != 0;
    internal static bool Minimap => PlayerPrefs.GetInt(MiniKey, 0) != 0;

    internal const string SensitivityKey = "CCF.RackWalk.MouseSensitivityPercent";
    internal const int Slowest = 25, Standard = 100, Fastest = 200;

    internal static int Sensitivity
    {
        get
        {
            int saved = PlayerPrefs.GetInt(SensitivityKey, Standard);
            return saved is >= Slowest and <= Fastest ? saved : Standard;
        }
        set
        {
            PlayerPrefs.SetInt(SensitivityKey, Mathf.Clamp(value, Slowest, Fastest));
            PlayerPrefs.Save();
        }
    }

    // Both axes, including the first frame of a drag outside the tablet.
    internal static Vector2 Look(Vector2 delta, float degreesPerPixel) =>
        delta * (degreesPerPixel * (Sensitivity / 100f));

    internal static void Toggle(string key)
    {
        bool on = key == AutoKey ? AutoShow : key == ShortKey ? ShortPlanting : Minimap;
        PlayerPrefs.SetInt(key, on ? 0 : 1);
        PlayerPrefs.Save();
    }
}

internal sealed class RackDisplay
{
    public readonly RackWaypoint Waypoint = new();
    public bool ReturnRequested { get; set; }
    public bool TabletHelp { get; private set; }
    internal const string HelpKey = "CCF.RackTablet.Controls.v2";

    public void ShowTabletHelpOnce()
    {
        if (!Raised || PlayerPrefs.HasKey(HelpKey)) return;
        TabletHelp = true;
        PlayerPrefs.SetInt(HelpKey, 1);
        PlayerPrefs.Save();
    }
    public void DismissTabletHelp() => TabletHelp = false;

    public FootHud Hud { get; private set; }
    public TabletPage Page { get; private set; }
    public void Open(TabletPage page)
    {
        if (!Raised) Toggle();
        Page = page;
    }
    public bool Looking { get; set; }
    string requestedTree;

    public void Inspect(string id)
    {
        Open(TabletPage.Tree);
        requestedTree = id;
    }

    // Consume a deliberate E or world click once. Later map picks can then take precedence.
    public string TakeInspection()
    {
        var id = requestedTree;
        requestedTree = null;
        return id;
    }

    public bool Raised { get; private set; }
    bool hasChecks;
    // A tick can advance the tutorial. Keep the player's O choice across it.
    public bool ShortObjectives { get; private set; } = true;

    public bool ToggleObjectives()
    {
        if (!hasChecks || Expanded) return false;
        ShortObjectives = !ShortObjectives;
        WhyOpen = false;
        return true;
    }

    public bool WhyOpen { get; set; }
    RackStep? shownStep;
    public bool CanExplain { get; private set; }

    // An inspection can supply or remove the explanation without changing the guide step.
    public void FollowExplanation(string reason)
    {
        CanExplain = !string.IsNullOrWhiteSpace(reason);
        if (!CanExplain) WhyOpen = false;
    }

    public bool TabletWalk => Raised;
    public bool ShowReticle(bool free) => !Raised && !free;
    public bool HabitatLens => lens == RackLens.Habitat;
    RackLens lens;
    public RackLens Lens(RackStep step) => lens;
    public bool CycleLens(RackStep step)
    {
        lens = (RackLens)(((int)lens + 1) % 3);
        return true;
    }

    public bool Expanded { get; private set; }

    public void ToggleSize()
    {
        if (Raised) Expanded = !Expanded;
    }

    public void Toggle()
    {
        Page = TabletPage.Map;
        Raised = !Raised;
        requestedTree = null;
        if (!Raised) DismissTabletHelp();
        Expanded = false;
    }
    public void CycleHud() => Hud = (FootHud)(((int)Hud + 1) % 3);

    public void FollowStep(RackStep step, bool checklist = false)
    {
        hasChecks = checklist;
        if (shownStep != step) FollowExplanation(null);
        shownStep = step;
    }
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

// RackFirstWalk and RackFieldVisit choose the active step from the registered walk.
internal enum RackStep { Explore, Inspect, Return, Crop, Competitors, Habitat, Review, Tablet, TabletInspect, Free, HalfCrop, HalfRival, HalfFix, HalfHabitat,
    FirstInspect, FirstCrop, FirstRival, HabitatInspect, HabitatMark, OwnCrop, OwnRival,
    LookAround, AfterThinning, FollowUp, Gap, Shade, Closing }

// Legacy count-based fixtures only. No walk is gated on a tablet click.
#if UNITY_EDITOR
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

#endif

// Esc closes an open inspection first; otherwise it pauses at once. The guide panel never takes
// an Esc: the way back never needs an extra press because of it.
internal enum RackEscape { Pause, CloseInspection }

internal static class RackKeys
{
    public static RackEscape Escape(bool inspecting) => inspecting ? RackEscape.CloseInspection : RackEscape.Pause;

    public static bool TogglePanel(RackDisplay display, bool teaching)
    {
        if (!teaching || display.Expanded || !display.CanExplain) return false;
        display.WhyOpen = !display.WhyOpen;
        return true;
    }

    public static bool MapKey(bool tab, bool alt) => tab && !alt;

    public static bool FreePointer(RackDisplay display, bool focused, bool released) =>
        !focused || display.Raised || released;

    // Only the free pointer needs a separate WASD movement path.
    public static bool TabletWalks(RackDisplay display) => display.Raised;

}

// Facts about the inspected trunk stay together even when the player looks away.
internal sealed class RackInspection
{
    public readonly string Name, Species, Mark, Defect, Stem, Crown, Dbh, Height, Radius;
    // Keep the source values for the portrait and stem symbol when a rack summary is missing.
    public readonly string SpeciesId, Quality;
    public readonly float HeightMetres;
    public readonly bool Living, Assessed, Paintable;
    public RackInspection(string name, string species, string mark, bool living, float dbh, float height,
        string defect, string quality, string vigour, float radius = float.NaN, bool neighbour = false)
    {
        Name = name;
        SpeciesId = species;
        Quality = quality;
        HeightMetres = height;
        Species = RackStand.Species(species);
        Mark = mark;
        Living = living;
        Paintable = RackStand.Blocked(neighbour, living, height) == null;
        Assessed = living && (defect != null || quality != null || vigour != null);
        Defect = !living ? "Standing dead" : defect ?? "Form not assessed";
        Stem = quality?.Replace("Class", "Class ") ?? "—";
        Crown = vigour?.Replace("CoDominant", "Co-dominant") ?? "—";
        Dbh = float.IsFinite(dbh) && dbh > 0 ? FormattableString.Invariant($"{dbh:F1} cm") : "—";
        Height = float.IsFinite(height) && height > 0 ? RackStand.FormatHeight(height) + " m" : "—";
        Radius = float.IsFinite(radius) && radius > 0 ? FormattableString.Invariant($"{radius:F1} m") : "—";
    }

    internal static string Status(string mark) => mark switch {
        "HabitatTree" => "Habitat Tree", "PendingFell" => "Marked to fell", "ApprovedFell" => "Approved to fell",
        _ => RackStand.Label(mark) ?? "No mark"
    };

}

internal readonly struct RackHudState
{
    public readonly FootHud Hud;
    public readonly RackDisplay Display;
    public readonly string InspectedId, LensCrop;
    public readonly bool Minimap;
    public readonly bool Raised, Expanded, Reticle, TabletWalk, ShortObjectives;
    public readonly RackStep Step;
    public readonly string ReadOnlyReason, Eligibility;
    public readonly RackInspection Inspection;
    public readonly IReadOnlyList<RackMapSummary> Summaries;
    public readonly int Occupied, Available, RackCount;
    public readonly int? Year;
    public readonly bool HomeRack, HasProgress;
    public readonly RackMapSummary CurrentMap;
    public readonly RackJournalFigures Journal;
    public readonly bool PartialRack, CanPlant, EClosesInspection;
    public readonly string PlantingChip, TargetSpeciesId;
    public readonly PlantingGoal Goal;
    public bool PlantingDone => Goal is PlantingGoal.Complete or PlantingGoal.Planned or PlantingGoal.Planted;
    public readonly IReadOnlyList<Vector2> Saplings, PlannedPlanting;
    public readonly bool Replicate, Marking, Teaching, Complete, Free, InReach, Sending, ReturnLocked;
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
    // Crop Candidates still to look at in the guide's section, for the tablet map.
    public readonly IReadOnlyList<string> Suggested;
    // What the Lens shows, or null where it cannot be used now.
    public readonly RackLens? Lens;
    public readonly bool HabitatLens;
    // The marker to the guided tree, if the step has one.
    public readonly RackCue Cue, MapPin;
    public readonly RackProjection Projection;
    public readonly RackWaypoint Waypoint;
    public readonly bool TabletHelp;
    // What the guide says about the inspected tree, or null.
    public readonly string InspectNote;
    public readonly bool Previewing;
    // The id of the trunk in sight, or null, so the tablet can show it from the map's own facts.
    public readonly string Sighted;
    public readonly Func<int, RackCandidates> CandidatesFor;
    public readonly ISet<string> Lifted;
    // The Inspector can stay on one tree as the player aims at another.
    public bool OfferPaint => Marking && (Name == null || InReach) && (Page != RackPage.Inspect || Inspection?.Paintable != false);
    public string PreviewKey => Marking && !PartialRack && Draft.Fell > 0 && !Raised
        ? Previewing ? "[Q] Gap preview: on" : "[Q] Gap preview: off"
        : null;

    public RackHudState(int occupied, int available, int rackCount, bool marking, bool teaching, bool complete,
        bool free, bool inReach, bool sending, string name, string species, string details, string form,
        string badge, string notice, string spray, string lessonTree, string lessonMark, RackPage page,
        RackCounts progress, RackCounts draft, Vector2 position, Vector2 heading,
        RackDisplay display, IReadOnlyList<RackMapSummary> summaries,
        RackStep step, bool replicate, string readOnlyReason, string eligibility, RackInspection inspection,
        int strokes, Vector3 aimed, RackGuide guide = default,
        IReadOnlyDictionary<string, IReadOnlyList<RackRank>> ranks = null,
        IReadOnlyList<string> suggested = null, RackLens? lens = null, RackCue cue = default,
        string inspectNote = null, bool previewing = false, string sighted = null, RackProjection projection = default,
        string inspectedId = null, string lensCrop = null, Func<int, RackCandidates> candidatesFor = null, ISet<string> lifted = null,
        bool canPlant = false, string plantingChip = null, bool eClosesInspection = false,
        IReadOnlyList<Vector2> saplings = null, IReadOnlyList<Vector2> plannedPlanting = null,
        int? year = null, RackJournalFigures journal = null, bool homeRack = true, bool hasProgress = true,
        RackCue mapPin = default, PlantingGoal plantingGoal = default, bool returnLocked = false,
        string targetSpeciesId = "beech")
    {
        ReturnLocked = returnLocked;
        Year = year;
        Journal = journal;
        HomeRack = homeRack;
        HasProgress = hasProgress;
        Saplings = saplings ?? Array.Empty<Vector2>();
        PlannedPlanting = plannedPlanting ?? Array.Empty<Vector2>();
        EClosesInspection = eClosesInspection;
        CanPlant = canPlant && marking && !teaching;
        TargetSpeciesId = targetSpeciesId;
        Goal = CanPlant || plantingGoal is PlantingGoal.Planned or PlantingGoal.Planted ? plantingGoal : PlantingGoal.None;
        PlantingChip = CanPlant ? plantingChip : null;
        Waypoint = display.Waypoint;
        Projection = projection;
        TabletHelp = display.TabletHelp;
        CandidatesFor = candidatesFor;
        Lifted = lifted;
        Sighted = sighted;
        Lens = lens;
        HabitatLens = lens == RackLens.Habitat;
        Cue = cue;
        MapPin = mapPin;
        InspectNote = inspectNote;
        Previewing = previewing;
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
        ShortObjectives = teaching && guide.Checks is { Length: > 0 } && display.ShortObjectives;
        Hud = display.Hud;
        Display = display;
        Minimap = RackPreferences.Minimap;
        InspectedId = inspectedId;
        LensCrop = lensCrop;
        Raised = display.Raised;
        TabletWalk = display.TabletWalk;
        Expanded = display.Expanded;
        Summaries = summaries;
        CurrentMap = null;
        PartialRack = false;
        if (summaries != null)
            for (int i = 0; i < summaries.Count; i++)
                if (summaries[i].Rack == occupied) { CurrentMap = summaries[i]; PartialRack = CurrentMap.Partial; break; }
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

// X11 reports a swipe as the same whole steps as a mouse wheel. Group by time
// even when a frame contains just one step. Allow for a blank frame at 6 fps.
internal struct RackCanWheel
{
    const float QuietSeconds = .35f;
    const float HoldSeconds = 1.6f;
    float lastEvent, lastStep, sum;
    int lastDirection;
    bool reversed;

    public string Scroll(string can, float delta, float now)
    {
        if (delta == 0) return can;
        if (now - lastEvent >= QuietSeconds) this = default;
        lastEvent = now;

        int direction = delta > 0 ? 1 : -1;
        if (sum * delta < 0) sum = 0;
        // Let the player correct once, then ignore any trailing ticks in
        // either direction. Suppressed motion never counts towards a repeat.
        bool holding = lastDirection != 0 && now - lastStep < HoldSeconds;
        if (holding && (direction == lastDirection || reversed)) return can;

        sum += delta;
        if (Mathf.Abs(sum) < .999f) return can;

        reversed = holding;
        lastDirection = direction;
        lastStep = now;
        sum = 0;
        int index = can switch { "CropTree" => 0, "HabitatTree" => 1, "PendingFell" => 2, _ => direction > 0 ? -1 : 0 };
        return ((index + direction + 3) % 3) switch { 0 => "CropTree", 1 => "HabitatTree", _ => "PendingFell" };
    }
}

internal static class RackGestures
{
    // An open Tree Inspector is no reason to wait: it lies beside the view and follows what the player does (Inspected).
    public static bool CanSpray(bool focused, bool locked, bool lockedLastFrame, bool menuKey, bool tabletRaised = false) =>
        !tabletRaised && focused && locked && lockedLastFrame && !menuKey;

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
