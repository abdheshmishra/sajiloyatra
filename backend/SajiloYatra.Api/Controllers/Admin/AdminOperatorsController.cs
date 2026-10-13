using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>Manage bus companies.</summary>
[ApiController]
[Route("api/admin/operators")]
[Authorize(Roles = "Admin")]
public class AdminOperatorsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<AdminOperatorDto>>> GetAll() =>
        await db.Operators
            .OrderBy(o => o.Name)
            .Select(o => new AdminOperatorDto(o.Id, o.Name, o.Phone, o.Email, o.Rating, o.IsActive, o.Buses.Count))
            .ToListAsync();

    [HttpPost]
    public async Task<ActionResult<AdminOperatorDto>> Create(OperatorRequest request)
    {
        var name = request.Name.Trim();
        if (await db.Operators.AnyAsync(o => o.Name.ToLower() == name.ToLower()))
            return Problem(statusCode: 409, title: "An operator with this name already exists.");

        var op = new BusOperator();
        Apply(op, request);
        db.Operators.Add(op);
        await db.SaveChangesAsync();
        return Created($"/api/admin/operators/{op.Id}", ToDto(op, 0));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<AdminOperatorDto>> Update(int id, OperatorRequest request)
    {
        var op = await db.Operators.FindAsync(id);
        if (op is null) return Problem(statusCode: 404, title: "Operator not found.");

        var name = request.Name.Trim();
        if (await db.Operators.AnyAsync(o => o.Id != id && o.Name.ToLower() == name.ToLower()))
            return Problem(statusCode: 409, title: "An operator with this name already exists.");

        Apply(op, request);
        await db.SaveChangesAsync();
        return ToDto(op, await db.Buses.CountAsync(b => b.OperatorId == id));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var op = await db.Operators.FindAsync(id);
        if (op is null) return Problem(statusCode: 404, title: "Operator not found.");

        if (await db.Buses.AnyAsync(b => b.OperatorId == id))
            return Problem(statusCode: 409, title: "This operator still has buses. Delete them or mark the operator inactive.");

        db.Operators.Remove(op);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static void Apply(BusOperator op, OperatorRequest r)
    {
        op.Name = r.Name.Trim();
        op.Phone = r.Phone.Trim();
        op.Email = r.Email.Trim();
        op.Rating = Math.Round(r.Rating, 1);
        op.IsActive = r.IsActive;
    }

    private static AdminOperatorDto ToDto(BusOperator o, int busCount) =>
        new(o.Id, o.Name, o.Phone, o.Email, o.Rating, o.IsActive, busCount);
}
