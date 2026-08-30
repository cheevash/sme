using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;

namespace SmeOrder.Api.Controllers
{
    [Route("api/admin-tenants")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminTenantsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public AdminTenantsController(AppDbContext context) => _context = context;

        [HttpGet]
        public async Task<IActionResult> GetTenants()
        {
            var shops = await _context.Shops.ToListAsync();
            var subs = await _context.Subscriptions.ToListAsync();
            var orders = await _context.Orders.ToListAsync();
            var users = await _context.Users.ToListAsync();

            var tenants = shops.Select(s =>
            {
                var latestSub = subs
                    .Where(sub => sub.ShopId == s.Id)
                    .OrderByDescending(sub => sub.CreatedAt)
                    .FirstOrDefault();
                var owner = users.FirstOrDefault(u => u.Id == s.OwnerId);

                return new
                {
                    s.Id,
                    s.Name,
                    OwnerEmail = owner?.Email,
                    s.IsOpen,
                    s.IsSuspended,
                    s.CreatedAt,
                    Plan = latestSub?.Plan ?? "free",
                    SubscriptionStatus = latestSub?.Status,
                    ExpiresAt = latestSub?.ExpiresAt,
                    OrderCount = orders.Count(o => o.ShopId == s.Id),
                };
            }).OrderByDescending(t => t.CreatedAt);

            return Ok(tenants);
        }

        [HttpGet("stats")]
        public async Task<IActionResult> GetStats()
        {
            var shops = await _context.Shops.ToListAsync();
            var subs = await _context.Subscriptions.ToListAsync();
            var payments = await _context.PaymentProofs.ToListAsync();
            var orders = await _context.Orders.ToListAsync();

            var activeSubsByShop = subs
                .Where(s => s.Status == "active")
                .GroupBy(s => s.ShopId)
                .Select(g => g.OrderByDescending(s => s.CreatedAt).First())
                .ToList();

            var planCounts = new Dictionary<string, int> { { "free", 0 }, { "pro", 0 }, { "enterprise", 0 } };
            foreach (var shop in shops)
            {
                var plan = activeSubsByShop.FirstOrDefault(s => s.ShopId == shop.Id)?.Plan ?? "free";
                planCounts[planCounts.ContainsKey(plan) ? plan : "free"]++;
            }

            var approvedRevenue = payments.Where(p => p.Status == "approved").Sum(p => p.Amount);

            return Ok(new
            {
                TotalShops = shops.Count,
                SuspendedShops = shops.Count(s => s.IsSuspended),
                OpenShops = shops.Count(s => s.IsOpen && !s.IsSuspended),
                TotalOrders = orders.Count,
                PendingPayments = payments.Count(p => p.Status == "pending"),
                ApprovedRevenue = approvedRevenue,
                PlanCounts = planCounts,
            });
        }

        public class SuspendRequest
        {
            public bool IsSuspended { get; set; }
        }

        [HttpPut("{id}/suspend")]
        public async Task<IActionResult> SetSuspended(Guid id, [FromBody] SuspendRequest req)
        {
            var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == id);
            if (shop == null) return NotFound();

            shop.IsSuspended = req.IsSuspended;
            await _context.SaveChangesAsync();
            return Ok();
        }
    }
}
