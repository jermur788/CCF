using SitkaP1.Core;
using SitkaP1.Core.NaturalProcesses;

namespace SitkaP1.Ui;

internal sealed partial class PlayerApi
{
    private sealed record MultiSalvageRequest(MultiAreaFence? Fence, string? DeadwoodId, SalvageChoice? Choice);
}
