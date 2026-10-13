namespace SajiloYatra.Api.Models;

/// <summary>
/// One scheduled departure: a bus running a route on a date at a time, with a fare.
/// This is what the customer searches for and books.
///
/// Date and time are Nepal local time (what is printed on the ticket), so we use
/// DateOnly + TimeOnly instead of a UTC DateTime.
/// </summary>
public class Trip
{
    public int Id { get; set; }

    public int BusId { get; set; }
    public Bus Bus { get; set; } = null!;

    public int RouteId { get; set; }
    public BusRoute Route { get; set; } = null!;

    public DateOnly TravelDate { get; set; }
    public TimeOnly DepartureTime { get; set; }
    public decimal Fare { get; set; }           // per seat, in Nepali Rupees
    public bool IsActive { get; set; } = true;  // admin can stop sales for a trip

    // Seats sold/held on this trip (lets queries count them: t.BookingSeats.Count(...)).
    public List<BookingSeat> BookingSeats { get; set; } = [];
}
