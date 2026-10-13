using Npgsql;

namespace SajiloYatra.Api.Helpers;

/// <summary>
/// Hosting providers such as Neon give the database address as a URL:
///   postgresql://user:password@ep-cool-name.aws.neon.tech/neondb?sslmode=require
/// but Npgsql (the PostgreSQL driver for .NET) wants "key=value" text:
///   Host=ep-cool-name.aws.neon.tech;Database=neondb;Username=user;Password=password;SSL Mode=Require
/// This turns the first form into the second. Anything that is not a URL is returned unchanged,
/// so the normal local connection string from user-secrets keeps working.
/// </summary>
public static class DatabaseUrl
{
    public static string ToNpgsql(string value)
    {
        value = value.Trim();
        if (!value.StartsWith("postgres://") && !value.StartsWith("postgresql://"))
            return value;

        var uri = new Uri(value);
        var userInfo = uri.UserInfo.Split(':', 2);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
            SslMode = SslMode.Require  // hosted databases are reached over the internet: always encrypt
        };

        // "?sslmode=verify-full" etc. override the default above.
        foreach (var pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var kv = pair.Split('=', 2);
            if (kv.Length == 2 && kv[0].Equals("sslmode", StringComparison.OrdinalIgnoreCase)
                && Enum.TryParse<SslMode>(kv[1].Replace("-", ""), ignoreCase: true, out var mode))
                builder.SslMode = mode;
        }

        return builder.ConnectionString;
    }
}
