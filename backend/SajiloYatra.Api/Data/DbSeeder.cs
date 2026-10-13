using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Data;

/// <summary>
/// Fills an empty database with realistic demo data so the app is usable right away:
/// cities, bus operators (fictional names), routes with boarding/dropping points,
/// buses with seats, trips, user accounts and some bookings.
///
/// Runs on every start-up in Development (see Program.cs):
///   1. If there are no cities yet, it creates everything.
///   2. It always "tops up" trips so there are departures up to 30 days ahead,
///      so the demo never runs out of buses as days pass.
///
/// Demo logins (Development only):
///   Staff login:    admin@sajiloyatra.com / Admin@12345   (admin panel)
///   Customer login: mobile 9800000002 + the OTP shown on screen / in the API terminal
/// </summary>
public static class DbSeeder
{
    private const int DaysAhead = 30;
    private const int DaysBack = 7;  // past trips, so the admin dashboard has history

    public static async Task SeedAsync(AppDbContext db)
    {
        if (!await db.Cities.AnyAsync())
        {
            await SeedMasterDataAsync(db);
            await ExtendTripsAsync(db);
            await SeedUsersAndBookingsAsync(db);
        }
        else
        {
            await ExtendTripsAsync(db);
        }
    }

    // ---------------------------------------------------------------- static data

    // Name, Nepali name, province, boarding/dropping points in that city
    private static readonly (string Name, string Nepali, string Province, string[] Stops)[] CityData =
    [
        ("Kathmandu",   "काठमाडौं",   "Bagmati",       ["Kalanki", "Gongabu Bus Park", "Koteshwor", "Balkhu"]),
        ("Pokhara",     "पोखरा",      "Gandaki",       ["Prithvi Chowk", "Tourist Bus Park", "Lakeside"]),
        ("Chitwan",     "चितवन",      "Bagmati",       ["Narayangarh", "Bharatpur Bus Park", "Sauraha"]),
        ("Lumbini",     "लुम्बिनी",     "Lumbini",       ["Bhairahawa Buddha Chowk", "Lumbini Bus Park"]),
        ("Butwal",      "बुटवल",      "Lumbini",       ["Traffic Chowk", "Butwal Bus Park"]),
        ("Biratnagar",  "विराटनगर",   "Koshi",         ["Biratnagar Bus Park", "Rani"]),
        ("Kakarbhitta", "काकरभिट्टा",  "Koshi",         ["Birtamod", "Kakarbhitta Bus Park"]),
        ("Janakpur",    "जनकपुर",     "Madhesh",       ["Ramanand Chowk", "Janakpur Bus Park"]),
        ("Birgunj",     "वीरगंज",     "Madhesh",       ["Ghantaghar", "Birgunj Bus Park"]),
        ("Nepalgunj",   "नेपालगंज",   "Lumbini",       ["Dhamboji Chowk", "Nepalgunj Bus Park"]),
        ("Dhangadhi",   "धनगढी",      "Sudurpashchim", ["Chauraha", "Dhangadhi Bus Park"]),
    ];

    // From, To, km, minutes, popular. Each pair is created in both directions.
    private static readonly (string From, string To, int Km, int Minutes, bool Popular)[] RouteData =
    [
        ("Kathmandu", "Pokhara",     200, 420, true),
        ("Kathmandu", "Chitwan",     150, 300, true),
        ("Kathmandu", "Lumbini",     280, 510, true),
        ("Kathmandu", "Butwal",      265, 480, false),
        ("Kathmandu", "Biratnagar",  400, 630, true),
        ("Kathmandu", "Kakarbhitta", 470, 720, true),
        ("Kathmandu", "Janakpur",    225, 480, false),
        ("Kathmandu", "Birgunj",     135, 330, false),
        ("Kathmandu", "Nepalgunj",   510, 780, true),
        ("Kathmandu", "Dhangadhi",   650, 960, false),
        ("Pokhara",   "Chitwan",     125, 240, true),
        ("Pokhara",   "Lumbini",     190, 420, true),
    ];

