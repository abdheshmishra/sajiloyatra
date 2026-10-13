using System.Text.RegularExpressions;

namespace SajiloYatra.Api.Helpers;

/// <summary>
/// Checks and cleans Nepali mobile numbers. Only Nepali numbers can log in.
///
/// A Nepali mobile number has 10 digits and starts with 96, 97 or 98
/// (NTC 984/985/986/974/975/976, Ncell 980/981/982, Smart 961/962/988).
/// People type numbers in many ways, so "+977 984-1234567", "9779841234567" and
/// "9841234567" are all cleaned to the same stored form: "9841234567".
/// </summary>
public static partial class NepalPhone
{
    /// <summary>Same rule as the regex below, for use in [RegularExpression] attributes.</summary>
    public const string Pattern = @"^9[678]\d{8}$";
    public const string ErrorMessage = "Enter a valid Nepali mobile number: 10 digits starting with 96, 97 or 98.";

    [GeneratedRegex(Pattern)]
    private static partial Regex MobileRegex();

    /// <summary>
    /// Returns the clean 10-digit number, or null if it is not a Nepali mobile number.
    /// </summary>
    public static string? Normalize(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return null;

        // Keep digits only: removes spaces, dashes, brackets and the "+".
        var digits = new string(input.Where(char.IsAsciiDigit).ToArray());

        // Remove the Nepal country code (977), written as +977, 977 or 00977.
        if (digits.StartsWith("00977")) digits = digits[5..];
        else if (digits.StartsWith("977") && digits.Length == 13) digits = digits[3..];

        return MobileRegex().IsMatch(digits) ? digits : null;
    }
}
