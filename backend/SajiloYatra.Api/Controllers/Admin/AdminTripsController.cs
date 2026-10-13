using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>Schedule departures, change fare/time, stop sales, see seats sold.</summary>
[ApiController]
[Route("api/admin/trips")]
[Authorize(Roles = "Admin")]
public class AdminTripsController(AppDbContext db) : ControllerBase
{
    // GET /api/admin/trips?date=2026-10-07&routeId=1
    [HttpGet]
    public async Task<ActionResult<List<AdminTripDto>>> GetAll(DateOnly date, int? routeId)
    {
        var query = db.Trips.Where(t => t.TravelDate == date);
        if (routeId is not null) query = query.Where(t => t.RouteId == routeId);

        return await query
            .OrderBy(t => t.Route.FromCity.Name).ThenBy(t => t.Route.ToCity.Name).ThenBy(t => t.DepartureTime)
            .Select(t => new AdminTripDto(t.Id, t.TravelDate, t.DepartureTime, t.RouteId,
                t.Route.FromCity.Name, t.Route.ToCity.Name, t.BusId, t.Bus.BusNumber, t.Bus.Type.ToString(),
                t.Bus.Operator.Name, t.Fare, t.IsActive, t.Bus.Seats.Count,
                t.BookingSeats.Count(s => s.IsActive && s.Booking.Status == BookingStatus.Confirmed),
                t.BookingSeats.Where(s => s.IsActive && s.Booking.Status == BookingStatus.Confirmed).Sum(s => s.Fare)))
            .ToListAsync();
    }

    // POST /api/admin/trips/schedule  → one trip per day in the date range
    [HttpPost("schedule")]
    public async Task<ActionResult<ScheduleResultDto>> Schedule(ScheduleTripsRequest request)
    {
        if (request.EndDate < request.StartDate)
            return Problem(statusCode: 400, title: "End date must be on or after the start date.");
        if (request.EndDate.DayNumber - request.StartDate.DayNumber > 90)
            return Problem(statusCode: 400, title: "You can schedule at most 90 days at a time.");
        if (!await db.Buses.AnyAsync(b => b.Id == request.BusId))
            return Problem(statusCode: 400, title: "Choose a valid bus.");
        if (!await db.Routes.AnyAsync(r => r.Id == request.RouteId))
            return Problem(statusCode: 400, title: "Choose a valid route.");

        // Skip days where this bus already leaves at the same time.
        var existing = (await db.Trips
            .Where(t => t.BusId == request.BusId && t.DepartureTime == request.DepartureTime
                        && t.TravelDate >= request.StartDate && t.TravelDate <= request.EndDate)
            .Select(t => t.TravelDate)
            .ToListAsync()).ToHashSet();

        int created = 0;
        for (var d = request.StartDate; d <= request.EndDate; d = d.AddDays(1))
        {
            if (existing.Contains(d)) continue;
            db.Trips.Add(new Trip
            {
                BusId = request.BusId,
                RouteId = request.RouteId,
                TravelDate = d,
                DepartureTime = request.DepartureTime,
                Fare = request.Fare
            });
            created++;
        }
        await db.SaveChangesAsync();
        return new ScheduleResultDto(created, existing.Count);
    }

    // PUT /api/admin/trips/5  → change time, fare, or stop/restart sales
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UpdateTripRequest request)
    {
        var trip = await db.Trips.FindAsync(id);
        if (trip is null) return Problem(statusCode: 404, title: "Trip not found.");

        if (trip.DepartureTime != request.DepartureTime &&
            await db.Trips.AnyAsync(t => t.Id != id && t.BusId == trip.BusId && t.TravelDate == trip.TravelDate
                                         && t.DepartureTime == request.DepartureTime))
            return Problem(statusCode: 409, title: "This bus already has a trip at that time.");

        trip.DepartureTime = request.DepartureTime;
        trip.Fare = request.Fare;  // existing tickets keep the fare they were sold at
        trip.IsActive = request.IsActive;
        await db.SaveChangesAsync();
        return NoContent();
    }

    // DELETE /api/admin/trips/5  → only if nothing was ever booked on it
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var trip = await db.Trips.FindAsync(id);
        if (trip is null) return Problem(statusCode: 404, title: "Trip not found.");

        if (await db.Bookings.AnyAsync(b => b.TripId == id))
            return Problem(statusCode: 409, title: "This trip has bookings. Stop sales instead of deleting it.");

        db.Trips.Remove(trip);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
