using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Services;

/// <summary>
/// Creates, sends and checks one-time login codes (OTP).
///
/// Safety rules, so nobody can guess a code or run up our SMS bill:
///   - a code is 6 random digits and works for 5 minutes, only once;
///   - after 5 wrong guesses the code is dead and a new one must be requested;
///   - a new code can be requested only every 60 seconds, and at most 5 per hour per number;
///   - only a hash of the code is stored, never the code itself.
/// </summary>
public class OtpService(AppDbContext db, ISmsSender sms, IOptions<JwtSettings> jwt)
{
    public static readonly TimeSpan CodeLifetime = TimeSpan.FromMinutes(5);
    public static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(60);
    private const int MaxCodesPerHour = 5;
    private const int MaxWrongAttempts = 5;

    /// <summary>Result of a send request. <c>Code</c> is only used to show the OTP on screen in development.</summary>
    public record SendResult(bool Ok, string? Error, int RetryAfterSeconds, string? Code);

    public async Task<SendResult> SendAsync(string phone, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var recent = await db.OtpCodes
            .Where(o => o.Phone == phone && o.CreatedAt > now.AddHours(-1))
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => o.CreatedAt)
            .ToListAsync(ct);

        if (recent.Count > 0 && recent[0] > now - ResendCooldown)
        {
            var wait = (int)Math.Ceiling((recent[0] + ResendCooldown - now).TotalSeconds);
            return new(false, $"Please wait {wait} seconds before asking for a new code.", wait, null);
        }
        if (recent.Count >= MaxCodesPerHour)
            return new(false, "Too many codes requested for this number. Please try again in an hour.", 3600, null);

        // Only the newest code should work: switch off any older unused ones.
        await db.OtpCodes
            .Where(o => o.Phone == phone && o.UsedAt == null && o.ExpiresAt > now)
            .ExecuteUpdateAsync(u => u.SetProperty(o => o.ExpiresAt, now), ct);

        var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
        db.OtpCodes.Add(new OtpCode
        {
            Phone = phone,
            CodeHash = Hash(phone, code),
            CreatedAt = now,
            ExpiresAt = now + CodeLifetime
        });
        await db.SaveChangesAsync(ct);

        await sms.SendAsync(phone,
            $"{code} is your SajiloYatra login code. It expires in {CodeLifetime.TotalMinutes:0} minutes. Do not share it with anyone.", ct);

        return new(true, null, (int)ResendCooldown.TotalSeconds, code);
    }

    /// <summary>Checks the code. Returns null when it is correct, otherwise a message for the user.</summary>
    public async Task<string?> VerifyAsync(string phone, string code, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var otp = await db.OtpCodes
            .Where(o => o.Phone == phone && o.UsedAt == null && o.ExpiresAt > now)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(ct);

        if (otp is null || otp.FailedAttempts >= MaxWrongAttempts)
            return "This code has expired. Please request a new one.";

        // Compare in constant time, so the response time doesn't hint at how close a guess was.
        var expected = Convert.FromHexString(otp.CodeHash);
        var actual = Convert.FromHexString(Hash(phone, code.Trim()));
        if (!CryptographicOperations.FixedTimeEquals(expected, actual))
        {
            otp.FailedAttempts++;
            await db.SaveChangesAsync(ct);
            var left = MaxWrongAttempts - otp.FailedAttempts;
            return left > 0
                ? $"Wrong code. You have {left} attempt{(left == 1 ? "" : "s")} left."
                : "Too many wrong attempts. Please request a new code.";
        }

        otp.UsedAt = now;
        await db.SaveChangesAsync(ct);
        return null;
    }

    // HMAC-SHA256 of "phone:code" with the server's secret key. Without the key, a stolen
    // database copy can't be used to work out codes.
    private string Hash(string phone, string code)
    {
        var key = Encoding.UTF8.GetBytes(jwt.Value.Key);
        return Convert.ToHexString(HMACSHA256.HashData(key, Encoding.UTF8.GetBytes($"{phone}:{code}")));
    }
}
