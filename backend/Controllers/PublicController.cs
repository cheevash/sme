using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using SmeOrder.Api.Models;

namespace SmeOrder.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class PublicController : ControllerBase
    {
        private readonly AppDbContext _context;

        public PublicController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet("landing-content")]
        public async Task<IActionResult> GetLandingContent()
        {
            var content = await _context.LandingContents.ToListAsync();
            return Ok(content);
        }

        [HttpGet("reviews")]
        public async Task<IActionResult> GetReviews()
        {
            var reviews = await _context.Reviews
                .Where(r => r.IsVisible)
                .OrderBy(r => r.SortOrder)
                .ToListAsync();
            return Ok(reviews);
        }

        [HttpGet("shops/{shopId}")]
        public async Task<IActionResult> GetShop(Guid shopId)
        {
            var shop = await _context.Shops
                .Include(s => s.Categories.OrderBy(c => c.SortOrder))
                .ThenInclude(c => c.MenuItems.Where(m => m.IsAvailable).OrderBy(m => m.SortOrder))
                .ThenInclude(m => m.MenuItemAddonGroups)
                .ThenInclude(mag => mag.AddonGroup)
                .ThenInclude(g => g!.AddonItems)
                .FirstOrDefaultAsync(s => s.Id == shopId);

            if (shop == null) return NotFound();

            var categories = shop.Categories.Select(c => new
            {
                c.Id,
                c.ShopId,
                c.Name,
                c.SortOrder,
            }).ToList();

            var menuItems = shop.Categories.SelectMany(c => c.MenuItems).Select(m => new
            {
                m.Id,
                m.ShopId,
                m.CategoryId,
                m.Name,
                m.Description,
                m.Price,
                m.ImageUrl,
                m.IsAvailable,
                m.SortOrder,
                AddonGroups = m.MenuItemAddonGroups
                    .Where(mag => mag.AddonGroup != null)
                    .Select(mag => mag.AddonGroup!)
                    .Select(g => new
                    {
                        g.Id,
                        g.ShopId,
                        g.Name,
                        g.IsRequired,
                        g.MaxSelect,
                        Items = g.AddonItems.Select(i => new { i.Id, i.GroupId, i.Name, i.ExtraPrice }),
                    }),
            }).ToList();

            return Ok(new
            {
                shop.Id,
                shop.OwnerId,
                shop.Name,
                shop.Description,
                shop.ImageUrl,
                shop.CoverImageUrl,
                shop.IsOpen,
                shop.IsSuspended,
                shop.AvgPrepTime,
                shop.Phone,
                shop.LineId,
                shop.Facebook,
                shop.BusinessHours,
                shop.PromptpayId,
                shop.BankName,
                shop.BankAccount,
                shop.CreatedAt,
                Categories = categories,
                MenuItems = menuItems,
            });
        }

        [HttpGet("tables/{tableId}")]
        public async Task<IActionResult> GetTable(Guid tableId)
        {
            var table = await _context.Tables.FirstOrDefaultAsync(t => t.Id == tableId);
            if (table == null) return NotFound();
            return Ok(new { table.Id, table.ShopId, table.Name });
        }

        [HttpGet("shops/{shopId}/promotions/{code}")]
        public async Task<IActionResult> GetPromotion(Guid shopId, string code)
        {
            var normalizedCode = code.Trim().ToUpperInvariant();
            var promo = await _context.Promotions
                .Where(p => p.ShopId == shopId && p.IsActive)
                .ToListAsync();

            var match = promo.FirstOrDefault(p => p.Code.ToUpperInvariant() == normalizedCode);
            if (match == null) return NotFound();

            return Ok(match);
        }
    }
}
