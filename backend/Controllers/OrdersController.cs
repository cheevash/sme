using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using SmeOrder.Api.Hubs;
using SmeOrder.Api.Models;
using System.Security.Claims;
using System.Text.Json.Serialization;

namespace SmeOrder.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class OrdersController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IHubContext<OrderHub> _hubContext;

        public OrdersController(AppDbContext context, IHubContext<OrderHub> hubContext)
        {
            _context = context;
            _hubContext = hubContext;
        }

        private string GetUserId() => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        // DTOs to match TypeScript types (snake_case naming policy applied globally)
        public class OrderItemDto
        {
            public Guid Id { get; set; }
            public Guid OrderId { get; set; }
            public Guid? MenuItemId { get; set; }
            public MenuItemDto? MenuItem { get; set; }
            public int Quantity { get; set; }
            public decimal Price { get; set; }
            public string? Note { get; set; }
        }

        public class MenuItemDto
        {
            public Guid Id { get; set; }
            public string Name { get; set; } = string.Empty;
            public string? Description { get; set; }
            public decimal Price { get; set; }
            public string? ImageUrl { get; set; }
            public bool IsAvailable { get; set; }
        }

        public class OrderDto
        {
            public Guid Id { get; set; }
            public Guid ShopId { get; set; }
            public int QueueNumber { get; set; }
            public string? TableNumber { get; set; }
            public string? CustomerName { get; set; }
            public string? CustomerNote { get; set; }
            public string Status { get; set; } = "pending";
            public decimal Total { get; set; }
            public decimal DiscountAmount { get; set; }
            public string? PromoCode { get; set; }
            public DateTimeOffset CreatedAt { get; set; }
            public DateTimeOffset UpdatedAt { get; set; }
            // Named "items" to match TypeScript Order type
            public List<OrderItemDto> Items { get; set; } = new();
        }

        private static OrderDto ToDto(Order order) => new OrderDto
        {
            Id = order.Id,
            ShopId = order.ShopId,
            QueueNumber = order.QueueNumber,
            TableNumber = order.TableNumber,
            CustomerName = order.CustomerName,
            CustomerNote = order.CustomerNote,
            Status = order.Status,
            Total = order.Total,
            DiscountAmount = order.DiscountAmount,
            PromoCode = order.PromoCode,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            Items = order.OrderItems.Select(oi => new OrderItemDto
            {
                Id = oi.Id,
                OrderId = oi.OrderId,
                MenuItemId = oi.MenuItemId,
                Quantity = oi.Quantity,
                Price = oi.Price,
                Note = oi.Note,
                MenuItem = oi.MenuItem == null ? null : new MenuItemDto
                {
                    Id = oi.MenuItem.Id,
                    Name = oi.MenuItem.Name,
                    Description = oi.MenuItem.Description,
                    Price = oi.MenuItem.Price,
                    ImageUrl = oi.MenuItem.ImageUrl,
                    IsAvailable = oi.MenuItem.IsAvailable,
                }
            }).ToList()
        };

        [HttpPost]
        public async Task<IActionResult> CreateOrder([FromBody] Order order)
        {
            var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == order.ShopId);
            if (shop == null) return NotFound("Shop not found.");
            if (shop.IsSuspended) return BadRequest("ร้านนี้ถูกระงับการใช้งานชั่วคราว");

            var todayStart = new DateTimeOffset(DateTime.UtcNow.Date, TimeSpan.Zero);
            var todayEnd = todayStart.AddDays(1);

            // SQLite's EF provider can't translate DateTimeOffset comparisons, so filter by shop in SQL
            // and apply the date range client-side.
            var lastOrder = (await _context.Orders
                .Where(o => o.ShopId == order.ShopId)
                .OrderByDescending(o => o.QueueNumber)
                .ToListAsync())
                .FirstOrDefault(o => o.CreatedAt >= todayStart && o.CreatedAt < todayEnd);
                
            order.QueueNumber = (lastOrder?.QueueNumber ?? 0) + 1;
            order.CreatedAt = DateTimeOffset.UtcNow;
            order.UpdatedAt = DateTimeOffset.UtcNow;
            order.Status = "pending";

            _context.Orders.Add(order);

            if (!string.IsNullOrWhiteSpace(order.PromoCode))
            {
                var promo = (await _context.Promotions
                    .Where(p => p.ShopId == order.ShopId)
                    .ToListAsync())
                    .FirstOrDefault(p => p.Code.Equals(order.PromoCode, StringComparison.OrdinalIgnoreCase));
                if (promo != null) promo.UsedCount += 1;
            }

            await _context.SaveChangesAsync();

            // reload with items
            var saved = await _context.Orders
                .Include(o => o.OrderItems).ThenInclude(oi => oi.MenuItem)
                .FirstOrDefaultAsync(o => o.Id == order.Id);

            var dto = ToDto(saved!);
            await _hubContext.Clients.Group($"Shop_{order.ShopId}").SendAsync("ReceiveOrder", dto);

            return Ok(dto);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetOrder(Guid id)
        {
            var order = await _context.Orders
                .Include(o => o.OrderItems).ThenInclude(oi => oi.MenuItem)
                .FirstOrDefaultAsync(o => o.Id == id);
            if (order == null) return NotFound();
            return Ok(ToDto(order));
        }

        [HttpPut("shop/{shopId}/reset-queue")]
        [Authorize]
        public async Task<IActionResult> ResetQueue(Guid shopId)
        {
            var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == shopId && s.OwnerId == GetUserId());
            if (shop == null) return Unauthorized();

            var openStatuses = new HashSet<string> { "pending", "preparing", "ready" };
            var openOrders = (await _context.Orders
                .Where(o => o.ShopId == shopId)
                .ToListAsync())
                .Where(o => openStatuses.Contains(o.Status));

            foreach (var order in openOrders)
            {
                order.Status = "completed";
                order.UpdatedAt = DateTimeOffset.UtcNow;
            }

            await _context.SaveChangesAsync();
            return Ok();
        }

        [HttpGet("shop/{shopId}")]
        [Authorize]
        public async Task<IActionResult> GetShopOrders(Guid shopId)
        {
            var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == shopId && s.OwnerId == GetUserId());
            if (shop == null) return Unauthorized();

            var todayStart = new DateTimeOffset(DateTime.UtcNow.Date, TimeSpan.Zero);
            var todayEnd = todayStart.AddDays(1);

            // SQLite's EF provider can't translate DateTimeOffset comparisons, so filter by shop in SQL
            // and apply the date range client-side.
            var orders = (await _context.Orders
                .Include(o => o.OrderItems)
                .ThenInclude(oi => oi.MenuItem)
                .Where(o => o.ShopId == shopId)
                .ToListAsync())
                .Where(o => o.CreatedAt >= todayStart && o.CreatedAt < todayEnd)
                .OrderByDescending(o => o.CreatedAt);

            return Ok(orders.Select(ToDto));
        }

        [HttpGet("shop/{shopId}/history")]
        [Authorize]
        public async Task<IActionResult> GetShopOrderHistory(Guid shopId, [FromQuery] int days = 7)
        {
            var shop = await _context.Shops.FirstOrDefaultAsync(s => s.Id == shopId && s.OwnerId == GetUserId());
            if (shop == null) return Unauthorized();

            var since = new DateTimeOffset(DateTime.UtcNow.Date, TimeSpan.Zero).AddDays(-days);

            // SQLite's EF provider can't translate DateTimeOffset comparisons, so filter by shop in SQL
            // and apply the date range client-side.
            var orders = (await _context.Orders
                .Include(o => o.OrderItems)
                .ThenInclude(oi => oi.MenuItem)
                .Where(o => o.ShopId == shopId)
                .ToListAsync())
                .Where(o => o.CreatedAt >= since)
                .OrderBy(o => o.CreatedAt);

            return Ok(orders.Select(ToDto));
        }

        public class UpdateStatusRequest
        {
            public string Status { get; set; } = string.Empty;
        }

        [HttpPut("{id}/status")]
        [Authorize]
        public async Task<IActionResult> UpdateOrderStatus(Guid id, [FromBody] UpdateStatusRequest request)
        {
            var order = await _context.Orders
                .Include(o => o.Shop)
                .Include(o => o.OrderItems).ThenInclude(oi => oi.MenuItem)
                .FirstOrDefaultAsync(o => o.Id == id);
            if (order == null) return NotFound();

            if (order.Shop!.OwnerId != GetUserId()) return Unauthorized();

            order.Status = request.Status;
            order.UpdatedAt = DateTimeOffset.UtcNow;
            await _context.SaveChangesAsync();

            var dto = ToDto(order);
            await _hubContext.Clients.Group($"Shop_{order.ShopId}").SendAsync("OrderUpdated", dto);

            return Ok(dto);
        }
    }
}
