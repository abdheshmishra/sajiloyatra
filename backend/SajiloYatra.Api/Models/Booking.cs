namespace SajiloYatra.Api.Models;

/// <summary>
/// A customer's reservation of one or more seats on a trip.
/// One booking = one ticket (with a code like "SY7K2M9QXA") that can hold several passengers.
/// </summary>
public class Booking
{
    public int Id { get; set; }
    public string TicketCode { get; set; } = "";

    public int TripId { get; set; }
    public Trip Trip { get; set; } = null!;

    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public int BoardingStopId { get; set; }
    public RouteStop BoardingStop { get; set; } = null!;

    public int DroppingStopId { get; set; }
    public RouteStop DroppingStop { get; set; } = null!;

    // Contact person for the whole ticket: always the logged-in account's name and
    // verified mobile number. Email is optional (for sending the e-ticket).
    public string ContactName { get; set; } = "";
    public string ContactPhone { get; set; } = "";
    public string? ContactEmail { get; set; }

    public decimal TotalAmount { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.Pending;
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Unpaid;
    public string? PaymentMethod { get; set; }     // "Cash" now; "eSewa", "Khalti" later

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime HoldExpiresAt { get; set; }    // a Pending booking is released after this
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }

    public List<BookingSeat> Seats { get; set; } = [];
}
