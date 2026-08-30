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
    public class PromotionsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public PromotionsController(AppDbContext context) => _context = context;

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        private async Task<bool> OwnsShop(Guid shopId) =>
            await _context.Shops.AnyAsync(s => s.Id == shopId && s.OwnerId == GetUserId());

        [HttpGet("shop/{shopId}")]
        public async Task<IActionResult> GetShopPromotions(Guid shopId)
        {
            if (!await OwnsShop(shopId)) return Unauthorized();
            var promos = (await _context.Promotions
                .Where(p => p.ShopId == shopId)
                .ToListAsync())
                .OrderByDescending(p => p.CreatedAt);
            return Ok(promos);
        }

        public class CreatePromotionRequest
        {
            public Guid ShopId { get; set; }
            public string Code { get; set; } = string.Empty;
            public string Name { get; set; } = string.Empty;
            public string Type { get; set; } = "percent";
            public decimal Value { get; set; }
            public decimal MinOrder { get; set; } = 0;
            public decimal? MaxDiscount { get; set; }
            public int? UsageLimit { get; set; }
            public DateTimeOffset? ExpiresAt { get; set; }
        }

        [HttpPost]
        public async Task<IActionResult> CreatePromotion([FromBody] CreatePromotionRequest req)
        {
            if (!await OwnsShop(req.ShopId)) return Unauthorized();
            if (string.IsNullOrWhiteSpace(req.Code) || string.IsNullOrWhiteSpace(req.Name))
                return BadRequest("Code and name are required.");

            var limit = await PlanLimitsService.GetShopLimitAsync(_context, req.ShopId);
            if (!limit.AllowPromotions)
                return BadRequest("โปรโมชั่นใช้ได้เฉพาะแพ็กเกจ Pro ขึ้นไป กรุณาอัปเกรดแพ็กเกจ");

            var promo = new Promotion
            {
                ShopId = req.ShopId,
                Code = req.Code.Trim().ToUpperInvariant(),
                Name = req.Name.Trim(),
                Type = req.Type,
                Value = req.Value,
                MinOrder = req.MinOrder,
                MaxDiscount = req.MaxDiscount,
                UsageLimit = req.UsageLimit,
                ExpiresAt = req.ExpiresAt,
            };

            _context.Promotions.Add(promo);
            await _context.SaveChangesAsync();
            return Ok(promo);
        }

        public class UpdateActiveRequest
        {
            public bool IsActive { get; set; }
        }

        [HttpPatch("{id}/active")]
        public async Task<IActionResult> ToggleActive(Guid id, [FromBody] UpdateActiveRequest req)
        {
            var promo = await _context.Promotions.Include(p => p.Shop).FirstOrDefaultAsync(p => p.Id == id);
            if (promo == null) return NotFound();
            if (promo.Shop!.OwnerId != GetUserId()) return Unauthorized();

            promo.IsActive = req.IsActive;
            await _context.SaveChangesAsync();
            promo.Shop = null; // avoid serializing a cycle (Shop.Promotions -> this promo -> Shop -> ...)
            return Ok(promo);
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeletePromotion(Guid id)
        {
            var promo = await _context.Promotions.Include(p => p.Shop).FirstOrDefaultAsync(p => p.Id == id);
            if (promo == null) return NotFound();
            if (promo.Shop!.OwnerId != GetUserId()) return Unauthorized();

            _context.Promotions.Remove(promo);
            await _context.SaveChangesAsync();
            return Ok();
        }
    }
}
