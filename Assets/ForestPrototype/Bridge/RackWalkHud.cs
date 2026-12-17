using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UIElements;

// Screen elements of the live rack walk: the aiming dot, the two-line bar at the
// bottom, the inspection card at the top left and a short notice above the bar.
// Its look is in Resources/WalkOverlays.uss.
internal sealed class RackWalkHud
{
    readonly VisualElement layer, bar, heading, actions, card, stats;
    readonly Label title, label, badge, notice, cardTitle, notes;
    string shownBar, shownCard;

    public RackWalkHud(VisualElement root, bool aiming)
    {
        root.styleSheets.Add(Resources.Load<StyleSheet>("WalkOverlays"));
        layer = UiKit.Box("rack-hud");
        root.Add(layer);
        if (aiming) layer.Add(UiKit.Box("reticle"));

        card = UiKit.Box("panel", "rack-card");
        layer.Add(card);
        cardTitle = UiKit.Add(card, "", "heading");
        notes = UiKit.Add(card, "", "subtitle");
        stats = UiKit.Box("row", "rack-stats");
        card.Add(stats);

        var foot = UiKit.Box("rack-foot");
        layer.Add(foot);
        notice = UiKit.Add(foot, "", "rack-notice");
        bar = UiKit.Box("rack-bar");
        foot.Add(bar);
        heading = UiKit.Box("rack-line");
        bar.Add(heading);
        title = UiKit.Add(heading, "", "rack-title");
        label = UiKit.Add(heading, "", "rack-label");
        badge = UiKit.Add(heading, "", "rack-badge");
        actions = UiKit.Box("rack-line", "rack-actions");
        bar.Add(actions);

        foreach (var element in layer.Query<VisualElement>().ToList()) element.pickingMode = PickingMode.Ignore;
        layer.Query<Label>().ForEach(text => text.enableRichText = false);
        Card(null, null, null);
        Notice(null);
    }

    public void Show(bool visible) => layer.style.display = visible ? DisplayStyle.Flex : DisplayStyle.None;

    // kind is the mark behind the badge. A staged change has an open badge until
    // Management records it, then a filled one.
    public void Bar(string name, string detail, string mark, string kind, bool staged, List<(string key, string verb)> keys)
    {
        string state = string.Join("\n", name, detail, mark, kind, staged, string.Join("\n", keys));
        if (state == shownBar) return;
        shownBar = state;
        title.text = name;
        label.text = detail;
        badge.style.display = mark == null ? DisplayStyle.None : DisplayStyle.Flex;
        badge.text = staged ? mark + " · Staged" : mark;
        badge.ClearClassList();
        badge.AddToClassList("rack-badge");
        badge.EnableInClassList("rack-badge-staged", staged);
        badge.EnableInClassList("rack-badge-crop", kind == "CropTree");
        badge.EnableInClassList("rack-badge-habitat", kind == "HabitatTree");
        badge.EnableInClassList("rack-badge-fell", kind == "PendingFell");
        badge.EnableInClassList("rack-badge-approved", kind == "ApprovedFell");
        actions.Clear();
        foreach (var (key, verb) in keys)
        {
            var action = UiKit.Box("rack-action");
            action.Add(UiKit.Text(key, "rack-key"));
            action.Add(UiKit.Text(verb, "rack-verb"));
            foreach (var part in action.Children()) part.pickingMode = PickingMode.Ignore;
            action.pickingMode = PickingMode.Ignore;
            actions.Add(action);
        }
    }

    public void Notice(string text)
    {
        notice.text = text ?? "";
        notice.style.display = text == null ? DisplayStyle.None : DisplayStyle.Flex;
    }

    public void Card(string name, string note, (string name, string value)[] values)
    {
        string state = name == null ? "" : string.Join("\n", name, note, string.Join("\n", values));
        if (state == shownCard) return;
        shownCard = state;
        card.style.display = name == null ? DisplayStyle.None : DisplayStyle.Flex;
        if (name == null) return;
        cardTitle.text = name;
        notes.text = note;
        notes.style.display = note == "" ? DisplayStyle.None : DisplayStyle.Flex;
        stats.Clear();
        foreach (var (stat, value) in values) UiKit.Stat(stats, stat, value);
    }
}
