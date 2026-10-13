using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace SajiloYatra.Api.Extensions;

/// <summary>
/// Reads the logged-in user's id from the JWT. Controllers call <c>User.GetUserId()</c>.
/// The id was written into the token's "sub" (subject) claim by TokenService.
/// </summary>
public static class ClaimsPrincipalExtensions
{
    public static int GetUserId(this ClaimsPrincipal user)
    {
        var value = user.FindFirstValue(JwtRegisteredClaimNames.Sub)
            ?? throw new InvalidOperationException("The token has no user id.");
        return int.Parse(value);
    }

    public static bool IsAdmin(this ClaimsPrincipal user) => user.IsInRole("Admin");
}
