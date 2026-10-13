using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;
using SajiloYatra.Api.Services;

// Program.cs is the app's starting point. It has two parts:
//   1. "builder": register services (database, auth, controllers, Swagger, CORS...).
//   2. "app": the middleware pipeline every HTTP request passes through, in order.

var builder = WebApplication.CreateBuilder(args);

// Hosting (Render) tells the app which port to listen on through the PORT variable.
// On your PC there is no PORT, so launchSettings.json (http://localhost:5090) is used as before.
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrEmpty(port))
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Demo mode: for showing the hosted app to testers before a real SMS gateway exists.
// It adds demo data (and keeps trips 30 days ahead) and shows the OTP on the login screen.
// Always on while developing. On the server: set the environment variable DemoMode=true.
var demoMode = builder.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("DemoMode");

// ---------------------------------------------------------------- 1. Services

// Database: EF Core + PostgreSQL. The connection string comes from user-secrets in
// development and from an environment variable in production (never a committed file).
// A hosting URL like "postgresql://user:pass@host/db" is converted by DatabaseUrl.
var rawConnectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(rawConnectionString))
    throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not set.");
var connectionString = DatabaseUrl.ToNpgsql(rawConnectionString);
builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(connectionString));

// On the server every request arrives through Render's proxy. These settings make the app
// read the visitor's real IP address from the X-Forwarded-For header, so the rate limiter
// below counts each visitor separately instead of everyone together.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear();  // Render's proxy addresses aren't fixed, so trust the one proxy in front
    o.KnownProxies.Clear();
});

// JWT settings. The app refuses to start with a short or missing key.
var jwt = builder.Configuration.GetSection("Jwt").Get<JwtSettings>() ?? new JwtSettings();
if (jwt.Key.Length < 32)
    throw new InvalidOperationException("Jwt:Key must be at least 32 characters. Set it with dotnet user-secrets.");
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();

// Mobile login codes (OTP). DevSmsSender only prints the SMS in this terminal.
// When a real Nepali SMS gateway is added (Sparrow SMS / Aakash SMS), register it here instead.
builder.Services.AddSingleton<ISmsSender, DevSmsSender>();
builder.Services.AddScoped<OtpService>();

// Authentication: read "Authorization: Bearer <token>" and check signature, issuer,
// audience and expiry on every request.
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false;  // keep claim names as written ("sub", "role")
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            NameClaimType = "name",
            RoleClaimType = "role"  // makes [Authorize(Roles = "Admin")] work
        };
    });
builder.Services.AddAuthorization();

// Rate limiting: at most 10 login/OTP/lookup attempts per minute per IP address,
// which slows down guessing attacks and SMS abuse. Returns 429 Too Many Requests.
// (OtpService adds its own per-number limits on top of this.)
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});

// Controllers + JSON: enums go out as text ("Deluxe") instead of numbers (0).
builder.Services
    .AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Errors are returned as RFC 7807 "ProblemDetails" JSON: { title, status, errors }.
builder.Services.AddProblemDetails();

// Background job that frees seats whose 10-minute hold has run out.
builder.Services.AddHostedService<HoldCleanupWorker>();

// Swagger: interactive API docs at /swagger, with an "Authorize" button for the JWT.
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    o.SwaggerDoc("v1", new OpenApiInfo { Title = "SajiloYatra API", Version = "v1" });
    var scheme = new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the token from /api/auth/otp/verify or /api/auth/staff-login",
        Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
    };
    o.AddSecurityDefinition("Bearer", scheme);
    o.AddSecurityRequirement(new OpenApiSecurityRequirement { [scheme] = [] });
});

// CORS: allow the React app (a different origin/port) to call this API from the browser.
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(allowedOrigins)
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

// ---------------------------------------------------------------- 2. Pipeline

app.UseForwardedHeaders();  // first: everything after this sees the visitor's real IP

// Create/upgrade the database tables on every start (development and server alike), so a new
// empty database (e.g. on Neon) is set up automatically. In demo mode, also add demo data.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await db.Database.MigrateAsync();
    if (demoMode) await DbSeeder.SeedAsync(db);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseExceptionHandler();  // hide stack traces from users in production
}

app.UseStatusCodePages();  // turn bare 401/404 responses into ProblemDetails JSON

// On the server the built React app is copied into wwwroot (see the Dockerfile), so ONE
// service serves both the website and the API from the same address. (No wwwroot on your
// PC: there Vite serves the website on :5173 as before.)
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseCors();
app.UseAuthentication();   // who are you? (reads the JWT)
app.UseAuthorization();    // are you allowed? ([Authorize] attributes)
app.UseRateLimiter();
app.MapControllers();

// Render checks this address to know the app has started.
app.MapGet("/healthz", () => Results.Ok("ok"));

// Unknown /api/... addresses → 404 JSON. Any other address (/trip/5, /checkout/SY...) is a
// React page → send index.html and let React Router show the right page.
app.MapFallback("/api/{**rest}", () => Results.Problem(statusCode: 404, title: "Not found."));
app.MapFallbackToFile("index.html");

app.Run();
