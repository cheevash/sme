using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Data;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace SmeOrder.Api.Services
{
    public class PlanLimit
    {
        [JsonPropertyName("max_menu_items")]
        public int MaxMenuItems { get; set; } = -1; // -1 = unlimited

        [JsonPropertyName("allow_addons")]
        public bool AllowAddons { get; set; } = true;

        [JsonPropertyName("allow_promotions")]
        public bool AllowPromotions { get; set; } = true;

        [JsonPropertyName("max_tables")]
        public int MaxTables { get; set; } = -1; // -1 = unlimited
    }

    public static class PlanLimitsService
    {
        public const string LandingContentId = "plan_limits";

        public static Dictionary<string, PlanLimit> Defaults() => new()
        {
            ["free"] = new PlanLimit { MaxMenuItems = 20, AllowAddons = false, AllowPromotions = false, MaxTables = 1 },
            ["pro"] = new PlanLimit { MaxMenuItems = -1, AllowAddons = true, AllowPromotions = true, MaxTables = -1 },
            ["enterprise"] = new PlanLimit { MaxMenuItems = -1, AllowAddons = true, AllowPromotions = true, MaxTables = -1 },
        };

        public static async Task<Dictionary<string, PlanLimit>> GetAllLimitsAsync(AppDbContext context)
        {
            var defaults = Defaults();
            var row = await context.LandingContents.FirstOrDefaultAsync(c => c.Id == LandingContentId);
            if (row == null) return defaults;

            // Merge field-by-field against each plan's defaults (not just plan-by-plan), so a
            // stored config saved before a new limit field existed doesn't silently make that
            // field "unlimited" for every plan.
            try
            {
                using var doc = JsonDocument.Parse(row.Content);
                var result = new Dictionary<string, PlanLimit>();
                foreach (var (plan, def) in defaults)
                {
                    if (doc.RootElement.TryGetProperty(plan, out var planEl) && planEl.ValueKind == JsonValueKind.Object)
                    {
                        result[plan] = new PlanLimit
                        {
                            MaxMenuItems = planEl.TryGetProperty("max_menu_items", out var v1) ? v1.GetInt32() : def.MaxMenuItems,
                            AllowAddons = planEl.TryGetProperty("allow_addons", out var v2) ? v2.GetBoolean() : def.AllowAddons,
                            AllowPromotions = planEl.TryGetProperty("allow_promotions", out var v3) ? v3.GetBoolean() : def.AllowPromotions,
                            MaxTables = planEl.TryGetProperty("max_tables", out var v4) ? v4.GetInt32() : def.MaxTables,
                        };
                    }
                    else
                    {
                        result[plan] = def;
                    }
                }
                return result;
            }
            catch
            {
                return defaults;
            }
        }

        public static async Task<string> GetShopPlanAsync(AppDbContext context, Guid shopId)
        {
            var sub = (await context.Subscriptions.Where(s => s.ShopId == shopId).ToListAsync())
                .Where(s => s.Status == "active")
                .OrderByDescending(s => s.CreatedAt)
                .FirstOrDefault();
            return sub?.Plan ?? "free";
        }

        public static async Task<PlanLimit> GetShopLimitAsync(AppDbContext context, Guid shopId)
        {
            var plan = await GetShopPlanAsync(context, shopId);
            var limits = await GetAllLimitsAsync(context);
            return limits.TryGetValue(plan, out var limit) ? limit : Defaults()["free"];
        }
    }
}
