using System;
using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;

// A destination is only a way to orient the walker. It never completes a visit,
// creates a mark, or changes the engine's assessment of a tree or patch.
internal sealed class RackFieldVisit
{
    internal const string MarkingChoice = "Keep marking competitors to fell here in 3D, or press Esc to return to the Stand Map to finish marking from above—it's faster.";
    readonly RackVisit visit;
    readonly int year, rack;
    readonly RackRegeneration.Cell bright, shade;
    readonly Vector2? stump;
    RackCrown? retained;
    internal Vector2? CropPoint => retained?.Point;
    bool checkedBright, checkedShade, reachedStump, checkedCrown, oriented;
    (bool Tablet, TabletPage Page, bool Pinned, bool Near, RackLens Lens, string Spray) shownRoute;
    RackHalfReport shownHalf;
    RackGuide halfGuide;
    public Vector2? Destination { get; private set; }
    public string Label { get; private set; }

    public RackFieldVisit(RackVisit visit, int year, RackMapSummary map, JObject snapshot, RackRegeneration floor)
    {
        this.visit = visit;
        this.year = year;
        rack = map.Rack;
        var centre = map.Bounds.center;
        var cuts = (snapshot["stumps"] as JArray ?? new JArray())
            .Where(t => (int?)t["rackIndex"] == map.Rack && (bool?)t["inBuffer"] == false)
            .Select(t => new Vector2((float)t["xM"], (float)t["zM"]))
            .Where(p => map.Bounds.Contains(p)).ToList();
        stump = cuts.OrderBy(p => (p - centre).sqrMagnitude).Select(p => (Vector2?)p).FirstOrDefault();

        retained = NearestCrop(map);

        if (floor != null)
        {
            var cells = floor.Cells.Where(c => c.Light.HasValue && map.Contains(c.Centre)).ToList();
            var cutCells = cuts.Select(p => floor.At(p.x, p.y)).Where(c => c != null).ToHashSet();
            // The bank surrounds the whole stand. A cut at a shared rack boundary is still interior.
            // Keep a darker, uncut comparison whenever one exists, even in a very narrow wood.
            var choices = cells;
            if (visit == RackVisit.Gap)
            {
                float? shadeLight = cells.Where(c => !cutCells.Contains(c)).Min(c => c.Light);
                var comparable = cells.Where(c => c.Light > shadeLight).ToList();
                if (comparable.Count > 0) choices = comparable;
                if (snapshot["stand"]?["bounds"] is JObject bounds)
                {
                    var stand = RackMaps.Bounds(bounds);
                    const float margin = 5;
                    var interior = choices.Where(c => c.Centre.x >= stand.xMin + margin && c.Centre.x <= stand.xMax - margin &&
                        c.Centre.y >= stand.yMin + margin && c.Centre.y <= stand.yMax - margin).ToList();
                    if (interior.Count > 0) choices = interior;
                }
            }
            float? darkest = cells.Min(c => c.Light);
            bright = choices.OrderByDescending(c => cutCells.Contains(c) && c.Light > darkest)
                .ThenByDescending(c => c.Light).ThenByDescending(c => c.Bands.Any(b => b.Represented))
                .ThenBy(c => (c.Centre - centre).sqrMagnitude).FirstOrDefault();
            if (bright != null)
                shade = cells.Where(c => c.Light < bright.Light && !cutCells.Contains(c))
                    .OrderByDescending(c => map.Crowns.Any(t => (t.Point - c.Centre).sqrMagnitude <= t.Radius * t.Radius))
                    .ThenBy(c => (c.Centre - bright.Centre).sqrMagnitude).ThenBy(c => c.Light).FirstOrDefault();
        }
        if (visit == RackVisit.FollowUp && rack != 0) return;
        switch (visit)
        {
            case RackVisit.AfterThinning:
            case RackVisit.FollowUp:
                Aim(stump, "Stump");
                if (!stump.HasValue) Aim(retained?.Point, "Crop Tree");
                break;
            case RackVisit.Gap:
                Aim(bright?.Centre, shade == null ? "Ground" : "Bright patch");
                break;
            case RackVisit.Closing:
                var young = floor?.Cells.Where(c => map.Bounds.Contains(c.Centre) && c.Bands.Any(b => b.Represented))
                    .OrderBy(c => (c.Centre - (retained?.Point ?? centre)).sqrMagnitude).FirstOrDefault();
                Aim(young?.Centre ?? retained?.Point ?? bright?.Centre ?? stump, young != null ? "Young growth" : "Look around");
                break;
        }
    }

