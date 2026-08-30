using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SmeOrder.Api.Models;

namespace SmeOrder.Api.Data
{
    public class AppDbContext : IdentityDbContext<ApplicationUser>
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<Shop> Shops { get; set; } = null!;
        public DbSet<Category> Categories { get; set; } = null!;
        public DbSet<MenuItem> MenuItems { get; set; } = null!;
        public DbSet<Order> Orders { get; set; } = null!;
        public DbSet<OrderItem> OrderItems { get; set; } = null!;
        public DbSet<AddonGroup> AddonGroups { get; set; } = null!;
        public DbSet<AddonItem> AddonItems { get; set; } = null!;
        public DbSet<MenuItemAddonGroup> MenuItemAddonGroups { get; set; } = null!;
        public DbSet<LandingContent> LandingContents { get; set; } = null!;
        public DbSet<Review> Reviews { get; set; } = null!;
        public DbSet<Subscription> Subscriptions { get; set; } = null!;
        public DbSet<PaymentProof> PaymentProofs { get; set; } = null!;
        public DbSet<Promotion> Promotions { get; set; } = null!;
        public DbSet<Table> Tables { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);

            // Configure Many-to-Many for MenuItem AddonGroups
            builder.Entity<MenuItemAddonGroup>()
                .HasKey(ma => new { ma.MenuItemId, ma.AddonGroupId });

            builder.Entity<MenuItemAddonGroup>()
                .HasOne(ma => ma.MenuItem)
                .WithMany(m => m.MenuItemAddonGroups)
                .HasForeignKey(ma => ma.MenuItemId);

            builder.Entity<MenuItemAddonGroup>()
                .HasOne(ma => ma.AddonGroup)
                .WithMany(a => a.MenuItemAddonGroups)
                .HasForeignKey(ma => ma.AddonGroupId);
        }
    }
}
