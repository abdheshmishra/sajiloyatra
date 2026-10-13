namespace SajiloYatra.Api.Services;

/// <summary>The "Jwt" section of appsettings.json / user-secrets, as a C# object.</summary>
public class JwtSettings
{
    public string Key { get; set; } = "";       // secret signing key, at least 32 characters
    public string Issuer { get; set; } = "";    // who created the token (this API)
    public string Audience { get; set; } = "";  // who the token is for (the React app)
    public int ExpiryMinutes { get; set; } = 1440;
}
