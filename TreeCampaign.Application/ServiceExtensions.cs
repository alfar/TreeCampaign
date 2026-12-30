using Common.Infrastructure.Services;
using Microsoft.Extensions.DependencyInjection;

namespace TreeCampaign.Application;

public static class ServiceExtensions
{
    public static IServiceCollection AddTreeCampaignApplicationServices(this IServiceCollection services)
    {
        services.AddScoped<StopAddressResolver>();
        services.AddScoped<PickupRequestService>();
        services.AddScoped<ManualStopService>();
        services.AddScoped<TeamStopsService>();
        services.AddHttpClient<IAddressLookupClient, AdressevaelgerClient>();
        return services;
    }
}