    RackCrown? NearestCrop(RackMapSummary map) =>
        map.Crowns.Where(t => t.Mark == "CropTree" && t.Radius > 0)
            .OrderBy(t => (t.Point - (stump ?? map.Bounds.center)).sqrMagnitude)
            .Select(t => (RackCrown?)t).FirstOrDefault();

    public void RefreshCrop(RackMapSummary map)
    {
        if (visit != RackVisit.FollowUp || rack != 0) return;
        var next = NearestCrop(map);
        if (next?.Id == retained?.Id) return;
        retained = next;
        checkedCrown = false;
        if (reachedStump || !stump.HasValue) Aim(retained?.Point, "Crop Tree");
    }

    void Aim(Vector2? point, string label) => (Destination, Label) = (point, label);

    public RackGuide Guide(Vector2 here, float lookY, bool tablet, Vector2 heading, bool addedCrop, bool candidate, Rect section,
        bool marking = true, bool inRack = true, RackHalfReport half = null, bool registered = true,
        RackWaypoint pin = null, RackLens lens = RackLens.Off, TabletPage page = TabletPage.Map,
        bool rivalMarked = false, string spray = null)
    {
        if (visit == RackVisit.FollowUp && rack != 0)
        {
            string directions = registered ? "Walk west into Rack 1 to look at the crowns." :
                "Stage 2 starts in Rack 1. Walk west to look there. If you’ve already checked Rack 1, look around here in Rack 2.";
            return new RackGuide(RackStep.FollowUp, "Stage 2 · Check the crowns",
                inRack ? directions : "You’re in Rack 1. Look up at the crowns. You can’t mark trees here on this walk.",
                null, null, false, default,
                "To mark in Rack 1, press Esc, choose Return to Stand Map, select Rack 1 and walk again.");
        }
        // Walking past the stump or opening a list is not a crown check.
        if (inRack && !tablet && visit is (RackVisit.AfterThinning or RackVisit.FollowUp))
        {
            reachedStump |= !stump.HasValue || Vector2.Distance(here, stump.Value) < 3;
            if (reachedStump && !checkedCrown && retained is RackCrown crop)
            {
                Aim(crop.Point, RackCoach.Short(RackStand.Name(rack + 1, crop.Id)));
                var delta = crop.Point - here;
                checkedCrown = lookY > .55f && delta.magnitude <= 6 &&
                    (delta.magnitude < 1 || Vector2.Dot(heading, delta.normalized) > .65f);
                if (checkedCrown) Aim(null, null);
            }
        }
        bool close = Destination.HasValue && (Destination.Value - here).sqrMagnitude < 9;
        List<string> checks = null;
        List<bool> done = null;
        void Status(string label, bool complete)
        {
            (checks ??= new()).Add(label);
            (done ??= new()).Add(complete);
        }
        RackGuide Card(RackStep step, string title, string copy, string how, string why) =>
            new(step, title, copy, checks?.ToArray(), done?.ToArray(),
                visit == RackVisit.Gap ? checkedShade : checkedCrown, section, how, why: why);
        switch (visit)
        {
            case RackVisit.SecondHalf:
                return SecondHalf(half ?? new RackHalfReport(), here, section, tablet, page, pin, lens, spray);
            case RackVisit.AfterThinning:
            case RackVisit.FollowUp:
                bool follow = visit == RackVisit.FollowUp;
                var step = follow ? RackStep.FollowUp : RackStep.AfterThinning;
                string where = !stump.HasValue ? "There’s no stump recorded here. " : !reachedStump ? "Walk to the stump. " : "";
                string check = retained == null ? "Look up between the crowns for openings." :
                    checkedCrown ? "Has the Crop Tree’s crown still got room to grow?" :
                    "Look up the blue-marked trunk. Is there more space around the Crop Tree’s crown?";
                string how = "Use E to inspect and Tab to see earlier marks. This walk is for looking only.";
                if (follow && !inRack)
                    return Card(step, "Stage 2 · Check Rack 1", "Walk west back into Rack 1 to check the crowns.",
                        marking ? "You can only mark trees in Rack 1." : "This walk is for looking only.", null);
                if (follow && marking && !registered)
                    how = "Use E to inspect. You can mark trees in Rack 1. Marks stay in the draft.";
                if (follow && marking && registered)
                {
                    string gap = addedCrop ? "Compare the new tree’s rivals without marking them." : candidate ?
                        "Left-click with the blue can to keep one new suggestion." : "";
                    how = "Choose blue (C) or white (H). Left-click to change a mark. Right-click to clear. For earlier Crop Trees only, mark one or two rivals here with X if crowded. " + gap;
                }
                if (follow || year == 4)
                {
                    if (stump.HasValue) Status("Stump visited", reachedStump);
                    if (retained.HasValue) Status("Crown checked", checkedCrown);
                    if (follow && marking && registered)
                    {
                        Status("Rival marked if crowded", rivalMarked);
                        if (candidate || addedCrop) Status("New Crop Tree (optional)", addedCrop);
                    }
                }
                return Card(step, follow ? $"Stage 2 · Year {year} crowns" : "Check the canopy", where + check, how,
                    "Look for branches growing into the gap. If the crown has room, leave its neighbours alone.");
            case RackVisit.Gap:
                if (inRack && !tablet && close && lookY < -.35f)
                {
                    if (!checkedBright && (shade == null || Vector2.Distance(here, bright.Centre) <= Vector2.Distance(here, shade.Centre)))
                    {
                        checkedBright = true;
                        if (shade != null) Aim(shade.Centre, "Less light");
                    }
                    // Neighbouring cells can share a three-metre arrival circle.
                    // Staying over the bright patch must not also tick the shade.
                    else if (checkedBright && shade != null && Vector2.Distance(here, shade.Centre) < Vector2.Distance(here, bright.Centre))
                        checkedShade = true;
                }
                if (bright != null) Status(shade == null ? "Ground checked" : "Bright patch checked", checkedBright);
                if (shade != null) Status("Shade checked", checkedShade);
                bool compared = checkedBright && shade != null;
                string ground = compared
                    ? "Look down at the second gold marker. Are there fewer seedlings or different plants in the shade?"
                    : bright == null ? "No light reading here. Find an opening and look for seedlings and low plants."
                    : "Look down at the gold marker. What’s growing in the brighter ground?";
                if (!compared && shade == null) ground += " Compare it with shade under a nearby crown.";
                return Card(compared ? RackStep.Shade : RackStep.Gap,
                    compared ? "Compare the shade" : "Stage 3 · Check the ground",
                    ground + " Compare a thinned gap with shade under an untouched canopy. How does light affect what grows?",
                    (tablet ? "Find your position among the crowns. Press Esc to lower the tablet. " :
                        "Press Tab to see where you stand relative to the crowns. ") + RackCoach.ReturnHow,
                    "Look for young trees as well as plants competing for the same space. This walk is for looking only.");
            case RackVisit.Closing:
                return Card(RackStep.Closing, "Look for woodland layers",
                    "Look up at the crowns, between the trunks and down to the ground. What’s growing beneath the canopy?",
                    "Use Tab to revisit a familiar place. This visit is for looking only. " + RackCoach.ReturnHow,
                    "Several heights of growth can show how the woodland is changing. Some places may need more time.");
            default: return default;
        }
    }

