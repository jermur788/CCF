using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.Saves;
using static SitkaP1.Phase1Save.Tests.ScenarioTwoHillsideSaveTests;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// The other half of the mixed-save checks: no save the engine itself writes for the hillside Scenario 2 is ever refused.
/// Every save here is loaded and saved again, and must come back the same.
/// </summary>
internal static class ScenarioTwoHillsideIntactSaveTests
{
    internal static readonly string[] AllSpecies =
        { Phase2Species.OakId, Phase2Species.BeechId, ScotsPineLive.SpeciesId, BirchAlderLive.BirchSpeciesId, BirchAlderLive.AlderSpeciesId };

    internal static MultiAreaContinuation Launch(StormModelVersion storm, bool jays = true, bool money = true, bool deadwood = true,
        bool nearbyOak = false) =>
        ForestMakerGenerator.CreateSession(
            WorkingMixedForestHillsidePreset.Recipe with
            {
                JayWindstorms = jays || storm != StormModelVersion.StormFree
                    ? WorkingMixedForestPreset.JayOptions with { JayAcornDispersal = jays, NearbyOakWoodland = nearbyOak, StormModel = storm }
                    : null,
            },
            money ? MultiAreaModelSelection.Phase2WithEconomy : MultiAreaModelSelection.Phase2,
            deadwoodModel: deadwood ? DeadwoodModelVersion.SnagDecayV1 : DeadwoodModelVersion.Disabled).Session;

    private static void Intact(MultiAreaContinuation c, string what)
    {
        try
        {
            var bytes = Save(c);
            var loaded = Load(bytes);
            Same(Text(bytes, c), Text(Save(loaded), loaded), what);
        }
        catch (P1Refusal refusal) { throw new Exception("a real save was refused, " + what + ": " + refusal.Message); }
    }

    // Loading has always turned an approved plan back into waiting orders, so only the orders are compared.
    private static void IntactApproved(MultiAreaContinuation c, string what)
    {
        T.True(c.ReadView().Approved is not null, "an approved plan");
        MultiAreaContinuation loaded;
        try { loaded = Load(Save(c)); }
        catch (P1Refusal refusal) { throw new Exception("a real save was refused, " + what + ": " + refusal.Message); }
        T.Eq(c.ReadView().Approved!.Orders.Count, loaded.ReadView().Pending.Count, what);
        Intact(loaded, what + ", loaded");
    }

    // One young tree of every species on every rack, wherever there is room, with a shelter on every second one.
    internal static void Plant(MultiAreaContinuation c, IEnumerable<string> species)
    {
        int planted = 0;
        foreach (string rack in c.ReadView().Areas.Select(area => area.AreaId))
            foreach (string id in species)
            {
                var fence = Fence(c);
                for (int i = 0; i < 59 * 79; i++)
                {
                    // A step that shares no factor with the count visits every point once, spread over the whole woodland.
                    int at = i * 1009 % (59 * 79);
                    float x = at % 59 + 0.6f, z = at / 59 + 0.6f;
                    try { c.AddPlant(fence, rack, id, x, z); }
                    catch (P1Refusal) { continue; }
                    if (planted++ % 2 == 0) c.AddShelter(Fence(c), rack, x, z);
                    break;
                }
            }
        T.True(planted > 0, "some trees were planted");
    }

    internal static void ClearSpots(MultiAreaContinuation c)
    {
        foreach (var rack in c.ReadView().Areas)
        {
            var tree = rack.Trees.First(t => t.IsLiving);
            c.AddSpotClear(Fence(c), rack.AreaId, tree.XM, tree.ZM);
        }
    }

    // Four ten-year cycles of thinning and planting, saved in every state of the plan and at the end of every year.
    private static void FortyYears(MultiAreaContinuation c, bool work)
    {
        Intact(c, "year 0, new");
        for (int cycle = 0; cycle < 4; cycle++)
        {
            // Play goes on from a reloaded save.
            if (cycle > 0) c = Load(Save(c));
            string at = "year " + cycle * 10 + ", ";
            if (work)
            {
                Stage(c);
                Plant(c, AllSpecies);
                ClearSpots(c);
                Intact(c, at + "waiting orders");
                c.Approve(Fence(c));
                IntactApproved(c, at + "approved plan");
                var plan = c.ReadView().Approved!;
                c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
                Intact(c, at + "finished plan");
            }
            for (int year = 1; year <= 10; year++)
            {
                Years(c, 1);
                Intact(c, "year " + (cycle * 10 + year));
            }
        }
    }

