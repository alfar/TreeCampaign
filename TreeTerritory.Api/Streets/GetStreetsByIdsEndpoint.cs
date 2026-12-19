using Microsoft.AspNetCore.Mvc;
using TreeTerritory.Domain.Streets.ValueObjects;
using TreeTerritory.Infrastructure.Queries;

namespace TreeTerritory.Api.Streets;

/// <summary>Batch lookup: GET /api/streets?ids=a&amp;ids=b — lets a screen resolve many street names in one call.</summary>
internal class GetStreetsByIdsEndpoint
{
    private const int MaxIds = 200;

    internal static async Task<IResult> Handle(
        [FromQuery] Guid[] ids,
        IStreetQueries streetQueries,
        CancellationToken cancellationToken)
    {
        if (ids.Length > MaxIds)
        {
            return Results.BadRequest($"At most {MaxIds} ids per request.");
        }

        var streets = await streetQueries.GetByIdsAsync(ids.Distinct().Select(StreetId.From).ToList(), cancellationToken);
        return Results.Ok(streets);
    }
}
