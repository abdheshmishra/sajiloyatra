namespace SajiloYatra.Api.Models;

/// <summary>
/// One seat inside a booking, with the passenger sitting in it.
///
/// TripId is copied here (it is also on Booking) so the database can enforce
/// "a seat can be sold only once per trip" with a unique index on (TripId, SeatId).
/// IsActive becomes false when the booking is cancelled or expires: the seat is freed
/// but the history is kept.
/// </summary>
public class BookingSeat
{
    public int Id { get; set; }

    public int BookingId { get; set; }
    public Booking Booking { get; set; } = null!;

    public int TripId { get; set; }
    public Trip Trip { get; set; } = null!;

    public int SeatId { get; set; }
    public Seat Seat { get; set; } = null!;

    public string PassengerName { get; set; } = "";
    public decimal Fare { get; set; }  // fare at booking time (the trip fare may change later)
    public bool IsActive { get; set; } = true;
}
