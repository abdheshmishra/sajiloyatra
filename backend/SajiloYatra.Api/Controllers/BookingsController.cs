using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Extensions;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;
using SajiloYatra.Api.Services;

namespace SajiloYatra.Api.Controllers;

/// <summary>
/// The booking flow for customers:
///   1. POST /api/bookings              hold seats (Pending, 10 minutes)
///   2. POST /api/bookings/{code}/confirm   passenger + contact details → Confirmed ticket
///   then: view, list, cancel, or release a hold.
/// All endpoints except "lookup" need a logged-in user, and a user only sees their own bookings.
/// </summary>
[ApiController]
[Route("api/bookings")]
[Authorize]
public class BookingsController(AppDbContext db) : ControllerBase
{
    // POST /api/bookings  → hold the chosen seats
    [HttpPost]
    public async Task<ActionResult<BookingDto>> CreateHold(CreateHoldRequest request)
    {
        var userId = User.GetUserId();
        await SeatHoldService.ReleaseExpiredAsync(db);

        var trip = await db.Trips
            .Include(t => t.Bus)
            .FirstOrDefaultAsync(t => t.Id == request.TripId && t.IsActive && t.Bus.IsActive);
        if (trip is null)
            return Problem(statusCode: 404, title: "This bus is no longer available for booking.");

        if (BookingMapper.DepartureUtc(trip) <= DateTime.UtcNow)
            return Problem(statusCode: 400, title: "This bus has already departed.");

        var seatIds = request.SeatIds.Distinct().ToList();
        var validSeats = await db.Seats.CountAsync(s => seatIds.Contains(s.Id) && s.BusId == trip.BusId);
        if (validSeats != seatIds.Count)
            return Problem(statusCode: 400, title: "Some selected seats don't belong to this bus. Please reselect.");

        var stopsOk =
            await db.RouteStops.AnyAsync(s => s.Id == request.BoardingStopId && s.RouteId == trip.RouteId && s.Type == StopType.Boarding) &&
            await db.RouteStops.AnyAsync(s => s.Id == request.DroppingStopId && s.RouteId == trip.RouteId && s.Type == StopType.Dropping);
        if (!stopsOk)
            return Problem(statusCode: 400, title: "Choose a valid boarding and dropping point.");

        // If this user already holds seats on this trip (e.g. went back to change seats),
        // release that older hold first.
        await ReleaseHoldsAsync(db.Bookings.Where(b => b.UserId == userId && b.TripId == trip.Id && b.Status == BookingStatus.Pending));

        var user = await db.Users.FindAsync(userId);
        var booking = new Booking
        {
            TicketCode = TicketCode.New(),
            TripId = trip.Id,
            UserId = userId,
            BoardingStopId = request.BoardingStopId,
            DroppingStopId = request.DroppingStopId,
            ContactName = user!.FullName,       // always the account holder
            ContactPhone = user.Phone,          // verified by OTP at login
            ContactEmail = user.Email,          // optional; can be changed at checkout
            TotalAmount = trip.Fare * seatIds.Count,
            HoldExpiresAt = DateTime.UtcNow.Add(SeatHoldService.HoldDuration),
            Seats = seatIds.Select(id => new BookingSeat { TripId = trip.Id, SeatId = id, Fare = trip.Fare }).ToList()
        };
        db.Bookings.Add(booking);

        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // The partial unique index on BookingSeats stopped a double booking.
            return Problem(statusCode: 409,
                title: "Sorry, one or more of these seats were just taken by another traveller. Please choose different seats.");
        }

