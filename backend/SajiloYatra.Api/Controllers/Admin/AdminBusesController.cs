using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Helpers;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>Manage buses. Creating a bus also creates its seats from the bus type's layout.</summary>
[ApiController]
[Route("api/admin/buses")]
[Authorize(Roles = "Admin")]
public class AdminBusesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<AdminBusDto>>> GetAll()
    {
        var today = NepalTime.Today;
        return await db.Buses
            .OrderBy(b => b.Operator.Name).ThenBy(b => b.BusNumber)
            .Select(b => new AdminBusDto(b.Id, b.BusNumber, b.Type.ToString(), b.OperatorId, b.Operator.Name,
                b.Amenities, b.IsActive, b.Seats.Count,
                db.Trips.Count(t => t.BusId == b.Id && t.TravelDate >= today)))
            .ToListAsync();
    }

    [HttpPost]
    public async Task<ActionResult<AdminBusDto>> Create(BusRequest request)
    {
        if (!Enum.TryParse<BusType>(request.Type, out var type))
            return Problem(statusCode: 400, title: "Choose a valid bus type.");

        var error = await ValidateAsync(request, id: null);
        if (error is not null) return error;

        var bus = new Bus
        {
            BusNumber = request.BusNumber.Trim(),
            Type = type,
            OperatorId = request.OperatorId,
            Amenities = CleanAmenities(request.Amenities),
            IsActive = request.IsActive,
            Seats = SeatLayouts.For(type)
        };
        db.Buses.Add(bus);
        await db.SaveChangesAsync();

        var op = await db.Operators.FindAsync(bus.OperatorId);
        return Created($"/api/admin/buses/{bus.Id}", new AdminBusDto(bus.Id, bus.BusNumber, bus.Type.ToString(),
            bus.OperatorId, op!.Name, bus.Amenities, bus.IsActive, bus.Seats.Count, 0));
    }

    // The bus type is NOT changed on update: existing bookings point at its seats.
    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminBusDto>> Update(int id, BusRequest request)
    {
        var bus = await db.Buses.FindAsync(id);
        if (bus is null) return Problem(statusCode: 404, title: "Bus not found.");

        var error = await ValidateAsync(request, id);
        if (error is not null) return error;

        bus.BusNumber = request.BusNumber.Trim();
        bus.OperatorId = request.OperatorId;
        bus.Amenities = CleanAmenities(request.Amenities);
        bus.IsActive = request.IsActive;
        await db.SaveChangesAsync();

        return (await GetAll()).Value!.First(b => b.Id == id);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var bus = await db.Buses.FindAsync(id);
        if (bus is null) return Problem(statusCode: 404, title: "Bus not found.");

        if (await db.Trips.AnyAsync(t => t.BusId == id))
            return Problem(statusCode: 409, title: "This bus has trips. Mark it inactive instead of deleting it.");

        db.Buses.Remove(bus);  // its seats are deleted too (cascade)
        await db.SaveChangesAsync();
        return NoContent();
    }

    private async Task<ActionResult?> ValidateAsync(BusRequest request, int? id)
    {
        var number = request.BusNumber.Trim();
        if (await db.Buses.AnyAsync(b => b.Id != id && b.BusNumber.ToLower() == number.ToLower()))
            return Problem(statusCode: 409, title: "A bus with this number already exists.");
        if (!await db.Operators.AnyAsync(o => o.Id == request.OperatorId))
            return Problem(statusCode: 400, title: "Choose a valid operator.");
        return null;
    }

    private static List<string> CleanAmenities(List<string> items) =>
        items.Select(a => a.Trim()).Where(a => a.Length > 0).Distinct().Take(12).ToList();
}
