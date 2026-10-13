using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SajiloYatra.Api.Data;
using SajiloYatra.Api.DTOs;
using SajiloYatra.Api.Models;

namespace SajiloYatra.Api.Controllers.Admin;

/// <summary>List customers and admins (read-only; passwords are never exposed).</summary>
[ApiController]
[Route("api/admin/users")]
[Authorize(Roles = "Admin")]
public class AdminUsersController(AppDbContext db) : ControllerBase
{
    // GET /api/admin/users?search=ram&page=1
    [HttpGet]
    public async Task<ActionResult<PagedResult<AdminUserDto>>> GetAll(string? search, int page = 1, int pageSize = 20)
    {
        pageSize = Math.Clamp(pageSize, 5, 100);
        page = Math.Max(page, 1);

        var query = db.Users.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(u => u.FullName.ToLower().Contains(s)
                                     || (u.Email != null && u.Email.Contains(s))
                                     || u.Phone.Contains(s));
        }

        var total = await query.CountAsync();
        var items = await query
            .OrderByDescending(u => u.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(u => new AdminUserDto(u.Id, u.FullName, u.Email, u.Phone, u.Role.ToString(), u.CreatedAt, u.LastLoginAt,
                db.Bookings.Count(b => b.UserId == u.Id && b.Status == BookingStatus.Confirmed)))
            .ToListAsync();

        return new PagedResult<AdminUserDto>(items, total, page, pageSize);
    }
}
