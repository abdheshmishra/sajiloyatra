namespace SajiloYatra.Api.DTOs;

// Public data for the home page. DTO = Data Transfer Object: the exact JSON shape we send.
// We never return EF entities directly, so database changes don't break React
// and no field leaks out by accident.

public record CityDto(int Id, string Name, string NameNepali, string Province);

public record PopularRouteDto(
    int RouteId,
    int FromCityId,
    string FromCity,
    int ToCityId,
    string ToCity,
    int DistanceKm,
    int DurationMinutes,
    decimal? StartingFare,   // cheapest upcoming fare; null if no trips
    int DailyDepartures);

public record OperatorDto(int Id, string Name, decimal Rating, int BusCount);

public record SiteStatsDto(int Routes, int Operators, int Buses, int Cities, int TicketsSold);
