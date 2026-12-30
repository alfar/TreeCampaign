using Common.Infrastructure.Auth;
using TreeCampaign.Api.Helpers;
using TreeCampaign.Application;
using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.Stops;
using TreeCampaign.Infrastructure.Queries;

namespace TreeCampaign.Api.Stops;

public class CreateStopEndpoint
{
    /// <param name="Amount">Number of trees. Ignored for banners (always takes up the space of one tree).</param>
    public record CreateStopCommand(Guid StreetId, string HouseNumber, StopKind Kind, int Amount);

    public static async Task<IResult> Handle(
        ICampaignQueries campaignQueries,
        ManualStopService manualStopService,
        ICurrentUserAccessor currentUser,
        CampaignId campaignId,
        CreateStopCommand command,
        CancellationToken cancellationToken
    )
    {
        if (!await campaignQueries.IsOwnedByCurrentScoutGroupAsync(campaignId, currentUser, cancellationToken))
        {
            return TypedResults.NotFound();
        }

        if (command.Kind == StopKind.Tree && command.Amount < 1)
        {
            return TypedResults.BadRequest("A tree stop must contain at least one tree.");
        }

        var stop = await manualStopService.CreateStopAsync(
            campaignId, command.StreetId, command.HouseNumber, command.Kind, command.Amount, cancellationToken);

        if (stop is null)
            return TypedResults.BadRequest("Address could not be validated in the current territory.");

        return TypedResults.Ok(stop);
    }
}
