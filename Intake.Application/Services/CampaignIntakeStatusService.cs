using Intake.Domain.ExternalReferences;
using Intake.Domain.Orders.Services;
using Microsoft.EntityFrameworkCore;
using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Infrastructure;

namespace Intake.Application.Services;

public class CampaignIntakeStatusService(TreeCampaignContext campaignContext, TimeProvider timeProvider)
    : ICampaignIntakeStatusService
{
    public async Task<bool?> IsPublicIntakeOpenAsync(CampaignRef campaignId, CancellationToken cancellationToken = default)
    {
        var campaign = await campaignContext.CollectionCampaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == CampaignId.From(campaignId.Value), cancellationToken);

        return campaign?.IsIntakeOpenAt(timeProvider.GetUtcNow());
    }
}
