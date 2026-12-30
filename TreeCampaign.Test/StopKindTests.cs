using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.ExternalReferences;
using TreeCampaign.Domain.Stops;
using TreeCampaign.Domain.Stops.Events;
using TreeCampaign.Domain.Stops.ValueObjects;
using TreeCampaign.Domain.Teams.ValueObjects;

namespace TreeCampaign.Test;

public class StopKindTests
{
    private static readonly Address TestAddress = new("Testvej 1", 0, 0, new StreetSectionRef(Guid.NewGuid()));

    private static UnassignedStop CreateBanner() =>
        UnassignedStop.CreateBanner(new CampaignId(Guid.NewGuid()), TestAddress);

    private static UnassignedStop CreateTreeStop() =>
        UnassignedStop.Create(new CampaignId(Guid.NewGuid()), TestAddress, TreeCount.From(3));

    [Fact]
    public void Create_IsATreeStop()
    {
        Assert.Equal(StopKind.Tree, CreateTreeStop().Kind);
    }

    [Fact]
    public void CreateBanner_TakesUpSpaceOfOneTree()
    {
        var banner = CreateBanner();

        Assert.Equal(StopKind.Banner, banner.Kind);
        Assert.Equal(TreeCount.From(1), banner.Amount);
    }

    [Fact]
    public void CreateBanner_RaisesStopCreatedWithBannerKind()
    {
        var banner = CreateBanner();

        var created = Assert.IsType<StopCreated>(Assert.Single(banner.NewEvents));
        Assert.Equal(StopKind.Banner, created.Kind);
    }

    [Fact]
    public void Banner_KeepsItsKindThroughTheWholeLifecycle()
    {
        var team = new TeamId(Guid.NewGuid());

        var assigned = CreateBanner().AssignToTeam(team);
        Assert.Equal(StopKind.Banner, assigned.Kind);

        var unassigned = assigned.Unassign();
        Assert.Equal(StopKind.Banner, unassigned.Kind);

        assigned = unassigned.AssignToTeam(team);
        var collected = assigned.Collect();
        Assert.Equal(StopKind.Banner, collected.Kind);

        assigned = collected.CorrectMistakenCollection();
        Assert.Equal(StopKind.Banner, assigned.Kind);

        collected = assigned.Collect();
        Assert.Equal(StopKind.Banner, collected.Deliver().Kind);

        var unresolved = assigned.MarkUnresolved(new ReasonText("Ikke fundet"));
        Assert.Equal(StopKind.Banner, unresolved.Kind);
        Assert.Equal(StopKind.Banner, unresolved.Retry().Kind);
        Assert.Equal(StopKind.Banner, unresolved.Reassign(team).Kind);
        Assert.Equal(StopKind.Banner, unresolved.Reopen().Kind);

        var abandoned = unresolved.Abandon();
        Assert.Equal(StopKind.Banner, abandoned.Kind);
        Assert.Equal(StopKind.Banner, abandoned.Reopen().Kind);
    }

    [Fact]
    public void TreeStop_KeepsItsKindThroughTransitions()
    {
        var assigned = CreateTreeStop().AssignToTeam(new TeamId(Guid.NewGuid()));

        Assert.Equal(StopKind.Tree, assigned.Collect().Kind);
        Assert.Equal(StopKind.Tree, assigned.Unassign().Kind);
    }
}
