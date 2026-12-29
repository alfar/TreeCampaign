using System.Text;
using Common.Infrastructure.Auth;
using TreeTerritory.Api.Helpers;
using TreeTerritory.Application.Services;
using TreeTerritory.Domain.Territories.ValueObjects;
using TreeTerritory.Infrastructure.Queries;

namespace TreeTerritory.Api.Territories;

internal class ExportStreetSectionsEndpoint
{
    internal static async Task<IResult> Handle(
        ICurrentUserAccessor currentUser,
        TerritoryId territoryId,
        IStreetSectionExportService exportService,
        ITerritoryQueries territoryQueries,
        CancellationToken cancellationToken)
    {
        var territory = await territoryQueries.GetByIdAsync(territoryId, cancellationToken);
        if (territory is null || !await territoryQueries.IsOwnedByCurrentScoutGroupAsync(territoryId, currentUser, cancellationToken))
        {
            return Results.NotFound();
        }

        var csv = await exportService.ExportAsync(territoryId, cancellationToken);

        // UTF-8 BOM so Excel opens æøå correctly; the import reader strips it again.
        var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv)).ToArray();
        var fileName = $"vejstykker-{new string(territory.Name.Where(char.IsLetterOrDigit).ToArray())}.csv";
        return Results.File(bytes, "text/csv; charset=utf-8", fileName);
    }
}