    RackGuide SecondHalf(RackHalfReport half, Vector2 here, Rect section, bool tablet, TabletPage page,
        RackWaypoint pin, RackLens lens, string spray)
    {
        bool pinned = pin?.Id != null && section.Contains(pin.Point);
        bool near = pinned && Vector2.Distance(here, pin.Point) <= 4;
        var route = (tablet, page, pinned, near, lens, spray);
        if (shownHalf == half && shownRoute == route && section == halfGuide.Section) return halfGuide;
        shownHalf = half;
        shownRoute = route;
        // Real work or a return visit can bypass orientation. Once learned, keep it
        // through a cleared pin, walking to the next group and switching to Habitat.
        oriented |= half.New > 0 || near && lens == RackLens.On;
        bool ready = half.ReadyToReview;
        string cropLens = lens == RackLens.Habitat ? "Press F twice for Crop Lens." : "Press F for Crop Lens.";
        string left = half.Updating ? "Updating suggestions…" : $"{half.Remaining.Count} suggested left";
        string habitat = half.HalfHabitat ? "Habitat Tree protected in the dashed half." :
            !half.HabitatAvailable ? "No unmarked trees left in the dashed half." :
            $"Protect a Habitat Tree. Aim at any unmarked living trunk in the dashed half. {RackCoach.CanHint("HabitatTree", spray)} to spray." +
            (half.HabitatSuggested ? " Cycle lenses with F. Habitat Lens shows green rings." : " No green ring needed.");
        string how;
        if (ready) how = tablet ? "Press Esc to lower the tablet." : MarkingChoice;
        else if (tablet && page != TabletPage.Map) how = "Open Map on the Field Tablet to see the dashed second half.";
        else if (tablet && !pinned) how = "Click a tree in the dashed second half to set a waypoint.";
        else if (tablet) how = near ? "Waypoint reached. Press Esc to lower the tablet." :
            "Waypoint set. Press Esc to lower the tablet and walk to the pin.";
        else if (!oriented && !pinned) how = "Press Tab to raise the Field Tablet.";
        else if (!oriented && !near) how = "Walk to your waypoint in the dashed second half.";
        else if (!oriented) how = cropLens + " Look for amber rings.";
        else if (half.Updating || half.AwaitingRivals.Count > 0) how = "Updating suggestions and rival rings…";
        else if (half.New > 0 && !half.Released)
        {
            string id = half.Unpaired.First(c => !half.NoRival.Contains(c));
            how = $"Click {RackCoach.Short(RackStand.Name(1, id))} for rival rings. {RackCoach.CanHint("PendingFell", spray)} to mark 1–2 rivals.";
        }
        else if (!half.Covered) how = (lens == RackLens.On ? "" : cropLens + " ") +
            $"{RackCoach.CanHint("CropTree", spray)} to mark well-spaced Crop Trees across the half.";
        else how = $"{RackCoach.CanHint("HabitatTree", spray)} an unmarked trunk in the dashed half to protect a Habitat Tree.";

        string groups = $"{half.New - half.Unpaired.Count + half.NoRival.Count}/{half.New}";
        halfGuide = new RackGuide(RackStep.HalfCrop, "Your second half",
            ready ? "" : "The dashed outline on your Field Tablet marks the second half of Rack 1. Spread your choices across it. Leave a crown alone if it has room.",
            new[] { $"Mark well-spaced Crop Trees · {half.New} marked · {left}",
                $"Mark 1–2 rivals where needed · {groups} groups checked", habitat },
            new[] { half.Covered, half.Released, half.Protected }, ready, section, how,
            why: "Green dots are habitat suggestions. " + RackCoach.SpacingGuide,
            shortChecks: new[] {
                new RackCheck(left),
                new RackCheck("Rivals", groups),
                new RackCheck(half.Protected ? "Habitat ✓" : "Habitat")
            });
        return halfGuide;
    }

}
