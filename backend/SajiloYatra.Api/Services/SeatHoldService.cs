using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Services;

/// <summary>
/// When a customer clicks "Continue" on the seat map, the seats are HELD for a few minutes
/// (a Pending booking) so nobody else can take them while they type passenger details.
/// If they don't finish in time, the hold expires and the seats become free again.
///
/// ReleaseExpiredAsync does that clean-up. It is called by a background job every minute
/// (HoldCleanupWorker) and also right before showing a seat map or creating a booking,
/// so customers never see a seat as "held" after its hold has run out.
/// </summary>
public static class SeatHoldService
{
    public static readonly TimeSpan HoldDuration = TimeSpan.FromMinutes(10);

    public static async Task ReleaseExpiredAsync(AppDbContext db, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;

        // ExecuteUpdateAsync runs one SQL UPDATE directly; no need to load rows into memory.
        await db.BookingSeats
            .Where(s => s.IsActive
                        && s.Booking.Status == BookingStatus.Pending
                        && s.Booking.HoldExpiresAt < now)
            .ExecuteUpdateAsync(u => u.SetProperty(s => s.IsActive, false), ct);

        await db.Bookings
            .Where(b => b.Status == BookingStatus.Pending && b.HoldExpiresAt < now)
            .ExecuteUpdateAsync(u => u.SetProperty(b => b.Status, BookingStatus.Expired), ct);
    }
}

/// <summary>
/// A BackgroundService runs alongside the web server for the app's whole lifetime.
/// This one releases expired seat holds once a minute, and deletes login codes (OTP)
/// older than a day: they are useless by then and only the last hour is needed for limits.
/// </summary>
public class HoldCleanupWorker(IServiceScopeFactory scopeFactory, ILogger<HoldCleanupWorker> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                // DbContext is "scoped" (one per request), so a background job creates its own scope.
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                await SeatHoldService.ReleaseExpiredAsync(db, stoppingToken);

                var cutoff = DateTime.UtcNow.AddDays(-1);
                await db.OtpCodes.Where(o => o.CreatedAt < cutoff).ExecuteDeleteAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Releasing expired seat holds failed");
            }
        }
    }
}