        var dto = await LoadDtoAsync(booking.TicketCode);
        return CreatedAtAction(nameof(Get), new { code = booking.TicketCode }, dto);
    }

    // POST /api/bookings/SY7K2M9QXA/confirm  → passenger names (+ optional email) → ticket issued
    [HttpPost("{code}/confirm")]
    public async Task<ActionResult<BookingDto>> Confirm(string code, ConfirmBookingRequest request)
    {
        var booking = await db.Bookings
            .Include(b => b.Seats)
            .Include(b => b.User)
            .FirstOrDefaultAsync(b => b.TicketCode == code && b.UserId == User.GetUserId());
        if (booking is null) return Problem(statusCode: 404, title: "Booking not found.");

        if (string.IsNullOrWhiteSpace(booking.User.FullName))
            return Problem(statusCode: 400, title: "Please add your name on the Profile page before booking.");

        if (booking.Status == BookingStatus.Confirmed)
            return Problem(statusCode: 409, title: "This booking is already confirmed.");

        if (booking.Status != BookingStatus.Pending || booking.HoldExpiresAt < DateTime.UtcNow)
        {
            await SeatHoldService.ReleaseExpiredAsync(db);
            return Problem(statusCode: 409, title: "Your 10-minute seat hold has expired. Please select your seats again.");
        }

        // Every held seat needs exactly one passenger name.
        var activeSeats = booking.Seats.Where(s => s.IsActive).ToList();
        if (request.Passengers.DistinctBy(p => p.SeatId).Count() != request.Passengers.Count)
            return Problem(statusCode: 400, title: "Each seat can have only one passenger.");
        var names = request.Passengers.ToDictionary(p => p.SeatId, p => p.Name.Trim());
        if (activeSeats.Count != names.Count || activeSeats.Any(s => !names.ContainsKey(s.SeatId)))
            return Problem(statusCode: 400, title: "Enter a passenger name for every selected seat.");

        foreach (var seat in activeSeats)
            seat.PassengerName = names[seat.SeatId];

        // Contact = the account holder, read fresh in case they edited their name after holding seats.
        booking.ContactName = booking.User.FullName;
        booking.ContactPhone = booking.User.Phone;
        booking.ContactEmail = string.IsNullOrWhiteSpace(request.ContactEmail) ? null : request.ContactEmail.Trim().ToLowerInvariant();
        booking.Status = BookingStatus.Confirmed;
        booking.ConfirmedAt = DateTime.UtcNow;
        // No online payment yet: pay at the counter or when boarding.
        // eSewa/Khalti will plug in here later and set PaymentStatus = Paid.
        booking.PaymentMethod = "Cash";
        booking.PaymentStatus = PaymentStatus.Unpaid;

        await db.SaveChangesAsync();
        return (await LoadDtoAsync(code))!;
    }

    // POST /api/bookings/SY7K2M9QXA/release  → customer left checkout; free the seats now
    [HttpPost("{code}/release")]
    public async Task<IActionResult> Release(string code)
    {
        await ReleaseHoldsAsync(db.Bookings.Where(b =>
            b.TicketCode == code && b.UserId == User.GetUserId() && b.Status == BookingStatus.Pending));
        return NoContent();
    }

    // GET /api/bookings/mine  → "My bookings" page
    [HttpGet("mine")]
    public async Task<ActionResult<List<BookingListItemDto>>> Mine()
    {
        var userId = User.GetUserId();
        var bookings = await db.Bookings
            .Where(b => b.UserId == userId && b.Status != BookingStatus.Pending && b.Status != BookingStatus.Expired)
            .Include(b => b.Trip).ThenInclude(t => t.Route).ThenInclude(r => r.FromCity)
            .Include(b => b.Trip).ThenInclude(t => t.Route).ThenInclude(r => r.ToCity)
            .Include(b => b.Trip).ThenInclude(t => t.Bus).ThenInclude(bus => bus.Operator)
            .Include(b => b.Seats).ThenInclude(s => s.Seat)
            .AsSplitQuery()
            .AsNoTracking()
            .OrderByDescending(b => b.Trip.TravelDate).ThenByDescending(b => b.Trip.DepartureTime)
            .ToListAsync();

        return bookings.Select(b => new BookingListItemDto(
            b.Id, b.TicketCode, b.Status.ToString(), b.PaymentStatus.ToString(), b.TotalAmount,
            b.Trip.Route.FromCity.Name, b.Trip.Route.ToCity.Name, b.Trip.TravelDate, b.Trip.DepartureTime,
            b.Trip.Bus.Operator.Name, b.Trip.Bus.Type.ToString(),
            b.Seats.OrderBy(s => s.Seat.Row).ThenBy(s => s.Seat.Column).Select(s => s.Seat.Label).ToList(),
            b.CreatedAt,
            BookingMapper.DepartureUtc(b.Trip) > DateTime.UtcNow,
            BookingMapper.CanCancel(b))).ToList();
    }

    // GET /api/bookings/SY7K2M9QXA  → one ticket (owner or admin only)
    [HttpGet("{code}")]
    public async Task<ActionResult<BookingDto>> Get(string code)
    {
        var dto = await LoadDtoAsync(code);
        // 404 (not 403) for someone else's ticket, so codes can't be probed.
        return dto is null ? Problem(statusCode: 404, title: "Booking not found.") : dto;
    }

    // GET /api/bookings/lookup?code=SY7K2M9QXA&phone=98XXXXXXXX  → "Print ticket" without login
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [HttpGet("lookup")]
    public async Task<ActionResult<BookingDto>> Lookup(string code, string phone)
    {
        var cleanPhone = NepalPhone.Normalize(phone) ?? phone.Trim();  // accepts "+977 98..." too
        var booking = await db.Bookings
            .Where(b => b.TicketCode == code.Trim().ToUpper()
                        && b.ContactPhone == cleanPhone
                        && (b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Cancelled))
            .WithDetails()
            .AsNoTracking()
            .FirstOrDefaultAsync();

        return booking is null
            ? Problem(statusCode: 404, title: "No ticket matches this code and mobile number. Check both and try again.")
            : BookingMapper.ToDto(booking);
    }

    // POST /api/bookings/SY7K2M9QXA/cancel
    [HttpPost("{code}/cancel")]
    public async Task<ActionResult<BookingDto>> Cancel(string code, CancelBookingRequest request)
    {
        var booking = await db.Bookings.WithDetails()
            .FirstOrDefaultAsync(b => b.TicketCode == code && b.UserId == User.GetUserId());
        if (booking is null) return Problem(statusCode: 404, title: "Booking not found.");

        if (!BookingMapper.CanCancel(booking))
            return Problem(statusCode: 400,
                title: "This ticket can't be cancelled online. Tickets can be cancelled up to 2 hours before departure.");

        booking.Status = BookingStatus.Cancelled;
        booking.CancelledAt = DateTime.UtcNow;
        booking.CancelReason = string.IsNullOrWhiteSpace(request.Reason) ? "Cancelled by customer" : request.Reason.Trim();
        if (booking.PaymentStatus == PaymentStatus.Paid) booking.PaymentStatus = PaymentStatus.Refunded;
        foreach (var seat in booking.Seats) seat.IsActive = false;  // seats go back on sale

        await db.SaveChangesAsync();
        return BookingMapper.ToDto(booking);
    }

    // ---- helpers ----

    private async Task<BookingDto?> LoadDtoAsync(string code)
    {
        var query = db.Bookings.Where(b => b.TicketCode == code);
        if (!User.IsAdmin())
        {
            var userId = User.GetUserId();
            query = query.Where(b => b.UserId == userId);
        }

        var booking = await query.WithDetails().AsNoTracking().FirstOrDefaultAsync();
        return booking is null ? null : BookingMapper.ToDto(booking);
    }

    private static async Task ReleaseHoldsAsync(IQueryable<Booking> pending)
    {
        await pending.SelectMany(b => b.Seats).Where(s => s.IsActive)
            .ExecuteUpdateAsync(u => u.SetProperty(s => s.IsActive, false));
        await pending.ExecuteUpdateAsync(u => u.SetProperty(b => b.Status, BookingStatus.Expired));
    }
}
