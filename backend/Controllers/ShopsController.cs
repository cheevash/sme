using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using SmeOrder.Api.Models;
using System.Security.Claims;

namespace SmeOrder.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ShopsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public ShopsController(AppDbContext context)
        {
            _context = context;
        }

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        [HttpGet]
        public async Task<IActionResult> GetMyShops()
        {
            var userId = GetUserId();
            var shops = await _context.Shops.Where(s => s.OwnerId == userId).ToListAsync();
            return Ok(shops);
        }

        public class CreateShopRequest
        {
            public string Name { get; set; } = string.Empty;
            public string? Description { get; set; }
            public bool IsOpen { get; set; } = true;
            public int AvgPrepTime { get; set; } = 15;
        }

        [HttpPost]
        public async Task<IActionResult> CreateShop([FromBody] CreateShopRequest request)
        {
            var shop = new Shop
            {
                Name = request.Name,
                Description = request.Description,
                IsOpen = request.IsOpen,
                AvgPrepTime = request.AvgPrepTime,
                OwnerId = GetUserId()
            };
            
            _context.Shops.Add(shop);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetMyShops), new { id = shop.Id }, shop);
        }

        public class UpdateShopRequest
        {
            public string Name { get; set; } = string.Empty;
            public string? Description { get; set; }
            public bool IsOpen { get; set; } = true;
            public int AvgPrepTime { get; set; } = 15;
            public string? ImageUrl { get; set; }
            public string? CoverImageUrl { get; set; }
            public string? Phone { get; set; }
            public string? LineId { get; set; }
            public string? Facebook { get; set; }
            public System.Text.Json.JsonElement? BusinessHours { get; set; }
            public string? PromptpayId { get; set; }
            public string? BankName { get; set; }
            public string? BankAccount { get; set; }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateShop(Guid id, [FromBody] UpdateShopRequest updatedShop)
        {
            var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == id && s.OwnerId == GetUserId());
            if (shop == null) return NotFound();

            shop.Name = updatedShop.Name;
            shop.Description = updatedShop.Description;
            shop.IsOpen = updatedShop.IsOpen;
            shop.AvgPrepTime = updatedShop.AvgPrepTime;
            shop.ImageUrl = updatedShop.ImageUrl;
            shop.CoverImageUrl = updatedShop.CoverImageUrl;
            shop.Phone = updatedShop.Phone;
            shop.LineId = updatedShop.LineId;
            shop.Facebook = updatedShop.Facebook;
            if (updatedShop.BusinessHours.HasValue)
                shop.BusinessHours = updatedShop.BusinessHours.Value.GetRawText();
            shop.PromptpayId = updatedShop.PromptpayId;
            shop.BankName = updatedShop.BankName;
            shop.BankAccount = updatedShop.BankAccount;

            await _context.SaveChangesAsync();
            return Ok(shop);
        }

        public class ToggleOpenRequest
        {
            public bool IsOpen { get; set; }
        }

        [HttpPatch("{id}/open")]
        public async Task<IActionResult> ToggleOpen(Guid id, [FromBody] ToggleOpenRequest req)
        {
            var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == id && s.OwnerId == GetUserId());
            if (shop == null) return NotFound();

            shop.IsOpen = req.IsOpen;
            await _context.SaveChangesAsync();
            return Ok(shop);
        }
    }
}
