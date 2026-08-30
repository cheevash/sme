using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using SmeOrder.Api.Models;
using SmeOrder.Api.Services;
using System.Security.Claims;

namespace SmeOrder.Api.Controllers
{
    [Route("api/tables")]
    [ApiController]
    [Authorize]
    public class TablesController : ControllerBase
    {
        private readonly AppDbContext _context;

        public TablesController(AppDbContext context) => _context = context;

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        private async Task<bool> OwnsShop(Guid shopId) =>
            await _context.Shops.AnyAsync(s => s.Id == shopId && s.OwnerId == GetUserId());

        [HttpGet("shop/{shopId}")]
        public async Task<IActionResult> GetTables(Guid shopId)
        {
            if (!await OwnsShop(shopId)) return Unauthorized();
            var tables = (await _context.Tables.Where(t => t.ShopId == shopId).ToListAsync())
                .OrderBy(t => t.CreatedAt);
            return Ok(tables);
        }

        public class CreateTableRequest
        {
            public Guid ShopId { get; set; }
            public string Name { get; set; } = string.Empty;
        }

        [HttpPost]
        public async Task<IActionResult> CreateTable([FromBody] CreateTableRequest req)
        {
            if (!await OwnsShop(req.ShopId)) return Unauthorized();
            if (string.IsNullOrWhiteSpace(req.Name)) return BadRequest("Name is required.");

            var limit = await PlanLimitsService.GetShopLimitAsync(_context, req.ShopId);
            if (limit.MaxTables >= 0)
            {
                var currentCount = await _context.Tables.CountAsync(t => t.ShopId == req.ShopId);
                if (currentCount >= limit.MaxTables)
                    return BadRequest($"แพ็กเกจปัจจุบันเพิ่มโต๊ะได้สูงสุด {limit.MaxTables} โต๊ะ กรุณาอัปเกรดแพ็กเกจ");
            }

            var table = new Table { ShopId = req.ShopId, Name = req.Name.Trim() };
            _context.Tables.Add(table);
            await _context.SaveChangesAsync();
            return Ok(table);
        }

        public class UpdateTableRequest
        {
            public string Name { get; set; } = string.Empty;
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateTable(Guid id, [FromBody] UpdateTableRequest req)
        {
            var table = await _context.Tables.Include(t => t.Shop).FirstOrDefaultAsync(t => t.Id == id);
            if (table == null) return NotFound();
            if (table.Shop!.OwnerId != GetUserId()) return Unauthorized();
            if (string.IsNullOrWhiteSpace(req.Name)) return BadRequest("Name is required.");

            table.Name = req.Name.Trim();
            await _context.SaveChangesAsync();
            table.Shop = null; // avoid serializing a cycle (Shop.Tables -> this table -> Shop -> ...)
            return Ok(table);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteTable(Guid id)
        {
            var table = await _context.Tables.Include(t => t.Shop).FirstOrDefaultAsync(t => t.Id == id);
            if (table == null) return NotFound();
            if (table.Shop!.OwnerId != GetUserId()) return Unauthorized();

            _context.Tables.Remove(table);
            await _context.SaveChangesAsync();
            return Ok();
        }
    }
}
