using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using SmeOrder.Api.Models;
using System.Security.Claims;

namespace SmeOrder.Api.Controllers
{
    [Route("api/subscriptions")]
    [ApiController]
    [Authorize]
    public class SubscriptionsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public SubscriptionsController(AppDbContext context) => _context = context;

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        private async Task<bool> OwnsShop(Guid shopId) =>
            await _context.Shops.AnyAsync(s => s.Id == shopId && s.OwnerId == GetUserId());

        [HttpGet("shop/{shopId}")]
        public async Task<IActionResult> GetLatest(Guid shopId)
        {
            if (!await OwnsShop(shopId)) return Unauthorized();

            var latest = (await _context.Subscriptions
                .Where(s => s.ShopId == shopId)
                .ToListAsync())
                .OrderByDescending(s => s.CreatedAt)
                .FirstOrDefault();

            return Ok(latest);
        }

        [HttpGet("shop/{shopId}/payments")]
        public async Task<IActionResult> GetPayments(Guid shopId)
        {
            if (!await OwnsShop(shopId)) return Unauthorized();

            var payments = (await _context.PaymentProofs
                .Where(p => p.ShopId == shopId)
                .ToListAsync())
                .OrderByDescending(p => p.CreatedAt);

            return Ok(payments);
        }

        public class SubmitPaymentRequest
        {
            public Guid ShopId { get; set; }
            public string Plan { get; set; } = string.Empty;
            public string BillingCycle { get; set; } = "monthly";
            public decimal Amount { get; set; }
            public string ProofUrl { get; set; } = string.Empty;
        }

        [HttpPost("submit-payment")]
        public async Task<IActionResult> SubmitPayment([FromBody] SubmitPaymentRequest req)
        {
            if (!await OwnsShop(req.ShopId)) return Unauthorized();
            if (string.IsNullOrWhiteSpace(req.ProofUrl)) return BadRequest("Proof image is required.");

            var subscription = (await _context.Subscriptions
                .Where(s => s.ShopId == req.ShopId)
                .ToListAsync())
                .OrderByDescending(s => s.CreatedAt)
                .FirstOrDefault(s => s.Plan == req.Plan);

            if (subscription == null)
            {
                subscription = new Subscription
                {
                    ShopId = req.ShopId,
                    Plan = req.Plan,
                    Status = "pending",
                    BillingCycle = req.BillingCycle,
                    StartedAt = null,
                    ExpiresAt = null,
                };
                _context.Subscriptions.Add(subscription);
            }

            var proof = new PaymentProof
            {
                ShopId = req.ShopId,
                SubscriptionId = subscription.Id,
                Plan = req.Plan,
                BillingCycle = req.BillingCycle,
                Amount = req.Amount,
                ProofUrl = req.ProofUrl,
                Status = "pending",
            };
            _context.PaymentProofs.Add(proof);

            await _context.SaveChangesAsync();
            proof.Subscription = null; // avoid duplicating the subscription object via EF's automatic fixup
            return Ok(new { subscription, payment = proof });
        }
    }
}
