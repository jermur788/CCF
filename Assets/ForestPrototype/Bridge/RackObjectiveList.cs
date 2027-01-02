using UnityEngine;
using UnityEngine.UIElements;

// A read-only view of the card checks. Even the tick and strike ignore the pointer.
internal sealed class RackObjectiveList : VisualElement
{
    internal const int Capacity = 5;
    readonly Row[] rows = new Row[Capacity];
    readonly Label feedback, leave;
    float fontSize;

    public RackObjectiveList()
    {
        pickingMode = PickingMode.Ignore;
        AddToClassList("walk-objectives");
        for (int i = 0; i < rows.Length; i++) Add(rows[i] = new Row());
        feedback = Message();
        leave = Message();
        leave.text = "Esc   Return to Stand Map";
        Show(this, false);
    }

    Label Message()
    {
        var label = new Label { pickingMode = PickingMode.Ignore, enableRichText = false };
        label.AddToClassList("objective-message");
        var line = new VisualElement { pickingMode = PickingMode.Ignore };
        line.generateVisualContent += ctx => Shade(ctx.painter2D, line.contentRect);
        line.Add(label);
        Add(line);
        return label;
    }

    static void Show(VisualElement element, bool visible)
    {
        var display = visible ? DisplayStyle.Flex : DisplayStyle.None;
        if (element.style.display.value != display) element.style.display = display;
    }

    public void Render(in RackHudState s)
    {
        bool planting = s.Goal != PlantingGoal.None && !s.Raised && s.Hud != FootHud.Hidden && !s.Previewing;
        bool tasks = planting || s.ShortObjectives && !s.Expanded;
        Show(this, tasks);
        if (!tasks) return;

        bool done = s.PlantingDone;
        bool oak = s.TargetSpeciesId == "sessile-oak";
        string species = RackStand.Species(s.TargetSpeciesId);
        string message = s.Goal switch {
            PlantingGoal.OtherRack => oak ? "Open the waymark’s rack on the Stand Map to plant a Sessile oak." :
                "Open the waymark’s rack from the Stand Map to plant there.",
            PlantingGoal.Planned => $"A {species} is already in the Work Plan.",
            PlantingGoal.Planted => $"A {species} is growing at the waymark.",
            PlantingGoal.Complete => $"{species} added to the draft Work Plan.",
            PlantingGoal.Elsewhere => oak ? "Sessile oak added elsewhere. Plant within 1 m of the waymark." :
                "Draft added elsewhere. Plant within 1 m of the waymark.",
            PlantingGoal.Waiting => oak ? "Walk to the waymark. Sessile oak needs a bright gap." :
                "Walk to the waymark. Oak needs more light and comes later.",
            _ => RackWalkHud.Feedback(s)
        };
        float scale = panel?.scaledPixelsPerPoint ?? 1;
        float size = Mathf.Clamp(9 + Screen.height / 120f, 14, 18) / scale;
        if (fontSize != size)
        {
            fontSize = size;
            style.fontSize = size;
        }
        for (int i = 0; i < rows.Length; i++)
        {
            bool present = planting ? i == 0 && s.Goal != PlantingGoal.OtherRack : i < s.Guide.Checks.Length;
            Show(rows[i], present);
            if (present && planting) rows[i].Set(new RackCheck($"Plant a {species} at the waymark"), done);
            else if (present) rows[i].Set(s.Guide.ShortCheck(i), s.Guide.Done[i]);
        }
        Show(feedback.parent, message != null);
        if (message != null && feedback.text != message) feedback.text = message;
        leave.text = planting ? done ? "[Esc] → " + RackCoach.ReturnLabel :
            s.PlantingChip == null ? "[P] Take out the spade" : "Click to add to the draft Work Plan" : "Esc   Return to Stand Map";
        Show(leave.parent, planting ? s.Goal != PlantingGoal.OtherRack : !s.Raised && s.Hud == FootHud.Hidden && !s.Previewing && !s.Replicate && !s.ReturnLocked);
    }

    // Concentric translucent strokes feather into the scene. The width follows
    // this line's contents, leaving the space after shorter tasks clear.
    static void Shade(Painter2D pen, Rect area)
    {
        if (area.width <= 0 || area.height <= 0) return;
        pen.lineCap = LineCap.Round;
        // The player blends in linear light. Keep the centre dark enough even over sun glare.
        for (int i = -3; i <= 5; i++)
        {
            byte alpha = i == 5 ? (byte)12 : i == 4 ? (byte)32 : (byte)76;
            pen.strokeColor = new Color32(15, 26, 21, alpha);
            pen.lineWidth = area.height + i * 2;
            pen.BeginPath();
            pen.MoveTo(new Vector2(1, area.center.y));
            pen.LineTo(new Vector2(area.width - 1, area.center.y));
            pen.Stroke();
        }
    }

    sealed class Row : VisualElement
    {
        readonly Label words, count;
        readonly VisualElement box;
        bool done;
        string lastCount;

        public Row()
        {
            pickingMode = PickingMode.Ignore;
            AddToClassList("field-row");
            AddToClassList("objective-row");
            generateVisualContent += ctx => Shade(ctx.painter2D, contentRect);
            box = new VisualElement { pickingMode = PickingMode.Ignore };
            box.AddToClassList("objective-box");
            box.generateVisualContent += Tick;
            Add(box);
            // Keep the label a leaf so UI Toolkit measures the text, not the strike.
            var task = new VisualElement { pickingMode = PickingMode.Ignore };
            Add(task);
            words = new Label { pickingMode = PickingMode.Ignore, enableRichText = false };
            task.Add(words);
            var strike = new VisualElement { pickingMode = PickingMode.Ignore };
            strike.AddToClassList("objective-strike");
            task.Add(strike);
            count = new Label { pickingMode = PickingMode.Ignore, enableRichText = false };
            count.AddToClassList("objective-count");
            Add(count);
        }

        public void Set(RackCheck check, bool complete)
        {
            if (words.text != check.Label) words.text = check.Label;
            if (lastCount != check.Count)
            {
                lastCount = check.Count;
                count.text = lastCount == null ? "" : " · " + lastCount;
            }
            if (done == complete) return;
            done = complete;
            EnableInClassList("objective-done", done);
            box.MarkDirtyRepaint();
        }

        void Tick(MeshGenerationContext ctx)
        {
            if (!done) return;
            var size = box.contentRect.size;
            RackInk.Stroke(ctx.painter2D, new Color32(235, 241, 231, 255), 2,
                new(0, size.y * .48f), new(size.x * .38f, size.y * .86f), new(size.x, size.y * .12f));
        }
    }
}
