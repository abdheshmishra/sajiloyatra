using System.ComponentModel.DataAnnotations;

namespace SajiloYatra.Api.DTOs;

// ---------------- Dashboard ----------------

public record DailySalesDto(DateOnly Date, int Bookings, decimal Revenue);

public record AdminDashboardDto(
    int BookingsToday,
    decimal RevenueToday,
    decimal RevenueThisMonth,
    int SeatsSoldToday,
    int TripsToday,
    int ActiveBuses,
    int Customers,
    decimal UnpaidAmount,
    List<DailySalesDto> Last7Days,
    List<AdminBookingRowDto> RecentBookings);

// ---------------- Cities ----------------

public class CityRequest
{
    [Required, StringLength(60, MinimumLength = 2)]
    public string Name { get; set; } = "";

    [StringLength(60)]
    public string NameNepali { get; set; } = "";

    [Required, StringLength(40)]
    public string Province { get; set; } = "";
}

// ---------------- Operators ----------------

public class OperatorRequest
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string Name { get; set; } = "";

    [Required, StringLength(20)]
    public string Phone { get; set; } = "";

    [EmailAddress, StringLength(150)]
    public string Email { get; set; } = "";

    [Range(0, 5)]
    public decimal Rating { get; set; }

    public bool IsActive { get; set; } = true;
}

public record AdminOperatorDto(int Id, string Name, string Phone, string Email, decimal Rating, bool IsActive, int BusCount);

// ---------------- Buses ----------------

public class BusRequest
{
    [Required, StringLength(30, MinimumLength = 3)]
    public string BusNumber { get; set; } = "";

    [Required]
    public string Type { get; set; } = "Deluxe";  // ignored on update: type can't change

    [Range(1, int.MaxValue, ErrorMessage = "Choose an operator.")]
    public int OperatorId { get; set; }

    public List<string> Amenities { get; set; } = [];

    public bool IsActive { get; set; } = true;
}

public record AdminBusDto(int Id, string BusNumber, string Type, int OperatorId, string OperatorName,
    List<string> Amenities, bool IsActive, int SeatCount, int UpcomingTrips);

// ---------------- Routes ----------------

public class RouteStopInput
{
    public int? Id { get; set; }  // null = new stop

    [Required, StringLength(80, MinimumLength = 2)]
    public string Name { get; set; } = "";

    [Required]
    public string Type { get; set; } = "Boarding";

    [Range(0, 3000)]
    public int MinutesFromStart { get; set; }
}

public class RouteRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Choose the departure city.")]
    public int FromCityId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Choose the destination city.")]
    public int ToCityId { get; set; }

    [Range(1, 2000)]
    public int DistanceKm { get; set; }

    [Range(30, 3000)]
    public int DurationMinutes { get; set; }

    public bool IsPopular { get; set; }

    public List<RouteStopInput> Stops { get; set; } = [];
}

public record AdminStopDto(int Id, string Name, string Type, int MinutesFromStart);

public record AdminRouteDto(int Id, int FromCityId, string FromCity, int ToCityId, string ToCity,
    int DistanceKm, int DurationMinutes, bool IsPopular, List<AdminStopDto> Stops);

// ---------------- Trips ----------------

/// <summary>Create the same departure for every day between StartDate and EndDate.</summary>
public class ScheduleTripsRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Choose a bus.")]
    public int BusId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Choose a route.")]
    public int RouteId { get; set; }

    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public TimeOnly DepartureTime { get; set; }

    [Range(1, 100000)]
    public decimal Fare { get; set; }
}

public class UpdateTripRequest
{
    public TimeOnly DepartureTime { get; set; }

    [Range(1, 100000)]
    public decimal Fare { get; set; }

    public bool IsActive { get; set; }
}

public record AdminTripDto(int Id, DateOnly TravelDate, TimeOnly DepartureTime, int RouteId, string FromCity, string ToCity,
    int BusId, string BusNumber, string BusType, string OperatorName, decimal Fare, bool IsActive,
    int TotalSeats, int SeatsSold, decimal Revenue);

public record ScheduleResultDto(int Created, int Skipped);

// ---------------- Bookings & users ----------------

public record AdminBookingRowDto(int Id, string TicketCode, string Status, string PaymentStatus, decimal TotalAmount,
    string ContactName, string ContactPhone, string FromCity, string ToCity, DateOnly TravelDate,
    TimeOnly DepartureTime, string BusNumber, List<string> SeatLabels, DateTime CreatedAt);

public record AdminUserDto(int Id, string FullName, string? Email, string Phone, string Role,
    DateTime CreatedAt, DateTime? LastLoginAt, int Bookings);

public record PagedResult<T>(List<T> Items, int Total, int Page, int PageSize);
