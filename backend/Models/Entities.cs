using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.AspNetCore.Identity;

namespace SmeOrder.Api.Models
{
    public class ApplicationUser : IdentityUser
    {
        public ICollection<Shop> Shops { get; set; } = new List<Shop>();
    }

    public class Shop
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        
        [Required]
        public string OwnerId { get; set; } = string.Empty;
        
        [ForeignKey(nameof(OwnerId))]
        public ApplicationUser? Owner { get; set; }

        [Required]
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }
        public string? CoverImageUrl { get; set; }
        public bool IsOpen { get; set; } = true;
        public bool IsSuspended { get; set; } = false;
        public int AvgPrepTime { get; set; } = 15;
        public string? Phone { get; set; }
        public string? LineId { get; set; }
        public string? Facebook { get; set; }
        public string? BusinessHours { get; set; } = "{}"; // Store as JSON string
        public string? PromptpayId { get; set; }
        public string? BankName { get; set; }
        public string? BankAccount { get; set; }
        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

        public ICollection<Category> Categories { get; set; } = new List<Category>();
        public ICollection<MenuItem> MenuItems { get; set; } = new List<MenuItem>();
        public ICollection<Order> Orders { get; set; } = new List<Order>();
        public ICollection<AddonGroup> AddonGroups { get; set; } = new List<AddonGroup>();
        public ICollection<Subscription> Subscriptions { get; set; } = new List<Subscription>();
        public ICollection<PaymentProof> PaymentProofs { get; set; } = new List<PaymentProof>();
        public ICollection<Promotion> Promotions { get; set; } = new List<Promotion>();
        public ICollection<Table> Tables { get; set; } = new List<Table>();
    }

    public class Table
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        [Required]
        public string Name { get; set; } = string.Empty;
        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    }

    public class Category
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        [Required]
        public string Name { get; set; } = string.Empty;
        public int SortOrder { get; set; } = 0;

        public ICollection<MenuItem> MenuItems { get; set; } = new List<MenuItem>();
    }

    public class MenuItem
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        public Guid? CategoryId { get; set; }
        [ForeignKey(nameof(CategoryId))]
        public Category? Category { get; set; }

        [Required]
        public string Name { get; set; } = string.Empty;
        public string? Description { get; set; }
        [Column(TypeName = "decimal(18,2)")]
        public decimal Price { get; set; }
        public string? ImageUrl { get; set; }
        public bool IsAvailable { get; set; } = true;
        public int SortOrder { get; set; } = 0;

        public ICollection<MenuItemAddonGroup> MenuItemAddonGroups { get; set; } = new List<MenuItemAddonGroup>();
    }

    public class Order
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        public int QueueNumber { get; set; }
        public string? TableNumber { get; set; }
        public string? CustomerName { get; set; }
        public string? CustomerNote { get; set; }
        
        public string Status { get; set; } = "pending"; // pending, preparing, ready, completed, cancelled
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal Total { get; set; }
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal DiscountAmount { get; set; } = 0;
        public string? PromoCode { get; set; }

        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
        public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

        public ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();
    }

    public class OrderItem
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid OrderId { get; set; }
        [ForeignKey(nameof(OrderId))]
        public Order? Order { get; set; }

        public Guid? MenuItemId { get; set; }
        [ForeignKey(nameof(MenuItemId))]
        public MenuItem? MenuItem { get; set; }

        public int Quantity { get; set; }
        [Column(TypeName = "decimal(18,2)")]
        public decimal Price { get; set; }
        public string? Note { get; set; }
    }

    public class AddonGroup
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        [Required]
        public string Name { get; set; } = string.Empty;
        public bool IsRequired { get; set; } = false;
        public int MaxSelect { get; set; } = 1;

        public ICollection<AddonItem> AddonItems { get; set; } = new List<AddonItem>();
        public ICollection<MenuItemAddonGroup> MenuItemAddonGroups { get; set; } = new List<MenuItemAddonGroup>();
    }

    public class AddonItem
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid GroupId { get; set; }
        [ForeignKey(nameof(GroupId))]
        public AddonGroup? Group { get; set; }

        [Required]
        public string Name { get; set; } = string.Empty;
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal ExtraPrice { get; set; } = 0;
    }

    public class MenuItemAddonGroup
    {
        public Guid MenuItemId { get; set; }
        [ForeignKey(nameof(MenuItemId))]
        public MenuItem? MenuItem { get; set; }

        public Guid AddonGroupId { get; set; }
        [ForeignKey(nameof(AddonGroupId))]
        public AddonGroup? AddonGroup { get; set; }
    }

    public class LandingContent
    {
        [Key]
        public string Id { get; set; } = string.Empty;
        [Required]
        public string Section { get; set; } = string.Empty;
        
        public string Content { get; set; } = "{}"; // JSON string
        public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    }

    public class Review
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        [Required]
        public string Name { get; set; } = string.Empty;
        public string? Role { get; set; }
        [Required]
        public string Content { get; set; } = string.Empty;
        public int Rating { get; set; } = 5;
        public string? AvatarUrl { get; set; }
        public bool IsVisible { get; set; } = true;
        public int SortOrder { get; set; } = 0;
        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    }

    public class Subscription
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        public string Plan { get; set; } = "free";
        public string Status { get; set; } = "active";
        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
        public DateTimeOffset? StartedAt { get; set; } = DateTimeOffset.UtcNow;
        public DateTimeOffset? ExpiresAt { get; set; }
        public string BillingCycle { get; set; } = "monthly";
    }

    public class PaymentProof
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        public Guid? SubscriptionId { get; set; }
        [ForeignKey(nameof(SubscriptionId))]
        public Subscription? Subscription { get; set; }

        public string Plan { get; set; } = string.Empty;
        public string BillingCycle { get; set; } = "monthly";
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal Amount { get; set; }
        
        public string ProofUrl { get; set; } = string.Empty;
        public string Status { get; set; } = "pending";
        public string? AdminNote { get; set; }
        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
        public DateTimeOffset? ReviewedAt { get; set; }
    }

    public class Promotion
    {
        [Key]
        public Guid Id { get; set; } = Guid.NewGuid();
        public Guid ShopId { get; set; }
        [ForeignKey(nameof(ShopId))]
        public Shop? Shop { get; set; }

        [Required]
        public string Code { get; set; } = string.Empty;
        [Required]
        public string Name { get; set; } = string.Empty;
        public string Type { get; set; } = "percent";
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal Value { get; set; }
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal MinOrder { get; set; } = 0;
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal? MaxDiscount { get; set; }
        
        public int? UsageLimit { get; set; }
        public int UsedCount { get; set; } = 0;
        public bool IsActive { get; set; } = true;
        public DateTimeOffset? StartsAt { get; set; }
        public DateTimeOffset? ExpiresAt { get; set; }
        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    }
}
