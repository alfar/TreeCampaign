using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.Stops;
using TreeCampaign.Domain.Stops.ValueObjects;
using TreeCampaign.Domain.Teams;
using TreeCampaign.Domain.Teams.ValueObjects;
using TreeCampaign.Infrastructure;
using TreeCampaign.Infrastructure.Queries;

namespace TreeCampaign.Application;

public record PickupRequestResult(ProjectionContext.StopProjection Stop, ProjectionContext.TeamProjection Team);

public class PickupRequestService(
    StopAddressResolver addressResolver,
    ITreeCampaignUnitOfWork unitOfWork)
{
    public async Task<PickupRequestResult?> RequestPickupAsync(
        CampaignId campaignId,
        TeamId teamId,
        Guid streetId,
        string houseNumber,
        int treeCount,
        CancellationToken cancellationToken)
    {
        var team = await unitOfWork.GetRepository<TeamBase, TeamId>().TryFindAsync(teamId, cancellationToken);
        if (team is null || team.CampaignId != campaignId)
            return null;

        var address = await addressResolver.ResolveAsync(campaignId, streetId, houseNumber, cancellationToken);
        if (address is null)
            return null;

        var stop = UnassignedStop.Create(campaignId, address, TreeCount.From(treeCount));
        unitOfWork.GetRepository<UnassignedStop, StopId>().Add(stop);

        team.ResetCurrentExtraTrees();

        await unitOfWork.SaveChangesAsync(cancellationToken);

        return new PickupRequestResult(ProjectionContext.StopProjection.From(stop), ProjectionContext.TeamProjection.FromTeam(team));
    }
}
