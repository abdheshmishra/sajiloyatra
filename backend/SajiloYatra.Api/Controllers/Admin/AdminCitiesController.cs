using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>Add, rename and delete cities. (Listing uses the public GET /api/cities.)</summary>
[ApiController]
[Route("api/admin/cities")]
[Authorize(Roles = "Admin")]
public class AdminCitiesController(AppDbContext db) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<CityDto>> Create(CityRequest request)
    {
        var name = request.Name.Trim();
        if (await db.Cities.AnyAsync(c => c.Name.ToLower() == name.ToLower()))
            return Problem(statusCode: 409, title: $"{name} already exists.");

        var city = new City { Name = name, NameNepali = request.NameNepali.Trim(), Province = request.Province.Trim() };
        db.Cities.Add(city);
        await db.SaveChangesAsync();
        return Created($"/api/cities/{city.Id}", new CityDto(city.Id, city.Name, city.NameNepali, city.Province));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<CityDto>> Update(int id, CityRequest request)
    {
        var city = await db.Cities.FindAsync(id);
        if (city is null) return Problem(statusCode: 404, title: "City not found.");

        var name = request.Name.Trim();
        if (await db.Cities.AnyAsync(c => c.Id != id && c.Name.ToLower() == name.ToLower()))
            return Problem(statusCode: 409, title: $"{name} already exists.");

        city.Name = name;
        city.NameNepali = request.NameNepali.Trim();
        city.Province = request.Province.Trim();
        await db.SaveChangesAsync();
        return new CityDto(city.Id, city.Name, city.NameNepali, city.Province);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var city = await db.Cities.FindAsync(id);
        if (city is null) return Problem(statusCode: 404, title: "City not found.");

        if (await db.Routes.AnyAsync(r => r.FromCityId == id || r.ToCityId == id))
            return Problem(statusCode: 409, title: "This city is used by routes. Delete those routes first.");

        db.Cities.Remove(city);
        await db.SaveChangesAsync();
        return NoContent();
    }
}
