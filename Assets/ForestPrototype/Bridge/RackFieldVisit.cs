using System;
using System.Linq;
using Newtonsoft.Json.Linq;
using UnityEngine;

// A destination is only a way to orient the walker. It never completes a visit,
// creates a mark, or changes the engine's assessment of a tree or patch.
internal sealed class RackFieldVisit
{
    readonly RackVisit visit;
    readonly int year;
    readonly RackRegeneration.Cell bright, shade;
    readonly Vector2? stump;
    readonly RackCrown? retained;
    bool compared, checkedCrown, usedTablet;
    public Vector2? Destination { get; private set; }
    public string Label { get; private set; }

    public RackFieldVisit(RackVisit visit, int year, RackMapSummary map, JObject snapshot, RackRegeneration floor)
    {
        this.visit = visit;
        this.year = year;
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

    public RackGuide Guide(Vector2 here, float lookY, bool tablet, bool cropInView, bool addedCrop, bool candidate, Rect section)
    {
        usedTablet |= tablet;
        checkedCrown |= cropInView;
        bool close = Destination.HasValue && (Destination.Value - here).sqrMagnitude < 9;
        RackGuide Card(RackStep step, string title, string copy, string how, string why) =>
            new(step, title, copy, null, null, false, section, how, why: why);
        switch (visit)
        {
            case RackVisit.SecondHalf:
                return Card(usedTablet ? RackStep.HalfCrop : RackStep.Tablet, "Walk the second half",
                    "Choose where to keep a Crop Tree, protect habitat or leave a group alone. " + RackCoach.SpacingGuide,
                    "T opens the Field Tablet. Walk with WASD. F shows Crop Trees to consider. Y shows habitat suggestions. Use E to inspect, C, H or X and left-click to mark. Return when ready.",
                    "The dashed outline shows the second half. Check both halves for large openings and groups that need no work.");
            case RackVisit.AfterThinning:
                return Card(RackStep.AfterThinning, "Look up through the canopy",
                    stump.HasValue ? "Find the stump. Which crowns have more space now?" :
                    "There’s no stump recorded here. Look between the crowns for openings.",
                    "Walk with WASD. Move the mouse to look up. This visit is for looking only. " + RackCoach.ReturnHow,
                    "Looking up from below lets you judge the space between branches.");
            case RackVisit.FollowUp:
                if (!checkedCrown && (close || !stump.HasValue || usedTablet) && retained.HasValue)
                    Aim(retained.Value.Point, RackCoach.Short(RackStand.Name(1, retained.Value.Id)));
                if (checkedCrown) Aim(null, null);
                string gap = addedCrop ? "The new tree’s list is for comparison." : candidate ?
                    "In a gap you may keep one amber suggestion with C and left-click." : "No new Crop Tree is needed.";
                return Card(RackStep.FollowUp, $"Year {year} · Check the crowns",
                    (stump.HasValue && !checkedCrown ? "Look from the old stump to a blue mark. " : "") +
                    "Leave free crowns alone. Choose one or two rivals only where needed.",
                    "T shows earlier marks. Use F and E nearby. X and left-click mark rivals for earlier Crop Trees only. " + gap + " Return when ready.",
                    "Branches may have grown into the space. Click a Crop Tree to follow its rivals while you look up. A walk without changes is fine.");
            case RackVisit.Gap:
                if (!compared && close && lookY < -.35f && shade != null)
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
                    "Look up at the crowns, across the stems and down to the ground. What’s growing beneath the canopy?",
                    "Use T to revisit a familiar place. This visit is for looking only. " + RackCoach.ReturnHow,
                    "Several heights of growth can show how the woodland is changing. Some places may need more time.");
            default: return default;
        }
    }
}
