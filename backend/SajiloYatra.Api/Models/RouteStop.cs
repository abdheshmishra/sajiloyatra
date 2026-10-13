namespace SajiloYatra.Api.Models;

/// <summary>
/// A boarding or dropping point on a route, e.g. "Kalanki" (boarding) or "Prithvi Chowk" (dropping).
/// The time at a stop is: trip departure time + MinutesFromStart.
/// </summary>
public class RouteStop
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public StopType Type { get; set; }
    public int MinutesFromStart { get; set; }

    public int RouteId { get; set; }
    public BusRoute Route { get; set; } = null!;
}
