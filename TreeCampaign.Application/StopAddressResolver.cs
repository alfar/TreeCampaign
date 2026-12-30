using Common.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.ExternalReferences;
using TreeCampaign.Domain.Stops.ValueObjects;
using TreeCampaign.Infrastructure.Queries;
using TreeTerritory.Domain.Streets.ValueObjects;
using TreeTerritory.Domain.Territories.ValueObjects;
using TreeTerritory.Infrastructure;
using TreeTerritory.Infrastructure.Queries;
using TerritoryHouseNumber = TreeTerritory.Domain.StreetSections.ValueObjects.HouseNumber;

namespace TreeCampaign.Application;

/// <summary>
/// Resolves a street + house number to a stop <see cref="Address"/> inside the campaign's territory
/// (matching street section + coordinates). Returns null if the address is not in the territory.
/// </summary>
public class StopAddressResolver(
    ICampaignQueries campaignQueries,
    TreeTerritoryContext territoryContext,
    IStreetSectionQueries streetSectionQueries,
    IAddressLookupClient addressLookupClient)
{
    public async Task<Address?> ResolveAsync(
        CampaignId campaignId,
        Guid streetId,
        string houseNumber,
        CancellationToken cancellationToken)
    {
        var campaign = await campaignQueries.GetByIdAsync(campaignId, cancellationToken);
        if (campaign?.TerritoryId is null)
            return null;

        var street = await territoryContext.Streets
            .FirstOrDefaultAsync(s => s.Id == StreetId.From(streetId), cancellationToken);
        if (street is null)
            return null;

        if (!TerritoryHouseNumber.TryParse(houseNumber, out var territoryHouseNumber))
            return null;

        var sections = await streetSectionQueries.GetByTerritoryAndStreetAsync(
            TerritoryId.From(campaign.TerritoryId.Value), street.Id, cancellationToken);

        var matchingSection = sections.FirstOrDefault(s => s.ContainsHouseNumber(territoryHouseNumber));
        if (matchingSection is null)
            return null;

        var lookup = await addressLookupClient.GetAddress(street.Name, houseNumber, street.ZipCode.Value);
        if (lookup is not SuccessfulAddressResult success)
            return null;

        return new Address(
            $"{success.Street} {success.HouseNumber}, {success.ZipCode}",
            success.Latitude,
            success.Longitude,
            StreetSectionRef.From(matchingSection.Id.Value));
    }
}
