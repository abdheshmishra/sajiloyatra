namespace SajiloYatra.Api.DTOs;

/// <summary>One bus in the search results list.</summary>
public record TripSummaryDto(
    int TripId,
    string OperatorName,
    decimal OperatorRating,
    string BusNumber,
    string BusType,
    List<string> Amenities,
    string FromCity,
    string ToCity,
    DateOnly TravelDate,
    TimeOnly DepartureTime,
    DateTime ArrivalAt,          // Nepal local date-time
    int DurationMinutes,
    int DistanceKm,
    decimal Fare,
    int TotalSeats,
    int AvailableSeats,
    List<string> BoardingPoints,
    List<string> DroppingPoints);

/// <summary>Seat on the seat map. Status: Available, Booked or Held.</summary>
public record SeatDto(int Id, string Label, int Row, int Column, string Status);

/// <summary>A boarding or dropping point with its Nepal local time for this trip.</summary>
public record StopDto(int Id, string Name, DateTime Time);

/// <summary>Everything the seat-selection page needs.</summary>
public record TripDetailDto(
    TripSummaryDto Trip,
    List<SeatDto> Seats,
    List<StopDto> BoardingStops,
    List<StopDto> DroppingStops,
    string OperatorPhone,
    int MaxSeatsPerBooking);
