using UnityEngine.UIElements;

// The current instruction shares the rack band. The full wording and checks
// live in the O detail, including on visits with no checklist.
internal sealed class RackObjectiveList : VisualElement
{
    internal const int Capacity = 5;
    readonly Label title, key, action, feedback;
    readonly VisualElement tasks;
    readonly Label[] rows = new Label[Capacity];
    string[] lastChecks;

    public RackObjectiveList()
    {
        AddToClassList("objective-strip");
        var heading = new VisualElement();
        heading.AddToClassList("objective-heading");
        Add(heading);
        title = Line(heading, "objective-name");
        key = Line(heading, "objective-key");
        var instruction = new VisualElement();
        instruction.AddToClassList("objective-action");
        Add(instruction);
        action = Line(instruction, "objective-instruction-line");
        feedback = Line(instruction, "objective-message");
        tasks = new VisualElement();
        tasks.AddToClassList("objective-progress-line");
        Add(tasks);
        for (int i = 0; i < rows.Length; i++) rows[i] = Line(tasks, "objective-count");
    }

    static Label Line(VisualElement parent, string style)
    {
        var label = new Label { enableRichText = false };
        label.AddToClassList(style);
        parent.Add(label);
        return label;
    }

    static void Show(VisualElement element, bool visible)
    {
        var display = visible ? DisplayStyle.Flex : DisplayStyle.None;
        if (element.style.display.value != display) element.style.display = display;
    }

    public void Render(in RackHudState s)
    {
        Show(this, s.Teaching && !s.Expanded);
        if (!s.Teaching || s.Expanded) return;
        var guide = s.Guide;
        title.text = guide.Title;
        bool revisit = s.Step is RackStep.AfterThinning or RackStep.FollowUp or RackStep.Gap or RackStep.Shade or RackStep.Closing;
        key.text = !revisit ? (s.ShortObjectives ? "O   Objectives" : "O   Close objectives") :
            s.Raised ? (s.ShortObjectives ? "O   Objectives   ·   Esc   Lower tablet" : "O   Close   ·   Esc   Lower tablet") :
            s.ShortObjectives ? "O   Objectives   ·   Esc   Return to Stand Map" : "O   Close   ·   Esc   Return to Stand Map";
        string message = RackWalkHud.Feedback(s);
        Show(feedback, message != null);
        feedback.text = message ?? "";
        action.text = revisit ? guide.Copy :
            s.Previewing ? "Orange outlines show proposed gaps   ·   Q   Hide outlines" :
            s.Raised && !s.Replicate && s.Marking ? "Press Esc to lower the tablet before marking." :
            guide.How ?? guide.Copy;
        Show(tasks, guide.Checks != null);
        if (guide.Checks == null) return;
        for (int i = 0; i < rows.Length; i++)
        {
            bool present = i < guide.Checks.Length;
            Show(rows[i], present);
            if (!present) continue;
            if (lastChecks != guide.Checks)
            {
                var check = guide.ShortCheck(i);
                rows[i].text = check.Count == null ? check.Label : check.Label + " " + check.Count;
            }
            rows[i].EnableInClassList("objective-done", guide.Done[i]);
        }
        lastChecks = guide.Checks;
    }
}
