using Common.Infrastructure.Auth;
using TreeTerritory.Application;
using TreeTerritory.Infrastructure;
using TreeTerritory.Api.Streets;
using TreeTerritory.Api.Territories;
using TreeTerritory.Api.Neighborhoods;
using TreeTerritory.Api.StreetSections;
using TreeTerritory.Api.JsonConverters;

namespace TreeTerritory.Api;

public static class EndpointExtensions
{
    public static IEndpointRouteBuilder MapTreeTerritoryEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapTerritoryEndpoints();

        app
            .MapStreetEndpoints()
            .MapStreetSectionEndpoints();

        app.MapGroup("/territories/{territoryId:guid}")
            .MapNeighborhoodEndpoints()
            .MapPost("/import-street-sections", ImportStreetSectionsEndpoint.Handle)
            .WithTags("Territories")
            .RequireAuthorization(AuthPolicies.ScoutGroupMember)
            .DisableAntiforgery();

        app.MapGroup("/territories/{territoryId:guid}")
            .MapGet("/export-street-sections", ExportStreetSectionsEndpoint.Handle)
            .WithTags("Territories")
            .RequireAuthorization(AuthPolicies.ScoutGroupMember);

        return app;
    }

    public static IServiceCollection AddTreeTerritory(this IServiceCollection services, string connectionString)
    {
        services.AddTreeTerritoryRepository(connectionString);
        services.AddTreeTerritoryServices();

        services.ConfigureHttpJsonOptions(options =>
        {
            options.SerializerOptions.Converters.Add(new NeighborhoodIdJsonConverter());
            options.SerializerOptions.Converters.Add(new StreetIdJsonConverter());
            options.SerializerOptions.Converters.Add(new StreetSectionIdJsonConverter());
            options.SerializerOptions.Converters.Add(new ZipCodeJsonConverter());
            options.SerializerOptions.Converters.Add(new TerritoryIdJsonConverter());
            options.SerializerOptions.Converters.Add(new HouseNumberJsonConverter());
            options.SerializerOptions.Converters.Add(new ScoutGroupRefJsonConverter());
        });

        return services;
    }
}