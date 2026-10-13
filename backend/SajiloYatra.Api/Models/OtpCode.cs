namespace SajiloYatra.Api.Models;

/// <summary>
/// A one-time login code sent by SMS to a mobile number.
///
/// The code itself is never stored, only a hash of it (like a password), so even someone
/// who reads the database can't log in as a customer. A code works once, for a few
/// minutes, and is thrown away after too many wrong guesses (see OtpService).
/// </summary>
public class OtpCode
{
    public int Id { get; set; }
    public string Phone { get; set; } = "";
    public string CodeHash { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public int FailedAttempts { get; set; }
    public DateTime? UsedAt { get; set; }  // set when the code is used successfully
}
