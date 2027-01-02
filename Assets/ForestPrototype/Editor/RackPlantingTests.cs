using System.Linq;
using System.Net;
using System.Net.Http;
using UnityEngine;
using UnityEngine.UIElements;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using Bridge = RackSessionTests.Bridge;

public sealed class RackPlantingTests
{
    static Bridge Free()
    {
        var bridge = new Bridge { Live = true };
        bridge.Data["objective"] = null;
        bridge.Data["rack"]["areaId"] = "MA-A";
        return bridge;
    }

    [Test]
    public void AFreeWalkChecksCapabilitiesBeforeOfferingPlanting()
    {
        var bridge = Free();
        RackSessionTests.Run(bridge, session =>
        {
            Assert.That(bridge.Calls, Does.Contain("GET status"));
            Assert.That(session.CanMark, Is.True);
            return Task.CompletedTask;
        });
    }

    static Bridge Enabled(string refusal = null)
    {
        var b = Free();
        b.Capabilities = JObject.FromObject(new { draftPlanting = true, draftPlantingRemoval = true });
        b.Planting = body => Reply(b, body, refusal);
        return b;
    }

    static HttpResponseMessage Reply(Bridge b, JObject body, string refusal = null)
    {
        bool ok = refusal == null;
        var item = (JObject)body["planting"][0].DeepClone();
        item["accepted"] = ok;
        item["orderId"] = ok ? "P2W0001" : null;
        item["code"] = refusal ?? "Accepted";
        if (ok) b.Data["fence"]["planStateRevision"] = (int)b.Data["fence"]["planStateRevision"] + 1;
        var reply = JObject.FromObject(new {
            requestId = body["requestId"], fence = b.Data["fence"],
            accepted = 0, rejected = 0, results = new JArray(),
            planting = new { accepted = ok ? 1 : 0, rejected = ok ? 0 : 1, results = new JArray(item) }
        });
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(reply.ToString()) };
    }

    static Bridge AtPin(string objective = null, string refusal = null)
    {
        var b = Enabled(refusal);
        b.Data["fence"]["source"]["ecologicalYear"] = 8;
        b.Data["walk"]["groundPin"] = JObject.FromObject(new { x = 10, z = 12, rackId = "MA-A" });
        if (objective != null) b.Data["objective"] = new JObject { ["id"] = objective };
        return b;
    }

    [TestCase(null)]
    [TestCase("s1-gap")]
    [TestCase("future-planting")]
    public void MarkingWalkCountsOnlyConfirmedBeechNearThePin(string objective)
    {
        var b = AtPin(objective);
        RackSessionTests.Run(b, async session =>
        {
            Task Idle() => RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.CanMark && session.CanPlant, Is.True);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            Assert.That(session.Plant("sessile-oak", 10, 12), Is.True);
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            session.Undo();
            await Idle();
            Assert.That(session.Plant("beech", 10.8f, 12.8f), Is.True);
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Elsewhere));
            session.Undo();
            await Idle();
            var held = b.Hold("proposals", 5);
            Assert.That(session.Plant("beech", 10, 13), Is.True);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            held.SetResult(true);
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Complete));
            session.Undo();
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
        });
    }

    static JObject Draft(string id = "P2W0004", float x = 10, string species = "beech",
        string state = "pending", string kind = "Plant") => JObject.FromObject(new {
            kind, orderId = id, areaId = "MA-A", speciesId = species, xM = x, zM = 12, state
        });

    static JObject Sapling(float x = 10, string species = "EuropeanBeech") => JObject.FromObject(new {
        id = "PJ0001", species, xM = x, zM = 12, heightM = .6, hasShelter = false, shelterActive = false
    });

    static JObject OakLesson() =>
        JObject.Parse("{id:'s1-04-expanding-light',stage:4,plantSpeciesId:'sessile-oak'}");

    [TestCase("null")]
    [TestCase("[]")]
    [TestCase("{id:'s1-04-expanding-light',stage:4}")]
    [TestCase("{id:'s1-04-expanding-light',stage:4,plantSpeciesId:'beech'}")]
    [TestCase("{id:'s1-04-expanding-light',stage:'4',plantSpeciesId:'sessile-oak'}")]
    [TestCase("{id:'s1-04-expanding-light',stage:5,plantSpeciesId:'sessile-oak'}")]
    [TestCase("{id:'unknown',stage:4,plantSpeciesId:'sessile-oak'}")]
    public void InvalidOrUnknownLessonKeepsTheOriginalWaymark(string lesson)
    {
        var b = AtPin();
        b.Data["walk"]["lesson"] = JToken.Parse(lesson);
        b.Data["plannedPlanting"] = new JArray(Draft());
        RackSessionTests.Run(b, session =>
        {
            Assert.That(session.CanPlant, Is.True);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Planned));
            Assert.That(session.TargetSpeciesId, Is.EqualTo("beech"));
            return Task.CompletedTask;
        });
    }

    [Test]
    public void OakLessonCountsOnlyMatchingOrdersAndKeepsTheDistantOneAfterLift()
    {
        var b = AtPin();
        b.Data["walk"]["lesson"] = OakLesson();
        b.Data["plantedSaplings"] = new JArray(Sapling());
        b.Data["plannedPlanting"] = new JArray(Draft());
        b.Planting = body => GroupReply(b, body, null);
        RackSessionTests.Run(b, async session =>
        {
            Task Idle() => RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            Assert.That(session.Plant("beech", 10, 12.6f), Is.True);
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            session.Undo();
            await Idle();
            Assert.That(session.Plant("sessile-oak", 12, 12), Is.True);
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Elsewhere));
            b.Planting = body => Reply(b, body);
            Assert.That(session.Plant("sessile-oak", 11, 12), Is.True);
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Complete));
            Assert.That(session.Lift("P2W0001"), Is.True);
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Elsewhere));
            b.Planting = body => GroupReply(b, body, null);
            session.Undo();
            await Idle();
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
        });
    }

    [TestCase("earlier walk")]
    [TestCase("Stand Map")]
    [TestCase("approved")]
    [TestCase("approved observation")]
    [TestCase("executed")]
    [TestCase("Stand Map", true)]
    [TestCase("approved observation", true)]
    [TestCase("executed", true)]
    public void ReopeningRecognisesTheTargetWithoutGrantingNewEdits(string source, bool oak = false)
    {
        bool approved = source.StartsWith("approved");
        var b = AtPin(source == "approved" ? "s1-gap" : null);
        if (oak) b.Data["walk"]["lesson"] = OakLesson();
        b.Data["workPlanApproved"] = approved;
        if (source == "approved observation") b.Data["walk"]["mode"] = "observe";
        if (source == "executed") b.Data["plantedSaplings"] = new JArray(Sapling(species: oak ? "SessileOak" : "EuropeanBeech"));
        else b.Data["plannedPlanting"] = new JArray(Draft(source == "Stand Map" ? "map" : "P2W0004",
            x: 11, species: oak ? "sessile-oak" : "beech", state: approved ? "approved" : "pending"));
        RackSessionTests.Run(b, session =>
        {
            Assert.That(session.Goal, Is.EqualTo(source == "executed" ? PlantingGoal.Planted : PlantingGoal.Planned));
            Assert.That(session.CanPlant, Is.EqualTo(!approved));
            Assert.That(session.CanMark, Is.EqualTo(!approved));
            Assert.That(session.Teaching, Is.False);
            Assert.That(session.Lift("P2W0004"), Is.False);
            session.Undo();
            if (approved) Assert.That(session.Plant("beech", 9, 12), Is.False);
            Assert.That(b.Proposals, Is.Empty);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void EarlierOakShelterAndDistantBeechAreNeitherDoneNorJustAdded()
    {
        var b = AtPin();
        b.Data["plannedPlanting"] = new JArray(Draft("oak", species: "sessile-oak"),
            Draft("cover", kind: "Shelter"), Draft("elsewhere", x: 11.01f));
        b.Data["plantedSaplings"] = new JArray(Sapling(8), Sapling(10, "SessileOak"));
        RackSessionTests.Run(b, session =>
        {
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            return Task.CompletedTask;
        });
    }

    [TestCase(false)]
    [TestCase(true)]
    public void RefreshedSnapshotDropsClearedOrdersAndDeadSaplings(bool executed)
    {
        var b = AtPin();
        string list = executed ? "plantedSaplings" : "plannedPlanting";
        b.Data[list] = new JArray(executed ? Sapling() : Draft());
        b.Planting = body =>
        {
            if (b.Proposals.Count > 1) return Reply(b, body);
            // The server omits dead juveniles and removed drafts entirely.
            b.Data[list] = new JArray();
            b.Data["fence"]["planStateRevision"] = 2;
            return new HttpResponseMessage(HttpStatusCode.Conflict) {
                Content = new StringContent("{refusal:{code:'PlayerPlanStateStale'}}") };
        };
        RackSessionTests.Run(b, async session =>
        {
            Assert.That(session.Goal, Is.EqualTo(executed ? PlantingGoal.Planted : PlantingGoal.Planned));
            Assert.That(session.Plant("sessile-oak", 6, 8), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
        });
        RackSessionTests.Run(AtPin(), session =>
        {
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            return Task.CompletedTask;
        });
    }

    [TestCase("draft", true)]
    [TestCase("living", false)]
    [TestCase("none", true)]
    public void RemovingThisWalksBeechLeavesAnyEarlierMatchIntact(string earlier, bool lift)
    {
        var b = AtPin();
        if (earlier == "draft") b.Data["plannedPlanting"] = new JArray(Draft());
        if (earlier == "living") b.Data["plantedSaplings"] = new JArray(Sapling());
        RackSessionTests.Run(b, async session =>
        {
            var before = session.Goal;
            Assert.That(session.Plant("beech", 10.75f, 12), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.Goal, Is.EqualTo(earlier == "none" ? PlantingGoal.Complete : before));
            if (lift) Assert.That(session.Lift("P2W0001"), Is.True);
            else session.Undo();
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(b.Proposals.Count, Is.EqualTo(2));
            Assert.That(session.Goal, Is.EqualTo(before));
        });
    }

    [TestCase(true, false)]
    [TestCase(false, false)]
    [TestCase(false, true)]
    [TestCase(true, false, true)]
    [TestCase(false, true, true)]
    public void ExistingTargetShowsATickAndReturnWithoutAskingForAnother(bool approved, bool executed, bool oak = false)
    {
        var root = new VisualElement();
        var hud = new RackWalkHud(root);
        var display = new RackDisplay();
        var map = new RackMapSummary(0, new Rect(0, 0, 20, 40), new RackCrown[0]);
        hud.Render(new RackHudState(0, 1, 1, !approved, false, false, false, false, false,
            null, null, null, null, null, null, null, null, null, RackPage.Hidden, default, default,
            Vector2.zero, Vector2.up, display, new[] { map }, RackStep.Free, false, null, null, null,
            0, Vector3.zero, canPlant: !approved, targetSpeciesId: oak ? "sessile-oak" : "beech",
            plantingGoal: executed ? PlantingGoal.Planted : PlantingGoal.Planned));
        var tasks = root.Q(className: "walk-objectives");
        Assert.That(tasks.Q(className: "objective-done"), Is.Not.Null);
        var labels = tasks.Query<Label>().ToList().Select(l => l.text).ToArray();
        string name = oak ? "Sessile oak" : "European beech";
        Assert.That(labels, Does.Contain(executed ? $"A {name} is growing at the waymark." :
            $"A {name} is already in the Work Plan."));
        Assert.That(labels, Does.Contain("[Esc] → Return to Stand Map"));
        Assert.That(display.ReturnRequested, Is.True);
    }

    [TestCase(false)]
    [TestCase(true)]
    [TestCase(false, true)]
    [TestCase(true, true)]
    public void AValidatedNeighbourPinCanGuideButCannotMoveThePlantingRack(bool planned, bool oak = false)
    {
        var b = AtPin("s1-gap");
        if (oak) b.Data["walk"]["lesson"] = OakLesson();
        var orders = new JArray();
        if (planned)
        {
            var order = Draft(x: 25, species: oak ? "sessile-oak" : "beech");
            order["areaId"] = "MA-B";
            orders.Add(order);
        }
        var goal = planned ? PlantingGoal.Planned : PlantingGoal.OtherRack;
        b.Data["walk"]["groundPin"] = JObject.FromObject(new { x = 25, z = 12, rackId = "MA-B" });
        b.Neighbour = _ => JObject.FromObject(new {
            fence = b.Data["fence"], trees = new JArray(), plannedPlanting = orders,
            rack = new { index = 1, areaId = "MA-B", bounds = new { minXM = 20, minZM = 0, maxXM = 40, maxZM = 40 },
                polygon = new[] { new { xM = 20, zM = 0 }, new { xM = 40, zM = 0 },
                    new { xM = 40, zM = 40 }, new { xM = 20, zM = 40 } } }
        });
        RackSessionTests.Run(b, async session =>
        {
            Assert.That(session.Goal, Is.EqualTo(goal));
            Assert.That((await session.ReadScenery(2)).Single(), Is.Not.Null);
            Assert.That(b.ExtraReads, Is.EqualTo(1));
            Assert.That(session.Plant("beech", 10, 12), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That((string)b.Proposals.Single()["planting"][0]["areaId"], Is.EqualTo("MA-A"));
            Assert.That(session.Goal, Is.EqualTo(goal));
        });
    }

    [Test]
    public void RefusedBeechNeverTicksTheWaymark()
    {
        var b = AtPin(refusal: "PlantTooCloseToAdult");
        RackSessionTests.Run(b, async session =>
        {
            Assert.That(session.Plant("beech", 10, 12), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
        });
    }

    [TestCase("observe")]
    [TestCase("approved")]
    [TestCase("invalid")]
    [TestCase("draftPlanting")]
    [TestCase("draftPlantingRemoval")]
    [TestCase("early")]
    public void GapStaysRestrictedWithoutAPlantableWalk(string reason)
    {
        var b = AtPin("s1-gap");
        if (reason == "observe") b.Data["walk"]["mode"] = "observe";
        else if (reason == "approved") b.Data["workPlanApproved"] = true;
        else if (reason == "invalid") b.Data["walk"]["groundPin"]["x"] = -1;
        else if (reason == "early") b.Data["fence"]["source"]["ecologicalYear"] = 7;
        else b.Capabilities.Remove(reason);
        RackSessionTests.Run(b, session =>
        {
            Assert.That(session.CanMark || session.CanPlant, Is.False);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.None));
            return Task.CompletedTask;
        });
    }

    [Test]
    public void ExistingLessonsAndObservationNeverOfferBeech()
    {
        foreach (var id in new[] { "s1-pocket", "s1-replicate", "s1-walk-mark", "s1-follow-up", "s1-after-thinning", "s1-closing" })
            Assert.That(RackSession.OffersPlantingGoal(9, id, true, true), Is.False, id);
        Assert.That(RackSession.OffersPlantingGoal(9, null, false, true), Is.False);
        Assert.That(RackSession.OffersPlantingGoal(9, null, true, false), Is.False);
        Assert.That(RackSession.OffersPlantingGoal(9, null, true, true), Is.True);
    }

    [TestCase("draftPlanting")]
    [TestCase("draftPlantingRemoval")]
    [TestCase("status")]
    public void MissingCapabilityLeavesMarkingAlone(string key)
    {
        var b = Enabled();
        if (key == "status") b.Capabilities = null;
        else b.Capabilities.Remove(key);
        RackSessionTests.Run(b, async session =>
        {
            Assert.That(session.CanPlant, Is.False);
            Assert.That(session.Plant("beech", 1, 2), Is.False);
            Assert.That(session.Propose("A", "HabitatTree"), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(b.MarkOf("A"), Is.EqualTo("HabitatTree"));
            Assert.That(b.Proposals.Single()["planting"], Is.Null);
        });
    }

    [TestCase("s1-pocket")]
    [TestCase("s1-walk-mark")]
    [TestCase("s1-gap")]
    [TestCase("observe")]
    [TestCase("approved")]
    public void NoPlantingOutsideFreeMarking(string kind)
    {
        var b = Enabled();
        if (kind == "approved") b.Data["workPlanApproved"] = true;
        else if (kind == "observe") b.Data["observeOnly"] = true;
        else b.Data["objective"] = new JObject { ["id"] = kind };
        RackSessionTests.Run(b, s =>
        {
            Assert.That(s.CanPlant || s.Plant("beech", 1, 1), Is.False);
            Assert.That(b.Proposals, Is.Empty);
            return Task.CompletedTask;
        });
    }

    [Test]
    public void LiftTargetsOnlyThisWalkAndPreservesInterveningPaintForUndo()
    {
        var b = Enabled();
        b.Data["plannedPlanting"] = JArray.Parse(@"[{kind:'Plant',orderId:'old',areaId:'MA-A',speciesId:'beech',xM:6,zM:8,state:'pending'}]");
        RackSessionTests.Run(b, async session =>
        {
            Task Idle() => RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.Lift("old"), Is.False);
            Assert.That(session.Plant("downy-birch", 1, 2), Is.False);
            Assert.That(session.Plant("beech", 1, 2), Is.True);
            await Idle();
            Assert.That(session.Propose("A", "HabitatTree"), Is.True);
            await Idle();
            Assert.That(session.Lift("A"), Is.False);
            var held = b.Hold("proposals", 3);
            Assert.That(session.Lift("P2W0001"), Is.True);
            Assert.That(session.Lift("P2W0001"), Is.False);
            held.SetResult(true);
            await Idle();
            Assert.That(session.Lift("P2W0001"), Is.False);
            Assert.That(b.MarkOf("A"), Is.EqualTo("HabitatTree"));
            session.Undo();
            await Idle();
            Assert.That(b.MarkOf("A"), Is.Empty);
            Assert.That(b.Proposals.Count, Is.EqualTo(4));
        });
    }

    [Test]
    public void ShortPlantingIsAnIndependentDevicePreference()
    {
        const string key = RackPreferences.ShortKey;
        bool had = PlayerPrefs.HasKey(key);
        int before = PlayerPrefs.GetInt(key);
        bool auto = RackPreferences.AutoShow, mini = RackPreferences.Minimap;
        try
        {
            PlayerPrefs.DeleteKey(key);
            Assert.That(RackPreferences.ShortPlanting, Is.False);
            RackPreferences.Toggle(key);
            Assert.That(PlayerPrefs.GetInt(key), Is.EqualTo(1));
            Assert.That(RackPreferences.ShortPlanting, Is.True);
            RackPreferences.Toggle(key);
            Assert.That(RackPreferences.ShortPlanting, Is.False);
            Assert.That((RackPreferences.AutoShow, RackPreferences.Minimap), Is.EqualTo((auto, mini)));
        }
        finally
        {
            if (had) PlayerPrefs.SetInt(key, before);
            else PlayerPrefs.DeleteKey(key);
            PlayerPrefs.Save();
        }
    }

    [Test]
    public void OneClickOneDraftAndSharedUndoOnlyWithinThisVisit()
    {
        var b = Enabled();
        b.Data["plannedPlanting"] = JArray.Parse(@"[{kind:'Plant',orderId:'old',areaId:'MA-A',speciesId:'beech',xM:6,zM:8,state:'pending'}]");
        RackSessionTests.Run(b, async s =>
        {
            Task Idle() => RackSessionTests.WaitFor(() => !s.Sending);
            s.Undo();
            Assert.That(b.Proposals, Is.Empty);
            Assert.That(s.Propose("A", "HabitatTree"), Is.True);
            await Idle();
            var gate = b.Hold("proposals", 2);
            Assert.That(s.Plant("sessile-oak", 1.25f, 3.75f), Is.True);
            Assert.That(s.Plant("beech", 2, 4), Is.False);
            Assert.That(s.Propose("A", ""), Is.False);
            gate.SetResult(true);
            await Idle();
            var body = b.Proposals[1];
            Assert.That(body.Properties().Select(p => p.Name), Is.EquivalentTo(new[] { "leaseId", "walkId", "requestId", "fence", "planting" }));
            Assert.That(JToken.DeepEquals(body["planting"], JArray.Parse(
                @"[{kind:'Plant',areaId:'MA-A',speciesId:'sessile-oak',xM:1.25,zM:3.75}]")), Is.True);
            var removal = b.Hold("proposals", 3);
            s.Undo();
            Assert.That(s.RemovingOrder, Is.EqualTo("P2W0001"));
            removal.SetResult(true);
            await Idle();
            Assert.That(s.RemovingOrder, Is.Null);
            Assert.That(JToken.DeepEquals(b.Proposals[2]["planting"], JArray.Parse(
                @"[{kind:'Remove',areaId:'MA-A',orderId:'P2W0001'}]")), Is.True);
            Assert.That(b.MarkOf("A"), Is.EqualTo("HabitatTree"));
            s.Undo();
            await Idle();
            Assert.That(b.MarkOf("A"), Is.Empty);
            s.Undo();
            Assert.That(b.Proposals.Count, Is.EqualTo(4));
        });
    }

    [Test]
    public void DoubleClickAfterAReplyKeepsTheConfirmationAndLetsTheNextSpotThrough()
    {
        var b = Enabled();
        b.Planting = body => Reply(b, body, b.Proposals.Count > 1 && (float)body["planting"][0]["xM"] < 2
            ? "Phase2DuplicateOrder" : null);
        RackSessionTests.Run(b, async session =>
        {
            int accepted = 0;
            string refusal = null;
            session.PlantingConfirmed += _ => accepted++;
            session.Notice += text => refusal = text;
            Task Idle() => RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.Plant("beech", 1, 2), Is.True);
            await Idle();
            session.Plant("beech", 1, 2);
            await Idle();
            Assert.That(b.Proposals.Count, Is.EqualTo(1));
            Assert.That(refusal, Is.Null);
            Assert.That(session.Plant("beech", 3, 2), Is.True);
            await Idle();
            Assert.That(accepted, Is.EqualTo(2));
            Assert.That(b.Proposals.Count, Is.EqualTo(2));
        });
    }

    [Test]
    public void FreeWalkPauseCardNamesBothDraftActions()
    {
        var host = new GameObject("Pause card");
        try
        {
            var menu = host.AddComponent<StandaloneSessionMenu>();
            const System.Reflection.BindingFlags flags = System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic;
            void Set(string name, object value) => typeof(StandaloneSessionMenu).GetField(name, flags).SetValue(menu, value);
            var card = new UnityEngine.UIElements.VisualElement();
            Set("card", card);
            Set("identity", new StandaloneSessionMenu.Identity());
            RackSessionTests.Run(Enabled(), session =>
            {
                Set("bridge", session);
                Set("rackStand", new RackStand(session, null, System.Array.Empty<ResourceRequest>()));
                typeof(StandaloneSessionMenu).GetMethod("PauseCard", flags).Invoke(menu, null);
                Assert.That(card.Query<Label>().ToList().Any(label =>
                    label.text.Contains("Marks and plantings stay in the draft.")), Is.True);
                return Task.CompletedTask;
            }, here: true);
        }
        finally { UnityEngine.Object.DestroyImmediate(host); }
    }

    [TestCase("sessile-oak")]
    [TestCase("beech")]
    public void GhostKeepsTheStockSilhouetteOnAPrivateTransparentMaterial(string species)
    {
        var plan = RackSaplings.Draft(species, null);
        var source = plan.GetComponentInChildren<Renderer>().sharedMaterial;
        var before = UnityEditor.EditorJsonUtility.ToJson(source);
        var ink = RackPlanting.GhostMaterial();
        var preview = RackSaplings.Draft(species, null, ink);
        try
        {
            Assert.That(preview.GetComponentInChildren<MeshFilter>().sharedMesh,
                Is.SameAs(plan.GetComponentInChildren<MeshFilter>().sharedMesh));
            Assert.That(preview.GetComponentInChildren<Renderer>().sharedMaterial, Is.SameAs(ink));
            Assert.That(ink, Is.Not.SameAs(source));
            Assert.That(UnityEditor.EditorUtility.IsPersistent(ink), Is.False);
            Assert.That(ink.renderQueue, Is.EqualTo((int)UnityEngine.Rendering.RenderQueue.Transparent));
            Assert.That(ink.GetFloat("_ZWrite"), Is.Zero);
            Assert.That(ink.GetColor("_BaseColor").a, Is.InRange(.1f, .35f));
            Assert.That(UnityEditor.EditorJsonUtility.ToJson(source), Is.EqualTo(before));
        }
        finally
        {
            UnityEngine.Object.DestroyImmediate(plan);
            UnityEngine.Object.DestroyImmediate(preview);
            UnityEngine.Object.DestroyImmediate(ink);
        }
    }

    [TestCase("PlantTooCloseToAdult", "Too close to a living tree.")]
    [TestCase("PlantSpacingTooClose", "Too close to another sapling.")]
    [TestCase("OutsideWalkRack", "Choose ground in the rack where you started.")]
    [TestCase("Phase2SpeciesUnknown", "You can’t plant this species here.")]
    [TestCase("Phase2PointOutsideArea", "Choose another spot on the ground.")]
    [TestCase("Phase2PointWithoutGroundCell", "Choose another spot on the ground.")]
    [TestCase("Phase2CoordinatesInvalid", "Choose another spot on the ground.")]
    [TestCase("Phase2DuplicateOrder", "That spot is already in the Work Plan.")]
    [TestCase("PlantingNotFromWalk", "Remove earlier plantings on the Stand Map.")]
    [TestCase("UnknownWorkOrder", "That planting is no longer in the draft.")]
    [TestCase("WorkPlanAlreadyApproved", "The Work Plan is approved. Change it on the Stand Map.")]
    [TestCase("ShelterNoTarget", "There’s no sapling here to shelter.")]
    [TestCase("ShelterAlreadyPresent", "This sapling already has a shelter.")]
    public void RefusalDoesNotCreateAnOrder(string code, string message)
    {
        var b = Enabled(code);
        RackSessionTests.Run(b, async s =>
        {
            string notice = null;
            int confirmed = 0;
            s.Notice += n => notice = n;
            s.PlantingConfirmed += _ => confirmed++;
            s.Plant("beech", 3, 5);
            await RackSessionTests.WaitFor(() => !s.Sending);
            Assert.That(notice, Is.EqualTo(message));
            Assert.That(confirmed, Is.Zero);
            s.Undo();
            Assert.That(b.Proposals.Count, Is.EqualTo(1));
        });
    }

    static HttpResponseMessage GroupReply(Bridge b, JObject body, string refuse)
    {
        var results = (JArray)body["planting"].DeepClone();
        int accepted = 0;
        foreach (var item in results)
        {
            string kind = (string)item["kind"];
            string id = (string)item["orderId"] ?? kind + "-new";
            bool ok = refuse != kind && refuse != id;
            item["accepted"] = ok;
            item["orderId"] = ok ? id : null;
            item["code"] = ok ? "Accepted" : "Phase2DuplicateOrder";
            if (ok) accepted++;
        }
        b.Data["fence"]["planStateRevision"] = (int)b.Data["fence"]["planStateRevision"] + accepted;
        var reply = JObject.FromObject(new {
            requestId = body["requestId"], fence = b.Data["fence"],
            planting = new { accepted, rejected = results.Count - accepted, results }
        });
        return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(reply.ToString()) };
    }

    [TestCase("Plant")]
    [TestCase("Shelter")]
    [TestCase("SpotClear")]
    [TestCase(null)]
    public void OnlyAcceptedExtrasBelongToThisClick(string refusal)
    {
        var b = AtPin();
        b.Capabilities["draftSpotClear"] = true;
        b.Data["plannedPlanting"] = new JArray(Draft("prior", species: "sessile-oak"));
        b.Planting = body => GroupReply(b, body, refusal);
        RackSessionTests.Run(b, async session =>
        {
            string message = null;
            session.Notice += text => message = text;
            Assert.That(session.Plant("beech", 10, 12, true, true), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(session.Problem, Is.Null);
            Assert.That(session.Goal, Is.EqualTo(refusal == "Plant" ? PlantingGoal.Waiting : PlantingGoal.Complete));
            Assert.That(session.Sheltered("Plant-new"), Is.EqualTo(refusal != "Plant" && refusal != "Shelter"));
            if (refusal == "Plant") Assert.That(b.Proposals.Count, Is.EqualTo(2), "immediate cleanup");
            if (refusal == "Shelter") Assert.That(message, Does.Contain("Planting added. No browse shelter"));
            if (refusal == "SpotClear") Assert.That(message, Does.Contain("Planting added. Undergrowth"));
            session.Undo();
            await RackSessionTests.WaitFor(() => !session.Sending);
            var expected = new[] { "Shelter", "SpotClear", "Plant" }.Where(kind => kind != refusal)
                .Select(kind => JObject.FromObject(new { kind = "Remove", areaId = "MA-A", orderId = kind + "-new" }));
            var removals = b.Proposals.Skip(1).SelectMany(body => body["planting"].Children());
            Assert.That(JToken.DeepEquals(new JArray(removals), new JArray(expected)), Is.True);
            Assert.That(session.Goal, Is.EqualTo(PlantingGoal.Waiting));
            Assert.That(session.Lift("prior") || session.Lift("Plant-new"), Is.False);
        });
    }

    [Test]
    public void FailedShelterRemovalStopsBeforeThePlantAndCanBeRetried()
    {
        var b = Enabled();
        b.Planting = body => GroupReply(b, body, b.Proposals.Count == 2 ? "Shelter-new" : null);
        RackSessionTests.Run(b, async session =>
        {
            Assert.That(session.Plant("beech", 10, 12, true, true), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(b.Proposals[0]["planting"].Count(), Is.EqualTo(2), "no unadvertised SpotClear");
            Assert.That(session.Lift("Plant-new"), Is.True);
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(b.Proposals.Count, Is.EqualTo(2));
            session.Undo();
            await RackSessionTests.WaitFor(() => !session.Sending);
            Assert.That(b.Proposals.Skip(1).Select(body => (string)body["planting"].Single()["orderId"]),
                Is.EqualTo(new[] { "Shelter-new", "Shelter-new", "Plant-new" }));
        });
    }

    [Test]
    public void RefusedRemovalKeepsTheOrderAndItsUndo()
    {
        var b = Enabled();
        RackSessionTests.Run(b, async s =>
        {
            int changes = 0;
            s.PlantingConfirmed += _ => changes++;
            s.Plant("beech", 3, 5);
            await RackSessionTests.WaitFor(() => !s.Sending);
            b.Planting = body => Reply(b, body, "WorkPlanAlreadyApproved");
            for (int i = 0; i < 2; i++)
            {
                s.Undo();
                await RackSessionTests.WaitFor(() => !s.Sending);
            }
            Assert.That(b.Proposals.Count, Is.EqualTo(3));
            Assert.That(changes, Is.EqualTo(1));
        });
    }

    [Test]
    public void NullRemovalIdDoesNotShiftBatchPositions()
    {
        var reply = JObject.Parse(@"{results:[],planting:{accepted:1,rejected:1,results:[
            {kind:'Remove',orderId:null,accepted:false,code:'PlantingNotFromWalk'},
            {kind:'Plant',orderId:'P2W0001',accepted:true}]}}");
        Assert.That((string)RackSession.PlantingResult(reply, 0, 2)["code"], Is.EqualTo("PlantingNotFromWalk"));
        Assert.That((string)RackSession.PlantingResult(reply, 1, 2)["orderId"], Is.EqualTo("P2W0001"));
    }

    [TestCase("WalkObserveOnly", "This walk is for looking only.")]
    [TestCase("WalkChanged", "The walk ended. Check your planting on the Stand Map.")]
    [TestCase("PlayerSessionMismatch", "The walk ended. Check your planting on the Stand Map.")]
    [TestCase("PlayerSourceStale", "Check the Work Plan and reopen this rack.")]
    [TestCase("RequestIdReused", "Check the Work Plan and reopen this rack.")]
    [TestCase("BadRequest", "Planting could not be confirmed. Check the Stand Map.")]
    public void RejectedRequestNeverShowsAConfirmation(string code, string expected)
    {
        var b = Enabled();
        b.Planting = body => new HttpResponseMessage(code == "BadRequest" ? HttpStatusCode.BadRequest : HttpStatusCode.Conflict) {
            Content = new StringContent(JObject.FromObject(new { refusal = new { code } }).ToString()) };
        int confirmations = 0;
        var session = RackSessionTests.Run(b, async s =>
        {
            s.PlantingConfirmed += _ => confirmations++;
            s.Plant("beech", 3, 5);
            await RackSessionTests.WaitFor(() => !s.Sending);
        }, problem: true);
        Assert.That(session.Problem, Is.EqualTo(expected));
        Assert.That(confirmations, Is.Zero);
        Assert.That(b.Proposals.Count, Is.EqualTo(1));
    }

    [Test]
    public void SlowReplayWaitsForConfirmationAndCreatesJustOneUndo()
    {
        var b = Enabled();
        b.Planting = body => b.Proposals.Count == 1 ? throw new TaskCanceledException() : Reply(b, body);
        var replay = b.Hold("proposals", 2);
        RackSessionTests.Run(b, async s =>
        {
            int confirmations = 0;
            s.PlantingConfirmed += _ => confirmations++;
            Assert.That(s.Plant("beech", 3, 5), Is.True);
            await RackSessionTests.WaitFor(() => b.Proposals.Count == 2);
            await Task.Delay(1800);
            Assert.That(s.SendingPlanting, Is.True);
            Assert.That(confirmations, Is.Zero);
            Assert.That(s.Plant("sessile-oak", 4, 6), Is.False);
            Assert.That(JToken.DeepEquals(b.Proposals[0], b.Proposals[1]), Is.True);
            replay.SetResult(true);
            await RackSessionTests.WaitFor(() => !s.Sending);
            Assert.That(confirmations, Is.EqualTo(1));
            s.Undo();
            await RackSessionTests.WaitFor(() => !s.Sending);
            s.Undo();
            Assert.That(b.Proposals.Count, Is.EqualTo(3));
            Assert.That((string)b.Proposals.Last()["planting"][0]["kind"], Is.EqualTo("Remove"));
        });
    }

    [TestCase("lost")]
    [TestCase("stale")]
    [TestCase("twice")]
    public void LostReplyReplaysExactlyAndStaleFenceRefreshesOnce(string fault)
    {
        var b = Enabled();
        b.Planting = body =>
        {
            if (b.Proposals.Count == 1 || fault == "twice")
            {
                if (fault == "lost") throw new HttpRequestException();
                b.Data["fence"]["planStateRevision"] = 2;
                return new HttpResponseMessage(HttpStatusCode.Conflict) {
                    Content = new StringContent("{refusal:{code:'PlayerPlanStateStale'}}") };
            }
            return Reply(b, body);
        };
        RackSessionTests.Run(b, async s =>
        {
            int confirmations = 0;
            s.PlantingConfirmed += _ => confirmations++;
            s.Plant("beech", 3, 5);
            await RackSessionTests.WaitFor(() => !s.Sending);
            Assert.That(b.Proposals.Count, Is.EqualTo(2));
            Assert.That(b.Count("rack-snapshot"), Is.EqualTo(fault == "lost" ? 1 : 2));
            Assert.That(JToken.DeepEquals(b.Proposals[0], b.Proposals[1]), Is.EqualTo(fault == "lost"));
            Assert.That((int)b.Proposals[1]["fence"]["planStateRevision"], Is.EqualTo(fault == "lost" ? 1 : 2));
            Assert.That(confirmations, Is.EqualTo(fault == "twice" ? 0 : 1));
        }, problem: fault == "twice");
    }

    [TestCase(.0999f, "Very shaded")]
    [TestCase(.10f, "Low")]
    [TestCase(.3499f, "Low")]
    [TestCase(.35f, "Moderate")]
    [TestCase(.6499f, "Moderate")]
    [TestCase(.65f, "Bright")]
    public void LightBandsAreTheStandMapWords(float value, string word) =>
        Assert.That(RackPlanting.LightWord(value), Is.EqualTo(word));

    [Test]
    public void LightUsesTheSquareAtTheAimWithNoAveragingOrInventedDarkness()
    {
        var grid = RackRegeneration.Read(JObject.Parse(System.IO.File.ReadAllText(
            "Assets/ForestPrototype/Editor/Fixtures/RackFloorFixture.json"))["regeneration"]);
        grid.At(1, 1).Light = .09f;
        grid.At(3, 1).Light = .65f;
        grid.At(1, 3).Light = null;
        Assert.That(RackPlanting.Reading(grid, new Vector3(2.499f, 0, 1)), Is.EqualTo("Very shaded here."));
        Assert.That(RackPlanting.Reading(grid, new Vector3(2.5f, 0, 1)), Is.EqualTo("Bright light in this square"));
        Assert.That(RackPlanting.Reading(grid, new Vector3(1, 0, 2.5f)), Is.EqualTo("Light not known"));
        Assert.That(RackPlanting.Reading(null, Vector3.zero), Is.EqualTo("Light not known"));
    }

    [Test]
    public void PreviewAndPlanStandOnTheSameSlopeAndNeverChangeTheSourceMaterial()
    {
        var hills = RackTerrain.Read(JObject.Parse(@"{contract:'ccf-elevation-grid',version:1,isFlat:false,
            originXM:0,originZM:0,cellSizeM:2.5,cols:3,rows:2,heightsM:[0,1,2,1,2,3]}"));
        var floor = new GameObject("Test slope");
        var ink = RackPlanting.GhostMaterial();
        try
        {
            floor.transform.position = new Vector3(2.5f, -.5f, 1.25f);
            floor.transform.localScale = new Vector3(5, 1, 2.5f);
            var relief = new RackRelief(floor.transform, new(), Resources.Load<GameObject>("Woodland/ForestFloor")
                .GetComponent<WoodlandFloor>().relief, null, hills);
            var point = RackPlanting.OnFloor(relief, 2.2f, 1.1f);
            Assert.That(point, Is.EqualTo(new Vector3(2.2f, relief.Height(2.2f, 1.1f), 1.1f)));
            Assert.That(point.y, Is.GreaterThan(.9f));
            var parent = new GameObject("Saplings");
            parent.transform.SetParent(floor.transform, false);
            parent.transform.localScale = new Vector3(.2f, 1, .4f);
            parent.transform.position = Vector3.zero;
            foreach (var species in new[] { "beech", "sessile-oak" })
            {
                var ghost = RackSaplings.Draft(species, parent.transform, ink);
                var planned = RackSaplings.Draft(species, parent.transform);
                ghost.transform.position = planned.transform.position = point;
                foreach (var root in new[] { ghost, planned })
                {
                    var parts = root.GetComponentsInChildren<Renderer>();
                    Assert.That(parts.Min(r => r.bounds.min.y), Is.EqualTo(point.y - RackSaplings.SinkM).Within(.002f));
                    Assert.That(parts.All(r => r.sharedMaterial == ink), Is.EqualTo(root == ghost));
                    Assert.That(root.GetComponentsInChildren<Collider>(), Is.Empty);
                }
            }
            Assert.That(ink.GetColor("_BaseColor").a, Is.InRange(.1f, .9f));
            Assert.That(Resources.Load<Material>("HeroTools/SprayMist").GetColor("_BaseColor").a, Is.EqualTo(1));
        }
        finally
        {
            UnityEngine.Object.DestroyImmediate(floor);
            UnityEngine.Object.DestroyImmediate(ink);
        }
    }
}
