namespace SajiloYatra.Api.Services;

/// <summary>
/// Anything that can send an SMS. The rest of the app only knows this interface,
/// so switching from the development sender to a real Nepali SMS gateway
/// (Sparrow SMS, Aakash SMS...) means writing one new class and changing one line in Program.cs.
/// </summary>
public interface ISmsSender
{
    Task SendAsync(string phone, string message, CancellationToken ct = default);
}

/// <summary>
/// Development sender: does NOT send a real SMS. It writes the message to the API's
/// terminal window, where you can read the OTP while testing.
/// </summary>
public class DevSmsSender(ILogger<DevSmsSender> logger) : ISmsSender
{
    public Task SendAsync(string phone, string message, CancellationToken ct = default)
    {
        logger.LogWarning("DEV SMS (not really sent) to {Phone}: {Message}", phone, message);
        return Task.CompletedTask;
    }
}
