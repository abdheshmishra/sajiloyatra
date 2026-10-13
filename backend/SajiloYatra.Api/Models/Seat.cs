namespace SajiloYatra.Api.Models;

/// <summary>
/// One seat in a bus. Row and Column tell React where to draw it on the seat map
/// (column 2 is the aisle). Label is what is printed on the ticket ("A5").
/// </summary>
public class Seat
{
    public int Id { get; set; }
    public string Label { get; set; } = "";
    public int Row { get; set; }
    public int Column { get; set; }

    public int BusId { get; set; }
    public Bus Bus { get; set; } = null!;
}
