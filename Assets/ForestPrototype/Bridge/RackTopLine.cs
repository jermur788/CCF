using System;
using System.Linq;
using UnityEngine;
using UnityEngine.UIElements;

// The Field journal shares the walk's panel. Only the ink occupies the top
// row. The fade reaches below it, behind the compass and corner panels.
internal sealed class RackTopLine : VisualElement
{
    readonly Label year, rack, loading, mix, habitat, trees, wood, units, cashTitle, hoursTitle, cash, hours, message, objective;
    readonly Label[] counts = new Label[3];
    readonly VisualElement heading, sprig, metrics, money, marks;
    RackHudState last;
    bool drawn;

    static VisualElement Group(VisualElement parent, string name, bool row = true)
    {
        var group = new VisualElement { name = name, pickingMode = PickingMode.Ignore };
        if (row) group.AddToClassList("field-row");
        parent.Add(group);
        return group;
    }

    static Label Ink(VisualElement parent, string name, string text = "")
    {
        var label = new Label(text) { name = name, pickingMode = PickingMode.Ignore, enableRichText = false };
        label.AddToClassList("journal-text");
        parent.Add(label);
        return label;
    }

    public RackTopLine()
    {
        pickingMode = PickingMode.Ignore;
        AddToClassList("field-top");
        Group(this, "journal-shade").generateVisualContent += Shade;
        heading = Group(this, "journal-heading");
        sprig = Group(heading, "sprig");
        sprig.generateVisualContent += Sprig;
        var date = Group(heading, "journal-date", false);
        year = Ink(date, "journal-year");
        rack = Ink(date, "journal-rack");
        loading = Ink(this, "journal-loading", "Marks unavailable · Rack not fully loaded");
        mix = Ink(this, "journal-mix");
        metrics = Group(this, "journal-metrics");
        var kept = Group(metrics, "journal-kept");
        habitat = Ink(kept, "journal-habitat");
        trees = Ink(kept, "journal-trees");
        var logs = Group(metrics, "journal-logs");
        wood = Ink(logs, "journal-wood");
        units = Ink(logs, "journal-units");
        money = Group(this, "journal-money");
        var captions = Group(money, "journal-captions", false);
        cashTitle = Ink(captions, "cash-title", "Cash");
        hoursTitle = Ink(captions, "hours-title", "Landowner Hours");
        var values = Group(money, "journal-values", false);
        cash = Ink(values, "journal-cash");
        hours = Ink(values, "journal-hours");

        var slot = Group(this, "journal-slot", false);
        marks = Group(slot, "journal-marks");
        Ink(marks, "journal-title", "Draft marks");
        var tally = Group(marks, "journal-tally");
        string[] kinds = { "CropTree", "HabitatTree", "PendingFell" };
        for (int i = 0; i < kinds.Length; i++)
        {
            string kind = kinds[i];
            var pair = Group(tally, "journal-" + kind);
            var icon = Group(pair, kind);
            icon.AddToClassList("journal-symbol");
            icon.generateVisualContent += ctx => RackInk.Symbol(ctx.painter2D, icon.contentRect.center, kind, 8);
            counts[i] = Ink(pair, "count-" + kind);
        }
        message = Ink(slot, "journal-message");
        objective = Ink(slot, "journal-objective");
    }

    static void Show(VisualElement item, bool show) =>
        item.style.display = show ? DisplayStyle.Flex : DisplayStyle.None;

