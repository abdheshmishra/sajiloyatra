using System.ComponentModel.DataAnnotations;

namespace SajiloYatra.Api.DTOs;

// Request DTOs are classes with validation attributes. [ApiController] checks them
// automatically and returns 400 with the error messages if anything is wrong.
// Response DTOs are records: short, read-only data holders.

/// <summary>Customer login step 1: "send me a code". Phone may be typed as +977 98..., 98-..., etc.</summary>
public class SendOtpRequest
{
    [Required(ErrorMessage = "Enter your mobile number."), StringLength(20)]
    public string Phone { get; set; } = "";
}

/// <summary>Customer login step 2: "here is the code I received".</summary>
public class VerifyOtpRequest
{
    [Required(ErrorMessage = "Enter your mobile number."), StringLength(20)]
    public string Phone { get; set; } = "";

    [Required(ErrorMessage = "Enter the 6-digit code."), RegularExpression(@"^\d{6}$", ErrorMessage = "Enter the 6-digit code.")]
    public string Code { get; set; } = "";
}

/// <summary>Staff (admin) login with email + password.</summary>
public class StaffLoginRequest
{
    [Required, EmailAddress]
    public string Email { get; set; } = "";

    [Required]
    public string Password { get; set; } = "";
}

/// <summary>Name and optional email. The mobile number can't be changed here: it is the login.</summary>
public class UpdateProfileRequest
{
    [Required(ErrorMessage = "Enter your full name."), StringLength(100, MinimumLength = 2, ErrorMessage = "Enter your full name.")]
    public string FullName { get; set; } = "";

    // Not [EmailAddress]: that one rejects "" (an empty box). This regex allows empty = no email.
    [RegularExpression(@"^[^@\s]+@[^@\s]+\.[^@\s]+$", ErrorMessage = "Enter a valid email address."), StringLength(150)]
    public string? Email { get; set; }
}

public class ChangePasswordRequest
{
    [Required]
    public string CurrentPassword { get; set; } = "";

    [Required, StringLength(100, MinimumLength = 8, ErrorMessage = "New password must be at least 8 characters.")]
    public string NewPassword { get; set; } = "";
}

/// <summary>
/// Reply to "send code". <c>DevCode</c> is filled only while developing (no real SMS yet),
/// so the login page can show it. It is always null in production.
/// </summary>
public record OtpSentResponse(string Phone, int ExpiresInSeconds, int ResendInSeconds, string? DevCode);

public record UserDto(int Id, string FullName, string? Email, string Phone, string Role);

/// <summary><c>IsNewUser</c> = this mobile number was used for the first time; ask for a name next.</summary>
public record AuthResponse(string Token, DateTime ExpiresAt, UserDto User, bool IsNewUser = false);
