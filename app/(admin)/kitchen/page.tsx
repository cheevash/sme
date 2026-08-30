'use client'

import { useState, useEffect, useCallback } from 'react'
import { ChefHat, CheckCircle, Clock, Loader2 } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { Order } from '@/lib/types'
import { formatTime } from '@/lib/utils'
import { toast } from 'sonner'

export default function KitchenPage() {
    const { shop, loading: authLoading } = useAuth()
    const [orders, setOrders] = useState<Order[]>([])
    const [loading, setLoading] = useState(true)

    const fetchOrders = useCallback(async () => {
        if (!shop?.id) return

        try {
            const { api } = await import('@/lib/api')
            const freshOrders = await api.get(`/api/orders/shop/${shop.id}`) as Order[]
            // filter for pending or preparing
            const activeOrders = freshOrders.filter(o => o.status === 'pending' || o.status === 'preparing')
            // sort by created_at ascending
            activeOrders.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
            setOrders(activeOrders)
        } catch (error) {
            console.error(error)
        } finally {
            setLoading(false)
        }
    }, [shop?.id])

    useEffect(() => {
        if (!authLoading && !shop?.id) {
            setLoading(false)
            return
        }
        if (!shop?.id) return
        fetchOrders()

        // Realtime is handled globally in layout.tsx which will toast and we can refresh
    }, [shop?.id, authLoading, fetchOrders])

    const updateStatus = async (orderId: string, newStatus: Order['status']) => {
        try {
            const { api } = await import('@/lib/api')
            await api.put(`/api/orders/${orderId}/status`, { status: newStatus })

            setOrders((prev) => prev.filter((o) => {
                if (o.id !== orderId) return true
                return newStatus === 'preparing' // keep in list if preparing, remove if ready
            }).map((o) => o.id === orderId ? { ...o, status: newStatus } : o))

            if (newStatus === 'ready') toast.success('✅ อาหารพร้อมเสิร์ฟ!')
            if (newStatus === 'preparing') toast.success('🍳 เริ่มทำอาหารแล้ว')
        } catch (error) {
            console.error(error)
            toast.error('อัปเดตสถานะไม่สำเร็จ')
        }
    }

    const pending = orders.filter((o) => o.status === 'pending')
    const preparing = orders.filter((o) => o.status === 'preparing')

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-950">
                <Loader2 className="w-10 h-10 text-amber-400 animate-spin" />
            </div>
        )
    }

    const OrderCard = ({ order }: { order: Order }) => (
        <div className={`rounded-2xl p-5 flex flex-col gap-4 ${order.status === 'pending'
            ? 'bg-amber-950/60 border-2 border-amber-400'
            : 'bg-blue-950/60 border-2 border-blue-400'
            }`}>
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <span className="text-4xl font-black text-white">#{order.queue_number}</span>
                    <span className={`px-3 py-1 rounded-full text-sm font-bold ${order.status === 'pending' ? 'bg-amber-400 text-amber-950' : 'bg-blue-400 text-blue-950'
                        }`}>
                        {order.status === 'pending' ? 'รอรับ' : 'กำลังทำ'}
                    </span>
                </div>
                <div className="text-right text-gray-400 text-sm flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatTime(order.created_at)}
                </div>
            </div>

            {order.customer_name && (
                <p className="text-gray-300 text-sm">ลูกค้า: <span className="text-white font-medium">{order.customer_name}</span>
                    {order.table_number && <span className="ml-2 text-blue-300">โต๊ะ {order.table_number}</span>}
                </p>
            )}

            {/* Items */}
            <div className="space-y-2">
                {order.items?.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                            {item.quantity}
                        </span>
                        <span className="text-white text-lg font-medium">{item.menu_item?.name}</span>
                    </div>
                ))}
                {order.customer_note && (
                    <p className="text-amber-300 text-sm bg-amber-400/10 rounded-lg px-3 py-2">
                        📝 {order.customer_note}
                    </p>
                )}
            </div>

            {/* Action */}
            {order.status === 'pending' ? (
                <button
                    onClick={() => updateStatus(order.id, 'preparing')}
                    className="w-full py-3 bg-amber-400 text-amber-950 font-bold text-lg rounded-xl hover:bg-amber-300 transition-colors flex items-center justify-center gap-2"
                >
                    <ChefHat className="w-5 h-5" />
                    รับออเดอร์ / เริ่มทำ
                </button>
            ) : (
                <button
                    onClick={() => updateStatus(order.id, 'ready')}
                    className="w-full py-3 bg-emerald-400 text-emerald-950 font-bold text-lg rounded-xl hover:bg-emerald-300 transition-colors flex items-center justify-center gap-2"
                >
                    <CheckCircle className="w-5 h-5" />
                    เสร็จแล้ว / พร้อมเสิร์ฟ
                </button>
            )}
        </div>
    )

    return (
        <div className="min-h-screen bg-gray-950 p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <ChefHat className="w-8 h-8 text-amber-400" />
                    <h1 className="text-2xl font-bold text-white">หน้าจอครัว</h1>
                    <span className="text-gray-500 text-sm">{shop?.name}</span>
                </div>
                <div className="flex gap-4 text-sm">
                    <span className="flex items-center gap-1.5 text-amber-400">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        รอรับ {pending.length}
                    </span>
                    <span className="flex items-center gap-1.5 text-blue-400">
                        <span className="w-2 h-2 rounded-full bg-blue-400" />
                        กำลังทำ {preparing.length}
                    </span>
                </div>
            </div>

            {orders.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-32 text-gray-600">
                    <ChefHat className="w-16 h-16 mb-4 opacity-30" />
                    <p className="text-xl">ไม่มีออเดอร์ที่ต้องทำ</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                    {/* Pending first */}
                    {pending.map((order) => <OrderCard key={order.id} order={order} />)}
                    {preparing.map((order) => <OrderCard key={order.id} order={order} />)}
                </div>
            )}
        </div>
    )
}
