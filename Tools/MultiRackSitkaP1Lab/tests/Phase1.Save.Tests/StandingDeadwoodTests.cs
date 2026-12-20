using System.Globalization;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;
using SitkaP1.Core.NaturalProcesses.Deadwood;
using SitkaP1.Core.NaturalProcesses.Senescence;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;

namespace SitkaP1.Phase1Save.Tests;

/// <summary>
/// Standing deadwood &amp; gradual decay Part 2 (SPEC-multi-2d-standing-snags-decay-v1): the live annual wiring of the Part 1
/// engine, the Save v3 <c>standingDeadwood</c> block, the Habitat read-out, the Disabled default and the Version 2 boundary.
/// </summary>
internal static class StandingDeadwoodTests
{
    private const string FixedUtc = "2026-11-29T00:00:00Z";

    private static readonly FieldInfo RootField =
        typeof(MultiAreaContinuation).GetField("root", BindingFlags.Instance | BindingFlags.NonPublic)!;

    internal static MultiAreaRoot Root(MultiAreaContinuation c) => (MultiAreaRoot)RootField.GetValue(c)!;

    internal static MultiAreaFence FenceOf(MultiAreaContinuation c)
    {
        var v = c.ReadView();
        return new(v.SessionId, v.Source, v.PlanStateRevision);
    }

    internal static void Advance(MultiAreaContinuation c) => c.Advance(FenceOf(c), consentToCancelWork: true);

