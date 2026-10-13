using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Extensions;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;
using SajiloYatra.Api.Services;

namespace SajiloYatra.Api.Controllers;

/// <summary>
/// Login and the logged-in user's own profile.
///
/// Customers: mobile number + one-time SMS code (OTP). There is no separate "register":
/// the first successful login with a new number creates the account.
///   1. POST /api/auth/otp/send     { phone }         → SMS with a 6-digit code
///   2. POST /api/auth/otp/verify   { phone, code }   → JWT token (+ IsNewUser = ask for a name)
/// Staff (admins): POST /api/auth/staff-login with email + password.
/// </summary>
[ApiController]
[Route("api/auth")]
public class AuthController(
    AppDbContext db, TokenService tokens, OtpService otp, IPasswordHasher<User> hasher,
    IWebHostEnvironment env, IConfiguration config)
    : ControllerBase
{
    // POST /api/auth/otp/send
    [HttpPost("otp/send")]
    [EnableRateLimiting("auth")]  // max 10 requests per minute per IP (see Program.cs)
    public async Task<ActionResult<OtpSentResponse>> SendOtp(SendOtpRequest request, CancellationToken ct)
    {
        var phone = NepalPhone.Normalize(request.Phone);
        if (phone is null)
            return Problem(statusCode: 400, title: NepalPhone.ErrorMessage);

        if (await db.Users.AnyAsync(u => u.Phone == phone && u.Role == UserRole.Admin, ct))
            return Problem(statusCode: 403, title: "This number belongs to a staff account. Please use Staff login.");

        var result = await otp.SendAsync(phone, ct);
        if (!result.Ok)
        {
            Response.Headers.RetryAfter = result.RetryAfterSeconds.ToString();
            return Problem(statusCode: 429, title: result.Error);
        }

        return new OtpSentResponse(
            phone,
            (int)OtpService.CodeLifetime.TotalSeconds,
            result.RetryAfterSeconds,
            // No real SMS yet: while developing, or on the demo server (DemoMode=true),
            // hand the code to the login page instead. Switch DemoMode off once real SMS works.
            env.IsDevelopment() || config.GetValue<bool>("DemoMode") ? result.Code : null);
    }

    // POST /api/auth/otp/verify
    [HttpPost("otp/verify")]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> VerifyOtp(VerifyOtpRequest request, CancellationToken ct)
    {
        var phone = NepalPhone.Normalize(request.Phone);
        if (phone is null)
            return Problem(statusCode: 400, title: NepalPhone.ErrorMessage);

        var error = await otp.VerifyAsync(phone, request.Code, ct);
        if (error is not null)
            return Problem(statusCode: 400, title: error);

        // The number is now proven to belong to this person. Find their account, or create one.
        var user = await db.Users.FirstOrDefaultAsync(u => u.Phone == phone, ct);
        var isNew = false;
        if (user is null)
        {
            user = new User { Phone = phone, Role = UserRole.Customer };
            db.Users.Add(user);
            isNew = true;
        }
        else if (user.Role == UserRole.Admin)
        {
            return Problem(statusCode: 403, title: "This number belongs to a staff account. Please use Staff login.");
        }

        user.LastLoginAt = DateTime.UtcNow;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // Two logins for the same new number at the same moment: the other one created the account.
            db.ChangeTracker.Clear();
            user = await db.Users.FirstAsync(u => u.Phone == phone, ct);
        }

        // A customer who never finished entering their name is also asked again.
        return CreateAuthResponse(user, isNew || string.IsNullOrWhiteSpace(user.FullName));
    }

    // POST /api/auth/staff-login
    [HttpPost("staff-login")]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> StaffLogin(StaffLoginRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email && u.Role == UserRole.Admin, ct);

        // Same message for "no such email" and "wrong password", so attackers can't
        // find out which emails are registered.
        if (user?.PasswordHash is null
            || hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password) == PasswordVerificationResult.Failed)
            return Problem(statusCode: 401, title: "Email or password is incorrect.");

        user.LastLoginAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return CreateAuthResponse(user, false);
    }

    // GET /api/auth/me
    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        return user is null ? Unauthorized() : ToDto(user);
    }

    // PUT /api/auth/profile  → name and (optional) email
    [Authorize]
    [HttpPut("profile")]
    public async Task<ActionResult<UserDto>> UpdateProfile(UpdateProfileRequest request)
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        if (user is null) return Unauthorized();

        var email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim().ToLowerInvariant();
        if (email is null && user.Role == UserRole.Admin)
            return Problem(statusCode: 400, title: "Staff accounts need an email address: it is your login.");
        if (email is not null && await db.Users.AnyAsync(u => u.Email == email && u.Id != user.Id))
            return Problem(statusCode: 409, title: "This email is already used by another account.");

        user.FullName = request.FullName.Trim();
        user.Email = email;
        await db.SaveChangesAsync();
        return ToDto(user);
    }

    // PUT /api/auth/password  → staff only (customers have no password)
    [Authorize]
    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        if (user is null) return Unauthorized();
        if (user.PasswordHash is null)
            return Problem(statusCode: 400, title: "Your account logs in with a mobile code, so it has no password.");

        if (hasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword)
                == PasswordVerificationResult.Failed)
            return Problem(statusCode: 400, title: "Your current password is incorrect.");

        user.PasswordHash = hasher.HashPassword(user, request.NewPassword);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private AuthResponse CreateAuthResponse(User user, bool isNewUser)
    {
        var (token, expiresAt) = tokens.CreateToken(user);
        return new AuthResponse(token, expiresAt, ToDto(user), isNewUser);
    }

    private static UserDto ToDto(User u) => new(u.Id, u.FullName, u.Email, u.Phone, u.Role.ToString());
}
