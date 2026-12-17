using UnityEngine;

// The existing ridges determine the span, including older worlds without a
// cutting. Bank meshes have no colliders, stand IDs or simulated populations.
internal sealed class WoodlandBanks
{
    readonly Transform root;
    readonly GameObject[] spans = { Load("BankA"), Load("BankB"), Load("BankGap") };
    readonly GameObject[] thorns = { Load("HawthornA"), Load("HawthornC") };
    readonly GameObject end = Load("BankEnd");

    static GameObject Load(string name) => Resources.Load<GameObject>("Woodland/" + name);

    public WoodlandBanks(Transform parent)
    {
        root = new GameObject("Stone banks and hawthorn").transform;
        root.SetParent(parent, false);
    }

    public void Remove()
    {
        root.gameObject.SetActive(false);
        Object.Destroy(root.gameObject);
    }

    public bool Dress(Transform wall)
    {
        bool alongX, capAtStart = false, capAtEnd = false;
        switch (wall.name)
        {
            case "South Ridge":
                capAtEnd = wall.position.x < -.1f;
                alongX = true;
                break;
            case "South Ridge (east of gate)":
                capAtStart = alongX = true;
                break;
            case "Approach Wall End":
            case "North Ridge":
                alongX = true;
                break;
            case "East Ridge":
            case "West Ridge":
            case "Approach Wall East":
            case "Approach Wall West":
                alongX = false;
                break;
            default: return false;
        }

        Vector3 centre = new Vector3(wall.position.x, 0, wall.position.z);
        if (wall.name == "Approach Wall End") centre.z += .45f;
        float length = Vector3.Dot(alongX ? Vector3.right : Vector3.forward, wall.lossyScale);
        Span(centre, alongX, length, capAtStart, capAtEnd);
        return true;
    }

    // A closed ring around a stand without a gateway. The two metres of
    // corner overlap match StandWorldBoundary.
    public void Enclose(Vector3 centre, float width, float depth)
    {
        foreach (int side in new[] { -1, 1 })
        {
            Span(centre + Vector3.forward * (side * depth * .5f), true, width + 2);
            Span(centre + Vector3.right * (side * width * .5f), false, depth);
        }
    }

    void Span(Vector3 centre, bool alongX, float length, bool capAtStart = false, bool capAtEnd = false)
    {
        Vector3 axis = alongX ? Vector3.right : Vector3.forward;
        float bearing = alongX ? 0 : -90;
        Vector3 start = centre - axis * (length * .5f);
        // Keep the 0.95 m joint profile continuous at each meeting point.
        const float cap = 2.5f;
        if (capAtStart)
        {
            start += cap * axis;
            length -= cap;
            Object.Instantiate(end, start, Quaternion.Euler(0, 180, 0), root);
        }
        if (capAtEnd)
        {
            length -= cap;
            Object.Instantiate(end, start + axis * length, Quaternion.identity, root);
        }

        int count = Mathf.Max(1, Mathf.RoundToInt(length / 6));
        float step = length / count;
        var random = new System.Random(Mathf.RoundToInt(centre.x * 463 + centre.z * 101));
        int gap = random.Next(3, 6);
        for (int i = 0; i < count; i++)
        {
            int variant = i == gap ? 2 : random.Next(2);
            if (i == gap) gap += random.Next(3, 6);
            Vector3 position = start + (i + .5f) * step * axis;
            Quaternion orientation = Quaternion.Euler(0, bearing + 180 * random.Next(2), 0);
            var piece = Object.Instantiate(spans[variant], position, orientation, root);
            piece.transform.localScale = new Vector3(step / 6, 1, 1);

            bool gateway = capAtStart && i == 0 || capAtEnd && i == count - 1;
            if (!gateway && (variant == 2 || count < 4 || random.Next(4) != 0)) continue;
            // Taller spring thorns grow out of the bank's central corridor.
            Vector3 foot = position + axis * (float)(random.NextDouble() * 2 - 1);
            var thorn = Object.Instantiate(thorns[random.Next(2)], foot + Vector3.up * .74f,
                Quaternion.Euler(0, random.Next(360), 0), root);
            thorn.transform.localScale = Vector3.one * (.82f + (float)random.NextDouble() * .28f);
        }
    }
}