    // Fictional operators. Real company names are not used in demo data.
    private static readonly (string Name, string Phone, decimal Rating)[] OperatorData =
    [
        ("Himal Deluxe Yatayat",   "01-4123456", 4.5m),
        ("Gandaki Tourist Sewa",   "061-523456", 4.3m),
        ("Koshi Night Express",    "021-456789", 4.1m),
        ("Sagarmatha Travels",     "01-4987654", 4.6m),
        ("Lumbini Yatayat Sewa",   "071-543210", 3.9m),
        ("Mechi Mahakali Express", "01-4555666", 4.2m),
    ];

    private static readonly string[] FirstNames =
        ["Ram", "Sita", "Hari", "Gita", "Bikash", "Anita", "Suman", "Pooja", "Rajesh", "Sunita",
         "Prakash", "Kabita", "Dipak", "Sabina", "Nabin", "Asha", "Roshan", "Manisha", "Kiran", "Bina"];
    private static readonly string[] LastNames =
        ["Shrestha", "Sharma", "Thapa", "Gurung", "Rai", "Tamang", "Adhikari", "Karki", "Magar", "Maharjan",
         "Poudel", "KC", "Bhattarai", "Limbu", "Yadav"];

    // Price per km for each bus type; fares are rounded to the nearest Rs. 50.
    public static decimal FarePerKm(BusType t) => t switch
    {
        BusType.Tourist => 4.0m,
        BusType.AC => 5.0m,
        BusType.Sofa => 5.5m,
        BusType.Hiace => 4.5m,
        _ => 3.2m
    };

    public static List<string> AmenitiesFor(BusType t) => t switch
    {
        BusType.Tourist => ["WiFi", "Charging port", "Water bottle", "Reading light"],
        BusType.AC => ["AC", "WiFi", "Charging port", "Water bottle"],
        BusType.Sofa => ["AC", "WiFi", "Blanket", "Charging port", "Pushback seat"],
        BusType.Hiace => ["AC", "Charging port"],
        _ => ["Charging port", "Water bottle"]
    };

    // Which buses run on a route each day. Short routes have day buses;
    // long routes are mostly overnight, like in real life.
    private static List<(BusType Type, TimeOnly Time)> SchedulesFor(int minutes, int km)
    {
        if (minutes > 510)
            return [(BusType.Deluxe, new(5, 30)), (BusType.AC, new(16, 30)),
                    (BusType.Sofa, new(18, 0)), (BusType.Deluxe, new(19, 30))];

        var list = new List<(BusType, TimeOnly)>
        {
            (BusType.Tourist, new(6, 30)), (BusType.Deluxe, new(7, 30)),
            (BusType.AC, new(10, 0)), (BusType.Deluxe, new(19, 0))
        };
        if (km <= 300) list.Add((BusType.Hiace, new(13, 0)));
        return list;
    }

    // ---------------------------------------------------------------- seeding

