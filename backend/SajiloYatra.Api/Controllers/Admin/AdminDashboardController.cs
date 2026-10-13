using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>Numbers for the admin home page. "Revenue" = confirmed (not cancelled) ticket value.</summary>
[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Roles = "Admin")]
public class AdminDashboardController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<AdminDashboardDto>> Get()
    {
        var today = NepalTime.Today;
        // Bookings are timestamped in UTC; "today in Nepal" starts at 00:00 Nepal time.
        var todayStartUtc = NepalTime.ToUtc(today, TimeOnly.MinValue);
        var monthStartUtc = NepalTime.ToUtc(new DateOnly(today.Year, today.Month, 1), TimeOnly.MinValue);
        var weekStartUtc = NepalTime.ToUtc(today.AddDays(-6), TimeOnly.MinValue);

        var confirmed = db.Bookings.Where(b => b.Status == BookingStatus.Confirmed);

        // Last 7 days of sales, grouped by Nepal date (bookings made, by creation date).
        var weekRows = await confirmed
            .Where(b => b.CreatedAt >= weekStartUtc)
            .Select(b => new { b.CreatedAt, b.TotalAmount })
            .ToListAsync();
        var last7 = Enumerable.Range(0, 7).Select(i =>
        {
            var day = today.AddDays(i - 6);
            var rows = weekRows.Where(r => DateOnly.FromDateTime(r.CreatedAt.AddMinutes(345)) == day).ToList();
            return new DailySalesDto(day, rows.Count, rows.Sum(r => r.TotalAmount));
        }).ToList();

        var recent = await AdminBookingsController.ToRows(
            db.Bookings.Where(b => b.Status != BookingStatus.Pending && b.Status != BookingStatus.Expired)
              .OrderByDescending(b => b.CreatedAt).Take(8));

        return new AdminDashboardDto(
            BookingsToday: await confirmed.CountAsync(b => b.CreatedAt >= todayStartUtc),
            RevenueToday: await confirmed.Where(b => b.CreatedAt >= todayStartUtc).SumAsync(b => b.TotalAmount),
            RevenueThisMonth: await confirmed.Where(b => b.CreatedAt >= monthStartUtc).SumAsync(b => b.TotalAmount),
            SeatsSoldToday: await db.BookingSeats.CountAsync(s => s.IsActive && s.Booking.Status == BookingStatus.Confirmed && s.Booking.CreatedAt >= todayStartUtc),
            TripsToday: await db.Trips.CountAsync(t => t.TravelDate == today && t.IsActive),
            ActiveBuses: await db.Buses.CountAsync(b => b.IsActive),
            Customers: await db.Users.CountAsync(u => u.Role == UserRole.Customer),
            UnpaidAmount: await confirmed.Where(b => b.PaymentStatus == PaymentStatus.Unpaid).SumAsync(b => b.TotalAmount),
            Last7Days: last7,
            RecentBookings: recent);
    }
}
