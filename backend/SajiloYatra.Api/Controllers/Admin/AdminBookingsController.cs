using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;
using SajiloYatra.Api.Services;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>See all bookings, mark cash received, cancel on a customer's behalf.</summary>
[ApiController]
[Route("api/admin/bookings")]
[Authorize(Roles = "Admin")]
public class AdminBookingsController(AppDbContext db) : ControllerBase
{
    // GET /api/admin/bookings?search=ram&status=Confirmed&travelDate=2026-10-07&page=1
    [HttpGet]
    public async Task<ActionResult<PagedResult<AdminBookingRowDto>>> GetAll(
        string? search, string? status, DateOnly? travelDate, int page = 1, int pageSize = 20)
    {
        pageSize = Math.Clamp(pageSize, 5, 100);
        page = Math.Max(page, 1);

        // Holds in progress and expired holds are noise for staff; show real tickets only.
        var query = db.Bookings.Where(b => b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Cancelled);

        if (Enum.TryParse<BookingStatus>(status, out var st)) query = query.Where(b => b.Status == st);
        if (travelDate is not null) query = query.Where(b => b.Trip.TravelDate == travelDate);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(b => b.TicketCode.ToLower().Contains(s)
                                     || b.ContactName.ToLower().Contains(s)
                                     || b.ContactPhone.Contains(s));
        }

        var total = await query.CountAsync();
        var items = await ToRows(query.OrderByDescending(b => b.CreatedAt).Skip((page - 1) * pageSize).Take(pageSize));
        return new PagedResult<AdminBookingRowDto>(items, total, page, pageSize);
    }

    // GET /api/admin/bookings/SY7K2M9QXA
    [HttpGet("{code}")]
    public async Task<ActionResult<BookingDto>> Get(string code)
    {
        var booking = await db.Bookings.WithDetails().AsNoTracking().FirstOrDefaultAsync(b => b.TicketCode == code);
        return booking is null ? Problem(statusCode: 404, title: "Booking not found.") : BookingMapper.ToDto(booking);
    }

    // POST /api/admin/bookings/SY7K2M9QXA/mark-paid  → cash received at the counter
    [HttpPost("{code}/mark-paid")]
    public async Task<ActionResult<BookingDto>> MarkPaid(string code)
    {
        var booking = await db.Bookings.WithDetails().FirstOrDefaultAsync(b => b.TicketCode == code);
        if (booking is null) return Problem(statusCode: 404, title: "Booking not found.");
        if (booking.Status != BookingStatus.Confirmed)
            return Problem(statusCode: 400, title: "Only confirmed tickets can be marked as paid.");

        booking.PaymentStatus = PaymentStatus.Paid;
        booking.PaymentMethod = "Cash";
        await db.SaveChangesAsync();
        return BookingMapper.ToDto(booking);
    }

    // POST /api/admin/bookings/SY7K2M9QXA/cancel  → admins may cancel any time before departure
    [HttpPost("{code}/cancel")]
    public async Task<ActionResult<BookingDto>> Cancel(string code, CancelBookingRequest request)
    {
        var booking = await db.Bookings.WithDetails().FirstOrDefaultAsync(b => b.TicketCode == code);
        if (booking is null) return Problem(statusCode: 404, title: "Booking not found.");
        if (booking.Status != BookingStatus.Confirmed)
            return Problem(statusCode: 400, title: "Only confirmed tickets can be cancelled.");
        if (BookingMapper.DepartureUtc(booking.Trip) <= DateTime.UtcNow)
            return Problem(statusCode: 400, title: "This bus has already departed.");

        booking.Status = BookingStatus.Cancelled;
        booking.CancelledAt = DateTime.UtcNow;
        booking.CancelReason = string.IsNullOrWhiteSpace(request.Reason) ? "Cancelled by SajiloYatra" : request.Reason.Trim();
        if (booking.PaymentStatus == PaymentStatus.Paid) booking.PaymentStatus = PaymentStatus.Refunded;
        foreach (var seat in booking.Seats) seat.IsActive = false;

        await db.SaveChangesAsync();
        return BookingMapper.ToDto(booking);
    }

    /// <summary>Projects bookings to table rows. Also used by the dashboard's "Recent bookings".</summary>
    internal static async Task<List<AdminBookingRowDto>> ToRows(IQueryable<Booking> query) =>
        await query.Select(b => new AdminBookingRowDto(
                b.Id, b.TicketCode, b.Status.ToString(), b.PaymentStatus.ToString(), b.TotalAmount,
                b.ContactName, b.ContactPhone, b.Trip.Route.FromCity.Name, b.Trip.Route.ToCity.Name,
                b.Trip.TravelDate, b.Trip.DepartureTime, b.Trip.Bus.BusNumber,
                b.Seats.OrderBy(s => s.Seat.Row).ThenBy(s => s.Seat.Column).Select(s => s.Seat.Label).ToList(),
                b.CreatedAt))
            .ToListAsync();
}
