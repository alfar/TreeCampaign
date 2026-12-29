using TreeTerritory.Domain.Neighborhoods.Services;
using TreeTerritory.Domain.Streets.ValueObjects;
using TreeTerritory.Domain.Territories.ValueObjects;
using TreeTerritory.Infrastructure.Queries;

namespace TreeTerritory.Application.Services;

public interface IStreetSectionExportService
{
    Task<string> ExportAsync(TerritoryId territoryId, CancellationToken cancellationToken);
}

public class StreetSectionExportService(
    ICsvStreetSectionExporter exporter,
    INeighborhoodQueries neighborhoodQueries,
    IStreetQueries streetQueries) : IStreetSectionExportService
{
    public async Task<string> ExportAsync(TerritoryId territoryId, CancellationToken cancellationToken)
    {
        var neighborhoods = await neighborhoodQueries.GetAllByTerritoryIdAsync(territoryId, cancellationToken);

        var streetIds = neighborhoods
            .SelectMany(n => n.StreetSections)
            .Select(s => s.StreetId)
            .Distinct()
            .ToList();
        var streetsById = (await streetQueries.GetByIdsAsync(streetIds, cancellationToken)).ToDictionary(s => s.Id);

        var rows = neighborhoods
            .SelectMany(n => n.StreetSections.Select(section => new StreetSectionExportRow(
                streetsById.TryGetValue(section.StreetId, out var street) ? street.Name : string.Empty,
                n.Name,
                section)));

        return exporter.Export(rows);
    }
}
