using Common.Domain.Abstractions;
using TreeCampaign.Domain.Campaigns.ValueObjects;
using TreeCampaign.Domain.Stops.ValueObjects;

namespace TreeCampaign.Domain.Stops;

public abstract class StopBase : IHasDomainEvents
{
    private readonly List<IDomainEvent> _newEvents = new();
    public IReadOnlyCollection<IDomainEvent> NewEvents => _newEvents.AsReadOnly();

    protected void Raise(IDomainEvent @event)
    {
        _newEvents.Add(@event);
    }

    public void ClearEvents()
    {
        _newEvents.Clear();
    }

    public required StopId Id { get; init; }
    public required CampaignId CampaignId { get; init; }
    public required Address Address { get; init; }
    public required TreeCount Amount { get; init; }
    public required StopKind Kind { get; init; }

    protected StopBase() { }
}
