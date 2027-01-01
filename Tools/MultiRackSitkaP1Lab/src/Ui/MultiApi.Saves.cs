using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http;
using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    // ---- Phase 1 Save v2 & Phase 2A-2 Save v3 (C-V3) -------------------------------------------------------------------

    private const string MyCheckpoint = "my-stage3";
    private const string AgentCheckpoint = "agent-stage3";

    // A separate store keeps even an ordinary slot called "my-stage3" independent of the checkpoint.
    private SaveV3Slots CheckpointStore(string? slot)
    {
        if (slot != MyCheckpoint)
            throw new P1Refusal("CheckpointUnknown", "Only My Stage 3 Checkpoint can be changed.");
        try
        {
            return new SaveV3Slots(Phase1SaveSlots.OpenOrCreate(Path.Combine(saveV3Slots.Directory, "checkpoints")));
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException)
        {
            throw new P1Refusal("CheckpointUnavailable", "Cannot open the local checkpoint folder.");
        }
    }

    private static void RequireStageThree(MultiSessionState stand, int year, bool agent = false)
    {
        if (year < 8 || (agent && year != 8) || stand.Recipe is null || !Year0RackClearance.AppliesTo(stand.Recipe)
            || stand.Session.SelectedModels.IsEconomyEnabled || IsScenarioOneReplicaState(stand))
            throw new P1Refusal("CheckpointWrongStand", "Stage 3 needs a Scenario 1 woodland at Year 8 or later.");
    }

    private MultiDecodedSave ReadCheckpoint(string? slot)
    {
        MultiDecodedSave save;
        try
        {
            save = slot == AgentCheckpoint
                ? SaveV3Codec.DecodeAny(MultiEmbeddedAsset("SitkaP1.Ui.agent-stage3.ccf2d.json"))
                : CheckpointStore(slot).Load(MyCheckpoint, v2Expectation: null);
        }
        catch (InvalidOperationException)
        {
            throw new P1Refusal("CheckpointUnavailable", "The Agent Stage 3 Checkpoint is missing from this build.");
        }
        if (save.V3 is null || save.BuiltInStand is not null)
            throw new P1Refusal("CheckpointIncompatible", "This checkpoint is not a self-contained Scenario 1 woodland.");
        return save;
    }

    private Task ReadCheckpointAsync(HttpContext context)
    {
        try
        {
            lock (multiHost.SyncLock)
            {
                var store = CheckpointStore(MyCheckpoint);
                var info = store.Inspect(MyCheckpoint);
                var header = info.PrimaryExists && info.PrimaryRefusal is null
                    ? store.Load(MyCheckpoint, v2Expectation: null).Header : null;
                return WriteJsonAsync(context, 200, new
                {
                    exists = info.PrimaryExists, year = header?.EcologicalYear, savedUtc = header?.SavedUtc,
                    recoverable = info.PrimaryRefusal is not null && info.BackupExists && info.BackupRefusal is null,
                });
            }
        }
        catch (P1Refusal refusal)
        {
            return WriteJsonAsync(context, 409, new { refusal = new Notice(refusal.Code, refusal.Message) });
        }
    }

    // Lists every server-managed slot (v2 and v3). Valid self-contained v3 Forest Maker saves (Money On or Off) show
    // status="valid" and canLoad=true even when another stand is currently open (loading swaps the host atomically);
    // built-in stand saves (old v2 files, and v3 files with a builtInStand block) require an exact identity match with the
    // active built-in Money-Off stand and are "incompatible" anywhere else. Built-in Economy sessions surface
    // SaveEconomyRequiresV3 while still listing loadable v3 Forest Maker slots.
    private Task ReadMultiSavesAsync(HttpContext context)
    {
        var slots = new List<MultiSlotInfo>();
        Phase1SaveExpectation? expectation = null;
        bool economyEnabled;
        bool isForestMaker;
        MultiAreaContinuation activeSession;
        lock (multiHost.SyncLock)
        {
            var active = multiHost.Current;
            activeSession = active.Session;
            economyEnabled = active.Session.SelectedModels.IsEconomyEnabled;
            isForestMaker = active.Session.IsForestMaker;
            if (!economyEnabled)
                expectation = active.Session.SaveExpectation();
        }
        foreach (string slot in saveV3Slots.ListSlots())
        {
            var inspection = saveV3Slots.Inspect(slot);
            string status = "corrupt";
            string? refusal = inspection.PrimaryRefusal;
            string? label = null, savedUtc = null, models = null, experimentId = null;
            int? year = null;
            int? schemaVersion = inspection.PrimarySchemaVersion;
            bool? slotEconomyEnabled = null;
            if (!inspection.PrimaryExists)
            {
                status = "missing";
                refusal = "SlotMissing";
            }
            else if (inspection.PrimaryRefusal == "SaveBuiltInStandUnknown")
            {
                // A built-in stand this build does not have: not loadable here, but not damaged either.
                status = "incompatible";
            }
            else if (inspection.PrimaryRefusal is null)
            {
                try
                {
                    if (inspection.PrimarySchemaVersion == SaveV3Format.SchemaVersionV3)
                    {
                        var loadedV3 = saveV3Slots.Load(slot, v2Expectation: null);
                        // A built-in stand save loads only into its own open built-in stand; a Forest Maker save anywhere.
                        if (loadedV3.BuiltInStand is not null)
                            activeSession.RequireBuiltInV3Loadable(loadedV3.V3!);
                        else
                            _ = SaveV3Codec.VerifyRecipeGenesis(loadedV3.V3!);
                        var header = loadedV3.Header;
                        status = "valid";
                        refusal = null;
                        label = header.Label;
                        year = header.EcologicalYear;
                        savedUtc = header.SavedUtc;
                        models = header.Models.ToString();
                        experimentId = header.Genesis.ExperimentId;
                        slotEconomyEnabled = loadedV3.BuiltInStand is not null ? false : loadedV3.V3!.GenesisRecipe?.EconomyEnabled;
                    }
                    else if (expectation is null)
                    {
                        var loadedV2 = saveV3Slots.Load(slot, v2Expectation: null);
                        var header = loadedV2.Header;
                        status = "incompatible";
                        refusal = "SaveEconomyRequiresV3";
                        label = header.Label;
                        year = header.EcologicalYear;
                        savedUtc = header.SavedUtc;
                        models = header.Models.ToString();
                        experimentId = header.Genesis.ExperimentId;
                    }
                    else
                    {
                        var loadedV2 = saveV3Slots.Load(slot, expectation);
                        var header = loadedV2.Header;
                        status = "valid";
                        refusal = null;
                        label = header.Label;
                        year = header.EcologicalYear;
                        savedUtc = header.SavedUtc;
                        models = header.Models.ToString();
                        experimentId = header.Genesis.ExperimentId;
                    }
                }
                catch (P1Refusal failure)
                {
                    status = IsIdentityRefusal(failure.Code) ? "incompatible" : "corrupt";
                    refusal = failure.Code;
                }
            }
            bool primaryVerifies = inspection.PrimaryExists && inspection.PrimaryRefusal is null;
            bool backupLoadable = inspection.BackupExists && inspection.BackupRefusal is null;
            bool recoverable = !primaryVerifies && backupLoadable && !IsUnknownBuiltInStand(inspection);
            slots.Add(new MultiSlotInfo(slot, label, year, savedUtc, models, status, status == "valid",
                inspection.BackupExists, backupLoadable, recoverable, refusal,
                schemaVersion, experimentId, slotEconomyEnabled));
        }
        Notice? topRefusal = economyEnabled && !isForestMaker
            ? new Notice("SaveEconomyRequiresV3", EconomyBuiltInSaveBlockedNote)
            : null;
        return WriteJsonAsync(context, StatusCodes.Status200OK, new MultiSavesPayload(slots.AsReadOnly(), topRefusal));
    }

    // Saves the current fenced session into a named slot as C-V3: with a builtInStand block for MA-1 / MA-1-MIXED (Money Off
    // only) and a genesisRecipe block for Forest Maker stands.
    // Lock order (the only one used anywhere): multiHost.SyncLock first, then the save-slot lock. Recover uses the same order,
    // and no path takes a slot lock and then multiHost.SyncLock, so Save and Recover on one slot can never deadlock.
    private async Task MultiSaveAsync(HttpContext context, bool checkpoint)
    {
        var request = await ReadMultiRequestAsync<MultiSaveRequest>(context, MultiSaveMembers);
        if (request is null) return;
        string slot = request.Slot!;
        string label = string.IsNullOrEmpty(request.Label) ? slot : request.Label;
        try
        {
            Core.WoodlandImport.Inspection.BuiltInWoodlandEntry? inspectionBlock;
            int schemaVersion = 0;
            byte[] bytes = Array.Empty<byte>();
            Phase1SlotSaveResult? result = null;
            lock (multiHost.SyncLock)
            {
                // Commit-time survey check first (the body is already read): a blocked Save is refused before it reads any
                // slot metadata, so it cannot answer SlotExists or touch the slot. The slot work and the write then stay
                // inside this lock, so a save can never land on disk after a survey inspection has opened.
                inspectionBlock = InspectionBlockerLocked();
                if (inspectionBlock is null)
                {
                    if (checkpoint)
                        RequireStageThree(multiHost.Current, multiHost.Current.Session.ReadView().Source.EcologicalYear);
                    var store = checkpoint ? CheckpointStore(slot) : saveV3Slots;
                    using (store.LockSlot(slot))
                    {
                        var (exists, generation) = store.NextGeneration(slot);
                        if (exists && !request.ReplaceExisting)
                            throw new P1Refusal("SlotExists",
                                "slot '" + slot + "' already holds a save; replacing it needs explicit confirmation");

                        var capturedState = multiHost.Current;
                        // A Scenario 1 Replica keeps its free-play identity through Save -> Load (label marker, see
                        // MultiApi.Demo1Builder.cs); every other woodland saves its label without that marker, so no other
                        // save can ever be read back as a replica (Repair 1, REV-04).
                        string savedLabel = IsScenarioOneReplicaState(capturedState)
                            ? ScenarioOneReplicaSaveLabel(label)
                            : WithoutScenarioOneReplicaSaveMarker(label, slot);
                        (schemaVersion, bytes) = capturedState.Session.CaptureSaveBytes(request.Fence!, savedLabel, generation);
                        var marker = capturedState.Session.ProgressMarker();
                        result = store.Save(slot, bytes, request.ReplaceExisting);
                        // Publish before unlocking so survey load and later saves see the completed save.
                        multiHost.MarkPersisted(capturedState, marker);
                    }
                }
            }
            if (inspectionBlock is not null)
            {
                await WriteInspectionCommitRefusalAsync(context, inspectionBlock);
                return;
            }

            Interlocked.Increment(ref savesWritten);
            var header = SaveV3Codec.DecodeAny(bytes).Header;
            await WriteJsonAsync(context, StatusCodes.Status200OK, new MultiSavePayload(new MultiSaveOutcome(result!.SlotName,
                result.Status == Phase1SlotCommitStatus.DurablyCommitted ? "durablyCommitted" : "durabilityUnconfirmed",
                result.BackupUpdated, result.Checksum, result.Bytes, header.SaveGeneration, header.Label, header.EcologicalYear,
                header.SavedUtc, schemaVersion), null));
        }
        catch (P1Refusal refusal)
        {
            await WriteJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiSavePayload(null, new Notice(refusal.Code, refusal.Message)));
        }
    }

    // Loads either a built-in stand save (an old frozen Save v2 slot, or a C-V3 slot with a builtInStand block) into the
    // matching open built-in session, or a self-contained Forest Maker C-V3 slot (regenerating the stand from its embedded
    // recipe, restoring all state + blocks, and atomically swapping the host).
    private async Task MultiLoadAsync(HttpContext context, bool checkpoint)
    {
        var request = await ReadMultiRequestAsync<MultiLoadRequest>(context, MultiLoadMembers);
        if (request is null) return;
        var capturedState = multiHost.Current;
        MultiDecodedSave? loaded = null;
        P1Refusal? loadFailure = null;
        try
        {
            loaded = checkpoint ? ReadCheckpoint(request.Slot) : saveV3Slots.Load(request.Slot!, v2Expectation: null);
        }
        catch (P1Refusal refusal)
        {
            loadFailure = refusal;
        }

        MultiAreaLoadResult result;
        MultiAreaCompositeUiSnapshot snapshot;
        MultiSessionState current;
        MultiSessionState? staged = null;
        int totalRecordedYears;
        bool economyEnabled;
        MultiEconomySnapshotDto? economy;
        bool hasUnsavedProgress;
        string experimentBadge;
        MultiWoodlandRecipeDto? recipeDto;
        int genesisStems;

        lock (multiHost.SyncLock)
        {
            var activeState = multiHost.Current;
            if (!ReferenceEquals(activeState, capturedState))
            {
                activeState.InvalidateAssessmentCache();
                result = new MultiAreaLoadResult(activeState.Session.ReadView(), 0, null,
                    "PlayerSessionMismatch", "the active session changed before load could commit; nothing changed");
            }
            else if (loadFailure is not null)
            {
                activeState.InvalidateAssessmentCache();
                result = new MultiAreaLoadResult(activeState.Session.ReadView(), 0, null, loadFailure.Code, loadFailure.Message);
            }
            else if (loaded!.SchemaVersion == Phase1SaveFormat.SchemaVersion)
            {
                // Save v2 restores in place into the same session instance (potentially to an earlier revision): invalidate cache.
                activeState.InvalidateAssessmentCache();
                try
                {
                    result = activeState.Session.Restore(request.Fence!, loaded.V2!);
                    multiHost.MarkPersisted(activeState, activeState.Session.ProgressMarker());
                }
                catch (P1Refusal refusal)
                {
                    result = new MultiAreaLoadResult(activeState.Session.ReadView(), 0, null, refusal.Code, refusal.Message);
                }
                activeState.InvalidateAssessmentCache();
            }
            else if (loaded.BuiltInStand is not null)
            {
                // Built-in stand Save v3: restored in place into the matching open built-in stand, exactly like a v2 load.
                activeState.InvalidateAssessmentCache();
                try
                {
                    result = activeState.Session.RestoreBuiltInV3(request.Fence!, loaded.V3!);
                    multiHost.MarkPersisted(activeState, activeState.Session.ProgressMarker());
                }
                catch (P1Refusal refusal)
                {
                    result = new MultiAreaLoadResult(activeState.Session.ReadView(), 0, null, refusal.Code, refusal.Message);
                }
                activeState.InvalidateAssessmentCache();
            }
            else
            {
                // Self-contained Save v3 load: check fence + required unsaved confirmation (missing or false refuses), build candidate, then swap.
                try
                {
                    activeState.Session.RequireCurrentFence(request.Fence!);
                    if (activeState.HasUnsavedProgress && request.ConfirmDiscardUnsaved != true)
                        throw new P1Refusal("WoodlandUnsavedProgress", "Discard unsaved progress and load this saved woodland?");
                    var (restoredSession, restoredExperiment, loadResult) = MultiAreaContinuation.RestoreFromV3(loaded.V3!);
                    var candidate = WithScenarioOneReplicaBadgeIfSaved(
                        MultiSessionHost.WrapRestoredV3(restoredSession, restoredExperiment), loaded.Header.Label);
                    if (checkpoint)
                    {
                        RequireStageThree(candidate, loaded.Header.EcologicalYear, request.Slot == AgentCheckpoint);
                        staged = candidate;
                    }
                    else multiHost.SwapLocked(candidate);
                    result = loadResult;
                }
                catch (P1Refusal refusal)
                {
                    activeState.InvalidateAssessmentCache();
                    result = new MultiAreaLoadResult(activeState.Session.ReadView(), 0, null, refusal.Code, refusal.Message);
                }
            }

            // A committed load replaces the playable woodland, so it also ends any survey inspection (same lock, same commit).
            if (result.RefusalCode is null && staged is null) ClearInspectionLocked();

            current = staged ?? multiHost.Current;
            snapshot = current.Adapter.ReadCompositeUiSnapshot();
            totalRecordedYears = current.Session.ReadHistoryIndex(pageSize: 1).TotalRecordedYears;
            economyEnabled = current.Session.SelectedModels.IsEconomyEnabled;
            economy = TryBuildEconomySnapshot(current.Session, snapshot.View);
            hasUnsavedProgress = current.HasUnsavedProgress;
            experimentBadge = current.Badge;
            recipeDto = current.Recipe is null ? null : ProjectRecipeDto(current.Recipe);
            genesisStems = current.Session.GenesisStemCount;
        }

        var budget = ActiveStandBudget(snapshot.View.Areas.Count, genesisStems);
        var info = result.RefusalCode is null ? new MultiLoadInfo(result.DraftOrderCount, result.Checksum!) : null;
        var notice = NoticeOf(result.RefusalCode, result.RefusalMessage);
        var bounded = SerializeBoundedMultiView(snapshot, totalRecordedYears, reviewPreview: null, out byte[] rawBytes,
            economyEnabled, economy, budget, hasUnsavedProgress, recipeDto,
            envelopeSerializer: frame => JsonSerializer.SerializeToUtf8Bytes(new MultiLoadPayload(frame.View, frame.Scenes,
                MultiLabels, frame.Stage4, frame.Ecology, info, notice,
                frame.HistoryTruncated, totalRecordedYears, frame.ProjectionCompacted, frame.Stage4Compacted,
                frame.PayloadBudgetExceeded, economyEnabled, economy, hasUnsavedProgress, experimentBadge, recipeDto,
                frame.PruneLogTruncated), ResponseJson),
            sessionState: current);
        // A checkpoint is ready only when its whole two-rack reply fits. Recheck authority after serialization.
        if (staged is not null && !bounded.PayloadBudgetExceeded && rawBytes.Length <= budget.HardMaxViewBytes)
        {
            try
            {
                lock (multiHost.SyncLock)
                {
                    if (!ReferenceEquals(multiHost.Current, capturedState))
                        throw new P1Refusal("PlayerSessionMismatch", "The active woodland changed. Try again.");
                    capturedState.Session.RequireCurrentFence(request.Fence!);
                    multiHost.SwapLocked(staged);
                    ClearInspectionLocked();
                    walk = null;
                }
            }
            catch (P1Refusal refusal)
            {
                await WriteJsonAsync(context, 409, new { refusal = new Notice(refusal.Code, refusal.Message) });
                return;
            }
        }
        await WriteBoundedBytesAsync(context, StatusOf(result.RefusalCode), rawBytes, budget, bounded.PayloadBudgetExceeded);
    }

    private async Task MultiRecoverAsync(HttpContext context, bool checkpoint)
    {
        var request = await ReadMultiRequestAsync<MultiSlotRequest>(context, MultiRecoverMembers);
        if (request is null) return;
        try
        {
            Phase1SlotSaveResult? result = null;
            Core.WoodlandImport.Inspection.BuiltInWoodlandEntry? inspectionBlock;
            lock (multiHost.SyncLock)
            {
                // Commit-time survey check (the body is already read); the slot file changes only inside this lock.
                // Lock order: multiHost.SyncLock, then RecoverFromBackup takes the slot lock — the same order as Save.
                inspectionBlock = InspectionBlockerLocked();
                if (inspectionBlock is null)
                {
                    // Save also holds multiHost.SyncLock, so the primary cannot change between this check and the restore.
                    var store = checkpoint ? CheckpointStore(request.Slot) : saveV3Slots;
                    if (IsUnknownBuiltInStand(store.Inspect(request.Slot!)))
                        throw new P1Refusal("SlotPrimaryIncompatible", "slot '" + request.Slot +
                            "' holds a save of a built-in stand this build does not have, most likely from a newer build; " +
                            "restoring its backup would overwrite that save, so nothing was changed");
                    result = store.RecoverFromBackup(request.Slot!);
                }
            }
            if (inspectionBlock is not null)
            {
                await WriteInspectionCommitRefusalAsync(context, inspectionBlock);
                return;
            }
            await WriteJsonAsync(context, StatusCodes.Status200OK,
                new MultiRecoverPayload(result!.SlotName, result.Checksum, result.Bytes, null));
        }
        catch (P1Refusal refusal)
        {
            await WriteJsonAsync(context, StatusCodes.Status409Conflict,
                new MultiRecoverPayload(request.Slot!, null, null, new Notice(refusal.Code, refusal.Message)));
        }
    }

    // A primary naming a built-in stand this build does not have is listed "incompatible", not damaged: it is most likely a
    // newer build's save. Restoring the backup over it would destroy that save, so the restore is neither offered nor
    // performed (refusing leaves both files on disk). Damaged primaries (any other refusal) stay recoverable as before.
    private static bool IsUnknownBuiltInStand(MultiSlotInspection inspection) =>
        inspection.PrimaryExists && inspection.PrimaryRefusal == "SaveBuiltInStandUnknown";

    private static bool IsIdentityRefusal(string code) =>
        code is "SaveModelMismatch" or "SaveGenesisMismatch" or "SaveLineageMismatch"
            or "SaveEconomyRequiresV3" or "SaveRequiredBlockMissing" or "SaveRecipeUnsupported"
            or "SaveBuiltInStandMismatch" or "SaveBuiltInStandUnknown";

    private sealed record MultiSaveRequest(MultiAreaFence? Fence, string? Slot, string? Label, bool ReplaceExisting);

    private sealed record MultiLoadRequest(MultiAreaFence? Fence, string? Slot, bool? ConfirmDiscardUnsaved = null);

    private sealed record MultiSlotRequest(string? Slot);

    private sealed record MultiSlotInfo(string Slot, string? Label, int? EcologicalYear, string? SavedUtc, string? Models,
        string Status, bool CanLoad, bool BackupExists, bool BackupLoadable, bool Recoverable, string? RefusalCode,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] int? SchemaVersion = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? ExperimentId = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? EconomyEnabled = null);

    private sealed record MultiSavesPayload(IReadOnlyList<MultiSlotInfo> Slots, Notice? Refusal);

    private sealed record MultiSaveOutcome(string Slot, string Status, bool BackupUpdated, string Checksum, long Bytes,
        long SaveGeneration, string Label, int EcologicalYear, string SavedUtc, int SchemaVersion);

    private sealed record MultiSavePayload(MultiSaveOutcome? Saved, Notice? Refusal);

    private sealed record MultiLoadInfo(int DraftOrderCount, string Checksum);

    private sealed record MultiLoadPayload(object View, object Scenes,
        IReadOnlyDictionary<string, string> Labels, object? Stage4, MultiAreaEcologyDto? Ecology, MultiLoadInfo? Restored,
        Notice? Refusal, bool HistoryTruncated = false, int TotalRecordedYears = 0,
        bool ProjectionCompacted = false, bool Stage4Compacted = false, bool PayloadBudgetExceeded = false,
        bool EconomyEnabled = false,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiEconomySnapshotDto? Economy = null,
        bool HasUnsavedProgress = false,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? ExperimentBadge = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] MultiWoodlandRecipeDto? Recipe = null,
        [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool PruneLogTruncated = false);

    private sealed record MultiRecoverPayload(string Slot, string? Checksum, long? Bytes, Notice? Refusal);
}
