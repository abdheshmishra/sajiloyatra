namespace SajiloYatra.Api.Models;

/// <summary>
/// A customer or admin account.
///
/// Customers log in with their mobile number + a one-time code (OTP), so they have
/// no password and email is optional. Admins (staff) log in with email + password.
/// </summary>
public class User
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";  // empty until a new customer tells us their name
    public string Phone { get; set; } = "";     // 98XXXXXXXX, unique: it is the customer's login
    public string? Email { get; set; }          // optional for customers; required for admins (their login)
    public string? PasswordHash { get; set; }   // admins only; null for customers
    public UserRole Role { get; set; } = UserRole.Customer;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? LastLoginAt { get; set; }
}
