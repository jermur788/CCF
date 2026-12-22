using NUnit.Framework;

public sealed class RackReliefTests
{
    [TestCase(.1f, .1f, .1f, .1f, 0f)]
    [TestCase(0f, .03f, 0f, .07f, .21f)]
    [TestCase(0f, 0f, .03f, .07f, .21f)]
    [TestCase(0f, .03f, .04f, .07f, .15f)]
    public void SteepestSlopeUsesBothTrianglesAndMetres(float sw, float se, float nw, float ne, float expected)
    {
        Assert.That(RackRelief.CellSlope(sw, se, nw, ne), Is.EqualTo(expected).Within(.00001f));
    }
}
