using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace SmeOrder.Api.Hubs
{
    [Authorize]
    public class OrderHub : Hub
    {
        // Clients will join a group based on their ShopId
        public async Task JoinShopGroup(string shopId)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"Shop_{shopId}");
        }

        public async Task LeaveShopGroup(string shopId)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"Shop_{shopId}");
        }
    }
}
