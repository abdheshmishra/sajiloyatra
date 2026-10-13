using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>Manage routes and their boarding/dropping points.</summary>
[ApiController]
[Route("api/admin/routes")]
[Authorize(Roles = "Admin")]
public class AdminRoutesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<AdminRouteDto>>> GetAll() =>
        await db.Routes
            .OrderBy(r => r.FromCity.Name).ThenBy(r => r.ToCity.Name)
            .Select(r => new AdminRouteDto(r.Id, r.FromCityId, r.FromCity.Name, r.ToCityId, r.ToCity.Name,
                r.DistanceKm, r.DurationMinutes, r.IsPopular,
                r.Stops.OrderBy(s => s.MinutesFromStart)
                    .Select(s => new AdminStopDto(s.Id, s.Name, s.Type.ToString(), s.MinutesFromStart)).ToList()))
            .ToListAsync();

    [HttpPost]
    public async Task<ActionResult<AdminRouteDto>> Create(RouteRequest request)
    {
        var error = await ValidateAsync(request, id: null);
        if (error is not null) return error;

        var route = new BusRoute
        {
            FromCityId = request.FromCityId,
            ToCityId = request.ToCityId,
            DistanceKm = request.DistanceKm,
            DurationMinutes = request.DurationMinutes,
            IsPopular = request.IsPopular,
            Stops = request.Stops.Select(s => new RouteStop
            {
                Name = s.Name.Trim(),
                Type = Enum.Parse<StopType>(s.Type),
                MinutesFromStart = s.MinutesFromStart
            }).ToList()
        };
        db.Routes.Add(route);
        await db.SaveChangesAsync();
        return Created($"/api/admin/routes/{route.Id}", (await GetAll()).Value!.First(r => r.Id == route.Id));
    }

    /// <summary>
    /// Updates the route and syncs its stops: stops with an Id are updated, stops without
    /// an Id are added, and missing stops are deleted (unless a booking uses them).
    /// </summary>
    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminRouteDto>> Update(int id, RouteRequest request)
    {
        var route = await db.Routes.Include(r => r.Stops).FirstOrDefaultAsync(r => r.Id == id);
        if (route is null) return Problem(statusCode: 404, title: "Route not found.");

        var error = await ValidateAsync(request, id);
        if (error is not null) return error;

        route.FromCityId = request.FromCityId;
        route.ToCityId = request.ToCityId;
        route.DistanceKm = request.DistanceKm;
        route.DurationMinutes = request.DurationMinutes;
        route.IsPopular = request.IsPopular;

        var keepIds = request.Stops.Where(s => s.Id.HasValue).Select(s => s.Id!.Value).ToHashSet();
        var removed = route.Stops.Where(s => !keepIds.Contains(s.Id)).ToList();
        var removedIds = removed.Select(s => s.Id).ToList();
        if (await db.Bookings.AnyAsync(b => removedIds.Contains(b.BoardingStopId) || removedIds.Contains(b.DroppingStopId)))
            return Problem(statusCode: 409, title: "A stop you removed is used by existing bookings, so it can't be deleted. Rename it instead.");
        db.RouteStops.RemoveRange(removed);

        foreach (var input in request.Stops)
        {
            var stop = input.Id.HasValue ? route.Stops.FirstOrDefault(s => s.Id == input.Id) : null;
            if (stop is null)
            {
                stop = new RouteStop();
                route.Stops.Add(stop);
            }
            stop.Name = input.Name.Trim();
            stop.Type = Enum.Parse<StopType>(input.Type);
            stop.MinutesFromStart = input.MinutesFromStart;
        }

        await db.SaveChangesAsync();
        return (await GetAll()).Value!.First(r => r.Id == id);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var route = await db.Routes.FindAsync(id);
        if (route is null) return Problem(statusCode: 404, title: "Route not found.");

        if (await db.Trips.AnyAsync(t => t.RouteId == id))
            return Problem(statusCode: 409, title: "This route has trips, so it can't be deleted.");

        db.Routes.Remove(route);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task<ActionResult?> ValidateAsync(RouteRequest r, int? id)
    {
        if (r.FromCityId == r.ToCityId)
            return Problem(statusCode: 400, title: "Departure and destination must be different.");
        if (await db.Cities.CountAsync(c => c.Id == r.FromCityId || c.Id == r.ToCityId) != 2)
            return Problem(statusCode: 400, title: "Choose valid cities.");
        if (await db.Routes.AnyAsync(x => x.Id != id && x.FromCityId == r.FromCityId && x.ToCityId == r.ToCityId))
            return Problem(statusCode: 409, title: "This route already exists.");
        if (r.Stops.Any(s => !Enum.TryParse<StopType>(s.Type, out _)))
            return Problem(statusCode: 400, title: "Stop type must be Boarding or Dropping.");
        if (!r.Stops.Any(s => s.Type == "Boarding") || !r.Stops.Any(s => s.Type == "Dropping"))
            return Problem(statusCode: 400, title: "Add at least one boarding point and one dropping point.");
        return null;
    }
}
