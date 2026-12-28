using System;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;

// A destination is only a way to orient the walker. It never completes a visit,
// creates a mark, or changes the engine's assessment of a tree or patch.
internal sealed class RackFieldVisit
{
    readonly RackVisit visit;
    readonly int year, rack;
    readonly RackRegeneration.Cell bright, shade;
    readonly Vector2? stump;
    readonly RackCrown? retained;
    bool compared, reachedStump, checkedCrown;
    public Vector2? Destination { get; private set; }
    public string Label { get; private set; }

    public RackFieldVisit(RackVisit visit, int year, RackMapSummary map, JObject snapshot, RackRegeneration floor)
    {
        this.visit = visit;
        this.year = year;
        rack = map.Rack;
        var centre = map.Bounds.center;
        if (snapshot["stumps"] is JArray stumps)
            stump = stumps.Where(t => (int?)t["rackIndex"] == map.Rack && (bool?)t["inBuffer"] == false)
                .Select(t => new Vector2((float)t["xM"], (float)t["zM"]))
                .Where(p => map.Bounds.Contains(p)).OrderBy(p => (p - centre).sqrMagnitude)
                .Select(p => (Vector2?)p).FirstOrDefault();

        retained = map.Crowns.Where(t => t.Mark == "CropTree" && t.Radius > 0)
            .OrderBy(t => (t.Point - (stump ?? centre)).sqrMagnitude).Select(t => (RackCrown?)t).FirstOrDefault();

        if (floor != null)
        {
            var cells = floor.Cells.Where(c => c.Light.HasValue && map.Bounds.Contains(c.Centre)).ToList();
            bright = cells.OrderByDescending(c => c.Light).ThenByDescending(c => c.Bands.Any(b => b.Represented))
                .ThenBy(c => (c.Centre - centre).sqrMagnitude).FirstOrDefault();
            if (bright != null)
                shade = cells.Where(c => c.Light < bright.Light)
                    .OrderBy(c => (c.Centre - bright.Centre).sqrMagnitude).ThenBy(c => c.Light).FirstOrDefault();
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

    void Aim(Vector2? point, string label) => (Destination, Label) = (point, label);

    internal static string Reading(RackRegeneration.Cell cell)
    {
        if (cell?.Light == null) return "No light reading here.";
        var facts = new System.Collections.Generic.List<string> {
            FormattableString.Invariant($"Light index {cell.Light.Value:0.000}")
        };
        var band = cell.Bands.FirstOrDefault(b => b.Represented);
        if (band.Species != null) facts.Add("young " + RackStand.Species(band.Species));
        if (cell.Bramble > 0) facts.Add("bramble");
        if (cell.Bracken > 0) facts.Add("bracken");
        return string.Join(" · ", facts);
    }

    public RackGuide Guide(Vector2 here, float lookY, bool tablet, Vector2 heading, bool addedCrop, bool candidate, Rect section,
        bool marking = true, bool inRack = true, RackHalfReport half = null, bool registered = true)
    {
        if (visit == RackVisit.FollowUp && rack != 0)
        {
            string directions = registered ? "Walk west into Rack 1 to look at the crowns." :
                "Stage 2 starts in Rack 1. Walk west to look there. If you’ve already checked Rack 1, look around here in Rack 2.";
            return new RackGuide(RackStep.FollowUp, "Stage 2 · Check the crowns",
                inRack ? directions : "You’re in Rack 1. Look up at the crowns. You can’t mark trees here on this walk.",
                null, null, false, default,
                "To mark in Rack 1, press Esc, choose Return to Map, select Rack 1 and walk again.");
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
        RackGuide Card(RackStep step, string title, string copy, string how, string why) =>
            new(step, title, copy, null, null, checkedCrown, section, how, why: why);
        switch (visit)
        {
            case RackVisit.SecondHalf:
                half ??= new RackHalfReport();
                string habitat = half.HabitatAvailable ? "Look for green rings in this half." :
                    half.HabitatInFirstHalf ? "Green rings are only in the first half. Look for heavy side branches here." :
                    "There are no suggestions in this rack. Look for heavy side branches.";
                return new RackGuide(RackStep.HalfCrop, "Your second half",
                    "Spread your choices across the dashed half of Rack 1. Leave a crown alone if it has room.",
                    new[] {
                        $"Mark well-spaced Crop Trees · {half.New} marked",
                        half.New == 0 ? "Mark 1–2 rivals where needed." :
                            $"Mark 1–2 rivals where needed · {half.WithOneOrTwo}/{half.New} groups",
                        "Press F until the badge says Habitat Lens. Protect a Habitat Tree in this half. " + habitat
                    },
                    new[] { half.New > 0, half.New > 0 && half.WithOneOrTwo == half.New, half.HalfHabitat },
                    false, section, "Return when ready. " + RackCoach.ReturnHow,
                    why: "Green dots are habitat suggestions. " + RackCoach.SpacingGuide);
            case RackVisit.AfterThinning:
            case RackVisit.FollowUp:
                bool follow = visit == RackVisit.FollowUp;
                var step = follow ? RackStep.FollowUp : RackStep.AfterThinning;
                string where = !stump.HasValue ? "There’s no stump recorded here. " : !reachedStump ? "Walk to the stump. " : "";
                string check = retained == null ? "Look up between the crowns for openings." :
                    checkedCrown ? "Has the Crop Tree’s crown still got room to grow?" :
                    "Look up the blue-marked trunk. Is there more space around the Crop Tree’s crown?";
                string how = "Use E to inspect and T to see earlier marks. This walk is for looking only.";
                if (follow && !inRack)
                    return Card(step, "Stage 2 · Check Rack 1", "Walk west back into Rack 1 to check the crowns.",
                        marking ? "You can only mark trees in Rack 1." : "This walk is for looking only.", null);
                if (follow && marking && !registered)
                    how = "Use E to inspect. You can mark trees in Rack 1. Marks stay in the draft.";
                if (follow && marking && registered)
                {
                    string gap = addedCrop ? "Compare the new tree’s rivals without marking them." : candidate ?
                        "You can keep one new suggestion with C and a click." : "You can leave the plan as it is.";
                    how = "Cycle to Crop Lens with F. Inspect with E. Use X and a click for rivals of earlier Crop Trees only. " + gap;
                }
                return Card(step, follow ? $"Stage 2 · Year {year} crowns" : "Check the canopy", where + check, how,
                    "Look for branches growing into the gap. If the crown has room, leave its neighbours alone.");
            case RackVisit.Gap:
                if (inRack && !tablet && !compared && close && lookY < -.35f && shade != null)
                {
                    compared = true;
                    Aim(shade.Centre, "Less light");
                }
                return Card(compared ? RackStep.Shade : RackStep.Gap,
                    compared ? "Compare the shade" : "Look down at the woodland floor",
                    (compared ? FormattableString.Invariant($"The first patch read {bright.Light.Value:0.000}. At the marker • ") :
                        "Can you see seedlings or low plants? ") + Reading(compared ? shade : bright),
                    "Follow the marker if shown. Compare the ground under a nearby crown. T opens the Field Tablet. " + RackCoach.ReturnHow,
                    "The modelled light index describes this patch. Young trees and other plants may share the space.");
            case RackVisit.Closing:
                return Card(RackStep.Closing, "Look for woodland layers",
                    "Look up at the crowns, between the trunks and down to the ground. What’s growing beneath the canopy?",
                    "Use T to revisit a familiar place. This visit is for looking only. " + RackCoach.ReturnHow,
                    "Several heights of growth can show how the woodland is changing. Some places may need more time.");
            default: return default;
        }
    }
}
