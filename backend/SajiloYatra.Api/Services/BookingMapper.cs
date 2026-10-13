using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Services;

/// <summary>
/// Shared booking rules and the code that turns a Booking entity into the BookingDto JSON.
/// Used by both the customer BookingsController and the AdminBookingsController.
/// </summary>
public static class BookingMapper
{
    /// <summary>Customers can cancel up to 2 hours before departure.</summary>
    public static readonly TimeSpan CancelCutoff = TimeSpan.FromHours(2);

    public static DateTime DepartureUtc(Trip trip) => NepalTime.ToUtc(trip.TravelDate, trip.DepartureTime);

    public static bool CanCancel(Booking b) =>
        b.Status == BookingStatus.Confirmed && DepartureUtc(b.Trip) - CancelCutoff > DateTime.UtcNow;

    /// <summary>Loads everything a ticket shows (trip, bus, operator, cities, stops, seats).</summary>
    public static IQueryable<Booking> WithDetails(this IQueryable<Booking> query) => query
        .Include(b => b.Trip).ThenInclude(t => t.Route).ThenInclude(r => r.FromCity)
        .Include(b => b.Trip).ThenInclude(t => t.Route).ThenInclude(r => r.ToCity)
        .Include(b => b.Trip).ThenInclude(t => t.Bus).ThenInclude(bus => bus.Operator)
        .Include(b => b.BoardingStop)
        .Include(b => b.DroppingStop)
        .Include(b => b.Seats).ThenInclude(s => s.Seat)
        .AsSplitQuery();  // several small SQL queries instead of one huge JOIN

    public static BookingDto ToDto(Booking b)
    {
        var t = b.Trip;
        DateTime At(int minutes) => NepalTime.AddMinutes(t.TravelDate, t.DepartureTime, minutes);

        // Cancelled/expired bookings still show their seats (history); others show active ones.
        var seats = b.Seats
            .Where(s => s.IsActive || b.Status is BookingStatus.Cancelled or BookingStatus.Expired)
            .OrderBy(s => s.Seat.Row).ThenBy(s => s.Seat.Column)
            .Select(s => new BookedSeatDto(s.SeatId, s.Seat.Label, s.PassengerName, s.Fare))
            .ToList();

        return new BookingDto(
            b.Id, b.TicketCode, b.Status.ToString(), b.PaymentStatus.ToString(), b.PaymentMethod,
            b.TotalAmount, b.CreatedAt, b.HoldExpiresAt, b.CancelledAt, b.CancelReason,
            b.ContactName, b.ContactPhone, b.ContactEmail,
            t.Id, t.Bus.Operator.Name, t.Bus.Operator.Phone, t.Bus.BusNumber, t.Bus.Type.ToString(),
            t.Route.FromCityId, t.Route.FromCity.Name, t.Route.ToCityId, t.Route.ToCity.Name,
            t.TravelDate, t.DepartureTime,
            At(t.Route.DurationMinutes),
            b.BoardingStop.Name, At(b.BoardingStop.MinutesFromStart),
            b.DroppingStop.Name, At(b.DroppingStop.MinutesFromStart),
            seats, CanCancel(b));
    }
}
