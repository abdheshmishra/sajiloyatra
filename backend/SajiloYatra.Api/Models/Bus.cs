namespace SajiloYatra.Api.Models;

/// <summary>One physical vehicle. Its seats are stored in the Seats table.</summary>
public class Bus
{
    public int Id { get; set; }
    public string BusNumber { get; set; } = "";   // number plate, e.g. "Ba 2 Kha 4521"
    public BusType Type { get; set; }             // fixed after creation (it decides the seats)

    // Stored as a PostgreSQL text[] array, e.g. { "WiFi", "Charging port", "Blanket" }.
    public List<string> Amenities { get; set; } = [];
    public bool IsActive { get; set; } = true;

    public int OperatorId { get; set; }
    public BusOperator Operator { get; set; } = null!;

    public List<Seat> Seats { get; set; } = [];
}