    private static async Task SeedMasterDataAsync(AppDbContext db)
    {
        var cities = CityData.ToDictionary(
            c => c.Name,
            c => new City { Name = c.Name, NameNepali = c.Nepali, Province = c.Province });
        db.Cities.AddRange(cities.Values);

        var operators = OperatorData.Select(o => new BusOperator
        {
            Name = o.Name,
            Phone = o.Phone,
            Rating = o.Rating,
            Email = "info@" + o.Name.Split(' ')[0].ToLowerInvariant() + "yatayat.com.np"
        }).ToList();
        db.Operators.AddRange(operators);

        var firstDay = NepalTime.Today.AddDays(-DaysBack);
        int busCounter = 0;

        foreach (var r in RouteData)
        {
            foreach (var (from, to) in new[] { (r.From, r.To), (r.To, r.From) })
            {
                var route = new BusRoute
                {
                    FromCity = cities[from],
                    ToCity = cities[to],
                    DistanceKm = r.Km,
                    DurationMinutes = r.Minutes,
                    IsPopular = r.Popular && from == r.From,  // feature only the outbound direction
                    Stops = BuildStops(from, to, r.Minutes)
                };
                db.Routes.Add(route);

                // One bus per daily departure. Its first trip is DaysBack days ago;
                // ExtendTripsAsync then copies it forward day by day.
                foreach (var (type, time) in SchedulesFor(r.Minutes, r.Km))
                {
                    busCounter++;
                    var bus = new Bus
                    {
                        BusNumber = $"Ba {busCounter % 4 + 1} Kha {1000 + busCounter * 137 % 9000}",
                        Type = type,
                        Amenities = AmenitiesFor(type),
                        Operator = operators[busCounter % operators.Count],
                        Seats = SeatLayouts.For(type)
                    };
                    db.Buses.Add(bus);

                    db.Trips.Add(new Trip
                    {
                        Bus = bus,
                        Route = route,
                        TravelDate = firstDay,
                        DepartureTime = time,
                        Fare = Math.Round(r.Km * FarePerKm(type) / 50m) * 50m
                    });
                }
            }
        }

        await db.SaveChangesAsync();
    }

    // Boarding points are in the departure city, dropping points in the destination.
    private static List<RouteStop> BuildStops(string from, string to, int durationMinutes)
    {
        var fromStops = CityData.First(c => c.Name == from).Stops;
        var toStops = CityData.First(c => c.Name == to).Stops;

        // Each boarding point is 15 minutes after the previous one.
        var stops = fromStops.Select((name, i) => new RouteStop
        {
            Name = name, Type = StopType.Boarding, MinutesFromStart = i * 15
        }).ToList();

        // Dropping points count backwards from arrival: the last one is the final stop.
        stops.AddRange(toStops.Select((name, i) => new RouteStop
        {
            Name = name,
            Type = StopType.Dropping,
            MinutesFromStart = durationMinutes - (toStops.Length - 1 - i) * 15
        }));
        return stops;
    }

    /// <summary>
    /// For every active bus, copy its latest trip forward day by day until there are trips
    /// up to DaysAhead days from today (same route, time and fare).
    /// </summary>
    private static async Task ExtendTripsAsync(AppDbContext db)
    {
        var lastDay = NepalTime.Today.AddDays(DaysAhead);

        var latestTrips = await db.Trips
            .Where(t => t.Bus.IsActive)
            .GroupBy(t => t.BusId)
            .Select(g => g.OrderByDescending(t => t.TravelDate).First())
            .AsNoTracking()
            .ToListAsync();

        foreach (var trip in latestTrips)
        {
            for (var date = trip.TravelDate.AddDays(1); date <= lastDay; date = date.AddDays(1))
            {
                db.Trips.Add(new Trip
                {
                    BusId = trip.BusId,
                    RouteId = trip.RouteId,
                    TravelDate = date,
                    DepartureTime = trip.DepartureTime,
                    Fare = trip.Fare
                });
            }
        }

        await db.SaveChangesAsync();
    }

