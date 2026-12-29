using Common.Infrastructure.Services;
using TreeTerritory.Domain.Neighborhoods;
using TreeTerritory.Domain.Neighborhoods.Services;
using TreeTerritory.Domain.Neighborhoods.ValueObjects;
using TreeTerritory.Domain.Streets;
using TreeTerritory.Domain.Streets.ValueObjects;
using TreeTerritory.Domain.StreetSections;
using TreeTerritory.Domain.StreetSections.ValueObjects;
using TreeTerritory.Domain.Territories.ValueObjects;
using TreeTerritory.Infrastructure;
using TreeTerritory.Infrastructure.Queries;

namespace TreeTerritory.Application.Services;

public record StreetSectionImportFailure(int LineNumber, string Reason);

public record StreetSectionImportSummary(
    int ImportedCount,
    int UpdatedCount,
    int SkippedExistingCount,
    IReadOnlyList<StreetSectionImportFailure> Failures);

public interface IStreetSectionImportService
{
    Task<StreetSectionImportSummary> ImportAsync(TerritoryId territoryId, string csvContent, CancellationToken cancellationToken);
}

public class StreetSectionImportService(
    ICsvStreetSectionParser parser,
    ITreeTerritoryUnitOfWork unitOfWork,
    ITerritoryQueries territoryQueries,
    INeighborhoodQueries neighborhoodQueries,
    IStreetQueries streetQueries,
    IAddressLookupClient addressLookupClient) : IStreetSectionImportService
{
    public async Task<StreetSectionImportSummary> ImportAsync(TerritoryId territoryId, string csvContent, CancellationToken cancellationToken)
    {
        var territory = await territoryQueries.GetByIdAsync(territoryId, cancellationToken)
            ?? throw new InvalidOperationException($"Territory '{territoryId}' not found.");

        if (territory.DefaultZipCode is null)
            throw new InvalidOperationException("Territoriet har intet standard-postnummer sat. Sæt et postnummer på territoriet før import.");

        var zipCode = territory.DefaultZipCode;

        var parsed = parser.Parse(csvContent);

        var rows = parsed.OfType<ParsedStreetSection>().ToList();
        var failures = parsed.OfType<StreetSectionParsingFailed>()
            .Select(f => new StreetSectionImportFailure(f.LineNumber, f.Reason))
            .ToList();

        var neighborhoodRepository = unitOfWork.GetRepository<Neighborhood, NeighborhoodId>();
        var streetRepository = unitOfWork.GetRepository<Street, StreetId>();

        // Preload every neighborhood of the territory so rows can be matched against existing sections (by Id or by range).
        var neighborhoodsByName = new Dictionary<string, Neighborhood>(StringComparer.OrdinalIgnoreCase);
        var sectionsById = new Dictionary<StreetSectionId, (Neighborhood Neighborhood, StreetSection Section)>();
        foreach (var existing in await neighborhoodQueries.GetAllByTerritoryIdAsync(territoryId, cancellationToken))
        {
            neighborhoodsByName.TryAdd(existing.Name, existing);
            foreach (var section in existing.StreetSections)
                sectionsById[section.Id] = (existing, section);
        }

        var streetsByName = new Dictionary<string, Street?>(StringComparer.OrdinalIgnoreCase);

        var importedCount = 0;
        var updatedCount = 0;
        var skippedExistingCount = 0;

        foreach (var row in rows)
        {
            if (!streetsByName.TryGetValue(row.StreetName, out var street))
            {
                street = await streetQueries.GetByNameAndZipCodeAsync(row.StreetName, zipCode, cancellationToken);
                if (street is null)
                {
                    var matches = await addressLookupClient.SearchStreets(row.StreetName, zipCode.Value);
                    var isVerified = matches.Any(m => string.Equals(m.StreetName, row.StreetName, StringComparison.OrdinalIgnoreCase));
                    if (isVerified)
                    {
                        street = Street.Create(row.StreetName, zipCode);
                        streetRepository.Add(street);
                    }
                }

                streetsByName[row.StreetName] = street;
            }

            if (street is null)
            {
                failures.Add(new StreetSectionImportFailure(row.LineNumber, $"Vejnavnet '{row.StreetName}' kunne ikke genkendes"));
                continue;
            }

            if (!neighborhoodsByName.TryGetValue(row.NeighborhoodName, out var neighborhood))
            {
                neighborhood = Neighborhood.Create(territoryId, row.NeighborhoodName);
                neighborhoodRepository.Add(neighborhood);
                neighborhoodsByName[row.NeighborhoodName] = neighborhood;
            }

            StreetSection? match = null;
            if (row.StreetSectionId is { } rowId)
            {
                if (!sectionsById.TryGetValue(StreetSectionId.From(rowId), out var found))
                {
                    failures.Add(new StreetSectionImportFailure(row.LineNumber, "Id'et findes ikke i dette territorium"));
                    continue;
                }

                if (found.Section.StreetId != street.Id)
                {
                    failures.Add(new StreetSectionImportFailure(row.LineNumber, "Vejnavnet kan ikke ændres på et eksisterende vejstykke"));
                    continue;
                }

                if (found.Neighborhood.Id != neighborhood.Id)
                {
                    failures.Add(new StreetSectionImportFailure(row.LineNumber, "Et eksisterende vejstykke kan ikke flyttes til et andet kvarter"));
                    continue;
                }

                match = found.Section;
            }
            else
            {
                match = neighborhood.StreetSections.FirstOrDefault(section =>
                    section.StreetId == street.Id &&
                    section.EvenStartHouseNumber == row.EvenStartHouseNumber &&
                    section.EvenEndHouseNumber == row.EvenEndHouseNumber &&
                    section.OddStartHouseNumber == row.OddStartHouseNumber &&
                    section.OddEndHouseNumber == row.OddEndHouseNumber);
            }

            if (match is not null)
            {
                var unchanged =
                    match.EvenStartHouseNumber == row.EvenStartHouseNumber &&
                    match.EvenEndHouseNumber == row.EvenEndHouseNumber &&
                    match.OddStartHouseNumber == row.OddStartHouseNumber &&
                    match.OddEndHouseNumber == row.OddEndHouseNumber &&
                    match.SortOrder == row.SortOrder &&
                    match.Direction == row.Direction &&
                    match.MaxTrailerSize == row.MaxTrailerSize;

                if (unchanged)
                {
                    skippedExistingCount++;
                    continue;
                }

                neighborhood.UpdateStreetSection(
                    match.Id,
                    row.EvenStartHouseNumber,
                    row.EvenEndHouseNumber,
                    row.OddStartHouseNumber,
                    row.OddEndHouseNumber,
                    row.SortOrder,
                    row.Direction,
                    row.MaxTrailerSize);

                updatedCount++;
                continue;
            }

            neighborhood.AddStreetSection(
                street.Id,
                row.EvenStartHouseNumber,
                row.EvenEndHouseNumber,
                row.OddStartHouseNumber,
                row.OddEndHouseNumber,
                row.SortOrder,
                row.Direction,
                row.MaxTrailerSize);

            importedCount++;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        return new StreetSectionImportSummary(importedCount, updatedCount, skippedExistingCount, failures);
    }
}
