using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmeOrder.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddShopIsSuspended : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsSuspended",
                table: "Shops",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsSuspended",
                table: "Shops");
        }
    }
}
