using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.Stops;
using TreeCampaign.Domain.Stops.ValueObjects;
using TreeCampaign.Infrastructure;
using TreeCampaign.Infrastructure.Queries;

namespace TreeCampaign.Application;

/// <summary>Lets the dispatcher create a stop by hand (e.g. a banner that has to be taken down).</summary>
public class ManualStopService(StopAddressResolver addressResolver, ITreeCampaignUnitOfWork unitOfWork)
{
    /// <summary>Returns null if the address is not inside the campaign's territory.</summary>
    public async Task<ProjectionContext.StopProjection?> CreateStopAsync(
        CampaignId campaignId,
        Guid streetId,
        string houseNumber,
        StopKind kind,
        int treeCount,
        CancellationToken cancellationToken)
    {
        var address = await addressResolver.ResolveAsync(campaignId, streetId, houseNumber, cancellationToken);
        if (address is null)
            return null;

        var stop = kind == StopKind.Banner
            ? UnassignedStop.CreateBanner(campaignId, address)
            : UnassignedStop.Create(campaignId, address, TreeCount.From(treeCount));

        unitOfWork.GetRepository<UnassignedStop, StopId>().Add(stop);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return ProjectionContext.StopProjection.From(stop);
    }
}
