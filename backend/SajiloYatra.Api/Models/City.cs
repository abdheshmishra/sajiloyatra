namespace SajiloYatra.Api.Models;

/// <summary>A town buses travel between, e.g. Kathmandu or Pokhara.</summary>
public class City
{
    public int Id { get; set; }
    public string Name { get; set; } = "";        // "Kathmandu"
    public string NameNepali { get; set; } = "";  // "काठमाडौं"
    public string Province { get; set; } = "";    // "Bagmati"
}