    internal static void Register()
    {
        foreach (var storm in new[] { StormModelVersion.StormFree, StormModelVersion.WindthrowV1 })
        {
            T.Add("S2-HILL-I1: forty years of thinning, planting, shelters and spot clearing, saved every year, " + storm, () =>
                FortyYears(Launch(storm), work: true));
            T.Add("S2-HILL-I2: forty years without jays, saved every year, " + storm, () => FortyYears(Launch(storm, jays: false), work: true));
        }
        T.Add("S2-HILL-I3: forty years left alone, with jays bringing acorns from nearby oak woodland, saved every year", () =>
            FortyYears(Launch(StormModelVersion.StormFree, nearbyOak: true), work: false));
        T.Add("S2-HILL-I4: forty years with storms but no money, saved every year", () =>
            FortyYears(Launch(StormModelVersion.WindthrowV1, money: false), work: true));
        T.Add("S2-HILL-I5: forty years with every option off, saved every year", () =>
            FortyYears(Launch(StormModelVersion.StormFree, jays: false, money: false, deadwood: false), work: true));

        T.Add("S2-HILL-I6: felling the last stems of a species, a player's racks, and stems kept or left in the wood", () =>
        {
            foreach (string species in new[] { ScotsPineLive.SpeciesId, Phase2Species.OakId, Phase2Species.BeechId })
            {
                var c = Launch(StormModelVersion.WindthrowV1);
                int n = 0;
                foreach (var (rack, tree) in c.ReadView().Areas.SelectMany(a => a.Trees.Select(t => (a.AreaId, t))).ToArray())
                {
                    if (!tree.IsLiving || c.ReadPhase2View()!.TreeSpecies.GetValueOrDefault(tree.TreeId) != species) continue;
                    c.AddPending(Fence(c), rack, tree.TreeId, "Thinning");
                    if (n++ % 3 is var pick and > 0)
                        c.SetFellingDisposition(Fence(c), rack, tree.TreeId, pick == 1 ? FellingDisposition.KeepForUse : FellingDisposition.LeaveAsDeadwood);
                }
                T.True(n > 0, "stems of " + species);
                Intact(c, "every " + species + " in the plan");
                Execute(c);
                Intact(c, "every " + species + " felled");
                foreach (int rack in new[] { 6, 54 })
                {
                    c.QueueExtractionRack(Fence(c), rack);
                    Intact(c, "waiting rack " + rack);
                    Execute(c);
                    Intact(c, "cut rack " + rack);
                }
                for (int year = 1; year <= 12; year++)
                {
                    Years(c, 1);
                    Intact(c, "no " + species + ", year " + year);
                }
            }
        });

        T.Add("S2-HILL-I7: storm-felled stems sold, kept and left after the storm of year 33", () =>
        {
            var c = Launch(StormModelVersion.WindthrowV1);
            Years(c, 33);
            Intact(c, "after the storm");
            var fallen = FallenByStorm(c);
            T.True(fallen.Length >= 2, "storm-felled stems: " + fallen.Length);
            c.SetSalvage(Fence(c), fallen[0], SalvageChoice.SellAndExtract);
            c.SetSalvage(Fence(c), fallen[1], SalvageChoice.KeepForUse);
            Intact(c, "salvage waiting");
            c.Approve(Fence(c));
            IntactApproved(c, "salvage approved");
            var plan = c.ReadView().Approved!;
            c.Execute(Fence(c), plan.PlanId, plan.ExecutionKey);
            Intact(c, "salvage done");
            for (int year = 34; year <= 40; year++)
            {
                Years(c, 1);
                Intact(c, "year " + year);
            }
        });

        T.Add("S2-HILL-I8: plans with one kind of job each, and marked trees", () =>
        {
            var c = Launch(StormModelVersion.WindthrowV1);
            var rack = c.ReadView().Areas[0];
            var trees = rack.Trees.Where(t => t.IsLiving).OrderByDescending(t => t.HeightM).ToArray();
            c.MarkHabitat(Fence(c), rack.AreaId, trees[0].TreeId);
            c.MarkCrop(Fence(c), rack.AreaId, trees[1].TreeId);
            Intact(c, "marked trees");
            foreach (var (job, order) in new (string, Action)[]
                     {
                         ("pruning", () => c.AddScheduledPrune(Fence(c), rack.AreaId, trees[1].TreeId)),
                         ("clearing undergrowth", () => c.AddClearUndergrowth(Fence(c), rack.AreaId, 1, 1)),
                         ("spot clearing", () => ClearSpots(c)),
                         ("planting", () => Plant(c, new[] { Phase2Species.BeechId })),
                         ("felling", () => c.AddPending(Fence(c), rack.AreaId, trees[2].TreeId, "Thinning")),
                     })
            {
                order();
                Intact(c, job + " waiting");
                Execute(c);
                Intact(c, job + " done");
                Years(c, 1);
                Intact(c, "the year after " + job);
            }
        });
    }

    internal static string[] FallenByStorm(MultiAreaContinuation c) =>
        c.ReadView().Areas.SelectMany(area => area.Trees).Where(tree => tree.Death?.Cause == StormAdapter.WindthrowCause)
            .Select(tree => StormAdapter.DeadwoodIdFor(tree.TreeId, tree.Death!.EcologicalYear)).ToArray();
}
