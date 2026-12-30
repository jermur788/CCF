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
}
