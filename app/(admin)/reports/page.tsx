'use client'

import { useState, useEffect } from 'react'
import { Calendar, TrendingUp, ShoppingBag, Award, Loader2, ChevronDown, Download } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { formatPrice } from '@/lib/utils'

interface DaySales {
    date: string
    total: number
    count: number
}

interface TopItem {
    name: string
    quantity: number
    revenue: number
}

export default function ReportsPage() {
    const { shop } = useAuth()
    const [range, setRange] = useState<'7' | '30' | '90'>('7')
    const [loading, setLoading] = useState(true)
    const [dailySales, setDailySales] = useState<DaySales[]>([])
    const [topItems, setTopItems] = useState<TopItem[]>([])
    const [summary, setSummary] = useState({ totalRevenue: 0, totalOrders: 0, avgOrder: 0, completedOrders: 0 })

    useEffect(() => {
        if (shop?.id) fetchReport()
    }, [shop?.id, range])

    const fetchReport = async () => {
        if (!shop?.id) return
        setLoading(true)

        const days = Number(range)
        const since = new Date()
        since.setDate(since.getDate() - days)
        const sinceISO = since.toISOString()

        // Fetch completed orders in range
        const { data: orders } = await supabase
            .from('orders')
            .select(`
                id, total, created_at, status,
                items:order_items(quantity, price, menu_item:menu_items(name))
            `)
            .eq('shop_id', shop.id)
            .in('status', ['completed', 'ready', 'preparing'])
            .gte('created_at', sinceISO)
            .order('created_at', { ascending: true })

        if (!orders || orders.length === 0) {
            setDailySales([])
            setTopItems([])
            setSummary({ totalRevenue: 0, totalOrders: 0, avgOrder: 0, completedOrders: 0 })
            setLoading(false)
            return
        }

        // Calculate daily sales
        const dayMap: Record<string, DaySales> = {}
        let totalRevenue = 0
        let totalOrders = orders.length

        orders.forEach((order) => {
            const dateStr = new Date(order.created_at).toLocaleDateString('th-TH', { day: '2-digit', month: '2-digit' })
            if (!dayMap[dateStr]) {
                dayMap[dateStr] = { date: dateStr, total: 0, count: 0 }
            }
            const orderTotal = Number(order.total)
            dayMap[dateStr].total += orderTotal
            dayMap[dateStr].count += 1
            totalRevenue += orderTotal
        })

        setDailySales(Object.values(dayMap))

        // Top selling items
        const itemMap: Record<string, TopItem> = {}
        orders.forEach((order) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ; (order.items as any[])?.forEach((item) => {
                const name = item.menu_item?.name || 'ไม่ทราบ'
                if (!itemMap[name]) {
                    itemMap[name] = { name, quantity: 0, revenue: 0 }
                }
                itemMap[name].quantity += item.quantity
                itemMap[name].revenue += Number(item.price) * item.quantity
            })
        })

        const sortedItems = Object.values(itemMap)
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 5)

        setTopItems(sortedItems)

        setSummary({
            totalRevenue,
            totalOrders,
            avgOrder: totalOrders > 0 ? totalRevenue / totalOrders : 0,
            completedOrders: orders.filter((o) => o.status === 'completed').length,
        })

        setLoading(false)
    }

    const maxDailySale = Math.max(...dailySales.map((d) => d.total), 1)

    const exportCSV = () => {
        const rows = [
            ['วันที่', 'จำนวนออเดอร์', 'รายได้ (บาท)'],
            ...dailySales.map((d) => [d.date, d.count, d.total.toFixed(2)]),
            [],
            ['สรุป', '', ''],
            ['รายได้รวม', '', summary.totalRevenue.toFixed(2)],
            ['ออเดอร์ทั้งหมด', summary.totalOrders, ''],
            ['เฉลี่ยต่อออเดอร์', '', summary.avgOrder.toFixed(2)],
            [],
            ['เมนูขายดี', 'จำนวน (ชิ้น)', 'รายได้ (บาท)'],
            ...topItems.map((i) => [i.name, i.quantity, i.revenue.toFixed(2)]),
        ]
        const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n')
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `รายงาน_${range}วัน_${new Date().toLocaleDateString('th-TH')}.csv`
        a.click()
        URL.revokeObjectURL(url)
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    return (
        <div className="space-y-5 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-surface-900">รายงานยอดขาย</h2>
                    <p className="text-surface-500 text-sm mt-1">ดูภาพรวมยอดขายของร้าน</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={exportCSV}
                        className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-sm font-medium hover:bg-emerald-100 transition-colors"
                    >
                        <Download className="w-4 h-4" />
                        Export CSV
                    </button>
                    <div className="relative">
                        <select
                            value={range}
                            onChange={(e) => setRange(e.target.value as '7' | '30' | '90')}
                            className="appearance-none px-4 py-2 pr-8 bg-white border border-surface-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/30 shadow-card"
                        >
                            <option value="7">7 วัน</option>
                            <option value="30">30 วัน</option>
                            <option value="90">90 วัน</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-surface-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                </div>
            </div>

            {/* Summary cards */}
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl p-4 text-white">
                    <div className="flex items-center gap-2 text-primary-100 text-xs mb-1">
                        <TrendingUp className="w-3.5 h-3.5" />
                        รายได้รวม
                    </div>
                    <p className="text-2xl font-bold">{formatPrice(summary.totalRevenue)}</p>
                </div>
                <div className="bg-white rounded-2xl p-4 shadow-card">
                    <div className="flex items-center gap-2 text-surface-400 text-xs mb-1">
                        <ShoppingBag className="w-3.5 h-3.5" />
                        ออเดอร์ทั้งหมด
                    </div>
                    <p className="text-2xl font-bold text-surface-900">{summary.totalOrders}</p>
                </div>
                <div className="bg-white rounded-2xl p-4 shadow-card">
                    <div className="flex items-center gap-2 text-surface-400 text-xs mb-1">
                        <Calendar className="w-3.5 h-3.5" />
                        เฉลี่ยต่อออเดอร์
                    </div>
                    <p className="text-2xl font-bold text-surface-900">{formatPrice(summary.avgOrder)}</p>
                </div>
                <div className="bg-white rounded-2xl p-4 shadow-card">
                    <div className="flex items-center gap-2 text-surface-400 text-xs mb-1">
                        <Award className="w-3.5 h-3.5" />
                        เสร็จสิ้น
                    </div>
                    <p className="text-2xl font-bold text-emerald-600">{summary.completedOrders}</p>
                </div>
            </div>

            {/* Daily revenue chart */}
            <div className="bg-white rounded-2xl p-4 shadow-card">
                <h3 className="font-semibold text-surface-900 text-sm mb-4">📊 ยอดขายรายวัน</h3>
                {dailySales.length === 0 ? (
                    <p className="text-surface-400 text-sm text-center py-8">ไม่มีข้อมูลในช่วงนี้</p>
                ) : (
                    <div className="space-y-2">
                        {dailySales.map((day) => (
                            <div key={day.date} className="flex items-center gap-3">
                                <span className="text-xs text-surface-500 w-12 flex-shrink-0 text-right">{day.date}</span>
                                <div className="flex-1 h-7 bg-surface-50 rounded-lg overflow-hidden relative">
                                    <div
                                        className="h-full bg-gradient-to-r from-primary-400 to-primary-500 rounded-lg transition-all duration-500"
                                        style={{ width: `${Math.max((day.total / maxDailySale) * 100, 4)}%` }}
                                    />
                                    <span className="absolute inset-0 flex items-center px-2 text-xs font-medium text-surface-700">
                                        {formatPrice(day.total)} ({day.count})
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Top selling items */}
            <div className="bg-white rounded-2xl p-4 shadow-card">
                <h3 className="font-semibold text-surface-900 text-sm mb-4">🏆 เมนูขายดี</h3>
                {topItems.length === 0 ? (
                    <p className="text-surface-400 text-sm text-center py-8">ไม่มีข้อมูล</p>
                ) : (
                    <div className="space-y-3">
                        {topItems.map((item, i) => (
                            <div key={item.name} className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${i === 0 ? 'bg-amber-100 text-amber-600' :
                                    i === 1 ? 'bg-surface-100 text-surface-600' :
                                        i === 2 ? 'bg-orange-100 text-orange-600' :
                                            'bg-surface-50 text-surface-400'
                                    }`}>
                                    {i + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-surface-900 text-sm truncate">{item.name}</p>
                                    <p className="text-xs text-surface-400">ขายได้ {item.quantity} ชิ้น</p>
                                </div>
                                <span className="text-sm font-bold text-primary-600 flex-shrink-0">
                                    {formatPrice(item.revenue)}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
