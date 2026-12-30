using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.Stops.Events;
using TreeCampaign.Domain.Stops.ValueObjects;
using TreeCampaign.Domain.Teams.ValueObjects;

namespace TreeCampaign.Domain.Stops;

public class UnassignedStop : StopBase
{
    public static UnassignedStop Create(CampaignId campaignId, Address address, TreeCount amount) =>
        Create(campaignId, address, amount, StopKind.Tree);

    /// <summary>A banner takes up the trailer space of one tree but is not counted as a tree.</summary>
    public static UnassignedStop CreateBanner(CampaignId campaignId, Address address) =>
        Create(campaignId, address, TreeCount.From(1), StopKind.Banner);

    private static UnassignedStop Create(CampaignId campaignId, Address address, TreeCount amount, StopKind kind)
    {
        var result = new UnassignedStop
        {
            Id = new StopId(Guid.NewGuid()),
            CampaignId = campaignId,
            Address = address,
            Amount = amount,
            Kind = kind,
        };

        result.Raise(new StopCreated(result.Id, address, amount, campaignId, kind));

        return result;
    }

    private UnassignedStop() { }

    public AssignedStop AssignToTeam(TeamId teamId)
    {
        return AssignedStop.CreateFrom(this, teamId);
    }

    internal static UnassignedStop CreateFrom(AssignedStop assignedStop)
    {
        var result = new UnassignedStop
        {
            Id = assignedStop.Id,
            CampaignId = assignedStop.CampaignId,
            Address = assignedStop.Address,
            Amount = assignedStop.Amount,
            Kind = assignedStop.Kind,
        };

        result.Raise(new StopUnassigned(result.Id, result.CampaignId));

        return result;
    }

    internal static UnassignedStop CreateFrom(ReopenableStop reopenableStop)
    {
        var result = new UnassignedStop
        {
            Id = reopenableStop.Id,
            CampaignId = reopenableStop.CampaignId,
            Address = reopenableStop.Address,
            Amount = reopenableStop.Amount,
            Kind = reopenableStop.Kind,
        };

        result.Raise(new StopReopened(result.Id, result.CampaignId));

        return result;
    }
}
