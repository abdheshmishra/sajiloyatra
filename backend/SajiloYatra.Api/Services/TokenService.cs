using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Services;

/// <summary>
/// Creates the JWT (JSON Web Token) returned after login/register.
///
/// A JWT is a signed piece of text holding "claims" (user id, name, role) and an expiry time.
/// React sends it back in the Authorization header on every request. Because it is signed
/// with our secret key, the API can trust it without looking anything up in the database.
/// </summary>
public class TokenService(IOptions<JwtSettings> options)
{
    private readonly JwtSettings _settings = options.Value;

    public (string Token, DateTime ExpiresAt) CreateToken(User user)
    {
        var expires = DateTime.UtcNow.AddMinutes(_settings.ExpiryMinutes);
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.Key));

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _settings.Issuer,
            Audience = _settings.Audience,
            Expires = expires,
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256),
            Subject = new ClaimsIdentity(
            [
                // Only the id and role are trusted by the API. Name and email can change
                // later on the profile page, so they are always read from the database.
                new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
                new Claim("phone_number", user.Phone),
                new Claim("role", user.Role.ToString()),
            ])
        };

        var token = new JsonWebTokenHandler().CreateToken(descriptor);
        return (token, expires);
    }
}
