using Common.Infrastructure.Abstractions;
using Common.Infrastructure.Auth;
using Intake.Api.Helpers;
using Intake.Domain.ExternalReferences;
using Intake.Domain.Orders;
using Intake.Domain.Orders.Services;
using Intake.Domain.Orders.ValueObjects;
using Intake.Infrastructure;
using Microsoft.AspNetCore.Mvc;

namespace Intake.Api.Orders;

/// <summary>
/// Matches a payment that could not be washed (Unwashed/Unwashable) with the PendingOrder it belongs to.
/// The pending order (which already carries a validated address) is confirmed paid using the payment's
/// transaction id, and the unmatched payment order is removed.
/// </summary>
public static class MatchPendingOrderEndpoint
{
    public record MatchPendingOrderRequest(OrderId PendingOrderId);

    public static async Task<IResult> Handle(
        [FromRoute] CampaignRef campaignId,
        [FromRoute] OrderId orderId,
        MatchPendingOrderRequest request,
        IIntakeUnitOfWork unitOfWork,
        ICampaignOwnershipService campaignOwnershipService,
        ICurrentUserAccessor currentUser,
        CancellationToken cancellationToken)
    {
        if (!await campaignOwnershipService.IsOwnedByCurrentScoutGroupAsync(campaignId, currentUser, cancellationToken))
        {
            return Results.NotFound();
        }

        var pending = await unitOfWork.GetRepository<PendingOrder, OrderId>().TryFindAsync(request.PendingOrderId, cancellationToken);
        if (pending is null || pending.CampaignId != campaignId)
        {
            return Results.NotFound();
        }

        var unwashed = await unitOfWork.GetRepository<UnwashedOrder, OrderId>().TryFindAsync(orderId, cancellationToken);
        var unwashable = unwashed is null
            ? await unitOfWork.GetRepository<UnwashableOrder, OrderId>().TryFindAsync(orderId, cancellationToken)
            : null;

        OrderBase? payment = (OrderBase?)unwashed ?? unwashable;
        if (payment is null || payment.CampaignId != campaignId)
        {
            return Results.NotFound();
        }

        // Delete the payment order first so its (unique) transaction id is free when the washed order is inserted.
        if (unwashed is not null)
        {
            unitOfWork.GetRepository<UnwashedOrder, OrderId>().Delete(unwashed);
        }
        else
        {
            unitOfWork.GetRepository<UnwashableOrder, OrderId>().Delete(unwashable!);
        }

        var washed = pending.ConfirmPaid(payment.TransactionId);
        unitOfWork.Transition<PendingOrder, WashedOrder, OrderId>(pending, washed);

        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Results.Ok(washed);
    }
}
