using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using SmeOrder.Api.Models;
using SmeOrder.Api.Services;
using System.Security.Claims;

namespace SmeOrder.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class MenuController : ControllerBase
    {
        private readonly AppDbContext _context;

        public MenuController(AppDbContext context) => _context = context;

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        private async Task<bool> OwnsShop(Guid shopId) =>
            await _context.Shops.AnyAsync(s => s.Id == shopId && s.OwnerId == GetUserId());

        // ─── CATEGORIES ────────────────────────────────────────────────

        [HttpGet("categories/{shopId}")]
        public async Task<IActionResult> GetCategories(Guid shopId)
        {
            if (!await OwnsShop(shopId)) return Unauthorized();
            var cats = await _context.Categories
                .Where(c => c.ShopId == shopId)
                .OrderBy(c => c.SortOrder)
                .ToListAsync();
            return Ok(cats);
        }

        [HttpPost("categories")]
        public async Task<IActionResult> CreateCategory([FromBody] Category category)
        {
            if (!await OwnsShop(category.ShopId)) return Unauthorized();
            _context.Categories.Add(category);
            await _context.SaveChangesAsync();
            return Ok(category);
        }

        [HttpPut("categories/{id}")]
        public async Task<IActionResult> UpdateCategory(Guid id, [FromBody] Category updated)
        {
            var cat = await _context.Categories.Include(c => c.Shop).FirstOrDefaultAsync(c => c.Id == id);
            if (cat == null) return NotFound();
            if (cat.Shop!.OwnerId != GetUserId()) return Unauthorized();
            cat.Name = updated.Name;
            cat.SortOrder = updated.SortOrder;
            await _context.SaveChangesAsync();
            cat.Shop = null; // avoid serializing a cycle (Shop.Categories -> this cat -> Shop -> ...)
            return Ok(cat);
        }

        [HttpDelete("categories/{id}")]
        public async Task<IActionResult> DeleteCategory(Guid id)
        {
            var cat = await _context.Categories.Include(c => c.Shop).FirstOrDefaultAsync(c => c.Id == id);
            if (cat == null) return NotFound();
            if (cat.Shop!.OwnerId != GetUserId()) return Unauthorized();
            _context.Categories.Remove(cat);
            await _context.SaveChangesAsync();
            return Ok();
        }

        // ─── MENU ITEMS ────────────────────────────────────────────────

        [HttpGet("items/{shopId}")]
        public async Task<IActionResult> GetMenuItems(Guid shopId)
        {
            if (!await OwnsShop(shopId)) return Unauthorized();
            var items = await _context.MenuItems
                .Where(m => m.ShopId == shopId)
                .OrderBy(m => m.SortOrder)
                .ToListAsync();
            return Ok(items);
        }

        [HttpPost("items")]
        public async Task<IActionResult> CreateMenuItem([FromBody] MenuItem item)
        {
            if (!await OwnsShop(item.ShopId)) return Unauthorized();

            var limit = await PlanLimitsService.GetShopLimitAsync(_context, item.ShopId);
            if (limit.MaxMenuItems >= 0)
            {
                var currentCount = await _context.MenuItems.CountAsync(m => m.ShopId == item.ShopId);
                if (currentCount >= limit.MaxMenuItems)
                    return BadRequest($"แพ็กเกจปัจจุบันเพิ่มเมนูได้สูงสุด {limit.MaxMenuItems} รายการ กรุณาอัปเกรดแพ็กเกจ");
            }

            _context.MenuItems.Add(item);
            await _context.SaveChangesAsync();
            return Ok(item);
        }

        [HttpPut("items/{id}")]
        public async Task<IActionResult> UpdateMenuItem(Guid id, [FromBody] MenuItem updated)
        {
            var item = await _context.MenuItems.Include(m => m.Shop).FirstOrDefaultAsync(m => m.Id == id);
            if (item == null) return NotFound();
            if (item.Shop!.OwnerId != GetUserId()) return Unauthorized();
            item.Name = updated.Name;
            item.Description = updated.Description;
            item.Price = updated.Price;
            item.CategoryId = updated.CategoryId;
            item.ImageUrl = updated.ImageUrl;
            item.IsAvailable = updated.IsAvailable;
            item.SortOrder = updated.SortOrder;
            await _context.SaveChangesAsync();
            item.Shop = null; // avoid serializing a cycle (Shop.MenuItems -> this item -> Shop -> ...)
            return Ok(item);
        }

        [HttpPatch("items/{id}/available")]
        public async Task<IActionResult> ToggleAvailable(Guid id, [FromBody] ToggleAvailableRequest req)
        {
            var item = await _context.MenuItems.Include(m => m.Shop).FirstOrDefaultAsync(m => m.Id == id);
            if (item == null) return NotFound();
            if (item.Shop!.OwnerId != GetUserId()) return Unauthorized();
            item.IsAvailable = req.IsAvailable;
            await _context.SaveChangesAsync();
            item.Shop = null; // avoid serializing a cycle (Shop.MenuItems -> this item -> Shop -> ...)
            return Ok(item);
        }

        [HttpDelete("items/{id}")]
        public async Task<IActionResult> DeleteMenuItem(Guid id)
        {
            var item = await _context.MenuItems.Include(m => m.Shop).FirstOrDefaultAsync(m => m.Id == id);
            if (item == null) return NotFound();
            if (item.Shop!.OwnerId != GetUserId()) return Unauthorized();
            _context.MenuItems.Remove(item);
            await _context.SaveChangesAsync();
            return Ok();
        }

        public class ToggleAvailableRequest { public bool IsAvailable { get; set; } }

        // ─── ADDON GROUPS ─────────────────────────────────────────────

        [HttpGet("addon-groups/{shopId}")]
        public async Task<IActionResult> GetAddonGroups(Guid shopId)
        {
            if (!await OwnsShop(shopId)) return Unauthorized();
            var groups = await _context.AddonGroups
                .Include(g => g.AddonItems)
                .Where(g => g.ShopId == shopId)
                .ToListAsync();
            // Map to match frontend types (items not addon_items)
            var result = groups.Select(g => new {
                g.Id, g.ShopId, g.Name, g.IsRequired, g.MaxSelect,
                Items = g.AddonItems.Select(i => new { i.Id, i.GroupId, i.Name, i.ExtraPrice })
            });
            return Ok(result);
        }

        [HttpPost("addon-groups")]
        public async Task<IActionResult> CreateAddonGroup([FromBody] CreateAddonGroupRequest req)
        {
            if (!await OwnsShop(req.ShopId)) return Unauthorized();

            var limit = await PlanLimitsService.GetShopLimitAsync(_context, req.ShopId);
            if (!limit.AllowAddons)
                return BadRequest("ตัวเลือกเสริมเมนู (Addon) ใช้ได้เฉพาะแพ็กเกจ Pro ขึ้นไป กรุณาอัปเกรดแพ็กเกจ");

            var group = new AddonGroup
            {
                ShopId = req.ShopId,
                Name = req.Name,
                IsRequired = req.IsRequired,
                MaxSelect = req.MaxSelect,
            };
            _context.AddonGroups.Add(group);
            await _context.SaveChangesAsync();
            if (req.Items != null)
            {
                foreach (var item in req.Items.Where(i => !string.IsNullOrWhiteSpace(i.Name)))
                {
                    _context.AddonItems.Add(new AddonItem { GroupId = group.Id, Name = item.Name, ExtraPrice = item.ExtraPrice });
                }
                await _context.SaveChangesAsync();
            }
            // Reload with items
            var saved = await _context.AddonGroups.Include(g => g.AddonItems).FirstAsync(g => g.Id == group.Id);
            return Ok(new {
                saved.Id, saved.ShopId, saved.Name, saved.IsRequired, saved.MaxSelect,
                Items = saved.AddonItems.Select(i => new { i.Id, i.GroupId, i.Name, i.ExtraPrice })
            });
        }

        [HttpPut("addon-groups/{id}")]
        public async Task<IActionResult> UpdateAddonGroup(Guid id, [FromBody] CreateAddonGroupRequest req)
        {
            var group = await _context.AddonGroups.Include(g => g.Shop).Include(g => g.AddonItems)
                .FirstOrDefaultAsync(g => g.Id == id);
            if (group == null) return NotFound();
            if (group.Shop!.OwnerId != GetUserId()) return Unauthorized();

            group.Name = req.Name;
            group.IsRequired = req.IsRequired;
            group.MaxSelect = req.MaxSelect;

            // Replace all items
            _context.AddonItems.RemoveRange(group.AddonItems);
            if (req.Items != null)
            {
                foreach (var item in req.Items.Where(i => !string.IsNullOrWhiteSpace(i.Name)))
                {
                    _context.AddonItems.Add(new AddonItem { GroupId = id, Name = item.Name, ExtraPrice = item.ExtraPrice });
                }
            }
            await _context.SaveChangesAsync();

            var saved = await _context.AddonGroups.Include(g => g.AddonItems).FirstAsync(g => g.Id == id);
            return Ok(new {
                saved.Id, saved.ShopId, saved.Name, saved.IsRequired, saved.MaxSelect,
                Items = saved.AddonItems.Select(i => new { i.Id, i.GroupId, i.Name, i.ExtraPrice })
            });
        }

        [HttpDelete("addon-groups/{id}")]
        public async Task<IActionResult> DeleteAddonGroup(Guid id)
        {
            var group = await _context.AddonGroups.Include(g => g.Shop).FirstOrDefaultAsync(g => g.Id == id);
            if (group == null) return NotFound();
            if (group.Shop!.OwnerId != GetUserId()) return Unauthorized();
            _context.AddonGroups.Remove(group);
            await _context.SaveChangesAsync();
            return Ok();
        }

        public class AddonItemRequest { public string Name { get; set; } = ""; public decimal ExtraPrice { get; set; } }
        public class CreateAddonGroupRequest
        {
            public Guid ShopId { get; set; }
            public string Name { get; set; } = "";
            public bool IsRequired { get; set; }
            public int MaxSelect { get; set; } = 1;
            public List<AddonItemRequest>? Items { get; set; }
        }
    }
}
