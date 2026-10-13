using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers;

/// <summary>Public data for the home page and search form. No login needed.</summary>
[ApiController]
[Route("api")]
public class CatalogController(AppDbContext db) : ControllerBase
{
    // GET /api/cities  → the From / To dropdowns
    [HttpGet("cities")]
    public async Task<ActionResult<List<CityDto>>> GetCities() =>
        await db.Cities
            .OrderBy(c => c.Name)
            .Select(c => new CityDto(c.Id, c.Name, c.NameNepali, c.Province))
            .ToListAsync();

    // GET /api/routes/popular  → "Popular routes" cards
    [HttpGet("routes/popular")]
    public async Task<ActionResult<List<PopularRouteDto>>> GetPopularRoutes()
    {
        var today = NepalTime.Today;

        return await db.Routes
            .Where(r => r.IsPopular)
            .OrderBy(r => r.FromCity.Name).ThenBy(r => r.DistanceKm)
            .Select(r => new PopularRouteDto(
                r.Id,
                r.FromCityId,
                r.FromCity.Name,
                r.ToCityId,
                r.ToCity.Name,
                r.DistanceKm,
                r.DurationMinutes,
                // "Starting from Rs. X": the cheapest active trip from today onward.
                db.Trips
                    .Where(t => t.RouteId == r.Id && t.IsActive && t.TravelDate >= today)
                    .Min(t => (decimal?)t.Fare),
                db.Trips.Count(t => t.RouteId == r.Id && t.IsActive && t.TravelDate == today)))
            .ToListAsync();
    }

    // GET /api/operators  → "Our bus partners" strip
    [HttpGet("operators")]
    public async Task<ActionResult<List<OperatorDto>>> GetOperators() =>
        await db.Operators
            .Where(o => o.IsActive)
            .OrderByDescending(o => o.Rating)
            .Select(o => new OperatorDto(o.Id, o.Name, o.Rating, o.Buses.Count(b => b.IsActive)))
            .ToListAsync();

    // GET /api/stats  → the numbers in the trust bar on the home page
    [HttpGet("stats")]
    public async Task<ActionResult<SiteStatsDto>> GetStats() =>
        new SiteStatsDto(
            await db.Routes.CountAsync(),
            await db.Operators.CountAsync(o => o.IsActive),
            await db.Buses.CountAsync(b => b.IsActive),
            await db.Cities.CountAsync(),
            await db.BookingSeats.CountAsync(s => s.Booking.Status == BookingStatus.Confirmed));
}
