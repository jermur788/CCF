using System;
using System.Collections;
using System.Reflection;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.TestTools;
using Object = UnityEngine.Object;

// As in RackWalkPlayTests, the test assembly reaches Assembly-CSharp via reflection.
public sealed class RackBranchesPlayTests
{
    static Type Runtime(string name) => Type.GetType(name + ", Assembly-CSharp", true);
    GameObject root;
    CapsuleCollider bark;

    Transform Plant(bool pruned)
    {
        root = new GameObject("Rack stem");
        root.transform.position = new Vector3(300, 0, 300);
        bark = root.AddComponent<CapsuleCollider>();
        bark.radius = .12f;
        bark.height = 17;
        bark.center = Vector3.up * 8.5f;
        var tree = Object.Instantiate(Resources.Load<GameObject>("SitkaB11/SitkaCropInteriorB"), root.transform);
        var spruce = tree.GetComponent(Runtime("WoodlandSpruce"));
        spruce.GetType().GetMethod("Fit", new[] { typeof(string), typeof(float), typeof(float), typeof(float), typeof(float) })
            .Invoke(spruce, new object[] { "MA-A-0073", 17f, 2.2f, 24f, 1f });
        Runtime("RackDeadBranches").GetMethod("Attach", BindingFlags.Static | BindingFlags.NonPublic)
            .Invoke(null, new object[] { spruce, "MA-A-0073", "CropInteriorB", 24f, pruned });
        return tree.transform.Find("Crown/Dead Crown");
    }

    [UnityTearDown]
    public IEnumerator Cleanup()
    {
        if (root) Object.Destroy(root);
        yield return null;
    }

    [UnityTest]
    public IEnumerator OnlyTheTrunkCanBeHitEvenWhenAimingThroughTheWhorls()
    {
        var wood = Plant(false);
        yield return null;
        Assert.That(wood, Is.Not.Null);
        Assert.That(root.GetComponentsInChildren<Collider>(true), Is.EqualTo(new Collider[] { bark }));
        Physics.SyncTransforms();
        foreach (float y in new[] { 1.3f, 1.5f, 2f, 3f, 4.5f, 6f })
            for (int angle = 0; angle < 360; angle += 30)
            {
                Vector3 look = Quaternion.Euler(0, angle, 0) * Vector3.forward;
                var origin = root.transform.position + Vector3.up * y - look * 2.5f;
                Assert.That(Physics.Raycast(origin, look, out var hit, 4));
                Assert.That(hit.collider, Is.SameAs(bark));
                Assert.That(hit.distance, Is.EqualTo(2.38f).Within(.002f));
            }

        // Headless physics also runs without a GPU. The Vulkan pass additionally
        // reads the shipped mesh back and fits each of the three real pigments.
        if (SystemInfo.supportsAsyncGPUReadback)
        {
            var marks = Activator.CreateInstance(Runtime("RackPaintMarks"), true);
            var template = root.transform.GetChild(0).Find("Trunk").GetComponent<Renderer>().sharedMaterial;
            foreach (string mark in new[] { "CropTree", "HabitatTree", "PendingFell" })
            {
                var painted = (GameObject)marks.GetType().GetMethod("Apply").Invoke(marks,
                    new object[] { root.transform, 17f, 24f, mark, template });
                Assert.That(painted, Is.Not.Null, mark);
                var patch = painted.GetComponentInChildren<MeshRenderer>();
                Assert.That(patch.bounds.max.y, Is.LessThan(wood.GetComponent<Renderer>().bounds.min.y));
                Assert.That(patch.name, Is.EqualTo(mark));
                var pigment = patch.sharedMaterial;
                marks.GetType().GetMethod("Remove").Invoke(marks, new object[] { painted });
                Object.Destroy(pigment.mainTexture);
                Object.Destroy(pigment);
            }
            TestContext.WriteLine("Fitted Crop, Habitat and Fell on the live bark mesh.");
        }
    }

    [UnityTest]
    public IEnumerator NoLooseBranchesAfterFellingAndNoWhorlsOnAPrunedStem()
    {
        var wood = Plant(false);
        yield return null;
        Assert.That(wood && wood.gameObject.activeInHierarchy);
        var crown = root.transform.GetChild(0).Find("Crown").gameObject;
        crown.SetActive(false);
        Assert.That(wood.gameObject.activeInHierarchy, Is.False);
        Assert.That(bark.enabled);
        crown.SetActive(true);
        Assert.That(wood.gameObject.activeInHierarchy);
        root.SetActive(false);
        Assert.That(wood.gameObject.activeInHierarchy, Is.False);
        Object.Destroy(root);
        yield return null;
        Assert.That(wood == null, Is.True);
        Assert.That(Plant(true), Is.Null);
        Assert.That(bark.enabled);
    }
}
