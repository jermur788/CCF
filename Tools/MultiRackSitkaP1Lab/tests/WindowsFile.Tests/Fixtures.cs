using SitkaP1.Core;
using SitkaP1.Core.Phase1;
using SitkaP1.Core.Saves;
using SitkaP1.Core.Tests;

internal static class Fixtures
{
    internal static System.Text.Json.JsonElement Pins() => System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>(
        File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "frozen-anchors.json")));
    internal static MultiAreaContinuation BuiltIn() =>
        new(MultiAreaGenerator.Generate(), MultiAreaModelSelection.Phase2);

    internal static MultiAreaFence Fence(MultiAreaContinuation session)
    {
        var view = session.ReadView();
        return new(view.SessionId, view.Source, view.PlanStateRevision);
    }

    internal static byte[] Capture(bool forestMaker)
    {
        var session = forestMaker
            ? ForestMakerGenerator.CreateSession(ForestMakerPresets.ByPresetId(ForestMakerPresets.PrimaryPresetId)).Session
            : BuiltIn();
        session.Advance(Fence(session), consentToCancelWork: true);
        var capture = session.CaptureSave(Fence(session), "Linux reference", 1);
        var fixedTime = capture with { Header = capture.Header with { SavedUtc = "2026-12-16T00:00:00Z" } };
        return forestMaker ? SaveV3Codec.Encode(fixedTime, Stage5Support.Root(session)) : Phase1SaveCodec.Encode(fixedTime);
    }

    internal static void Write(string directory)
    {
        if (!OperatingSystem.IsLinux()) throw new PlatformNotSupportedException();
        var store = new SaveV3Slots(Phase1SaveSlots.OpenOrCreate(directory));
        store.Save("linux-v2", Capture(false), false);
        store.Save("linux-v3", Capture(true), false);
    }
}
