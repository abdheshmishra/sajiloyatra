namespace SajiloYatra.Api.Models;

/// <summary>A bus company (yatayat) that owns buses, e.g. "Himal Deluxe Yatayat".</summary>
public class BusOperator
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Email { get; set; } = "";
    public decimal Rating { get; set; }  // 0.0 – 5.0, shown as a star badge on results
    public bool IsActive { get; set; } = true;

    public List<Bus> Buses { get; set; } = [];
}