    /// <summary>
    /// Creates the admin and demo accounts, 30 sample customers and random bookings
    /// on past and near-future trips, so seat maps and reports look like a real business.
    /// </summary>
    private static async Task SeedUsersAndBookingsAsync(AppDbContext db)
    {
        // Staff log in with email + password.
        var admin = new User { FullName = "SajiloYatra Admin", Email = "admin@sajiloyatra.com", Phone = "9800000001", Role = UserRole.Admin };
        admin.PasswordHash = new PasswordHasher<User>().HashPassword(admin, "Admin@12345");

        // Customers log in with mobile + OTP, so they have no password.
        var demo = new User { FullName = "Demo Customer", Email = "demo@sajiloyatra.com", Phone = "9800000002" };

        var rnd = new Random(42);  // fixed seed = the same "random" data every time

        // Sample customers get made-up numbers in the 98001xxxxx range, so a real person's
        // number never opens a demo account.
        var customers = Enumerable.Range(1, 30).Select(i =>
        {
            var first = FirstNames[rnd.Next(FirstNames.Length)];
            var last = LastNames[rnd.Next(LastNames.Length)];
            return new User
            {
                FullName = $"{first} {last}",
                Email = i % 3 == 0 ? null : $"{first}.{last}{i}@example.com".ToLowerInvariant(),  // email is optional
                Phone = $"98001{i:D5}",
                CreatedAt = DateTime.UtcNow.AddDays(-rnd.Next(1, 60))
            };
        }).ToList();

        db.Users.AddRange([admin, demo, .. customers]);
        await db.SaveChangesAsync();

        // Trips from DaysBack days ago up to 5 days ahead get some bookings.
        var today = NepalTime.Today;
        var trips = await db.Trips
            .Where(t => t.TravelDate <= today.AddDays(5))
            .Select(t => new
            {
                t.Id, t.TravelDate, t.DepartureTime, t.Fare,
                SeatIds = t.Bus.Seats.Select(s => s.Id).ToList(),
                Boarding = t.Route.Stops.Where(s => s.Type == StopType.Boarding).Select(s => s.Id).ToList(),
                Dropping = t.Route.Stops.Where(s => s.Type == StopType.Dropping).Select(s => s.Id).ToList()
            })
            .ToListAsync();

        foreach (var trip in trips)
        {
            var freeSeats = trip.SeatIds.OrderBy(_ => rnd.Next()).ToList();
            int bookingCount = rnd.Next(0, 4);

            for (int b = 0; b < bookingCount && freeSeats.Count >= 3; b++)
            {
                var customer = customers[rnd.Next(customers.Count)];
                var seatIds = freeSeats.Take(rnd.Next(1, 4)).ToList();
                freeSeats.RemoveRange(0, seatIds.Count);

                var departureUtc = NepalTime.ToUtc(trip.TravelDate, trip.DepartureTime);
                var created = departureUtc.AddDays(-rnd.Next(1, 11)).AddHours(-rnd.Next(1, 12));
                // Bookings for future trips must still have been made in the past.
                if (created > DateTime.UtcNow) created = DateTime.UtcNow.AddMinutes(-rnd.Next(5, 72 * 60));
                bool cancelled = rnd.Next(12) == 0;
                bool isPast = departureUtc < DateTime.UtcNow;

                db.Bookings.Add(new Booking
                {
                    TicketCode = TicketCode.New(),
                    TripId = trip.Id,
                    UserId = customer.Id,
                    BoardingStopId = trip.Boarding[rnd.Next(trip.Boarding.Count)],
                    DroppingStopId = trip.Dropping[rnd.Next(trip.Dropping.Count)],
                    ContactName = customer.FullName,
                    ContactPhone = customer.Phone,
                    ContactEmail = customer.Email,
                    TotalAmount = trip.Fare * seatIds.Count,
                    Status = cancelled ? BookingStatus.Cancelled : BookingStatus.Confirmed,
                    PaymentStatus = cancelled ? PaymentStatus.Unpaid : (isPast || rnd.Next(2) == 0 ? PaymentStatus.Paid : PaymentStatus.Unpaid),
                    PaymentMethod = "Cash",
                    CreatedAt = created,
                    HoldExpiresAt = created.Add(TimeSpan.FromMinutes(10)),
                    ConfirmedAt = created.AddMinutes(3),
                    CancelledAt = cancelled ? created.AddHours(5) : null,
                    CancelReason = cancelled ? "Change of travel plan" : null,
                    Seats = seatIds.Select((seatId, i) => new BookingSeat
                    {
                        TripId = trip.Id,
                        SeatId = seatId,
                        Fare = trip.Fare,
                        IsActive = !cancelled,
                        PassengerName = i == 0 ? customer.FullName
                            : $"{FirstNames[rnd.Next(FirstNames.Length)]} {customer.FullName.Split(' ')[^1]}"
                    }).ToList()
                });
            }
        }

        await db.SaveChangesAsync();
    }
}
