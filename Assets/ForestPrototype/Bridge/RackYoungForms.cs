using System;
using System.Collections.Generic;
using UnityEngine;
using Object = UnityEngine.Object;

// Display only. Young Sitka, oak and beech take their own sapling and pole-stage
// models instead of a mature tree shrunk to their height. Pine, birch and alder
// have a sapling but no pole-stage model. Picked once from the
// walk snapshot's species and height. Nothing here reads or changes growth.
internal static class RackYoungForms
{
    // Gameplay calibration for which model reads best at a height, not a
    // silvicultural definition of either stage. The sapling models stand 2 m and
    // the pole models 8 m, so no model is stretched past twice its own size.
    internal const float PoleFromM = 4, MatureFromM = 12;

    static readonly Dictionary<string, WoodlandSpruce> prefabs = new();

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    static void ClearCache() => prefabs.Clear();

    // The model for a stem, or null where it keeps the display it had. A fault
    // that the engine reports on a Sitka always outranks its age: those trees
    // keep the model that shows the fault, however short they are. A Habitat oak, beech or pine likewise
    // takes its Habitat model at every height. The engine lets any living tree be marked, and none is under 3 m.
    internal static string Pick(string species, float heightM, string sitkaVisualForm, bool habitatTree = false)
    {
        if (heightM >= MatureFromM || habitatTree && species is "sessile-oak" or "beech" or "scots-pine") return null;
        if (species is "scots-pine" or "downy-birch" or "common-alder")
            return heightM < PoleFromM ? Sapling(species).Value.model : null;
        string tree = species switch { "sitka-spruce" => "Sitka", "sessile-oak" => "Oak", "beech" => "Beech", _ => null };
        if (tree == null) return null;
        if (tree == "Sitka")
            switch (sitkaVisualForm)
            {
                case null or "CropInterior" or "CropInteriorB" or "CropReleased": break;
                case "Wolf" or "Forked" or "ForkedB" or "BrokenTop" or "Habitat": return null;
                default: throw new FormatException();
            }
        return tree + (heightM < PoleFromM ? "Sapling" : "Pole");
    }

    // How a young tree of an engine species is drawn on the forest floor, or null for a species this
    // build does not know. Every species has its own sapling model now, so none is a stand-in.
    internal static (RackUndergrowthSites.Kind kind, string model, bool standIn, float light, float warmth)? Sapling(string species) => species switch
    {
        "sitka-spruce" => (RackUndergrowthSites.Kind.SitkaSapling, "SitkaSapling", false, 1, 0),
        "sessile-oak" => (RackUndergrowthSites.Kind.OakSapling, "OakSapling", false, 1, 0),
        "beech" => (RackUndergrowthSites.Kind.BeechSapling, "BeechSapling", false, 1, 0),
        "scots-pine" => (RackUndergrowthSites.Kind.PineSapling, "PineSapling", false, 1, 0),
        "downy-birch" => (RackUndergrowthSites.Kind.BirchSapling, "BirchSapling", false, 1, 0),
        "common-alder" => (RackUndergrowthSites.Kind.AlderSapling, "AlderSapling", false, 1, 0),
        _ => null
    };

    // Each model reaches 16 mm into the ground at its own size. The saplings
    // are imported three times larger, so their reach is too.
    internal static float Burial(WoodlandSpruce tree, string form, float heightM) =>
        RackRelief.BurialM * heightM / tree.sourceHeight * (form.EndsWith("Sapling", StringComparison.Ordinal) ? 3 : 1);

    static readonly int TreeData = Shader.PropertyToID("_TreeData");

    // A stand-in's own tone on one renderer. The stem fit and bark stay as the material has them.
    internal static void Tone(Renderer part, float light, float warmth)
    {
        var block = new MaterialPropertyBlock();
        block.SetVector(TreeData, new Vector4(1, light, 0, warmth));
        part.SetPropertyBlock(block);
    }

    internal static WoodlandSpruce Prefab(string form)
    {
        if (!prefabs.TryGetValue(form, out WoodlandSpruce prefab))
        {
            prefab = Resources.Load<GameObject>("YoungTrees/" + form).GetComponent<WoodlandSpruce>();
            prefabs.Add(form, prefab);
        }
        return prefab;
    }

    public static WoodlandSpruce Create(string id, string form, Transform parent)
    {
        var instance = Object.Instantiate(Prefab(form), parent, false);
        // The same per-tree yaw as the mature forms, so a tree keeps its facing as it grows.
        float turn = ((WoodlandSpruce.Variation(id) >> 8) & 255) / 255f;
        instance.transform.localRotation = Quaternion.Euler(0, turn * 360f, 0);
        return instance;
    }
}
