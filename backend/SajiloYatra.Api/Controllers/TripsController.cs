using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;
using SajiloYatra.Api.Services;

namespace SajiloYatra.Api.Controllers;

/// <summary>Searching buses and opening one bus's seat map. Public, no login needed.</summary>
[ApiController]
[Route("api/trips")]
public class TripsController(AppDbContext db) : ControllerBase
{
    public const int MaxSeatsPerBooking = 6;

    // GET /api/trips/search?fromCityId=1&toCityId=2&date=2026-10-07
    // Returns every bus for that route and date. Filtering and sorting (bus type, time,
    // price, operator) happen in React because one day's list is small.
    [HttpGet("search")]
    public async Task<ActionResult<List<TripSummaryDto>>> Search(int fromCityId, int toCityId, DateOnly date)
    {
        if (fromCityId == toCityId)
            return Problem(statusCode: 400, title: "Departure and destination must be different.");

        var today = NepalTime.Today;
        if (date < today)
            return Problem(statusCode: 400, title: "You can't search for a date in the past.");

        // Buses that have already left today are hidden.
        var nowTime = NepalTime.TimeNow;

        var trips = await db.Trips
            .Where(t => t.Route.FromCityId == fromCityId
                        && t.Route.ToCityId == toCityId
                        && t.TravelDate == date
                        && t.IsActive
                        && t.Bus.IsActive
                        && t.Bus.Operator.IsActive
                        && (date > today || t.DepartureTime > nowTime))
            .OrderBy(t => t.DepartureTime)
            .Select(SummaryProjection)
            .ToListAsync();

        return trips.Select(ToSummary).ToList();
    }

    // GET /api/trips/15  → seat map, boarding and dropping points for one trip
    [HttpGet("{id:int}")]
    public async Task<ActionResult<TripDetailDto>> Get(int id)
    {
        await SeatHoldService.ReleaseExpiredAsync(db);

        var row = await db.Trips.Where(t => t.Id == id).Select(SummaryProjection).FirstOrDefaultAsync();
        if (row is null) return Problem(statusCode: 404, title: "This bus was not found.");

        var trip = await db.Trips
            .Where(t => t.Id == id)
            .Select(t => new { t.BusId, t.RouteId, t.TravelDate, t.DepartureTime, t.Bus.Operator.Phone })
            .FirstAsync();

        // Active booking seats for this trip, with whether they are confirmed or only held.
        var taken = await db.BookingSeats
            .Where(s => s.TripId == id && s.IsActive)
            .Select(s => new { s.SeatId, s.Booking.Status })
            .ToDictionaryAsync(s => s.SeatId, s => s.Status);

        var seats = await db.Seats
            .Where(s => s.BusId == trip.BusId)
            .OrderBy(s => s.Row).ThenBy(s => s.Column)
            .Select(s => new { s.Id, s.Label, s.Row, s.Column })
            .ToListAsync();

        var seatDtos = seats.Select(s => new SeatDto(s.Id, s.Label, s.Row, s.Column,
            !taken.TryGetValue(s.Id, out var status) ? "Available"
            : status == BookingStatus.Pending ? "Held" : "Booked")).ToList();

        var stops = await db.RouteStops
            .Where(s => s.RouteId == trip.RouteId)
            .OrderBy(s => s.MinutesFromStart)
            .ToListAsync();

        StopDto ToStop(RouteStop s) =>
            new(s.Id, s.Name, NepalTime.AddMinutes(trip.TravelDate, trip.DepartureTime, s.MinutesFromStart));

        return new TripDetailDto(
            ToSummary(row),
            seatDtos,
            stops.Where(s => s.Type == StopType.Boarding).Select(ToStop).ToList(),
            stops.Where(s => s.Type == StopType.Dropping).Select(ToStop).ToList(),
            trip.Phone,
            MaxSeatsPerBooking);
    }

    // ---- shared query shape ----

    // An "expression" EF Core translates to SQL: only these columns are fetched.
    private static readonly System.Linq.Expressions.Expression<Func<Trip, TripRow>> SummaryProjection = t => new TripRow
    {
        TripId = t.Id,
        OperatorName = t.Bus.Operator.Name,
        OperatorRating = t.Bus.Operator.Rating,
        BusNumber = t.Bus.BusNumber,
        BusType = t.Bus.Type,
        Amenities = t.Bus.Amenities,
        FromCity = t.Route.FromCity.Name,
        ToCity = t.Route.ToCity.Name,
        TravelDate = t.TravelDate,
        DepartureTime = t.DepartureTime,
        DurationMinutes = t.Route.DurationMinutes,
        DistanceKm = t.Route.DistanceKm,
        Fare = t.Fare,
        TotalSeats = t.Bus.Seats.Count,
        ActiveBookedSeats = t.BookingSeats.Count(s => s.IsActive),  // booked or currently held
        Stops = t.Route.Stops.OrderBy(s => s.MinutesFromStart)
            .Select(s => new StopRow { Name = s.Name, Type = s.Type }).ToList()
    };

    private static TripSummaryDto ToSummary(TripRow r) => new(
        r.TripId, r.OperatorName, r.OperatorRating, r.BusNumber, r.BusType.ToString(), r.Amenities,
        r.FromCity, r.ToCity, r.TravelDate, r.DepartureTime,
        NepalTime.AddMinutes(r.TravelDate, r.DepartureTime, r.DurationMinutes),
        r.DurationMinutes, r.DistanceKm, r.Fare, r.TotalSeats, r.TotalSeats - r.ActiveBookedSeats,
        r.Stops.Where(s => s.Type == StopType.Boarding).Select(s => s.Name).ToList(),
        r.Stops.Where(s => s.Type == StopType.Dropping).Select(s => s.Name).ToList());

    private class TripRow
    {
        public int TripId { get; set; }
        public string OperatorName { get; set; } = "";
        public decimal OperatorRating { get; set; }
        public string BusNumber { get; set; } = "";
        public BusType BusType { get; set; }
        public List<string> Amenities { get; set; } = [];
        public string FromCity { get; set; } = "";
        public string ToCity { get; set; } = "";
        public DateOnly TravelDate { get; set; }
        public TimeOnly DepartureTime { get; set; }
        public int DurationMinutes { get; set; }
        public int DistanceKm { get; set; }
        public decimal Fare { get; set; }
        public int TotalSeats { get; set; }
        public int ActiveBookedSeats { get; set; }
        public List<StopRow> Stops { get; set; } = [];
    }

    private class StopRow
    {
        public string Name { get; set; } = "";
        public StopType Type { get; set; }
    }
}
