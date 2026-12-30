using System.Text.Json.Serialization;

namespace TreeCampaign.Domain.Stops;

/// <summary>What is collected at a stop. Purely data: every kind follows the same lifecycle.</summary>
[JsonConverter(typeof(JsonStringEnumConverter))]
public enum StopKind
{
    Tree,
    Banner,
}
