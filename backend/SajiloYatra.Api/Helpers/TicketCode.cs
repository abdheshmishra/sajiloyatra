using System.Security.Cryptography;

namespace SajiloYatra.Api.Helpers;

/// <summary>
/// Creates ticket codes like "SY7K2M9QXA": "SY" + 8 random characters.
/// Letters that look alike (0/O, 1/I/L) are left out so codes are easy to read over the phone.
/// RandomNumberGenerator is used (not Random) so codes can't be guessed.
/// </summary>
public static class TicketCode
{
    private const string Alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

    public static string New() => "SY" + RandomNumberGenerator.GetString(Alphabet, 8);
}
