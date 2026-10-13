using System.ComponentModel.DataAnnotations;

namespace SajiloYatra.Api.DTOs;

/// <summary>Step 1 (seat page "Continue"): hold these seats for a few minutes.</summary>
public class CreateHoldRequest
{
    [Range(1, int.MaxValue)]
    public int TripId { get; set; }

    [Required, MinLength(1, ErrorMessage = "Select at least one seat."), MaxLength(6, ErrorMessage = "You can book up to 6 seats at a time.")]
    public List<int> SeatIds { get; set; } = [];

    [Range(1, int.MaxValue, ErrorMessage = "Choose a boarding point.")]
    public int BoardingStopId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Choose a dropping point.")]
    public int DroppingStopId { get; set; }
}

public class PassengerInput
{
    [Range(1, int.MaxValue)]
    public int SeatId { get; set; }

    [Required(ErrorMessage = "Enter every passenger's name."), StringLength(100, MinimumLength = 2)]
    public string Name { get; set; } = "";
}

/// <summary>
/// Step 2 (checkout "Confirm booking"): passenger names and an optional email.
/// The contact name and mobile number are NOT sent: they come from the logged-in
/// account, whose number was already verified by OTP.
/// </summary>
public class ConfirmBookingRequest
{
    // Not [EmailAddress]: that one rejects "" (an empty box). This regex allows empty = no email.
    [RegularExpression(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", ErrorMessage = "Enter a valid email address."), StringLength(150)]
    public string? ContactEmail { get; set; }

    [Required, MinLength(1)]
    public List<PassengerInput> Passengers { get; set; } = [];
}

public class CancelBookingRequest
{
    [StringLength(200)]
    public string? Reason { get; set; }
}

public record BookedSeatDto(int SeatId, string SeatLabel, string PassengerName, decimal Fare);

/// <summary>Full ticket: used by checkout, the e-ticket page and admin.</summary>
public record BookingDto(
    int Id,
    string TicketCode,
    string Status,
    string PaymentStatus,
    string? PaymentMethod,
    decimal TotalAmount,
    DateTime CreatedAt,
    DateTime HoldExpiresAt,
    DateTime? CancelledAt,
    string? CancelReason,
    string ContactName,
    string ContactPhone,
    string? ContactEmail,
    int TripId,
    string OperatorName,
    string OperatorPhone,
    string BusNumber,
    string BusType,
    int FromCityId,
    string FromCity,
    int ToCityId,
    string ToCity,
    DateOnly TravelDate,
    TimeOnly DepartureTime,
    DateTime ArrivalAt,
    string BoardingPoint,
    DateTime BoardingTime,
    string DroppingPoint,
    DateTime DroppingTime,
    List<BookedSeatDto> Seats,
    bool CanCancel);

/// <summary>Row in "My bookings".</summary>
public record BookingListItemDto(
    int Id,
    string TicketCode,
    string Status,
    string PaymentStatus,
    decimal TotalAmount,
    string FromCity,
    string ToCity,
    DateOnly TravelDate,
    TimeOnly DepartureTime,
    string OperatorName,
    string BusType,
    List<string> SeatLabels,
    DateTime CreatedAt,
    bool IsUpcoming,
    bool CanCancel);
