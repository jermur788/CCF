using System.Collections.Generic;
using System.Linq;
using NUnit.Framework;
using UnityEngine;
using static RackSpade;

public sealed class RackSpadeTests
{
    Camera eye;
    RackSpade kit;

    [SetUp]
    public void SetUp()
    {
        eye = new GameObject("Test eye", typeof(Camera)).GetComponent<Camera>();
        eye.enabled = false;
        eye.transform.position = Vector3.up * 1.68f;
        eye.nearClipPlane = Near;
        eye.fieldOfView = VerticalFov;
        kit = new RackSpade(eye);
        kit.Tick("beech", 0);
    }

    [TearDown]
    public void TearDown()
    {
        kit?.Dispose();
        Object.DestroyImmediate(eye.gameObject);
    }

    [Test]
    public void GenericRigBendsForThePlantAndCarriesTheBladeWhenWalking()
    {
        Assert.That(kit.Rig.GetComponent<Animator>().avatar.isValid, Is.True);
        Transform Bone(string name) => kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == name);
        var socket = Bone("Socket_Eye");
        var grip = Bone("Hand_R");
        Assert.That(socket.position.y, Is.EqualTo(1.64f).Within(.01f));
        Vector3 idle = grip.position;
        kit.Sample(RackSpade.Motion.Walk, 0, "beech");
        Assert.That(Vector3.Distance(idle, grip.position), Is.GreaterThan(.3f));
        kit.Sample(RackSpade.Motion.Full, 69 / 24f, "beech");
        Assert.That(socket.position.y, Is.LessThan(1.05f));
        kit.Sample(RackSpade.Motion.Short, 53 / 24f, "beech");
        Assert.That(socket.position.y, Is.LessThan(1.05f));
        kit.Sample(RackSpade.Motion.Lift, 0, "beech");
        var whip = Bone("Whip");
        Assert.That(whip.position.y, Is.EqualTo(.141f).Within(.002f));
        kit.Sample(RackSpade.Motion.Lift, 42 / 24f, "beech");
        Assert.That(whip.position.y, Is.GreaterThan(.85f));
    }

    [Test]
    public void StockIsAtThePlayerBeforeCameraRendering()
    {
        Vector3 position = new(18, 1.68f, 20);
        eye.transform.position = position;
        // Walk, change grip below the frame, then raise the idle kit.
        kit.Tick("beech", .2f);
        kit.Tick("beech", .2f);
        kit.Tick("beech", .2f);
        Assert.That(kit.Playing, Is.EqualTo(RackSpade.Motion.Idle));
        var pouch = kit.Rig.GetComponentsInChildren<MeshRenderer>();
        Assert.That(pouch.Length, Is.EqualTo(16));
        foreach (var stem in pouch)
            Assert.That(Vector3.Distance(stem.bounds.center, position), Is.LessThan(1.5f));

        var spot = new Vector3(18, 0, 22);
        kit.Start(RackSpade.Motion.Full, "beech", spot, null);
        kit.Tick("beech", 61 / 24f);
        kit.Tick("beech", 0);
        var roots = kit.Rig.GetComponentsInChildren<MeshRenderer>().Single(r => r.name == "Beech_Roots");
        Assert.That(Vector3.Distance(roots.bounds.center, spot), Is.LessThan(.7f));
        Assert.That(eye.transform.position, Is.EqualTo(position));
    }

    [TestCase(false)]
    [TestCase(true)]
    public void LookingAroundKeepsTheShaftAndGripInTheirAuthoredPose(bool walking)
    {
        Transform Bone(string name) => kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == name);
        var bar = Bone("Spade");
        var grip = Bone("Socket_SpadeGrip");
        if (walking)
        {
            eye.transform.position = Vector3.forward;
            kit.Tick("beech", .2f);
            eye.transform.position += Vector3.forward;
            kit.Tick("beech", .2f);
        }
        Assert.That(kit.Playing, Is.EqualTo(walking ? RackSpade.Motion.Walk : RackSpade.Motion.Idle));
        foreach (int pitch in new[] { 0, 20, 59, 85, -85 })
        for (int frame = 0; frame <= 16; frame++)
        {
            kit.Sample(kit.Playing, frame / 24f, "beech");
            Quaternion look = Quaternion.Euler(pitch, frame * 137, 0);
            Vector3 position = new(15, 2, 20);
            eye.transform.SetPositionAndRotation(position, look);
            kit.PoseView(eye.transform);
            Assert.That(eye.transform.position, Is.EqualTo(position));
            Assert.That(Quaternion.Angle(eye.transform.rotation, look), Is.LessThan(.05f));
            float lean = Vector3.Angle(bar.forward, Vector3.up);
            Assert.That(lean, Is.InRange(walking ? 76f : 9f, walking ? 84f : 11f));
            Assert.That(grip.position.y - .32f, Is.InRange(walking ? .83f : .89f, walking ? .89f : .91f));
            Assert.That(Vector3.Distance(bar.position, grip.position), Is.EqualTo(walking ? .5f : 0).Within(.003f));
        }
    }

    [TestCase(-.5f)]
    [TestCase(.20f)]
    public void RestingBladeMeetsTheLitterOnASlope(float grade)
    {
        float Height(float x, float z) => grade * z;
        using var onHill = new RackSpade(eye, Height);
        onHill.Tick("beech", 0);
        eye.transform.SetPositionAndRotation(Vector3.up * 1.68f, Quaternion.Euler(20, 0, 0));
        onHill.PoseView(eye.transform);
        var bar = onHill.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == "Spade");
        Vector3 tip = bar.TransformPoint(new Vector3(.0015f, .0084f, -.923f));
        Assert.That(tip.y - Height(tip.x, tip.z), Is.InRange(-.015f, 0));
    }

    [TestCase(0, 69)]
    [TestCase(1, 53)]
    [TestCase(2, 13)]  // Lift reach, before the stem starts rising.
    public void StemMeetsTheAcceptedSpot(int action, int frame)
    {
        var motion = new[] { RackSpade.Motion.Full, RackSpade.Motion.Short, RackSpade.Motion.Lift }[action];
        Vector3 spot = new(12, .48f, 21);
        eye.transform.SetPositionAndRotation(new Vector3(11, 2, 20), Quaternion.Euler(39, 45, 0));
        kit.Start(motion, "beech", spot, null);
        kit.Sample(motion, frame / 24f, "beech");
        kit.PoseView(eye.transform);
        var stem = kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == "Whip");
        Assert.That(Vector3.Distance(stem.position, spot + Vector3.up * .141f), Is.LessThan(.004f));
        var shoot = stem.GetComponentsInChildren<MeshFilter>().Single();
        Assert.That(Vector3.Distance(shoot.transform.position, spot - Vector3.up * RackSaplings.SinkM),
            Is.LessThan(.004f));
    }

    [Test]
    public void KitUsesOneWornFieldMaterialAndNoAlternateStock()
    {
        var parts = kit.Rig.GetComponentsInChildren<SkinnedMeshRenderer>();
        Assert.That(parts.Select(p => p.name), Is.EquivalentTo(new[] {
            "fp_planting_arms_rig", "lower_legs_and_boots", "field_trousers", "planting_pouch_hero",
            "stock_whips", "planting_spade_hero", "seedling_beech_hand", "seedling_oak_hand", "shoulder_braces", "soil_slit"
        }));
        Assert.That(parts.Where(p => !p.enabled).Select(p => p.name),
            Is.EquivalentTo(new[] { "shoulder_braces", "soil_slit", "seedling_oak_hand", "seedling_beech_hand", "stock_whips" }));
        var field = parts.Select(p => p.sharedMaterial).Distinct().Single();
        Assert.That(field.shader.name, Is.EqualTo("CCF/Held Tool"));
        Assert.That(field.GetTexture("_BaseMap").name, Is.EqualTo("Field_BaseColor"));
        Assert.That(field.GetTexture("_BumpMap").name, Is.EqualTo("Field_Normal"));
        Assert.That(field.GetTexture("_MetallicGlossMap").name, Is.EqualTo("Field_UnityMask"));
        Assert.That(field.GetTexture("_MetallicGlossMap"), Is.SameAs(field.GetTexture("_OcclusionMap")));
    }

    [TestCase("stow")]
    [TestCase("move")]
    [TestCase("look")]
    [TestCase("finish")]
    public void InterruptionRevealsTheAcceptedDraftAndReleasesTheHands(string path)
    {
        var draft = new GameObject("Accepted");
        try
        {
            kit.Start(RackSpade.Motion.Full, "beech", new Vector3(0, .35f, 1), draft);
            kit.Tick("sessile-oak", .1f);
            Assert.That(draft.activeSelf, Is.False);
            Assert.That(kit.Working, Is.True);
            Assert.That(kit.Rig.GetComponentsInChildren<MeshFilter>().Single(p =>
                p.sharedMesh.name.EndsWith("_Roots")).sharedMesh.name, Is.EqualTo("Beech_Roots"));
            switch (path)
            {
                case "move": eye.transform.position += Vector3.forward; break;
                case "look": eye.transform.rotation = Quaternion.Euler(25, 0, 0); break;
                case "finish": kit.Tick("beech", 5); break;
                default: kit.Hide(); break;
            }
            if (path != "stow") kit.Tick("beech", .2f);
            Assert.That(kit.Working, Is.False);
            Assert.That(draft.activeSelf, Is.True);
            Assert.That(kit.Rig.activeSelf, Is.EqualTo(path != "stow"));
            kit.Hide();
            kit.Tick("sessile-oak", .1f);
            Assert.That(kit.Playing, Is.EqualTo(RackSpade.Motion.Idle));
        }
        finally { Object.DestroyImmediate(draft); }
    }

    [TestCase("beech", "EuropeanBeech", .5369f)]
    [TestCase("sessile-oak", "SessileOak", .4968f)]
    public void SameStockFromBagToHandToDraftToLivingTree(string species, string planted, float metres)
    {
        var floor = new GameObject("Stock test floor");
        var plan = RackSaplings.Draft(species, floor.transform);
        var ink = RackPlanting.GhostMaterial();
        var preview = RackSaplings.Draft(species, floor.transform, ink);
        try
        {
            var relief = new RackRelief(floor.transform, new(),
                Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>().relief);
            var order = Newtonsoft.Json.Linq.JObject.FromObject(new {
                id = "test", species = planted, xM = 0, zM = 0, heightM = .6f, hasShelter = false, shelterActive = false
            });
            RackSaplings.Plant(new Newtonsoft.Json.Linq.JArray(order), relief);
            var living = GameObject.Find("Planted sapling test");
            living.transform.parent.SetParent(floor.transform);
            kit.Sample(RackSpade.Motion.Full, 61 / 24f, species);
            var whip = kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == "Whip");
            var hand = whip.GetComponentsInChildren<MeshFilter>();
            Assert.That(hand.Length, Is.EqualTo(2), "One stem and its bare roots");
            var stem = hand.Single(p => p.sharedMesh.name.EndsWith("_Stem"));
            var roots = hand.Single(p => p.sharedMesh.name.EndsWith("_Roots"));
            var bark = stem.GetComponent<Renderer>().sharedMaterial;
            Assert.That(roots.GetComponent<Renderer>().sharedMaterial, Is.SameAs(bark));
            Assert.That(bark.shader.name, Is.EqualTo("CCF/Held Tool"));
            Assert.That(bark.GetTexture("_MetallicGlossMap"), Is.SameAs(bark.GetTexture("_OcclusionMap")));
            var bundle = kit.Rig.GetComponentsInChildren<MeshFilter>().Where(p =>
                !p.transform.IsChildOf(whip) && p.sharedMesh == stem.sharedMesh).ToArray();
            Assert.That(bundle.Length, Is.GreaterThan(1));
            Assert.That(kit.Rig.GetComponentsInChildren<MeshFilter>().Count(p =>
                p.sharedMesh.name.EndsWith("_Roots")), Is.EqualTo(1));
            CheckRenderedStock(bundle[0], stem, plan.GetComponentInChildren<MeshFilter>(),
                living.GetComponentInChildren<MeshFilter>());
            foreach (var part in bundle.Append(stem).Append(plan.GetComponentsInChildren<MeshFilter>().Single())
                .Append(living.GetComponentsInChildren<MeshFilter>().Single())
                .Append(preview.GetComponentsInChildren<MeshFilter>().Single()))
            {
                var renderer = part.GetComponent<MeshRenderer>();
                Assert.That(part.sharedMesh, Is.SameAs(stem.sharedMesh));
                Assert.That(renderer.sharedMaterial, Is.SameAs(part.transform.IsChildOf(preview.transform) ? ink : bark));
                Assert.That(renderer.HasPropertyBlock(), Is.False);
                Assert.That(renderer.GetShaderUserValue(), Is.EqualTo(part.transform.IsChildOf(kit.Rig.transform) ? 0u : 1u));
                float height = part.transform.TransformVector(Vector3.up * part.sharedMesh.bounds.size.y).magnitude;
                Assert.That(height, Is.EqualTo(metres).Within(.001f));
            }
            Assert.That(plan.GetComponentInChildren<Renderer>().bounds.max.y,
                Is.EqualTo(living.GetComponentInChildren<Renderer>().bounds.max.y - relief.Height(0, 0)).Within(.002f));
        }
        finally
        {
            Object.DestroyImmediate(ink);
            Object.DestroyImmediate(floor);
        }
    }

    // Render the actual stems in the same pose. Comparing materials alone
    // misses lighting changes when one renderer leaves the SRP Batcher.
    static void CheckRenderedStock(MeshFilter pouch, MeshFilter hand, MeshFilter plan, MeshFilter living)
    {
        const int size = 900;
        var previous = RenderTexture.active;
        var target = RenderTexture.GetTemporary(size, size, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB);
        var image = new Texture2D(size, size, TextureFormat.RGBA32, false);
        var sun = new GameObject("Stock light").AddComponent<Light>();
        var lens = new GameObject("Stock camera").AddComponent<Camera>();
        try
        {
            sun.type = LightType.Directional;
            sun.intensity = .3f;
            sun.transform.rotation = Quaternion.Euler(50, 30, 0);
            lens.clearFlags = CameraClearFlags.SolidColor;
            lens.backgroundColor = Color.black;
            lens.fieldOfView = 24;
            lens.nearClipPlane = .1f;
            lens.farClipPlane = 50;
            lens.targetTexture = target;
            var collar = new Vector3(500, 0, 500);
            lens.transform.position = collar + new Vector3(0, 1.5f, -1);
            lens.transform.LookAt(collar + Vector3.up * .25f);

            Vector3 MeanColour(MeshFilter stem, string use)
            {
                var parent = stem.transform.parent;
                var pose = new Pose(stem.transform.localPosition, stem.transform.localRotation);
                stem.transform.SetParent(null, false);
                try
                {
                    stem.transform.SetPositionAndRotation(collar, Quaternion.identity);
                    lens.Render();
                    RenderTexture.active = target;
                    image.ReadPixels(new Rect(0, 0, size, size), 0, 0, false);
                    var sum = Vector3.zero;
                    int count = 0;
                    foreach (var pixel in image.GetRawTextureData<Color32>())
                    {
                        if (pixel.r + pixel.g + pixel.b <= 12) continue;
                        sum += new Vector3(pixel.r, pixel.g, pixel.b);
                        count++;
                    }
                    Assert.That(count, Is.GreaterThan(1000), use);
                    var mean = sum / (255f * count);
                    Debug.Log($"{stem.name} {use} mean RGB {mean:F4} over {count} pixels");
                    return mean;
                }
                finally
                {
                    stem.transform.SetParent(parent, false);
                    stem.transform.SetLocalPositionAndRotation(pose.position, pose.rotation);
                }
            }

            var reference = MeanColour(pouch, "pouch");
            var held = MeanColour(hand, "hand");
            var planned = MeanColour(plan, "plan");
            var planted = MeanColour(living, "living");
            // Allow one sRGB step for rasterisation at different depths.
            Assert.That(Vector3.Distance(reference, held), Is.LessThan(1f / 255), "hand");
            Assert.That(Vector3.Distance(reference, planned), Is.LessThan(1f / 255), "plan");
            Assert.That(Vector3.Distance(reference, planted), Is.LessThan(1f / 255), "living");
        }
        finally
        {
            RenderTexture.active = previous;
            Object.DestroyImmediate(lens.gameObject);
            Object.DestroyImmediate(sun.gameObject);
            Object.DestroyImmediate(image);
            RenderTexture.ReleaseTemporary(target);
        }
    }

    [TestCase("beech", "EuropeanBeech")]
    [TestCase("sessile-oak", "SessileOak")]
    public void ShelteredDraftAndLivingStockFitTheSameTube(string species, string planted)
    {
        var floor = new GameObject("Shelter test floor");
        try
        {
            var relief = new RackRelief(floor.transform, new(),
                Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>().relief);
            var plan = RackSaplings.Draft(species, floor.transform, sheltered: true);
            RackSaplings.DraftShelter(plan.transform, "planned", relief);
            var order = Newtonsoft.Json.Linq.JObject.FromObject(new {
                id = "protected", species = planted, xM = 0, zM = 0, heightM = .6f, hasShelter = true, shelterActive = true
            });
            RackSaplings.Plant(new Newtonsoft.Json.Linq.JArray(order), relief);
            var living = GameObject.Find("Planted sapling protected");
            living.transform.parent.SetParent(floor.transform);
            Assert.That(living.transform.parent.Find("Tree shelter protected"), Is.Not.Null);
            Assert.That(plan.transform.Find("Tree shelter planned"), Is.Not.Null);
            var stem = living.GetComponentsInChildren<MeshFilter>().Single();
            var draft = plan.transform.GetChild(0).GetComponentInChildren<MeshFilter>();
            Assert.That(stem.sharedMesh, Is.SameAs(draft.sharedMesh));
            Assert.That(stem.transform.lossyScale, Is.EqualTo(draft.transform.lossyScale));
            Assert.That(stem.sharedMesh.vertices.Select(stem.transform.TransformPoint)
                .Max(p => new Vector2(p.x, p.z).magnitude), Is.LessThan(.05f));
        }
        finally { Object.DestroyImmediate(floor); }
    }

    [TestCase("beech")]
    [TestCase("sessile-oak")]
    public void ShelteredStockStaysInsideTheTubeAndMeetsTheLeafyHeight(string species)
    {
        var tree = RackSaplings.Draft(species, null, sheltered: true);
        try
        {
            var stem = tree.GetComponentInChildren<MeshFilter>();
            foreach (float height in new[] { .6f, .74f, .8999f })
            {
                Assert.That(RackPlantingStock.Matches(species, height), Is.True);
                RackPlantingStock.Seat(tree.transform.GetChild(0).gameObject, true, height);
                var vertices = stem.sharedMesh.vertices.Select(stem.transform.TransformPoint);
                Assert.That(vertices.Max(p => new Vector2(p.x, p.z).magnitude), Is.LessThan(.05f));
            }
            Assert.That(stem.GetComponent<Renderer>().bounds.size.y, Is.EqualTo(.9f).Within(.001f));
            Assert.That(RackPlantingStock.Matches(species, .9f), Is.False);
        }
        finally { Object.DestroyImmediate(tree); }
    }

    [TestCase(0, "Spade_Idle", 72)]
    [TestCase(1, "Spade_Walk", 16)]
    [TestCase(2, "Plant_Full", 100)]
    [TestCase(3, "Plant_Short", 76)]
    [TestCase(4, "Lift_Out", 54)]
    public void EverySampleClearsTheEye(int index, string name, int frames)
    {
        var motion = (RackSpade.Motion)index;
        var clip = kit.ClipFor(motion);
        Assert.That(clip.name, Is.EqualTo("Planting_Generic|Anim_" + name));
        Assert.That(clip.frameRate, Is.EqualTo(24));
        Assert.That(clip.length, Is.EqualTo(frames / 24f).Within(.0001f));
        Assert.That(clip.isLooping, Is.EqualTo(index < 2));
        var meshes = kit.Rig.GetComponentsInChildren<SkinnedMeshRenderer>();
        var vertices = new List<Vector3>();
        var triangles = new List<int>();
        var skin = new Mesh();
        float minimum = float.MaxValue;
        string closest = null;
        try
        {
            foreach (int height in new[] { 720, 1080 })
            for (int frame = 0; frame <= frames * 2; frame++)
            {
                eye.aspect = (height * 16 / 9) / (float)height;
                eye.transform.SetPositionAndRotation(new Vector3(15, 2, 20), Quaternion.Euler((frame % 3 - 1) * 85, 72, 0));
                bool oak = height == 720;
                string species = oak ? "sessile-oak" : "beech";
                if (index >= 2)
                    kit.Start(motion, species, new Vector3(15, .32f, 21), null);
                kit.Sample(motion, frame / 48f, species);
                kit.PoseView(eye.transform);
                var stock = kit.Rig.GetComponentsInChildren<MeshFilter>();
                var whip = kit.Rig.GetComponentsInChildren<Transform>().Single(b => b.name == "Whip");
                var shoots = stock.Where(p => p.transform.IsChildOf(whip) && p.name.EndsWith("_Stem")).ToArray();
                Assert.That(shoots.Length, Is.EqualTo(index < 2 ? 0 : 1));
                if (index >= 2)
                    Assert.That(shoots[0].sharedMesh.name, Is.EqualTo(oak ? "Oak_Stem" : "Beech_Stem"));
                foreach (var part in stock)
                {
                    var box = part.GetComponent<Renderer>().bounds;
                    // The entire near rectangle fits inside this sphere.
                    if (box.SqrDistance(eye.transform.position) <= .1f * .1f)
                        Check(part.sharedMesh, part.transform.localToWorldMatrix, part.name);
                }
                foreach (var part in meshes)
                {
                    if (!part.enabled) continue;
                    part.BakeMesh(skin);
                    Check(skin, part.localToWorldMatrix, part.name);
                }

                void Check(Mesh mesh, Matrix4x4 localToWorld, string label)
                {
                    mesh.GetVertices(vertices);
                    Matrix4x4 toEye = eye.transform.worldToLocalMatrix * localToWorld;
                    // The rear of the belt passes behind the head. Reject even
                    // a triangle bounding box touching the visible near rectangle,
                    // not just vertices whose projections lie inside the image.
                    float tangent = Mathf.Tan(VerticalFov * .5f * Mathf.Deg2Rad);
                    for (int i = 0; i < vertices.Count; i++)
                        vertices[i] = toEye.MultiplyPoint3x4(vertices[i]);
                    mesh.GetTriangles(triangles, 0);
                    for (int i = 0; i < triangles.Count; i += 3)
                    {
                        Vector3 a = vertices[triangles[i]], b = vertices[triangles[i + 1]], c = vertices[triangles[i + 2]];
                        Vector3 lo = Vector3.Min(a, Vector3.Min(b, c));
                        if (lo.z >= minimum) continue;
                        Vector3 hi = Vector3.Max(a, Vector3.Max(b, c));
                        float y = Mathf.Max(Near, hi.z) * tangent;
                        float x = y * eye.aspect;
                        if (lo.x > x || lo.y > y || hi.x < -x || hi.y < -y || hi.z < 0) continue;
                        minimum = lo.z;
                        closest = label + " " + frame / 2f;
                    }
                }
            }
        }
        finally { Object.DestroyImmediate(skin); }
        Debug.Log($"KIT_CLEARANCE {name} {minimum} {closest}");
        Assert.That(minimum, Is.LessThan(3), "Expected visible geometry");
        Assert.That(minimum, Is.GreaterThan(Near), closest);
    }
}
