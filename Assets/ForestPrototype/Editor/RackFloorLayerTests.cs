using NUnit.Framework;
using UnityEngine;
using Trunk = RackUndergrowthSites.Trunk;
using Cut = RackUndergrowthSites.Cut;

public sealed class RackFloorLayerTests
{
    static readonly Rect Area = new(-5, -5, 10, 10);
    static Trunk Tree(string species, float x = 0, bool living = true) =>
        new(new Vector3(x, 0, 0), 30, 2, living, species == "sitka-spruce", species);

    [Test]
    public void OnlyLivingBroadleafCrownsSupplyLeaves()
    {
        var layer = new RackFloorLayer(Area, new() { Tree("sitka-spruce"), Tree("scots-pine"),
            Tree("sessile-oak", 0, false), Tree("beech", 0, false) }, new());
        Assert.AreEqual(0, layer.At(0, 0).r);
        Assert.AreEqual(0, layer.At(0, 0).g);
    }

    [Test]
    public void PineColourYieldsToWheelWearInsideRack()
    {
        var layer = new RackFloorLayer(Area, new() { Tree("scots-pine", -2), Tree("sitka-spruce", 2) }, new());
        Assert.AreEqual(255, layer.At(-2, 0).a);
        Assert.AreEqual(0, layer.At(2, 0).a);
        Assert.AreEqual(255, RackFloorLayer.EncodeNeedles(1, 1, .5f));
        Assert.AreEqual(128, RackFloorLayer.EncodeNeedles(0, 1, .5f));
        Assert.AreEqual(1, RackFloorLayer.EncodeNeedles(1, 1, -.68f));
    }

    [Test]
    public void CrownsOverlapAndFadeAtTheirEdges()
    {
        var layer = new RackFloorLayer(Area, new() { Tree("sessile-oak", -1), Tree("beech", 1) }, new());
        Assert.AreEqual(255, layer.At(-1, 0).r);
        Assert.AreEqual(255, layer.At(1, 0).g);
        Assert.That(layer.At(0, 0).r, Is.InRange((byte)1, (byte)254));
        Assert.AreEqual(layer.At(0, 0).r, layer.At(0, 0).g);
        Assert.AreEqual(0, layer.At(4, 0).g);
    }

    [Test]
    public void FreshCutsHaveNoExtraCarpet()
    {
        var layer = new RackFloorLayer(Area, new(), new() {
            new Cut(Vector3.left * 2, 25, 0), new Cut(Vector3.zero, 25, RackStumps.FreshForYears),
            new Cut(Vector3.right * 2, 25, RackStumps.FreshForYears + 1) });
        Assert.AreEqual(0, layer.At(-2, 0).b);
        Assert.AreEqual(0, layer.At(0, 0).b);
        Assert.AreEqual(255, layer.At(2, 0).b);
    }

    [Test]
    public void ReliefIsRepeatableAndWheelMarksVaryIndependently()
    {
        float change = 0;
        for (int i = 0; i < 120; i++)
        {
            float z = i / 3f;
            float y = RackFloorLayer.Surface(10, z, 2, .08f, -.05f, 0);
            Assert.AreEqual(y, RackFloorLayer.Surface(10, z, 2, .08f, -.05f, 0));
            Assert.That(y, Is.InRange(-.115f, .215f));
            change += Mathf.Abs(RackFloorLayer.Pressure(9, z) - RackFloorLayer.Pressure(11, z));
        }
        Assert.That(change, Is.GreaterThan(1));
    }

    [Test]
    public void GeneratedLeavesStayInTheirOwnAtlasHalves()
    {
        var floor = Resources.Load<GameObject>("Woodland/ForestFloor").GetComponent<WoodlandFloor>();
        var details = new RackFloorDetails(floor.scatterMaterial);
        try
        {
            Assert.That(details.Leaves, Is.Not.Null);
            Assert.IsTrue(details.Leaves.enableInstancing);
            Assert.IsTrue(details.Upright.enableInstancing);
            foreach (var normal in details.Shoots.normals) Assert.That(normal.y, Is.GreaterThan(.9f));
            foreach (var uv in details.Oak.uv) Assert.That(uv.x, Is.LessThan(.5f));
            foreach (var uv in details.Beech.uv) Assert.That(uv.x, Is.GreaterThan(.5f));
            Assert.That(details.Shoots.bounds.min.y, Is.Negative);
            Assert.That(details.Blades.bounds.max.y, Is.GreaterThan(details.Shoots.bounds.max.y));
        }
        finally { details.Dispose(); }
    }
}
