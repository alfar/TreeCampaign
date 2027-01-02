using Intake.Domain.ExternalReferences;

namespace Intake.Domain.Orders.Services;

public interface ICampaignIntakeStatusService
{
    /// <summary>Whether the campaign still accepts public orders. Null when the campaign doesn't exist.</summary>
    Task<bool?> IsPublicIntakeOpenAsync(CampaignRef campaignId, CancellationToken cancellationToken = default);
}
