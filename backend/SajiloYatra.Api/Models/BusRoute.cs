namespace SajiloYatra.Api.Models;

/// <summary>
/// A path between two cities, e.g. Kathmandu → Pokhara, with its boarding and dropping stops.
/// Named BusRoute (not Route) to avoid clashing with ASP.NET Core's [Route] attribute.
/// </summary>
public class BusRoute
{
    public int Id { get; set; }

    public int FromCityId { get; set; }
    public City FromCity { get; set; } = null!;

    public int ToCityId { get; set; }
    public City ToCity { get; set; } = null!;

    public int DistanceKm { get; set; }
    public int DurationMinutes { get; set; }  // typical travel time
    public bool IsPopular { get; set; }       // shown in "Popular routes" on the home page

    public List<RouteStop> Stops { get; set; } = [];
}
