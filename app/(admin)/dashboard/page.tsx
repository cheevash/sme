'use client'

import { useState, useEffect, useCallback } from 'react'
import { ShoppingBag, Clock, TrendingUp, CheckCircle2, AlertCircle, ChefHat, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { Order } from '@/lib/types'
import { formatPrice, formatTime, getStatusLabel, getStatusColor } from '@/lib/utils'
import { getCache, setCache } from '@/lib/cache'

type DashboardCache = { orders: Order[]; revenue: number; completed: number }

export default function DashboardPage() {
    const { shop } = useAuth()
    const [orders, setOrders] = useState<Order[]>([])
    const [loading, setLoading] = useState(true)
    const [todayRevenue, setTodayRevenue] = useState(0)
    const [completedToday, setCompletedToday] = useState(0)

    useEffect(() => {
        if (!shop?.id) return
        fetchData()

        const channel = supabase
            .channel(`dashboard-${shop.id}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'orders', filter: `shop_id=eq.${shop.id}` },
                () => fetchData()
            )
            .subscribe()

        return () => { try { supabase.removeChannel(channel) } catch { /* HMR */ } }
    }, [shop?.id])

    const fetchData = useCallback(async () => {
        if (!shop) return

        // Show cached data immediately — no spinner on repeat visits
        const cacheKey = `dashboard-${shop.id}`
        const cached = getCache<DashboardCache>(cacheKey)
        if (cached) {
            setOrders(cached.orders)
            setTodayRevenue(cached.revenue)
            setCompletedToday(cached.completed)
            setLoading(false)
        }

        const todayStart = new Date()
        todayStart.setHours(0, 0, 0, 0)

        // Run both queries in parallel
        const [ordersResult, todayResult] = await Promise.all([
            supabase
                .from('orders')
                .select('*, items:order_items(*, menu_item:menu_items(*))')
                .eq('shop_id', shop.id)
                .order('created_at', { ascending: false })
                .limit(10),
            supabase
                .from('orders')
                .select('total, status')
                .eq('shop_id', shop.id)
                .gte('created_at', todayStart.toISOString()),
        ])

        const freshOrders = (ordersResult.data as Order[]) ?? []
        let freshRevenue = 0
        let freshCompleted = 0

        if (todayResult.data) {
            const completed = todayResult.data.filter(o => o.status === 'completed')
            freshCompleted = completed.length
            freshRevenue = completed.reduce((sum, o) => sum + Number(o.total), 0)
        }

        setOrders(freshOrders)
        setTodayRevenue(freshRevenue)
        setCompletedToday(freshCompleted)
        setCache(cacheKey, { orders: freshOrders, revenue: freshRevenue, completed: freshCompleted })
        setLoading(false)
    }, [shop])

    const pendingOrders = orders.filter((o) => o.status === 'pending')
    const preparingOrders = orders.filter((o) => o.status === 'preparing')

    const stats = [
        {
            label: 'รอรับออเดอร์',
            value: pendingOrders.length,
            icon: AlertCircle,
            color: 'from-amber-400 to-amber-500',
            textColor: 'text-amber-600',
            bgColor: 'bg-amber-50',
        },
        {
            label: 'กำลังเตรียม',
            value: preparingOrders.length,
            icon: ChefHat,
            color: 'from-blue-400 to-blue-500',
            textColor: 'text-blue-600',
            bgColor: 'bg-blue-50',
        },
        {
            label: 'เสร็จวันนี้',
            value: completedToday,
            icon: CheckCircle2,
            color: 'from-emerald-400 to-emerald-500',
            textColor: 'text-emerald-600',
            bgColor: 'bg-emerald-50',
        },
        {
            label: 'รายได้วันนี้',
            value: formatPrice(todayRevenue),
            icon: TrendingUp,
            color: 'from-primary-400 to-primary-500',
            textColor: 'text-primary-600',
            bgColor: 'bg-primary-50',
        },
    ]

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div>
                <h2 className="text-2xl font-bold text-surface-900">สวัสดีครับ 👋</h2>
                <p className="text-surface-500 mt-1">สรุปภาพรวมร้านวันนี้</p>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
                {stats.map((stat, i) => (
                    <div
                        key={i}
                        className="bg-white rounded-2xl p-4 shadow-card hover:shadow-card-hover transition-all duration-300"
                    >
                        <div className={`w-10 h-10 ${stat.bgColor} rounded-xl flex items-center justify-center mb-3`}>
                            <stat.icon className={`w-5 h-5 ${stat.textColor}`} />
                        </div>
                        <p className="text-2xl font-bold text-surface-900">{stat.value}</p>
                        <p className="text-xs text-surface-500 mt-0.5">{stat.label}</p>
                    </div>
                ))}
            </div>

            {/* Recent Orders */}
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-surface-900">ออเดอร์ล่าสุด</h3>
                    <a href="/orders" className="text-sm text-primary-600 font-medium hover:underline">
                        ดูทั้งหมด →
                    </a>
                </div>

                <div className="space-y-3">
                    {orders.length === 0 ? (
                        <div className="text-center py-12 text-surface-400">
                            <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-30" />
                            <p className="text-lg">ยังไม่มีออเดอร์</p>
                            <p className="text-sm mt-1">เมื่อลูกค้าสั่งอาหาร ออเดอร์จะแสดงที่นี่</p>
                        </div>
                    ) : (
                        orders.slice(0, 5).map((order) => (
                            <div
                                key={order.id}
                                className="bg-white rounded-2xl p-4 shadow-card hover:shadow-card-hover transition-all duration-300"
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-primary-50 rounded-xl flex items-center justify-center">
                                            <ShoppingBag className="w-5 h-5 text-primary-600" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-surface-900">
                                                คิว #{order.queue_number} — {order.customer_name || 'ลูกค้า'}
                                            </p>
                                            <div className="flex items-center gap-1 text-xs text-surface-400 mt-0.5">
                                                <Clock className="w-3 h-3" />
                                                {formatTime(order.created_at)}
                                            </div>
                                        </div>
                                    </div>
                                    <span
                                        className="px-2.5 py-1 rounded-full text-xs font-medium"
                                        style={{
                                            backgroundColor: `${getStatusColor(order.status)}15`,
                                            color: getStatusColor(order.status),
                                        }}
                                    >
                                        {getStatusLabel(order.status)}
                                    </span>
                                </div>

                                {/* Items */}
                                <div className="pl-13 space-y-1">
                                    {order.items?.map((item) => (
                                        <div key={item.id} className="flex items-center justify-between text-sm">
                                            <span className="text-surface-600">
                                                {item.menu_item?.name} x{item.quantity}
                                            </span>
                                            <span className="text-surface-500">{formatPrice(Number(item.price) * item.quantity)}</span>
                                        </div>
                                    ))}
                                    <div className="flex items-center justify-between text-sm font-semibold pt-2 border-t border-surface-100">
                                        <span className="text-surface-700">รวม</span>
                                        <span className="text-primary-600">{formatPrice(Number(order.total))}</span>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
