namespace SajiloYatra.Api.Helpers;

/// <summary>
/// Nepal is UTC+5:45 all year (no daylight saving). The server may run in any time zone
/// (e.g. UTC on a cloud host), so we always work out Nepal time from UTC.
/// </summary>
public static class NepalTime
{
    private static readonly TimeSpan Offset = new(5, 45, 0);

    public static DateTime Now => DateTime.UtcNow + Offset;
    public static DateOnly Today => DateOnly.FromDateTime(Now);
    public static TimeOnly TimeNow => TimeOnly.FromDateTime(Now);

    /// <summary>Converts a trip's Nepal date + time into a UTC instant (for comparisons).</summary>
    public static DateTime ToUtc(DateOnly date, TimeOnly time) =>
        DateTime.SpecifyKind(date.ToDateTime(time) - Offset, DateTimeKind.Utc);

    /// <summary>Nepal local date-time of a trip plus some minutes (arrival, stop times).</summary>
    public static DateTime AddMinutes(DateOnly date, TimeOnly time, int minutes) =>
        date.ToDateTime(time).AddMinutes(minutes);
}
