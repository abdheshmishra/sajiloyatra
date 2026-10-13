using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Data;

/// <summary>
/// Builds the list of seats for a new bus based on its type.
///
/// The seat map is a grid with 5 columns: 0 1 | 2 (aisle) | 3 4.
/// Left-side seats are labelled A1, A2, A3..., right-side seats B1, B2, B3...,
/// which is how most Nepali buses number their seats.
/// </summary>
public static class SeatLayouts
{
    public static List<Seat> For(BusType type) => type switch
    {
        BusType.Sofa => Sofa(),
        BusType.Hiace => Hiace(),
        _ => TwoByTwo(rows: 9)  // Deluxe, Tourist, AC
    };

    public static int SeatCount(BusType type) => For(type).Count;

    // 9 rows of 2+2 seats, plus a back row of 5 = 41 seats.
    private static List<Seat> TwoByTwo(int rows)
    {
        var seats = new List<Seat>();
        int a = 1, b = 1;
        for (int row = 0; row < rows; row++)
        {
            seats.Add(new Seat { Row = row, Column = 0, Label = $"A{a++}" });
            seats.Add(new Seat { Row = row, Column = 1, Label = $"A{a++}" });
            seats.Add(new Seat { Row = row, Column = 3, Label = $"B{b++}" });
            seats.Add(new Seat { Row = row, Column = 4, Label = $"B{b++}" });
        }
        for (int col = 0; col < 5; col++)
            seats.Add(new Seat { Row = rows, Column = col, Label = $"C{col + 1}" });
        return seats;
    }

    // 10 rows of 2+1 wide sofa seats = 30 seats.
    private static List<Seat> Sofa()
    {
        var seats = new List<Seat>();
        int a = 1, b = 1;
        for (int row = 0; row < 10; row++)
        {
            seats.Add(new Seat { Row = row, Column = 0, Label = $"A{a++}" });
            seats.Add(new Seat { Row = row, Column = 1, Label = $"A{a++}" });
            seats.Add(new Seat { Row = row, Column = 4, Label = $"B{b++}" });
        }
        return seats;
    }

    // Microbus: 2 seats beside the driver, then 4 rows of 3 = 14 seats, numbered 1–14.
    private static List<Seat> Hiace()
    {
        var seats = new List<Seat>
        {
            new() { Row = 0, Column = 3, Label = "1" },
            new() { Row = 0, Column = 4, Label = "2" }
        };
        int n = 3;
        for (int row = 1; row <= 4; row++)
            foreach (var col in new[] { 0, 3, 4 })
                seats.Add(new Seat { Row = row, Column = col, Label = (n++).ToString() });
        return seats;
    }
}