    public void Render(in RackHudState s)
    {
        if (drawn && last.Hud == s.Hud && last.Raised == s.Raised && last.Expanded == s.Expanded &&
            last.Year == s.Year && last.Occupied == s.Occupied && last.CurrentMap == s.CurrentMap &&
            last.Journal == s.Journal && last.HomeRack == s.HomeRack && last.Marking == s.Marking &&
            last.Teaching == s.Teaching && last.ReadOnlyReason == s.ReadOnlyReason &&
            last.Previewing == s.Previewing && last.Replicate == s.Replicate && last.Step == s.Step &&
            last.Guide.Ready == s.Guide.Ready && last.Goal == s.Goal && (last.PlantingChip == null) == (s.PlantingChip == null) &&
            (last.Spray == null) == (s.Spray == null) && last.HasProgress == s.HasProgress &&
            last.Progress.Crop == s.Progress.Crop && last.Progress.Habitat == s.Progress.Habitat &&
            last.Progress.Fell == s.Progress.Fell) return;
        drawn = true;
        last = s;
        bool frame = s.Hud == FootHud.FieldFrame;
        Show(this, !s.Expanded && (frame || !s.Marking && !s.Teaching || s.Previewing));
        if (s.Expanded) return;

        var map = s.CurrentMap;
        bool complete = frame && map is { Partial: false };
        // Outside Field Frame the free walk kept the rack name beside its prompts.
        // In a lesson the preview can be the only visible group.
        bool showRack = frame || !s.Teaching;
        EnableInClassList("prompt-only", !showRack);
        Show(heading, showRack);
        Show(sprig, frame);
        Show(year, frame && s.Year.HasValue);
        year.text = s.Year.HasValue ? $"Year {s.Year}" : "";
        rack.text = $"Rack {s.Occupied + 1}";
        string phrase = complete ? map.SpeciesMix : null;
        Show(mix, phrase != null);

        // The server counts net changes for the whole walk. Only the rack the
        // walk started in can contain one of those newly protected stems.
        bool known = complete && (!s.HomeRack || s.HasProgress || !s.Marking);
        Show(habitat.parent, known);
        int retained = known ? Math.Max(0, map.Counts.Habitat - (s.HomeRack ? s.Progress.Habitat : 0)) : 0;
        habitat.text = known ? retained.ToString() : "";
        trees.text = retained == 1 ? "Habitat Tree" : "Habitat Trees";
        var (value, label) = frame && s.Journal != null ? s.Journal.Deadwood(s.Occupied) : default;
        Show(metrics, known || value != null);
        Show(wood.parent, value != null);
        wood.text = value ?? "";
        units.text = label ?? "";
        wood.parent.EnableInClassList("alone", !known);

        string balance = s.Journal?.Cash, remaining = s.Journal?.Hours;
        bool budget = frame && (!string.IsNullOrEmpty(balance) || remaining != null);
        Show(money, budget);
        Show(cash, !string.IsNullOrEmpty(balance));
        Show(hours, remaining != null);
        Show(cashTitle, !string.IsNullOrEmpty(balance));
        Show(hoursTitle, remaining != null);
        cash.text = balance ?? "";
        hours.text = remaining ?? "";
        EnableInClassList("budget", budget);
        // Long four-part mixes can share the same two baselines as the budget.
        if (budget && phrase?.Length > 40)
        {
            int split = phrase.IndexOf(" · ", phrase.IndexOf(" · ", StringComparison.Ordinal) + 3, StringComparison.Ordinal);
            if (split > 0) phrase = phrase.Substring(0, split) + "\n" + phrase.Substring(split + 3);
        }
        mix.text = phrase ?? "";
        EnableInClassList("dense", budget && (phrase?.Length > 32 || value?.Length > 10 || balance?.Length > 10 || s.Year > 99));

        // A partial map leaves room for its warning alongside the reason or Q prompt.
        bool partial = showRack && s.PartialRack;
        Show(loading, partial && (!s.Marking || s.Previewing));
        string status = !s.Marking ? s.ReadOnlyReason ?? "[E]   Inspect   ·   [Tab]   Tablet" :
            partial ? loading.text : null;
        bool active = s.Spray != null || s.Progress.Crop + s.Progress.Habitat + s.Progress.Fell > 0;
        Show(marks, frame && !s.Previewing && status == null && active && s.HasProgress);
        marks.EnableInClassList("long-counts", s.Progress.Crop >= 10 || s.Progress.Habitat >= 10 || s.Progress.Fell >= 10);
        counts[0].text = $"{s.Progress.Crop} Crop";
        counts[1].text = $"{s.Progress.Habitat} Habitat";
        counts[2].text = $"{s.Progress.Fell} Fell";
        if (s.Previewing)
        {
            string tally = showRack && !partial && s.HasProgress
                ? $"{counts[0].text}  {counts[1].text}  {counts[2].text}   " : "";
            status = $"Orange outlines show proposed gaps\n{tally}[Q] Hide outlines";
        }
        Show(message, status != null);
        message.text = status ?? "";
        Show(objective, !s.Teaching && !s.Previewing);
        objective.text = s.Raised ? "Field Tablet   ·   Read only" :
            s.CanPlant && (s.PlantingChip != null || s.Goal != PlantingGoal.None) ? "Planting   ·   Draft only" :
            RackWalkHud.ObjectiveLine(s.Marking, s.Step, s.Replicate, s.Guide.Ready);
    }

    static void Shade(MeshGenerationContext ctx)
    {
        var rect = ctx.visualElement.contentRect;
        var mesh = ctx.Allocate(14, 36);
        void Row(float y, byte alpha)
        {
            var colour = new Color32(3, 18, 14, alpha);
            mesh.SetNextVertex(new Vertex { position = new Vector3(0, y, Vertex.nearZ), tint = colour });
            mesh.SetNextVertex(new Vertex { position = new Vector3(rect.width, y, Vertex.nearZ), tint = colour });
        }
        // The player blends in linear light. Keep the sky behind the gold
        // text dark enough even at the bottom of the free-walk prompt.
        Row(0, 225);
        Row(45, 217);
        Row(78, 209);
        Row(102, 166);
        Row(137, 79);
        Row(167, 19);
        Row(rect.height, 0);
        for (ushort i = 0; i < 12; i += 2)
        {
            mesh.SetNextIndex(i);
            mesh.SetNextIndex((ushort)(i + 1));
            mesh.SetNextIndex((ushort)(i + 2));
            mesh.SetNextIndex((ushort)(i + 2));
            mesh.SetNextIndex((ushort)(i + 1));
            mesh.SetNextIndex((ushort)(i + 3));
        }
    }

    static void Sprig(MeshGenerationContext ctx)
    {
        var pen = ctx.painter2D;
        pen.lineCap = LineCap.Round;
        void Twig(float x, float y, float endX, float endY, float weight = 1.25f) =>
            RackInk.Stroke(pen, new Color32(219, 244, 190, 255), weight, new Vector2(x, y), new Vector2(endX, endY));
        Twig(3, 35, 36, 3, 1.65f);
        Twig(13, 25, 16, 11);
        Twig(20, 19, 34, 15);
        for (int i = 0; i < 4; i++)
        {
            float x = 10 + i * 6;
            Twig(x, 28 - i * 6, x + 1, 21 - i * 6);
            Twig(x + 2, 26 - i * 6, x + 10, 24 - i * 6);
        }
        Twig(14, 20, 10, 16);
        Twig(15, 16, 20, 11);
        Twig(25, 18, 31, 20);
        Twig(30, 16, 35, 12);
    }
}
