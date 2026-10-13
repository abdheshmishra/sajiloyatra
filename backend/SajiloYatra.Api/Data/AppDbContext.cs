using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Data;

/// <summary>
/// The bridge between C# and PostgreSQL. Each DbSet becomes a table.
/// OnModelCreating holds the rules EF Core can't guess on its own:
/// text lengths, unique indexes, money precision and delete behaviour.
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<City> Cities => Set<City>();
    public DbSet<BusOperator> Operators => Set<BusOperator>();
    public DbSet<Bus> Buses => Set<Bus>();
    public DbSet<Seat> Seats => Set<Seat>();
    public DbSet<BusRoute> Routes => Set<BusRoute>();
    public DbSet<RouteStop> RouteStops => Set<RouteStop>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<BookingSeat> BookingSeats => Set<BookingSeat>();
    public DbSet<OtpCode> OtpCodes => Set<OtpCode>();

    protected override void ConfigureConventions(ModelConfigurationBuilder builder)
    {
        // Store every enum as text instead of a number.
        builder.Properties<BusType>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<StopType>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<BookingStatus>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<PaymentStatus>().HaveConversion<string>().HaveMaxLength(20);
        builder.Properties<UserRole>().HaveConversion<string>().HaveMaxLength(20);

        // All money columns are numeric(10,2): exact, never floating point.
        builder.Properties<decimal>().HavePrecision(10, 2);
    }

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<City>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(60);
            e.Property(x => x.NameNepali).HasMaxLength(60);
            e.Property(x => x.Province).HasMaxLength(40);
            e.HasIndex(x => x.Name).IsUnique();
        });

        model.Entity<BusOperator>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(100);
            e.Property(x => x.Phone).HasMaxLength(20);
            e.Property(x => x.Email).HasMaxLength(150);
            e.Property(x => x.Rating).HasPrecision(2, 1);  // overrides the money default above
            e.HasIndex(x => x.Name).IsUnique();
        });

        model.Entity<Bus>(e =>
        {
            e.Property(x => x.BusNumber).HasMaxLength(30);
            e.HasIndex(x => x.BusNumber).IsUnique();
            e.HasOne(x => x.Operator).WithMany(o => o.Buses)
             .HasForeignKey(x => x.OperatorId).OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<Seat>(e =>
        {
            e.Property(x => x.Label).HasMaxLength(10);
            e.HasIndex(x => new { x.BusId, x.Label }).IsUnique();  // no two "A1" seats in one bus
            e.HasOne(x => x.Bus).WithMany(b => b.Seats)
             .HasForeignKey(x => x.BusId).OnDelete(DeleteBehavior.Cascade);
        });

        model.Entity<BusRoute>(e =>
        {
            e.HasIndex(x => new { x.FromCityId, x.ToCityId }).IsUnique();
            e.HasOne(x => x.FromCity).WithMany().HasForeignKey(x => x.FromCityId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.ToCity).WithMany().HasForeignKey(x => x.ToCityId).OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<RouteStop>(e =>
        {
            e.Property(x => x.Name).HasMaxLength(80);
            e.HasOne(x => x.Route).WithMany(r => r.Stops)
             .HasForeignKey(x => x.RouteId).OnDelete(DeleteBehavior.Cascade);
        });

        model.Entity<Trip>(e =>
        {
            // Search is always "this route on this date", so index exactly that.
            e.HasIndex(x => new { x.RouteId, x.TravelDate });
            // A bus can't leave twice at the same date and time.
            e.HasIndex(x => new { x.BusId, x.TravelDate, x.DepartureTime }).IsUnique();
            e.HasOne(x => x.Bus).WithMany().HasForeignKey(x => x.BusId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Route).WithMany().HasForeignKey(x => x.RouteId).OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<User>(e =>
        {
            e.Property(x => x.FullName).HasMaxLength(100);
            e.Property(x => x.Email).HasMaxLength(150);
            e.Property(x => x.Phone).HasMaxLength(20);
            e.HasIndex(x => x.Email).IsUnique();  // several NULL emails are allowed by PostgreSQL
            e.HasIndex(x => x.Phone).IsUnique();  // one account per mobile number
        });

        model.Entity<OtpCode>(e =>
        {
            e.Property(x => x.Phone).HasMaxLength(20);
            e.Property(x => x.CodeHash).HasMaxLength(100);
            e.HasIndex(x => new { x.Phone, x.CreatedAt });  // "latest code for this number"
        });

        model.Entity<Booking>(e =>
        {
            e.Property(x => x.TicketCode).HasMaxLength(12);
            e.HasIndex(x => x.TicketCode).IsUnique();
            e.Property(x => x.ContactName).HasMaxLength(100);
            e.Property(x => x.ContactPhone).HasMaxLength(20);
            e.Property(x => x.ContactEmail).HasMaxLength(150);
            e.Property(x => x.PaymentMethod).HasMaxLength(20);
            e.Property(x => x.CancelReason).HasMaxLength(200);
            e.HasIndex(x => x.UserId);
            e.HasIndex(x => new { x.Status, x.HoldExpiresAt });  // used by the hold-release job

            e.HasOne(x => x.Trip).WithMany().HasForeignKey(x => x.TripId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.BoardingStop).WithMany().HasForeignKey(x => x.BoardingStopId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.DroppingStop).WithMany().HasForeignKey(x => x.DroppingStopId).OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<BookingSeat>(e =>
        {
            e.Property(x => x.PassengerName).HasMaxLength(100);
            e.HasOne(x => x.Booking).WithMany(b => b.Seats)
             .HasForeignKey(x => x.BookingId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Trip).WithMany(t => t.BookingSeats).HasForeignKey(x => x.TripId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Seat).WithMany().HasForeignKey(x => x.SeatId).OnDelete(DeleteBehavior.Restrict);

            // THE most important rule in the app: a seat on a trip can be held/sold only once.
            // It is a *partial* unique index: only rows with IsActive = true count, so a
            // cancelled seat can be booked again. Even if two people click "Continue" at the
            // same moment, PostgreSQL rejects the second one.
            e.HasIndex(x => new { x.TripId, x.SeatId })
             .IsUnique()
             .HasFilter("\"IsActive\" = TRUE");
        });
    }
}