    /// <summary>A 40 x 40 m two-lane mature stand with storms on: a year-1 storm leaves fallen stems, later years add snags.</summary>
    internal static ForestMakerRecipe StormRecipe(int seed = 311) =>
        ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId) with
        {
            PresetId = null, Seed = seed, WidthM = 40, LengthM = 40, LaneCount = 2, StartAgeYears = 50, StemsPerHa = 900,
            JayWindstorms = new JayWindstormsOptions(false, false, OuterEdge.West, StormModelVersion.WindthrowV1),
        };

    /// <summary>A dense 30-year stand: overcrowding kills many stems every year, so snags stand and fall from year 2.</summary>
    internal static ForestMakerRecipe DenseRecipe(int seed = 172) =>
        ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId) with
        {
            PresetId = null, Seed = seed, WidthM = 40, LengthM = 40, LaneCount = 2, StartAgeYears = 30, StemsPerHa = 2500,
        };

    /// <summary>The same Forest Maker session ForestMakerGenerator.CreateSession builds, with the deadwood model chosen explicitly.</summary>
    internal static MultiAreaContinuation Enabled(ForestMakerRecipe recipe, bool economy = false,
        DeadwoodModelVersion model = DeadwoodModelVersion.SnagDecayV1)
    {
        var generated = ForestMakerGenerator.Generate(recipe);
        var selection = economy ? MultiAreaModelSelection.Phase2WithEconomy : MultiAreaModelSelection.Phase2;
        return new MultiAreaContinuation(generated.Experiment, selection, null, null, generated.Options, null,
            genesisRecipe: generated.Recipe, scotsPine: generated.ScotsPineGenesis(), birchAlder: generated.BirchAlderGenesis(),
            siteMoisture: generated.ResolveSiteMoisture(null), deadwoodModel: model);
    }

    /// <summary>Fells one living tree of an area through an approved Work Plan with the Leave as deadwood disposition.</summary>
    internal static string FellAndLeave(MultiAreaContinuation c, string areaId)
    {
        var tree = c.ReadView().Areas.Single(a => a.AreaId == areaId).Trees.First(t => t.IsLiving);
        c.AddPending(FenceOf(c), areaId, tree.TreeId, "Leave on site as deadwood");
        c.SetFellingDisposition(FenceOf(c), areaId, tree.TreeId, FellingDisposition.LeaveAsDeadwood);
        var plan = c.Approve(FenceOf(c)).View.Approved!;
        var exec = c.Execute(FenceOf(c), plan.PlanId, plan.ExecutionKey);
        T.True(exec.RefusalCode is null, "Leave as deadwood felling executed: " + exec.RefusalCode);
        return tree.TreeId;
    }

    private static ulong Bits(double value) => BitConverter.DoubleToUInt64Bits(value);
    private static string Hex64(double value) => Bits(value).ToString("x16", CultureInfo.InvariantCulture);

    private static double SumRemaining(IEnumerable<DeadwoodStem> stems)
    {
        double total = 0.0;
        foreach (var stem in stems) total += stem.RemainingVolumeM3;
        return total;
    }

    private static string BlockOf(byte[] bytes) =>
        SaveV3Codec.Decode(bytes).Envelope.Blocks[SaveV3Format.DeadwoodLifecycleBlockKey].CanonicalDataJson;

    // Re-signs an edited v3 envelope: sha256 over every byte before the checksum object.
    private static byte[] ResealV3(string json)
    {
        const string c = ",\"checksum\":{";
        int ci = json.LastIndexOf(c, StringComparison.Ordinal);
        string sum = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json[..ci]))).ToLowerInvariant();
        const string v = "\"value\":\"";
        int vi = json.IndexOf(v, ci, StringComparison.Ordinal) + v.Length;
        return Encoding.UTF8.GetBytes(json[..vi] + sum + json[(vi + 64)..]);
    }

    private static byte[] FixedHeaderBytes(MultiAreaContinuation session, Phase1SaveHeader header)
    {
        var capture = session.CaptureSave(FenceOf(session), header.Label, header.SaveGeneration);
        return SaveV3Codec.Encode(new Phase1SaveEnvelope(header, capture.State), Root(session));
    }

    // Removes the first element object of one array of a canonical block.
    private static string RemoveFirstElement(string block, string arrayKey)
    {
        int start = block.IndexOf("\"" + arrayKey + "\":[{", StringComparison.Ordinal) + arrayKey.Length + 4;
        int depth = 0, i = start;
        for (; i < block.Length; i++)
        {
            if (block[i] == '{') depth++;
            else if (block[i] == '}' && --depth == 0) break;
        }
        int end = i + 1;
        if (block[end] == ',') end++;
        else if (block[start - 1] == ',') start--;
        return block[..start] + block[end..];
    }

    // The element objects of one array of a canonical block, as raw JSON text.
    private static List<string> Elements(string block, string arrayKey)
    {
        var items = new List<string>();
        int i = block.IndexOf("\"" + arrayKey + "\":[", StringComparison.Ordinal) + arrayKey.Length + 4;
        while (i < block.Length && block[i] == '{')
        {
            int depth = 0, j = i;
            for (; j < block.Length; j++)
            {
                if (block[j] == '{') depth++;
                else if (block[j] == '}' && --depth == 0) break;
            }
            items.Add(block[i..(j + 1)]);
            i = j + 1;
            if (i < block.Length && block[i] == ',') i++;
        }
        return items;
    }

    internal static void Register(Func<string> newSlotDir)
    {
        T.Add("SDW-01 Disabled default: no state, no evaluation, no block and no read-out; an explicit Disabled woodland saves identical bytes", () =>
        {
            var (_, plain) = ForestMakerGenerator.CreateSession(StormRecipe());
            var off = Enabled(StormRecipe(), model: DeadwoodModelVersion.Disabled);
            T.True(Root(plain).DeadwoodLifecycle is null && Root(off).DeadwoodLifecycle is null, "Disabled keeps no lifecycle state");
            for (int y = 0; y < 3; y++) { Advance(plain); Advance(off); }
            T.True(Root(plain).DeadwoodLifecycle is null && plain.ReadDeadwoodLifecycle() is null, "advancing a Disabled woodland creates no state");
            var readout = plain.ReadCompositeUiSnapshot().Readout;
            T.True(readout.DeadwoodLifecycle is null, "no deadwood lifecycle read-out: absent, never a measured zero");
            var records = readout.Areas.SelectMany(a => a.Canopy.FallenDeadwood).ToArray();
            T.True(records.Length > 0 && records.All(r => r.Life is null), "existing deadwood records are unchanged (no lifecycle)");
            T.Eq(Root(plain).Stage4!.Deadwood.Count(r => r.Cause == StormAdapter.WindthrowCause), readout.JayWindstorms!.FallenWindthrowStems,
                "without the lifecycle the storm card still counts every unextracted storm log");
            var header = plain.CaptureSave(FenceOf(plain), "off", 1).Header with { SavedUtc = FixedUtc };
            byte[] a = FixedHeaderBytes(plain, header), b = FixedHeaderBytes(off, header);
            T.Bytes(a, b, "the default and an explicitly Disabled woodland save the same bytes");
            T.True(!SaveV3Codec.Decode(a).Envelope.Blocks.ContainsKey(SaveV3Format.DeadwoodLifecycleBlockKey), "no standingDeadwood block");
            T.True(!Encoding.UTF8.GetString(a).Contains("standingDeadwood", StringComparison.Ordinal), "no deadwood lifecycle text in the file");
            T.True(plain.DeadwoodModel == DeadwoodModelVersion.Disabled && off.DeadwoodModel == DeadwoodModelVersion.Disabled &&
                   !plain.ReadView().Source.AreaModelVersion.Contains("snag-decay", StringComparison.Ordinal) &&
                   !SaveV3Codec.Decode(a).Envelope.Header.Lineage.AreaModelVersion.Contains("snag-decay", StringComparison.Ordinal),
                "a Disabled woodland's tokens and save header carry no standing-deadwood lineage marker");
            var (mixedExp, mixedP2, _) = MultiAreaDemoExperiments.CreateMixedDemo();
            T.Refuses("DeadwoodRequiresForestMaker", () => _ = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null,
                mixedP2, deadwoodModel: DeadwoodModelVersion.SnagDecayV1));
            // Repair finding 5: a recipe object is not enough; it must be the recipe of the woodland being created.
            T.Refuses("DeadwoodRecipeMismatch", () => _ = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null,
                mixedP2, genesisRecipe: StormRecipe(), deadwoodModel: DeadwoodModelVersion.SnagDecayV1));
            var otherWoodland = ForestMakerGenerator.Generate(StormRecipe(seed: 312));
            T.Refuses("DeadwoodRecipeMismatch", () => _ = new MultiAreaContinuation(otherWoodland.Experiment, MultiAreaModelSelection.Phase2,
                null, null, otherWoodland.Options, null, genesisRecipe: StormRecipe(), deadwoodModel: DeadwoodModelVersion.SnagDecayV1));
            var own = ForestMakerGenerator.Generate(StormRecipe(seed: 312));
            T.True(new MultiAreaContinuation(own.Experiment, MultiAreaModelSelection.Phase2, null, null, own.Options, null,
                    genesisRecipe: own.Recipe, deadwoodModel: DeadwoodModelVersion.SnagDecayV1).DeadwoodModel == DeadwoodModelVersion.SnagDecayV1,
                "the woodland its own recipe generates may record standing deadwood");
            T.Refuses("DeadwoodModelUnsupported", () => _ = Enabled(StormRecipe(), model: (DeadwoodModelVersion)7));
            T.Refuses("DeadwoodModelUnsupported", () => _ = new MultiAreaDeadwoodLifecycleState(DeadwoodModelVersion.Disabled,
                Array.Empty<DeadwoodStem>(), Array.Empty<DeadwoodLifecycleCompletion>()));
        });

        T.Add("SDW-02 yearly decay: standing loses 1%/yr and fallen 6%/yr of remaining volume, stages follow the remaining fraction, Stage 5 exits", () =>
        {
            var c = Enabled(StormRecipe());
            Advance(c);
            var previous = c.ReadDeadwoodLifecycle()!;
            var storm = previous.Active.Where(s => s.EntryKind == DeadwoodEntryKind.Windthrow).ToArray();
            T.True(storm.Length > 0, "the year-1 storm left fallen stems");
            var trace = storm[0];
            double expected = trace.RemainingVolumeM3;
            var firstYearOf = new Dictionary<DeadwoodDecayStage, int>();
            int standingSteps = 0, fallenSteps = 0;
            for (int year = 2; year <= 50; year++)
            {
                Advance(c);
                var now = c.ReadDeadwoodLifecycle()!;
                var byId = now.Active.ToDictionary(s => s.DeadwoodId, StringComparer.Ordinal);
                foreach (var before in previous.Active)
                {
                    if (!byId.TryGetValue(before.DeadwoodId, out var after))
                    {
                        T.True(now.Completed.Any(d => d.DeadwoodId == before.DeadwoodId && d.CompletionYear == year),
                            "a stem leaves the active deadwood only by decaying into the forest floor");
                        continue;
                    }
                    T.Eq(Bits(DeadwoodDecay.NextRemainingVolume(before.RemainingVolumeM3, before.Posture)), Bits(after.RemainingVolumeM3),
                        "one exact decay step at the start-of-year posture for " + before.DeadwoodId);
                    double ratio = after.RemainingVolumeM3 / before.RemainingVolumeM3;
                    T.True(Math.Abs(ratio - (before.Posture == DeadwoodPosture.Standing ? 0.99 : 0.94)) < 1e-12,
                        "standing keeps 99% and fallen keeps 94% of its remaining volume each year");
                    if (before.Posture == DeadwoodPosture.Standing) standingSteps++; else fallenSteps++;
                    T.Eq(DeadwoodDecay.StageForVolumes(after.OriginalVolumeM3, after.RemainingVolumeM3), after.DecayStage,
                        "the stage follows the remaining fraction");
                    T.True(after.DecayStage >= before.DecayStage, "a stage never goes back");
                }
                expected = DeadwoodDecay.NextRemainingVolume(expected, DeadwoodPosture.Fallen);
                if (byId.TryGetValue(trace.DeadwoodId, out var traced))
                {
                    T.Eq(Bits(expected), Bits(traced.RemainingVolumeM3), "the traced log follows 0.94 per year exactly");
                    firstYearOf.TryAdd(traced.DecayStage, year);
                }
                previous = now;
            }
            T.True(standingSteps > 0 && fallenSteps > 0, "both standing and fallen decay were checked");
            // 0.94^n crosses the remaining fractions 0.90 / 0.75 / 0.50 / 0.25 after 2 / 5 / 12 / 23 steps (first step in year 2).
            T.Eq(3, firstYearOf[DeadwoodDecayStage.Early], "Early decay from year 3");
            T.Eq(6, firstYearOf[DeadwoodDecayStage.Moderate], "Moderate decay from year 6");
            T.Eq(13, firstYearOf[DeadwoodDecayStage.Advanced], "Advanced decay from year 13");
            T.Eq(24, firstYearOf[DeadwoodDecayStage.VeryAdvanced], "Very advanced decay from year 24, below 12% and 10% while still active");
            var done = c.ReadDeadwoodLifecycle()!.Completed.Single(d => d.DeadwoodId == trace.DeadwoodId);
            T.Eq(50, done.CompletionYear, "0.94^49 <= 5%: complete breakdown in year 50, no permanent floor");
            T.Eq(Bits(expected), Bits(done.ReturnedToFloorVolumeM3), "the remaining volume returns to the forest floor");
            T.True(DeadwoodDecay.IsComplete(trace.OriginalVolumeM3, done.ReturnedToFloorVolumeM3) &&
                   !DeadwoodDecay.IsComplete(trace.OriginalVolumeM3, expected / 0.94), "it completed at the 5% threshold, not before");
            T.True(done.Posture == DeadwoodPosture.Fallen && done.FallYear == 1 && done.EntryKind == DeadwoodEntryKind.Windthrow,
                "the ledger keeps its posture and real fall year");
            T.True(c.ReadDeadwoodLifecycle()!.Active.All(s => s.DeadwoodId != trace.DeadwoodId), "a decayed stem has left the active deadwood");
        });

        T.Add("SDW-03 snag to fallen: one continuous record keeps its identity and volume, gains its fall year and is counted once", () =>
        {
            var c = Enabled(DenseRecipe());
            Advance(c);
            var previous = c.ReadDeadwoodLifecycle()!;
            int falls = 0;
            for (int year = 2; year <= 12; year++)
            {
                Advance(c);
                var now = c.ReadDeadwoodLifecycle()!;
                var readout = c.ReadCompositeUiSnapshot().Readout;
                var lifecycle = readout.DeadwoodLifecycle!.Woodland;
                foreach (var after in now.Active.Where(s => s.FallYear == year && s.EntryKind == DeadwoodEntryKind.NaturalDeath))
                {
                    var before = previous.Active.Single(s => s.DeadwoodId == after.DeadwoodId);
                    T.True(before.Posture == DeadwoodPosture.Standing && before.FallYear is null, "it stood at the start of the year");
                    T.True(after.Posture == DeadwoodPosture.Fallen, "it lies fallen now");
                    T.True(after.TreeId == before.TreeId && after.AreaId == before.AreaId && after.SpeciesId == before.SpeciesId &&
                           Bits(after.OriginalVolumeM3) == Bits(before.OriginalVolumeM3) && Bits(after.DbhCm) == Bits(before.DbhCm) &&
                           after.EntryYear == before.EntryYear && after.EntryKind == before.EntryKind,
                        "the same record: identity, size, entry and original volume unchanged");
                    T.Eq(Bits(DeadwoodDecay.NextRemainingVolume(before.RemainingVolumeM3, DeadwoodPosture.Standing)), Bits(after.RemainingVolumeM3),
                        "the fall year's decay used the standing rate held at the start of the year");
                    T.Eq(1, now.Active.Count(s => s.AreaId == after.AreaId && s.TreeId == after.TreeId) +
                        now.Completed.Count(d => d.AreaId == after.AreaId && d.TreeId == after.TreeId), "exactly one lifecycle record for the tree");
                    var life = readout.Areas.SelectMany(a => a.Canopy.FallenDeadwood).Single(d => d.DeadwoodId == after.DeadwoodId).Life!;
                    T.True(life.Posture == DeadwoodPosture.Fallen && life.FallYear == year, "the map record now lies fallen with its fall year");
                    falls++;
                }
                T.Eq(now.Active.Count, lifecycle.TotalCount, "the Habitat summary counts each active stem once");
                T.Eq(now.Active.Count(s => s.Posture == DeadwoodPosture.Standing), lifecycle.StandingCount, "standing count");
                T.Eq(now.Active.Count(s => s.Posture == DeadwoodPosture.Fallen), lifecycle.FallenCount, "fallen count");
                var records = Root(c).Stage4!.Deadwood.Select(r => r.DeadwoodId).Order(StringComparer.Ordinal).ToArray();
                var lifecycleIds = now.Active.Select(s => s.DeadwoodId).Concat(now.Completed.Select(d => d.DeadwoodId))
                    .Order(StringComparer.Ordinal).ToArray();
                T.True(records.SequenceEqual(lifecycleIds), "each Stage 4 death record has exactly one lifecycle record (no duplicate, no gap)");
                previous = now;
            }
            T.True(falls > 0, "snags fell during the run");
        });

        T.Add("SDW-04 entry kinds: overcrowding deaths stand; storm windthrow and Leave as deadwood fellings lie fallen in their entry year", () =>
        {
            T.Eq(DeadwoodEntryKind.NaturalDeath, DeadwoodLifecycleRules.EntryKindFor(LifeStates.DensitySuppression), "overcrowding");
            T.Eq(DeadwoodEntryKind.NaturalDeath, DeadwoodLifecycleRules.EntryKindFor(AnnualRules.LegacyDeathCause), "legacy self-thinning");
            T.Eq(DeadwoodEntryKind.NaturalDeath, DeadwoodLifecycleRules.EntryKindFor(SenescenceText.CauseOldAge), "old age");
            T.Eq(DeadwoodEntryKind.Windthrow, DeadwoodLifecycleRules.EntryKindFor(StormAdapter.WindthrowCause), "windthrow");
            T.Eq(DeadwoodEntryKind.RetainedFelling, DeadwoodLifecycleRules.EntryKindFor(FellCause.Harvest), "felled and left");
            T.Refuses("DeadwoodCauseUnmapped", () => DeadwoodLifecycleRules.EntryKindFor("girdled"));
            T.Eq("Died of old age", DeadwoodLifecycleText.CauseLabels[SenescenceText.CauseOldAge], "plain old-age wording");
            T.Eq("european-beech", DeadwoodLifecycleRules.EngineSpeciesId(Phase2Species.BeechId), "the live beech ID maps to the engine's");

            var dense = Enabled(DenseRecipe());
            Advance(dense);
            var natural = dense.ReadDeadwoodLifecycle()!.Active;
            T.True(natural.Count > 0 && Root(dense).Stage4!.Deadwood.All(r => r.Cause == LifeStates.DensitySuppression),
                "year-1 deaths are overcrowding deaths");
            T.True(natural.All(s => s.EntryKind == DeadwoodEntryKind.NaturalDeath && s.Posture == DeadwoodPosture.Standing &&
                    s.FallYear is null && s.EntryYear == 1 && s.DecayStage == DeadwoodDecayStage.Fresh && s.RemainingVolumeM3 == s.OriginalVolumeM3),
                "they stand as fresh snags at full volume in their death year");

            var c = Enabled(StormRecipe(), economy: true);
            string felled0 = FellAndLeave(c, "MA-A");
            var record0 = Root(c).Stage4!.Deadwood.Single(r => r.TreeId == felled0);
            T.True(record0.Cause == FellCause.Harvest && record0.DeathYear == 0, "a Year-0 felling left on site is a death record of Year 0");
            T.True(Root(c).DeadwoodLifecycle!.Active.Count == 0, "the stored lifecycle changes only in the annual step");
            var joined = c.ReadDeadwoodLifecycle()!.Active.Single(s => s.DeadwoodId == record0.DeadwoodId);
            T.True(joined.EntryKind == DeadwoodEntryKind.RetainedFelling && joined.Posture == DeadwoodPosture.Fallen &&
                   joined.DecayStage == DeadwoodDecayStage.Fresh && joined.EntryYear == 1 && joined.FallYear == 1 &&
                   joined.RemainingVolumeM3 == record0.EstimatedVolumeM3,
                "it joins at once, fallen and fresh; the engine counts years from 1, so a Year-0 felling enters at year 1");
            var life0 = c.ReadCompositeUiSnapshot().Readout.Areas.SelectMany(a => a.Canopy.FallenDeadwood)
                .Single(d => d.DeadwoodId == record0.DeadwoodId).Life!;
            T.True(life0.EntryKind == DeadwoodEntryKind.RetainedFelling && life0.Posture == DeadwoodPosture.Fallen &&
                   life0.Stage == DeadwoodDecayStage.Fresh, "the Habitat map shows it at once, as a felled stem left on site");
            Advance(c);
            var year1 = c.ReadDeadwoodLifecycle()!;
            T.Eq(Bits(DeadwoodDecay.NextRemainingVolume(record0.EstimatedVolumeM3, DeadwoodPosture.Fallen)),
                Bits(year1.Active.Single(s => s.DeadwoodId == record0.DeadwoodId).RemainingVolumeM3),
                "it lay on the ground at the start of year 1, so it decayed in year 1");
            var stormStems = year1.Active.Where(s => s.EntryKind == DeadwoodEntryKind.Windthrow).ToArray();
            var stormRecords = Root(c).Stage4!.Deadwood.Where(r => r.Cause == StormAdapter.WindthrowCause).ToArray();
            T.True(stormRecords.Length > 0 && stormRecords.Select(r => r.DeadwoodId).Order(StringComparer.Ordinal)
                    .SequenceEqual(stormStems.Select(s => s.DeadwoodId).Order(StringComparer.Ordinal)), "one fallen stem per storm victim");
            T.True(stormStems.All(s => s.Posture == DeadwoodPosture.Fallen && s.EntryYear == 1 && s.FallYear == 1 &&
                    s.RemainingVolumeM3 == s.OriginalVolumeM3), "storm victims lie fallen in their death year, before any decay");
            foreach (var stem in year1.Active)
            {
                var record = Root(c).Stage4!.Deadwood.Single(r => r.DeadwoodId == stem.DeadwoodId);
                T.Eq(DeadwoodLifecycleRules.EngineSpeciesId(record.SpeciesId), stem.SpeciesId, "species carried from the record");
            }
            string felled1 = FellAndLeave(c, "MA-B");
            var record1 = Root(c).Stage4!.Deadwood.Single(r => r.TreeId == felled1);
            var joined1 = c.ReadDeadwoodLifecycle()!.Active.Single(s => s.DeadwoodId == record1.DeadwoodId);
            T.True(record1.DeathYear == 1 && joined1.EntryYear == 1 && joined1.FallYear == 1, "a later felling enters in its own year");
        });

        T.Add("SDW-05 deterministic and isolated: two runs record identical deadwood, and the lifecycle never changes the forest itself", () =>
        {
            var a = Enabled(StormRecipe());
            var b = Enabled(StormRecipe());
            var (_, off) = ForestMakerGenerator.CreateSession(StormRecipe());
            for (int y = 0; y < 25; y++) { Advance(a); Advance(b); Advance(off); }
            var codec = new DeadwoodLifecycleFeatureBlockCodec();
            T.Eq(codec.Encode(Root(a)), codec.Encode(Root(b)), "two independent woodlands record identical deadwood");
            var header = off.CaptureSave(FenceOf(off), "iso", 1).Header with { SavedUtc = FixedUtc };
            T.Bytes(Phase1SaveCodec.Encode(new Phase1SaveEnvelope(header, off.CaptureSave(FenceOf(off), "iso", 1).State)),
                Phase1SaveCodec.Encode(new Phase1SaveEnvelope(header, a.CaptureSave(FenceOf(a), "iso", 1).State)),
                "trees, deaths, Stage 4 deadwood records, regeneration and history are identical with and without the lifecycle");
            // Each woodland saves under its own header: the enabled one's lineage records standing deadwood, which its block needs.
            var enabledHeader = a.CaptureSave(FenceOf(a), "iso", 1).Header with { SavedUtc = FixedUtc };
            T.Eq(SaveV3Codec.Decode(FixedHeaderBytes(off, header)).Envelope.Blocks[SaveV3Format.JayWindstormsBlockKey].CanonicalDataJson,
                SaveV3Codec.Decode(FixedHeaderBytes(a, enabledHeader)).Envelope.Blocks[SaveV3Format.JayWindstormsBlockKey].CanonicalDataJson,
                "storm history is identical with and without the lifecycle");
        });

        T.Add("SDW-06 Habitat read-out: engine counts and volumes for standing, fallen, >= 20 cm, five stages and decayed into forest floor this year", () =>
        {
            var c = Enabled(StormRecipe());
            for (int y = 1; y <= 49; y++) Advance(c);
            var before = c.ReadDeadwoodLifecycle()!;
            Advance(c);
            var after = c.ReadDeadwoodLifecycle()!;
            var readout = c.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle!;
            var w = readout.Woodland;
            var standing = after.Active.Where(s => s.Posture == DeadwoodPosture.Standing).ToArray();
            var fallen = after.Active.Where(s => s.Posture == DeadwoodPosture.Fallen).ToArray();
            var large = after.Active.Where(s => s.DbhCm >= 20.0).ToArray();
            T.True(standing.Length > 0 && fallen.Length > 0 && large.Length > 0, "the woodland has standing, fallen and large deadwood");
            T.True(readout.Model == DeadwoodModelVersion.SnagDecayV1 && readout.EcologicalYear == 50 && readout.LargeDiameterThresholdCm == 20.0,
                "model, year and the 20 cm threshold");
            T.Eq(standing.Length, w.StandingCount, "standing count");
            T.Eq(Bits(SumRemaining(standing)), Bits(w.StandingVolumeM3), "standing volume");
            T.Eq(fallen.Length, w.FallenCount, "fallen count");
            T.Eq(Bits(SumRemaining(fallen)), Bits(w.FallenVolumeM3), "fallen deadwood volume (m3)");
            T.Eq(large.Length, w.LargeDiameterCount, "coarse pieces >= 20 cm");
            T.Eq(Bits(SumRemaining(large)), Bits(w.LargeDiameterVolumeM3), "coarse volume");
            T.Eq(after.Active.Count, w.TotalCount, "total active");
            T.Eq(5, w.StageCounts.Count, "five active stages");
            for (int stage = 0; stage < 5; stage++)
                T.Eq(after.Active.Count(s => (int)s.DecayStage == stage), w.StageCounts[stage], "stage count " + (DeadwoodDecayStage)stage);
            T.Eq(w.StageCounts.Count(n => n > 0), w.DecayStageCount, "stages present");
            var replay = DeadwoodEngine.Evaluate(new DeadwoodYearRequest(50, unchecked((int)c.WoodlandSeed), DeadwoodModelVersion.SnagDecayV1,
                before.Active));
            T.True(w.DecayedThisYearCount > 0, "the year-1 storm logs decayed into the forest floor in year 50");
            T.Eq(replay.Habitat.CompletedThisYearCount, w.DecayedThisYearCount, "decayed this year: the engine's own count");
            T.Eq(Bits(replay.Habitat.CompletedThisYearVolumeM3), Bits(w.DecayedThisYearVolumeM3), "returned volume: the engine's own sum");
            var replayed = replay.Active.ToDictionary(s => s.DeadwoodId, StringComparer.Ordinal);
            foreach (var stem in after.Active)
            {
                if (replayed.TryGetValue(stem.DeadwoodId, out var engineStem)) T.True(stem == engineStem, "the step kept the engine's stem exactly");
                else T.True(stem.EntryYear == 50 && stem.DecayStage == DeadwoodDecayStage.Fresh && stem.RemainingVolumeM3 == stem.OriginalVolumeM3,
                    "every other stem died this year and joined fresh");
            }
            T.Eq(after.Completed.Count, w.DecayedTotalCount, "decayed into forest floor since recording began");
            var stormCard = c.ReadCompositeUiSnapshot().Readout.JayWindstorms!;
            int stormLogsLying = after.Active.Count(s => s.EntryKind == DeadwoodEntryKind.Windthrow);
            T.Eq(stormLogsLying, stormCard.FallenWindthrowStems, "the storm card counts only storm logs still lying in the woodland");
            T.True(Root(c).Stage4!.Deadwood.Count(r => r.Cause == StormAdapter.WindthrowCause) > stormLogsLying,
                "storm logs that decayed into the forest floor are not counted as left fallen");
            T.Eq(w.TotalCount, readout.Areas.Sum(a => a.Summary.TotalCount), "area totals add up");
            T.Eq(w.StandingCount, readout.Areas.Sum(a => a.Summary.StandingCount), "area standing add up");
            T.Eq(w.DecayedTotalCount, readout.Areas.Sum(a => a.Summary.DecayedTotalCount), "area decayed add up");
            var lives = c.ReadCompositeUiSnapshot().Readout.Areas.SelectMany(a => a.Canopy.FallenDeadwood).Select(d => d.Life).ToArray();
            T.True(lives.All(l => l is not null), "every deadwood record carries its lifecycle");
            T.Eq(after.Completed.Count, lives.Count(l => l!.Stage == DeadwoodDecayStage.CompleteBreakdown && l.DecayedYear is not null &&
                l.RemainingVolumeM3 == 0.0), "decayed records read as complete breakdown with their year");
            string[] wording = readout.StageLabels.Values.Concat(readout.PostureLabels.Values).Concat(readout.CauseLabels.Values)
                .Append(readout.DecayedLabel).ToArray();
            T.True(new[] { "Fresh", "Early decay", "Moderate decay", "Advanced decay", "Very advanced decay" }.All(readout.StageLabels.Values.Contains) &&
                   readout.PostureLabels[nameof(DeadwoodPosture.Standing)] == "Standing deadwood" &&
                   readout.PostureLabels[nameof(DeadwoodPosture.Fallen)] == "Fallen deadwood" &&
                   readout.DecayedLabel == "Decayed into forest floor", "plain natural wording");
            T.True(wording.All(text => !text.Contains('[') && !text.Contains("calibration", StringComparison.OrdinalIgnoreCase)),
                "no evidence tags or calibration terms in any player-facing label");

            // A later year: "this year" counts only that year's breakdowns, while the total keeps every earlier one.
            var start51 = c.ReadDeadwoodLifecycle()!;
            Advance(c);
            var w51 = c.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle!.Woodland;
            var replay51 = DeadwoodEngine.Evaluate(new DeadwoodYearRequest(51, unchecked((int)c.WoodlandSeed), DeadwoodModelVersion.SnagDecayV1,
                start51.Active));
            T.Eq(replay51.Habitat.CompletedThisYearCount, w51.DecayedThisYearCount, "year 51: the engine's own count for that year only");
            T.Eq(Bits(replay51.Habitat.CompletedThisYearVolumeM3), Bits(w51.DecayedThisYearVolumeM3), "year 51: the engine's own volume");
            T.Eq(w.DecayedTotalCount + w51.DecayedThisYearCount, w51.DecayedTotalCount, "the total adds this year's breakdowns to earlier ones");
            T.True(w51.DecayedThisYearCount < w51.DecayedTotalCount, "earlier breakdowns are not counted as this year's");
        });

        T.Add("SDW-07 Save v3: the standingDeadwood block round-trips every stem and ledger entry with exact doubles, re-saves byte-identically and continues identically", () =>
        {
            var c = Enabled(StormRecipe(), economy: true);
            for (int y = 0; y < 51; y++) Advance(c);
            FellAndLeave(c, "MA-B");
            var state = c.ReadDeadwoodLifecycle()!;
            T.True(state.Active.Any(s => s.Posture == DeadwoodPosture.Standing) && state.Active.Any(s => s.Posture == DeadwoodPosture.Fallen) &&
                   state.Completed.Count > 0 && state.Active.Select(s => s.DecayStage).Distinct().Count() >= 4 &&
                   state.Active.Any(s => s.EntryKind == DeadwoodEntryKind.RetainedFelling) &&
                   state.Active.Any(s => s.EntryKind == DeadwoodEntryKind.Windthrow) &&
                   state.Active.Any(s => s.EntryKind == DeadwoodEntryKind.NaturalDeath), "the saved woodland holds every kind and stage of deadwood");
            var (schema, bytes) = c.CaptureSaveBytes(FenceOf(c), "Standing deadwood", 1);
            T.Eq(3, schema, "Save v3");
            string json = Encoding.UTF8.GetString(bytes);
            var lineage = SaveV3Codec.Decode(bytes).Envelope.Header.Lineage;
            T.True(lineage.AreaModelVersion.EndsWith("+economy-v1" + DeadwoodLifecycleIdentity.AreaModelSuffix, StringComparison.Ordinal) &&
                   lineage.AreaModelVersion == c.ReadView().Source.AreaModelVersion &&
                   DeadwoodLifecycleIdentity.ModelOf(lineage) == DeadwoodModelVersion.SnagDecayV1,
                "the header lineage and every token record the opt-in outside the standingDeadwood block (after Economy's marker)");
            var probe = state.Active.First(s => s.DecayStage == DeadwoodDecayStage.Advanced);
            T.True(json.Contains("\"remainingVolumeM3\":{\"k\":\"f64\",\"b\":\"" + Hex64(probe.RemainingVolumeM3) + "\"}", StringComparison.Ordinal),
                "the file stores the exact IEEE-754 bits of a remaining volume");
            var ledger = state.Completed[0];
            T.True(json.Contains("\"returnedToFloorVolumeM3\":{\"k\":\"f64\",\"b\":\"" + Hex64(ledger.ReturnedToFloorVolumeM3) + "\"}",
                StringComparison.Ordinal), "and of a returned-to-floor volume");
            var decoded = SaveV3Codec.Decode(bytes);
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null, "RestoreFromV3 succeeded");
            var back = restored.ReadDeadwoodLifecycle()!;
            T.Eq(state.Model, back.Model, "model");
            Deep.Equal(state.Active, back.Active, "$.active");
            Deep.Equal(state.Completed, back.Completed, "$.completed");
            T.True(ReferenceEquals(Root(restored).DeadwoodLifecycle, back), "a loaded woodland has nothing left to reconcile");
            T.Bytes(bytes, FixedHeaderBytes(restored, decoded.Envelope.Header), "re-saving the restored woodland is byte-identical");
            var codec = new DeadwoodLifecycleFeatureBlockCodec();
            for (int y = 0; y < 2; y++)
            {
                Advance(c);
                Advance(restored);
                T.Eq(codec.Encode(Root(c)), codec.Encode(Root(restored)), "the years after a load are identical to the years without one");
            }
            var liveReadout = c.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle!;
            var loadedReadout = restored.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle!;
            Deep.Equal(liveReadout.Woodland, loadedReadout.Woodland, "$.woodland");
        });

        T.Add("SDW-08 Save v3 refuses a damaged standingDeadwood block (version, keys, model, stage, volume, bits, coverage, identity, order, ledger, timeline, checksum)", () =>
        {
            var c = Enabled(StormRecipe(), economy: true);
            for (int y = 0; y < 51; y++) Advance(c);
            FellAndLeave(c, "MA-B");
            var (_, bytes) = c.CaptureSaveBytes(FenceOf(c), "tamper", 1);
            string json = Encoding.UTF8.GetString(bytes);
            string block = BlockOf(bytes);
            byte[] Edit(string edited) => ResealV3(json.Replace(block, edited, StringComparison.Ordinal));
            var active = Elements(block, "active");
            var completed = Elements(block, "completed");
            var state = c.ReadDeadwoodLifecycle()!;
            T.Eq(state.Active.Count, active.Count, "every active stem is one element");
            T.Eq(state.Completed.Count, completed.Count, "every ledger entry is one element");

            T.Refuses("SaveBlockVersionUnsupported", () => SaveV3Codec.Decode(ResealV3(json.Replace(
                "\"standingDeadwood\":{\"blockVersion\":1", "\"standingDeadwood\":{\"blockVersion\":2", StringComparison.Ordinal))));
            T.Refuses("UnknownKey", () => SaveV3Codec.Decode(Edit(block.Replace("{\"model\":", "{\"extra\":1,\"model\":", StringComparison.Ordinal))));
            T.Refuses("MissingKey", () => SaveV3Codec.Decode(Edit(block.Replace("\"completed\":", "\"completedX\":", StringComparison.Ordinal))));
            T.RefusesRule("version 1 only", () => SaveV3Codec.Decode(Edit(block.Replace("\"model\":\"SnagDecayV1\"", "\"model\":\"Disabled\"",
                StringComparison.Ordinal))));
            T.RefusesRule("version 1 only", () => SaveV3Codec.Decode(Edit(block.Replace("\"model\":\"SnagDecayV1\"", "\"model\":\"SnagDecayV2\"",
                StringComparison.Ordinal))));
            T.Refuses("SaveNotCanonical", () => SaveV3Codec.Decode(Edit(block.Replace("\"active\":[", "\"active\": [", StringComparison.Ordinal))));

            // Stage disagreeing with the stored remaining volume (re-derived by DeadwoodStem.Restore).
            string early = active.First(e => e.Contains("\"decayStage\":\"Early\"", StringComparison.Ordinal));
            T.RefusesRule("not a consistent deadwood record", () => SaveV3Codec.Decode(Edit(block.Replace(early,
                early.Replace("\"decayStage\":\"Early\"", "\"decayStage\":\"Advanced\"", StringComparison.Ordinal), StringComparison.Ordinal))));
            // Remaining volume above the original volume.
            var probe = state.Active.First(s => s.DecayStage == DeadwoodDecayStage.Moderate);
            string probeText = active.Single(e => e.Contains("\"deadwoodId\":\"" + probe.DeadwoodId + "\"", StringComparison.Ordinal));
            T.RefusesRule("not a consistent deadwood record", () => SaveV3Codec.Decode(Edit(block.Replace(probeText, probeText.Replace(
                Hex64(probe.RemainingVolumeM3), Hex64(probe.OriginalVolumeM3 * 2.0), StringComparison.Ordinal), StringComparison.Ordinal))));
            // Tagged doubles: wrong kind, upper-case bits, NaN.
            T.Refuses("FloatKindInvalid", () => SaveV3Codec.Decode(Edit(block.Replace(probeText, probeText.Replace("{\"k\":\"f64\"", "{\"k\":\"f32\"",
                StringComparison.Ordinal), StringComparison.Ordinal))));
            T.Refuses("FloatBitsInvalid", () => SaveV3Codec.Decode(Edit(block.Replace(probeText, probeText.Replace(Hex64(probe.RemainingVolumeM3),
                Hex64(probe.RemainingVolumeM3).ToUpperInvariant(), StringComparison.Ordinal), StringComparison.Ordinal))));
            T.Refuses("FloatNotFinite", () => SaveV3Codec.Decode(Edit(block.Replace(probeText, probeText.Replace(Hex64(probe.RemainingVolumeM3),
                "7ff8000000000000", StringComparison.Ordinal), StringComparison.Ordinal))));
            // Coverage: a death record without a lifecycle record.
            T.RefusesRule("every deadwood record has a lifecycle record", () => SaveV3Codec.Decode(Edit(RemoveFirstElement(block, "active"))));
            // Identity: an unknown stem, a changed entry kind, and a standing snag with a fall year.
            string last = active[^1];
            string lastId = last[(last.IndexOf("\"deadwoodId\":\"", StringComparison.Ordinal) + 14)..];
            lastId = lastId[..lastId.IndexOf('"')];
            T.RefusesRule("every active stem names a deadwood record", () => SaveV3Codec.Decode(Edit(block.Replace(last,
                last.Replace("\"deadwoodId\":\"" + lastId + "\"", "\"deadwoodId\":\"zz-not-a-record\"", StringComparison.Ordinal), StringComparison.Ordinal))));
            string snag = active.First(e => e.Contains("\"entryKind\":\"NaturalDeath\"", StringComparison.Ordinal) &&
                e.Contains("\"posture\":\"Standing\"", StringComparison.Ordinal));
            T.RefusesRule("enters as its death cause requires", () => SaveV3Codec.Decode(Edit(block.Replace(snag,
                snag.Replace("\"entryKind\":\"NaturalDeath\"", "\"entryKind\":\"Windthrow\"", StringComparison.Ordinal), StringComparison.Ordinal))));
            T.RefusesRule("not a consistent deadwood record", () => SaveV3Codec.Decode(Edit(block.Replace(snag,
                snag.Replace("\"fallYear\":null", "\"fallYear\":51", StringComparison.Ordinal), StringComparison.Ordinal))));
            // Order: two active stems swapped.
            T.RefusesRule("in DeadwoodId order", () => SaveV3Codec.Decode(Edit(block.Replace(active[0] + "," + active[1],
                active[1] + "," + active[0], StringComparison.Ordinal))));
            // Ledger: a returned volume above the 5% breakdown threshold.
            var done = state.Completed[0];
            var record = Root(c).Stage4!.Deadwood.Single(r => r.DeadwoodId == done.DeadwoodId);
            T.RefusesRule("returned to the forest floor", () => SaveV3Codec.Decode(Edit(block.Replace(completed[0], completed[0].Replace(
                Hex64(done.ReturnedToFloorVolumeM3), Hex64(record.EstimatedVolumeM3 * 0.5), StringComparison.Ordinal), StringComparison.Ordinal))));
            // Timeline: the stem felled this year has not been through an annual step, so it cannot have decayed yet.
            var fresh = state.Active.Single(s => s.EntryKind == DeadwoodEntryKind.RetainedFelling && s.EntryYear == 51);
            string freshText = active.Single(e => e.Contains("\"deadwoodId\":\"" + fresh.DeadwoodId + "\"", StringComparison.Ordinal));
            T.RefusesRule("matches the years it has been deadwood", () => SaveV3Codec.Decode(Edit(block.Replace(freshText, freshText.Replace(
                Hex64(fresh.RemainingVolumeM3), Hex64(DeadwoodDecay.NextRemainingVolume(fresh.RemainingVolumeM3, DeadwoodPosture.Fallen)),
                StringComparison.Ordinal), StringComparison.Ordinal))));
            // An otherwise valid edit without re-sealing the file (a header label, which every block check accepts).
            T.Refuses("SaveChecksumMismatch", () => SaveV3Codec.Decode(Encoding.UTF8.GetBytes(json.Replace("\"tamper\"", "\"tampeX\"",
                StringComparison.Ordinal))));
            // A one-step remaining-volume edit is no longer an otherwise valid block edit (repair 1, exact chronology): the block is
            // checked against the engine's own replay before the checksum, so even unsealed it is refused by that rule.
            T.RefusesRule("of the engine's replay of this woodland", () => SaveV3Codec.Decode(Encoding.UTF8.GetBytes(json.Replace(probeText,
                probeText.Replace(Hex64(probe.RemainingVolumeM3), Hex64(BitConverter.UInt64BitsToDouble(Bits(probe.RemainingVolumeM3) - 1)),
                    StringComparison.Ordinal), StringComparison.Ordinal))));
            // The untouched file still loads.
            T.True(MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes)).Result.RefusalCode is null, "the untouched save still loads");
        });

        T.Add("SDW-09 opt-in marker: a save from before standing deadwood loads Disabled; an enabled save that lost its standingDeadwood block or its lineage marker is refused", () =>
        {
            // A save with neither the lineage marker nor the block: what every Disabled woodland (and every save from before the
            // feature, byte-identical to it) writes. It loads with the lifecycle Disabled and honestly shows nothing recorded.
            var (_, old) = ForestMakerGenerator.CreateSession(StormRecipe());
            for (int y = 0; y < 3; y++) Advance(old);
            var (_, oldBytes) = old.CaptureSaveBytes(FenceOf(old), "older", 1);
            var oldDecoded = SaveV3Codec.Decode(oldBytes);
            T.True(DeadwoodLifecycleIdentity.ModelOf(oldDecoded.Envelope.Header.Lineage) == DeadwoodModelVersion.Disabled &&
                   !oldDecoded.Envelope.Blocks.ContainsKey(SaveV3Format.DeadwoodLifecycleBlockKey) &&
                   !Encoding.UTF8.GetString(oldBytes).Contains("snag-decay", StringComparison.Ordinal), "a pre-feature save has no marker and no block");
            var (oldSession, _, oldResult) = MultiAreaContinuation.RestoreFromV3(oldDecoded);
            T.True(oldResult.RefusalCode is null && oldSession.DeadwoodModel == DeadwoodModelVersion.Disabled &&
                   oldSession.ReadDeadwoodLifecycle() is null && oldSession.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle is null,
                "a save from before standing deadwood loads Disabled, honestly not recorded");

            // An enabled woodland records the opt-in in its header lineage, outside the removable block.
            var c = Enabled(StormRecipe());
            for (int y = 0; y < 3; y++) Advance(c);
            var (_, bytes) = c.CaptureSaveBytes(FenceOf(c), "absent", 1);
            var decoded = SaveV3Codec.Decode(bytes);
            T.True(DeadwoodLifecycleIdentity.ModelOf(decoded.Envelope.Header.Lineage) == DeadwoodModelVersion.SnagDecayV1,
                "the enabled save's header lineage records standing deadwood");
            string json = Encoding.UTF8.GetString(bytes);
            string block = BlockOf(bytes);
            // The block removed and the checksum recomputed: refused, never downgraded to Disabled.
            string stripped = json.Replace(",\"standingDeadwood\":{\"blockVersion\":1,\"data\":" + block + "}", "", StringComparison.Ordinal);
            T.True(stripped.Length < json.Length, "block removed");
            var missing = T.Refuses("SaveRequiredBlockMissing", () => SaveV3Codec.Decode(ResealV3(stripped)));
            T.True(missing.Message.Contains("standingDeadwood", StringComparison.Ordinal), "the refusal names the missing block");
            // The marker removed but the block kept (this woodland has no Fell receipts, so the frozen v2 lineage rules still pass).
            string unmarked = json.Replace(DeadwoodLifecycleIdentity.AreaModelSuffix + "\"", "\"", StringComparison.Ordinal);
            T.True(unmarked.Length < json.Length, "marker removed");
            T.Refuses("SaveInconsistent", () => SaveV3Codec.Decode(ResealV3(unmarked)));
            // The untouched save loads enabled.
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null && restored.DeadwoodModel == DeadwoodModelVersion.SnagDecayV1 &&
                   restored.ReadDeadwoodLifecycle() is not null, "the untouched enabled save loads with standing deadwood recorded");
        });

        // Updated for built-in Save v3: the old v2 file is built explicitly, and a new save of the loaded stand is v3 (with
        // no deadwood block) while the v2 slot itself is never rewritten.
        T.Add("SDW-10 Version 2: a built-in stand's old v2 save loads read-only (slot untouched), its payload re-encodes byte-identically, with no deadwood lifecycle", () =>
        {
            var (mixedExp, mixedP2, _) = MultiAreaDemoExperiments.CreateMixedDemo();
            var session = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null, mixedP2);
            for (int y = 0; y < 3; y++) Advance(session);
            var bytes = Phase1SaveCodec.Encode(session.CaptureSave(FenceOf(session), "v2 deadwood", 1));
            T.Eq(2, SaveV3Codec.DecodeAny(bytes).SchemaVersion, "the old built-in file is Version 2");
            T.True(!Encoding.UTF8.GetString(bytes).Contains("standingDeadwood", StringComparison.Ordinal), "no v3 block in a v2 file");
            string slotDir = newSlotDir();
            var slots = new SaveV3Slots(new Phase1SaveSlots(slotDir));
            slots.Save("v2-deadwood", bytes, replaceExisting: false);
            var decoded = slots.Load("v2-deadwood", session.SaveExpectation()).V2!;
            var fresh = new MultiAreaContinuation(mixedExp, MultiAreaModelSelection.Phase2, null, null, mixedP2);
            var load = fresh.Restore(FenceOf(fresh), decoded);
            T.True(load.RefusalCode is null && Root(fresh).DeadwoodLifecycle is null && fresh.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle is null,
                "a v2 load has no deadwood lifecycle");
            T.True(File.ReadAllBytes(Path.Combine(slotDir, "v2-deadwood" + Phase1SaveSlots.Extension)).SequenceEqual(bytes),
                "loading left the slot bytes untouched");
            var recaptured = fresh.CaptureSave(FenceOf(fresh), "v2 deadwood", 1);
            T.Bytes(bytes, Phase1SaveCodec.Encode(new Phase1SaveEnvelope(decoded.Envelope.Header, recaptured.State)),
                "the v2 payload re-encodes byte-identically at the original header");
            var (reschema, resaved) = fresh.CaptureSaveBytes(FenceOf(fresh), "v2 deadwood", 2);
            T.Eq(3, reschema, "a new save of the loaded built-in stand is Version 3");
            var resavedV3 = SaveV3Codec.Decode(resaved);
            T.True(resavedV3.BuiltInStand is not null && !resavedV3.Envelope.Blocks.ContainsKey(SaveV3Format.DeadwoodLifecycleBlockKey),
                "a built-in v3 save with no deadwood block");
            T.True(File.ReadAllBytes(Path.Combine(slotDir, "v2-deadwood" + Phase1SaveSlots.Extension)).SequenceEqual(bytes),
                "the v2 slot itself is never rewritten");
        });

        T.Add("SDW-11 RNG: SNAG-FALL-v1- is registered once, prefix-free against every family, and the natural-process streams stay the registry tail", () =>
        {
            T.Eq("SNAG-FALL-v1-", RngSalts.SnagFall, "registered value");
            T.Eq(SnagFallStreams.StandingPrefix, RngSalts.SnagFall, "the Part 1 module owns the same value");
            T.Eq(1, RngSalts.Families.Count(f => f == RngSalts.SnagFall), "registered once");
            foreach (var other in RngSalts.Families.Where(f => f != RngSalts.SnagFall))
            {
                T.True(!other.StartsWith(RngSalts.SnagFall, StringComparison.OrdinalIgnoreCase), other + " does not start with SNAG-FALL-v1-");
                T.True(!RngSalts.SnagFall.StartsWith(other, StringComparison.OrdinalIgnoreCase), "SNAG-FALL-v1- does not start with " + other);
            }
            var tail = new[] { "STORM-OCCURS-v1", "STORM-SEVERITY-v1", "STORM-DIRECTION-v1", "WINDTHROW-v1-", "JAY-DIVERT-v1-", "JAY-ACORN-v1-" };
            T.True(tail.SequenceEqual(RngSalts.Families.TakeLast(tail.Length)), "the six frozen natural-process streams remain the tail");
            var constants = typeof(RngSalts).GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static)
                .Where(f => f.IsLiteral && !f.IsInitOnly && f.FieldType == typeof(string)).Select(f => (string)f.GetRawConstantValue()!).ToArray();
            T.Eq(constants.Length, RngSalts.Families.Count, "every string constant is a registered family");
        });

        T.Add("SDW-12 salvage: an extracted storm stem leaves the active deadwood once, the economy is unchanged, and the save still loads", () =>
        {
            var c = Enabled(StormRecipe(), economy: true);
            Advance(c);
            var before = c.ReadCompositeUiSnapshot().Readout;
            var log = before.Areas.SelectMany(a => a.Canopy.FallenDeadwood).First(d => d.Cause == StormAdapter.WindthrowCause);
            int fallenBefore = before.DeadwoodLifecycle!.Woodland.FallenCount;
            c.SetSalvage(FenceOf(c), log.DeadwoodId, SalvageChoice.KeepForUse);
            var plan = c.Approve(FenceOf(c)).View.Approved!;
            var exec = c.Execute(FenceOf(c), plan.PlanId, plan.ExecutionKey);
            T.True(exec.RefusalCode is null && exec.Execution!.Settlement is not null, "the salvage settled through the grouped harvest");
            T.True(Root(c).JayWindstorms!.ExtractedDeadwoodIds.Contains(log.DeadwoodId), "the stem is extracted");
            T.True(Root(c).Stage4!.Deadwood.Any(r => r.DeadwoodId == log.DeadwoodId), "its Stage 4 death record stays for the economy");
            T.True(c.ReadDeadwoodLifecycle()!.Active.All(s => s.DeadwoodId != log.DeadwoodId), "it is no longer deadwood in the woodland");
            var after = c.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle!.Woodland;
            T.Eq(fallenBefore - 1, after.FallenCount, "the Habitat summary drops it exactly once");
            T.True(c.ReadEconomyView().RetainedTimber.RetainedTimberCm3 > 0, "Keep for use still adds retained timber");
            var (_, bytes) = c.CaptureSaveBytes(FenceOf(c), "salvaged", 1);
            var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes));
            T.True(result.RefusalCode is null && restored.ReadDeadwoodLifecycle()!.Active.All(s => s.DeadwoodId != log.DeadwoodId),
                "the save loads with the salvaged stem gone");
            Advance(c);
            T.True(Root(c).DeadwoodLifecycle!.Active.All(s => s.DeadwoodId != log.DeadwoodId), "the next annual step evaluates it no more");
        });

        T.Add("SDW-13 browser fixture: the generated three-lane woodland save is listed by the slot store and loads with standing and fallen deadwood", () =>
        {
            string dir = newSlotDir();
            string checksum = StandingDeadwoodFixture.Write(dir);
            var slots = new SaveV3Slots(Phase1SaveSlots.OpenOrCreate(dir));
            T.True(slots.ListSlots().Contains(StandingDeadwoodFixture.SlotName), "the fixture slot is listed");
            var decoded = slots.Load(StandingDeadwoodFixture.SlotName, v2Expectation: null).V3!;
            T.Eq(checksum, decoded.Checksum, "checksum reported by the writer");
            var (session, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            var w = session.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle!.Woodland;
            T.True(result.RefusalCode is null && session.ReadView().Areas.Count == 3 && w.StandingCount > 0 && w.FallenCount > 0 &&
                   w.DecayedTotalCount > 0, "three lanes with standing, fallen and decayed deadwood");
        });

        T.Add("SDW-14 Save v3 exact chronology: a breakdown, fall or remaining volume the engine cannot produce is refused even when every other rule holds", () =>
        {
            var c = Enabled(StormRecipe(), economy: true);
            for (int y = 0; y < 51; y++) Advance(c);
            FellAndLeave(c, "MA-B");
            var (_, bytes) = c.CaptureSaveBytes(FenceOf(c), "chronology", 1);
            string json = Encoding.UTF8.GetString(bytes);
            string block = BlockOf(bytes);
            byte[] Edit(string edited) => ResealV3(json.Replace(block, edited, StringComparison.Ordinal));
            var active = Elements(block, "active");
            var completed = Elements(block, "completed");
            var state = c.ReadDeadwoodLifecycle()!;
            string TextOf(List<string> items, string id) =>
                items.Single(e => e.Contains("\"deadwoodId\":\"" + id + "\"", StringComparison.Ordinal));

            // Review finding 2: a Year 1 storm log breaks down in year 50. Its completion year edited to 2, with the ledger re-ordered
            // so the completion order, the 5% threshold, the posture and the year range all still hold.
            var storm = state.Completed.First(d => d.EntryKind == DeadwoodEntryKind.Windthrow && d.EntryYear == 1);
            T.Eq(50, storm.CompletionYear, "a Year 1 storm log breaks down in year 50");
            string stormText = TextOf(completed, storm.DeadwoodId);
            string early = stormText.Replace("\"completionYear\":50", "\"completionYear\":2", StringComparison.Ordinal);
            T.True(early != stormText, "completion year edited");
            string earlyBlock = block.Replace("\"completed\":[" + string.Join(",", completed) + "]",
                "\"completed\":[" + string.Join(",", completed.Where(e => e != stormText).Prepend(early)) + "]", StringComparison.Ordinal);
            T.True(earlyBlock != block, "ledger re-ordered");
            T.RefusesRule("broke down in year 2, but in the engine's replay of this woodland it breaks down in year 50",
                () => SaveV3Codec.Decode(Edit(earlyBlock)));

            // A remaining volume one step off its yearly trajectory, still inside the same decay stage.
            var mid = state.Active.First(s => s.Posture == DeadwoodPosture.Fallen && s.DecayStage == DeadwoodDecayStage.Moderate);
            double nudged = Math.BitDecrement(mid.RemainingVolumeM3);
            T.Eq(mid.DecayStage, DeadwoodDecay.StageForVolumes(mid.OriginalVolumeM3, nudged), "the nudged volume keeps its stage");
            string midText = TextOf(active, mid.DeadwoodId);
            T.RefusesRule("does not have the remaining volume, stage, posture and fall year of the engine's replay", () => SaveV3Codec.Decode(Edit(
                block.Replace(midText, midText.Replace(Hex64(mid.RemainingVolumeM3), Hex64(nudged), StringComparison.Ordinal), StringComparison.Ordinal))));

            // A snag's fall moved one year earlier (still after the year it died and not after the saved year).
            var fell = state.Active.First(s => s.EntryKind == DeadwoodEntryKind.NaturalDeath && s.Posture == DeadwoodPosture.Fallen &&
                s.FallYear > s.EntryYear + 1);
            string fellText = TextOf(active, fell.DeadwoodId);
            string moved = fellText.Replace("\"fallYear\":" + fell.FallYear!.Value.ToString(CultureInfo.InvariantCulture),
                "\"fallYear\":" + (fell.FallYear.Value - 1).ToString(CultureInfo.InvariantCulture), StringComparison.Ordinal);
            T.True(moved != fellText, "fall year edited");
            T.RefusesRule("does not have the remaining volume, stage, posture and fall year of the engine's replay",
                () => SaveV3Codec.Decode(Edit(block.Replace(fellText, moved, StringComparison.Ordinal))));

            // A returned-to-floor volume one step below the engine's (still within the 5% breakdown threshold).
            var done = state.Completed[^1];
            double lower = Math.BitDecrement(done.ReturnedToFloorVolumeM3);
            var record = Root(c).Stage4!.Deadwood.Single(r => r.DeadwoodId == done.DeadwoodId);
            T.True(DeadwoodDecay.IsComplete(record.EstimatedVolumeM3, lower), "still within the breakdown threshold");
            string doneText = TextOf(completed, done.DeadwoodId);
            T.RefusesRule("with its own posture, fall year and returned volume", () => SaveV3Codec.Decode(Edit(block.Replace(doneText,
                doneText.Replace(Hex64(done.ReturnedToFloorVolumeM3), Hex64(lower), StringComparison.Ordinal), StringComparison.Ordinal))));

            T.True(MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes)).Result.RefusalCode is null, "the untouched save still loads");
        });

        T.Add("SDW-15 salvage after complete breakdown: Keep and Sell are refused at the shared gate with nothing awarded, and no save can show it", () =>
        {
            var c = Enabled(StormRecipe(), economy: true);
            Advance(c);
            var stormLogs = c.ReadDeadwoodLifecycle()!.Active.Where(s => s.EntryKind == DeadwoodEntryKind.Windthrow).ToArray();
            T.True(stormLogs.Length >= 2, "the year-1 storm left at least two logs");
            // Salvaged while it still lies decaying (allowed): it leaves the woodland in year 1.
            var salvaged = stormLogs[0];
            c.SetSalvage(FenceOf(c), salvaged.DeadwoodId, SalvageChoice.KeepForUse);
            var plan = c.Approve(FenceOf(c)).View.Approved!;
            T.True(c.Execute(FenceOf(c), plan.PlanId, plan.ExecutionKey).RefusalCode is null, "a decaying storm log can be salvaged");
            for (int y = 2; y <= 50; y++) Advance(c);
            var life = c.ReadDeadwoodLifecycle()!;
            var gone = life.Completed.First(d => d.EntryKind == DeadwoodEntryKind.Windthrow && d.CompletionYear == 50);
            T.True(life.Completed.All(d => d.DeadwoodId != salvaged.DeadwoodId) && life.Active.All(s => s.DeadwoodId != salvaged.DeadwoodId),
                "the salvaged log left the woodland before it could break down");

            // Review finding 3: the same storm log after it has decayed into the forest floor.
            var before = Root(c);
            long retained = c.ReadEconomyView().RetainedTimber.RetainedTimberCm3;
            long cash = before.Economy!.CashBalanceCents;
            foreach (var choice in new[] { SalvageChoice.KeepForUse, SalvageChoice.SellAndExtract })
            {
                var refusal = T.Refuses(WindthrowWork.SalvageTargetDecayedCode, () => c.SetSalvage(FenceOf(c), gone.DeadwoodId, choice));
                T.True(refusal.Message.Contains("decayed into the forest floor", StringComparison.Ordinal) && !refusal.Message.Contains('[') &&
                       !refusal.Message.Contains("calibration", StringComparison.OrdinalIgnoreCase), choice + " after complete breakdown is refused in plain words");
            }
            T.True(ReferenceEquals(before, Root(c)), "a refused salvage order changes nothing");
            T.Refuses(WindthrowWork.SalvageTargetDecayedCode, () => WindthrowWork.RequireAvailable(before, gone.DeadwoodId));
            // The gate also guards pricing and execution: a pending order for the decayed log (as an older build could leave) is
            // refused when the Work Plan is approved and priced, before anything is settled.
            var injected = before with
            {
                JayWindstorms = before.JayWindstorms! with
                {
                    PendingSalvage = Array.AsReadOnly(new[] { new WindthrowSalvageOrder(gone.DeadwoodId, SalvageChoice.SellAndExtract) }),
                },
            };
            RootField.SetValue(c, injected);
            T.Refuses(WindthrowWork.SalvageTargetDecayedCode, () => c.Approve(FenceOf(c)));
            T.True(ReferenceEquals(injected, Root(c)), "the refused approval changed nothing");
            RootField.SetValue(c, before);
            T.Eq(retained, c.ReadEconomyView().RetainedTimber.RetainedTimberCm3, "no retained timber was awarded");
            T.Eq(cash, Root(c).Economy!.CashBalanceCents, "no timber revenue was paid");
            T.True(!Root(c).JayWindstorms!.ExtractedDeadwoodIds.Contains(gone.DeadwoodId) && c.ReadDeadwoodLifecycle()!.Completed.Contains(gone),
                "the log stays decayed into the forest floor and unextracted");

            // The woodland's own save loads; a save that shows the salvaged log as also decayed, or a salvage after breakdown, is refused.
            var (_, bytes) = c.CaptureSaveBytes(FenceOf(c), "salvage chronology", 1);
            T.True(MultiAreaContinuation.RestoreFromV3(SaveV3Codec.Decode(bytes)).Result.RefusalCode is null, "the woodland's own save loads");
            string json = Encoding.UTF8.GetString(bytes);
            string block = BlockOf(bytes);
            var completed = Elements(block, "completed");
            string goneText = completed.Single(e => e.Contains("\"deadwoodId\":\"" + gone.DeadwoodId + "\"", StringComparison.Ordinal));
            string ghost = goneText.Replace("\"deadwoodId\":\"" + gone.DeadwoodId + "\"", "\"deadwoodId\":\"" + salvaged.DeadwoodId + "\"", StringComparison.Ordinal)
                .Replace("\"treeId\":\"" + gone.TreeId + "\"", "\"treeId\":\"" + salvaged.TreeId + "\"", StringComparison.Ordinal)
                .Replace("\"areaId\":\"" + gone.AreaId + "\"", "\"areaId\":\"" + salvaged.AreaId + "\"", StringComparison.Ordinal)
                .Replace("\"completionYear\":50", "\"completionYear\":2", StringComparison.Ordinal);
            string ghostBlock = block.Replace("\"completed\":[", "\"completed\":[" + ghost + ",", StringComparison.Ordinal);
            T.RefusesRule("a salvaged stem left the woodland and cannot also have decayed into the forest floor",
                () => SaveV3Codec.Decode(ResealV3(json.Replace(block, ghostBlock, StringComparison.Ordinal))));
            var receipt = before.Economy.Settlements.Single(r => r.HarvestJob is { } job && job.StemDispositions.Any(l => l.TreeId == salvaged.TreeId));
            var late = before with
            {
                Economy = before.Economy with
                {
                    Settlements = Array.AsReadOnly(before.Economy.Settlements.Select(r => ReferenceEquals(r, receipt) ? r with { EcologicalYear = 50 } : r).ToArray()),
                },
            };
            DeadwoodLifecycleFeatureBlockCodec.RequireConsistent(before);
            T.RefusesRule("was salvaged in year 50 after it had decayed into the forest floor", () => DeadwoodLifecycleFeatureBlockCodec.RequireConsistent(late));
        });

        T.Add("SDW-16 New Woodland opt-in (Core): CreateSession keeps standing deadwood Off by default and records it only when asked; the choice survives Save v3", () =>
        {
            var (_, off) = ForestMakerGenerator.CreateSession(StormRecipe());
            T.True(off.DeadwoodModel == DeadwoodModelVersion.Disabled && Root(off).DeadwoodLifecycle is null &&
                   off.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle is null &&
                   !off.ReadView().Source.AreaModelVersion.Contains("snag-decay", StringComparison.Ordinal), "Off by default: no state, read-out or marker");
            var (_, on) = ForestMakerGenerator.CreateSession(StormRecipe(), MultiAreaModelSelection.Phase2WithEconomy,
                economy: EconomyOptions.Default, deadwoodModel: DeadwoodModelVersion.SnagDecayV1);
            T.True(on.DeadwoodModel == DeadwoodModelVersion.SnagDecayV1 && Root(on).DeadwoodLifecycle is not null &&
                   on.ReadCompositeUiSnapshot().Readout.DeadwoodLifecycle is not null &&
                   on.ReadView().Source.AreaModelVersion.EndsWith(DeadwoodLifecycleIdentity.AreaModelSuffix, StringComparison.Ordinal),
                "On when asked: state, Habitat read-out and lineage marker");
            var helper = Enabled(StormRecipe(), economy: true);
            for (int y = 0; y < 3; y++) { Advance(on); Advance(helper); }
            var codec = new DeadwoodLifecycleFeatureBlockCodec();
            T.Eq(codec.Encode(Root(helper)), codec.Encode(Root(on)), "CreateSession builds the same woodland as the explicit constructor");
            var (_, bytes) = on.CaptureSaveBytes(FenceOf(on), "opt-in", 1);
            var decoded = SaveV3Codec.Decode(bytes);
            var (back, _, result) = MultiAreaContinuation.RestoreFromV3(decoded);
            T.True(result.RefusalCode is null && back.DeadwoodModel == DeadwoodModelVersion.SnagDecayV1 &&
                   back.ReadView().Source.AreaModelVersion == on.ReadView().Source.AreaModelVersion, "the loaded woodland keeps the opt-in and lineage");
            Deep.Equal(on.ReadDeadwoodLifecycle()!.Active, back.ReadDeadwoodLifecycle()!.Active, "$.active");
            T.Bytes(bytes, FixedHeaderBytes(back, decoded.Envelope.Header), "and re-saves byte-identically");
        });

        T.Add("SDW-17 V2 restore refuses to strip an enabled lifecycle and leaves the live session intact", () =>
        {
            var recipe = StormRecipe();
            var enabled = Enabled(recipe);
            var disabled = Enabled(recipe, model: DeadwoodModelVersion.Disabled);
            Advance(enabled);
            Advance(disabled);
            var before = Root(enabled);
            var fence = FenceOf(enabled);
            T.True(before.DeadwoodLifecycle!.Active.Count > 0, "the enabled Money-Off session has live lifecycle records");

            var projection = disabled.CaptureSave(FenceOf(disabled), "V2 projection", 1);
            var v2 = Phase1SaveCodec.Decode(Phase1SaveCodec.Encode(projection), enabled.SaveExpectation());
            T.True(v2.Envelope.State.Stage4!.Deadwood.Count > 0, "the V2 projection still contains deadwood history");
            T.Refuses("SaveCannotRepresentDeadwoodLifecycle", () => enabled.Restore(fence, v2));
            T.True(ReferenceEquals(before, Root(enabled)), "refused load kept the root, recipe and lifecycle");
            T.Eq(fence, FenceOf(enabled), "refused load kept the session and revisions");
            T.Eq(3, enabled.CaptureSaveBytes(fence, "after refusal", 2).SchemaVersion, "the woodland still saves as V3");

            var markedProjection = enabled.CaptureSave(fence, "V2 with lifecycle lineage", 1);
            var markedV2 = Phase1SaveCodec.Decode(Phase1SaveCodec.Encode(markedProjection));
            var disabledBefore = Root(disabled);
            var disabledFence = FenceOf(disabled);
            T.Refuses("SaveCannotRepresentDeadwoodLifecycle", () => disabled.Restore(disabledFence, markedV2));
            T.True(ReferenceEquals(disabledBefore, Root(disabled)), "a marked V2 did not replace the Disabled root");
            T.Eq(disabledFence, FenceOf(disabled), "refusing the marked V2 kept the Disabled session and revisions");
        });

        T.Add("SDW-18 V3 restore rejects pending and approved salvage drafts for a completed Stage 5 log before publishing", () =>
        {
            var recipe = StormRecipe();
            var saved = Enabled(recipe, economy: true);
            for (int year = 0; year < 51; year++) Advance(saved);
            var lifecycle = saved.ReadDeadwoodLifecycle()!;
            var completed = lifecycle.Completed.First(stem => stem.EntryKind == DeadwoodEntryKind.Windthrow);
            var active = lifecycle.Active.First(stem => stem.EntryKind == DeadwoodEntryKind.Windthrow);
            var (_, bytes) = saved.CaptureSaveBytes(FenceOf(saved), "V3 salvage draft", 1);
            var decoded = SaveV3Codec.Decode(bytes);
            string json = Encoding.UTF8.GetString(bytes);
            string block = decoded.Envelope.Blocks[SaveV3Format.JayWindstormsBlockKey].CanonicalDataJson;

            foreach (string list in new[] { "pendingSalvage", "approvedSalvage" })
            {
                SaveV3Decoded WithDraft(string deadwoodId)
                {
                    string editedBlock = block.Replace($"\"{list}\":[]",
                        $"\"{list}\":[{{\"deadwoodId\":\"{deadwoodId}\",\"choice\":\"KeepForUse\"}}]", StringComparison.Ordinal);
                    return SaveV3Codec.Decode(ResealV3(json.Replace(block, editedBlock, StringComparison.Ordinal)));
                }

                var target = Enabled(recipe, economy: true);
                var before = Root(target);
                var fence = FenceOf(target);
                var invalid = WithDraft(completed.DeadwoodId);
                T.Refuses(WindthrowWork.SalvageTargetDecayedCode,
                    () => target.RestoreVerifiedV3IntoFreshSession(invalid, FeatureBlockRegistry.Default));
                T.True(ReferenceEquals(before, Root(target)), $"{list}: refused load kept the root");
                T.Eq(fence, FenceOf(target), $"{list}: refused load kept the session and revisions");

                var (restored, _, result) = MultiAreaContinuation.RestoreFromV3(WithDraft(active.DeadwoodId));
                T.True(result.RefusalCode is null && Root(restored).Approved is null, $"{list}: an active log loads as a draft");
                T.Eq(active.DeadwoodId, Root(restored).JayWindstorms!.PendingSalvage.Single().DeadwoodId,
                    $"{list}: the draft targets the active log");
            }
        });
    }
}

/// <summary>
/// Writes the targeted browser check's woodland: a three-lane Forest Maker woodland with standing deadwood and decay on, storms
/// and Money on, advanced 51 years (snags standing and fallen, every active stage, logs decayed into the forest floor), plus
/// one fresh felled stem left on site in Year 51. Written through the same slot store the UI server uses.
/// </summary>
internal static class StandingDeadwoodFixture
{
    internal const string SlotName = "standing-deadwood-fixture";

    internal static string Write(string directory)
    {
        var recipe = StandingDeadwoodTests.StormRecipe() with { WidthM = 60, LaneCount = 3 };
        var c = StandingDeadwoodTests.Enabled(recipe, economy: true);
        for (int y = 0; y < 51; y++) StandingDeadwoodTests.Advance(c);
        StandingDeadwoodTests.FellAndLeave(c, "MA-B");
        var (_, bytes) = c.CaptureSaveBytes(StandingDeadwoodTests.FenceOf(c), "Standing deadwood fixture", 1);
        var slots = new SaveV3Slots(Phase1SaveSlots.OpenOrCreate(directory));
        var saved = slots.Save(SlotName, bytes, replaceExisting: false);
        return saved.Checksum;
    }
}
