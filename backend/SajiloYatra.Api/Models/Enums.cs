namespace SajiloYatra.Api.Models;

// Enums are stored in the database as text ("Deluxe", "Confirmed"...) so the
// tables stay readable, and they travel to React as strings too.

/// <summary>Kind of vehicle. Decides the seat layout and is a filter on the results page.</summary>
public enum BusType
{
    Deluxe,     // standard 2x2 seats
    Tourist,    // 2x2, more legroom, mostly day buses
    AC,         // air-conditioned 2x2
    Sofa,       // 2x1 wide "sofa" seats, mostly night buses
    Hiace       // 14-seat microbus
}

/// <summary>Is the stop a place where passengers get on, or get off?</summary>
public enum StopType
{
    Boarding,
    Dropping
}

/// <summary>Life cycle of a booking.</summary>
public enum BookingStatus
{
    Pending,    // seats are held for a few minutes while the customer fills in details
    Confirmed,  // ticket issued
    Cancelled,  // cancelled by customer or admin
    Expired     // details not completed in time; seats released
}

/// <summary>
/// Money side of a booking. There is no online payment yet, so a confirmed ticket starts
/// as Unpaid (pay at the counter / when boarding) and an admin marks it Paid.
/// When eSewa/Khalti are added, a successful payment will set Paid directly.
/// </summary>
public enum PaymentStatus
{
    Unpaid,
    Paid,
    Refunded
}

public enum UserRole
{
    Customer,
    Admin
}
