using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using SmeOrder.Api.Models;

namespace SmeOrder.Api.Controllers
{
    [Route("api/admin-site")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminSiteController : ControllerBase
    {
        private readonly AppDbContext _context;

        public AdminSiteController(AppDbContext context) => _context = context;

        // ─── LANDING CONTENT ───────────────────────────────────────────

        public class UpsertLandingContentRequest
        {
            public string Id { get; set; } = string.Empty;
            public string Section { get; set; } = string.Empty;
            public System.Text.Json.JsonElement Content { get; set; }
        }

        [HttpPut("landing-content")]
        public async Task<IActionResult> UpsertLandingContent([FromBody] UpsertLandingContentRequest req)
        {
            var existing = await _context.LandingContents.FirstOrDefaultAsync(c => c.Id == req.Id);
            var contentJson = req.Content.GetRawText();

            if (existing == null)
            {
                _context.LandingContents.Add(new LandingContent
                {
                    Id = req.Id,
                    Section = req.Section,
                    Content = contentJson,
                    UpdatedAt = DateTimeOffset.UtcNow,
                });
            }
            else
            {
                existing.Section = req.Section;
                existing.Content = contentJson;
                existing.UpdatedAt = DateTimeOffset.UtcNow;
            }

            await _context.SaveChangesAsync();
            return Ok();
        }

        // ─── REVIEWS ───────────────────────────────────────────────────

        [HttpGet("reviews")]
        public async Task<IActionResult> GetReviews()
        {
            var reviews = (await _context.Reviews.ToListAsync()).OrderBy(r => r.SortOrder);
            return Ok(reviews);
        }

        public class ReviewRequest
        {
            public string Name { get; set; } = string.Empty;
            public string? Role { get; set; }
            public string Content { get; set; } = string.Empty;
            public int Rating { get; set; } = 5;
            public string? AvatarUrl { get; set; }
            public bool IsVisible { get; set; } = true;
            public int SortOrder { get; set; } = 0;
        }

        [HttpPost("reviews")]
        public async Task<IActionResult> CreateReview([FromBody] ReviewRequest req)
        {
            var review = new Review
            {
                Name = req.Name,
                Role = req.Role,
                Content = req.Content,
                Rating = req.Rating,
                AvatarUrl = req.AvatarUrl,
                IsVisible = req.IsVisible,
                SortOrder = req.SortOrder,
            };
            _context.Reviews.Add(review);
            await _context.SaveChangesAsync();
            return Ok(review);
        }

        [HttpPut("reviews/{id}")]
        public async Task<IActionResult> UpdateReview(Guid id, [FromBody] ReviewRequest req)
        {
            var review = await _context.Reviews.FirstOrDefaultAsync(r => r.Id == id);
            if (review == null) return NotFound();

            review.Name = req.Name;
            review.Role = req.Role;
            review.Content = req.Content;
            review.Rating = req.Rating;
            review.AvatarUrl = req.AvatarUrl;
            review.IsVisible = req.IsVisible;
            review.SortOrder = req.SortOrder;

            await _context.SaveChangesAsync();
            return Ok(review);
        }

        [HttpDelete("reviews/{id}")]
        public async Task<IActionResult> DeleteReview(Guid id)
        {
            var review = await _context.Reviews.FirstOrDefaultAsync(r => r.Id == id);
            if (review == null) return NotFound();
            _context.Reviews.Remove(review);
            await _context.SaveChangesAsync();
            return Ok();
        }

        // ─── PAYMENT PROOFS ────────────────────────────────────────────

        [HttpGet("payments")]
        public async Task<IActionResult> GetPayments([FromQuery] string? status)
        {
            var query = _context.PaymentProofs.Include(p => p.Shop).AsQueryable();
            if (!string.IsNullOrEmpty(status) && status != "all")
                query = query.Where(p => p.Status == status);

            var payments = (await query.ToListAsync())
                .OrderByDescending(p => p.CreatedAt)
                .Select(p => new
                {
                    p.Id,
                    p.ShopId,
                    ShopName = p.Shop?.Name,
                    p.SubscriptionId,
                    p.Plan,
                    p.BillingCycle,
                    p.Amount,
                    p.ProofUrl,
                    p.Status,
                    p.AdminNote,
                    p.CreatedAt,
                    p.ReviewedAt,
                });

            return Ok(payments);
        }

        [HttpPut("payments/{id}/approve")]
        public async Task<IActionResult> ApprovePayment(Guid id)
        {
            var proof = await _context.PaymentProofs.FirstOrDefaultAsync(p => p.Id == id);
            if (proof == null) return NotFound();

            proof.Status = "approved";
            proof.ReviewedAt = DateTimeOffset.UtcNow;

            var now = DateTimeOffset.UtcNow;
            var expiresAt = proof.BillingCycle == "yearly" ? now.AddYears(1) : now.AddMonths(1);

            Subscription? subscription = proof.SubscriptionId.HasValue
                ? await _context.Subscriptions.FirstOrDefaultAsync(s => s.Id == proof.SubscriptionId.Value)
                : null;

            if (subscription != null)
            {
                subscription.Status = "active";
                subscription.Plan = proof.Plan;
                subscription.StartedAt = now;
                subscription.ExpiresAt = expiresAt;
                subscription.BillingCycle = proof.BillingCycle;
            }
            else
            {
                subscription = new Subscription
                {
                    ShopId = proof.ShopId,
                    Plan = proof.Plan,
                    Status = "active",
                    BillingCycle = proof.BillingCycle,
                    StartedAt = now,
                    ExpiresAt = expiresAt,
                };
                _context.Subscriptions.Add(subscription);
                proof.SubscriptionId = subscription.Id;
            }

            await _context.SaveChangesAsync();
            return Ok();
        }

        public class RejectPaymentRequest
        {
            public string? AdminNote { get; set; }
        }

        [HttpPut("payments/{id}/reject")]
        public async Task<IActionResult> RejectPayment(Guid id, [FromBody] RejectPaymentRequest req)
        {
            var proof = await _context.PaymentProofs.FirstOrDefaultAsync(p => p.Id == id);
            if (proof == null) return NotFound();

            proof.Status = "rejected";
            proof.AdminNote = req.AdminNote;
            proof.ReviewedAt = DateTimeOffset.UtcNow;

            if (proof.SubscriptionId.HasValue)
            {
                var subscription = await _context.Subscriptions.FirstOrDefaultAsync(s => s.Id == proof.SubscriptionId.Value);
                if (subscription != null) subscription.Status = "cancelled";
            }

            await _context.SaveChangesAsync();
            return Ok();
        }
    }
}
