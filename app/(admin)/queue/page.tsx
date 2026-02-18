'use client'

import { useState, useEffect } from 'react'
import { Users, Clock, Timer, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { Order } from '@/lib/types'
import { formatPrice, formatTime, getStatusLabel, getStatusColor } from '@/lib/utils'
import { toast } from 'sonner'

export default function QueuePage() {
    const { shop } = useAuth()
    const [orders, setOrders] = useState<Order[]>([])
    const [loading, setLoading] = useState(true)
    const avgPrepTime = shop?.avg_prep_time || 15

    useEffect(() => {
        if (!shop?.id) return
        fetchOrders()

        const channel = supabase
            .channel(`queue-${shop.id}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'orders', filter: `shop_id=eq.${shop.id}` },
                () => fetchOrders()
            )
            .subscribe()

        return () => { try { supabase.removeChannel(channel) } catch { /* HMR */ } }
    }, [shop?.id])

    const fetchOrders = async () => {
        if (!shop?.id) return
        const { data } = await supabase
            .from('orders')
            .select(`*, items:order_items(*, menu_item:menu_items(*))`)
            .eq('shop_id', shop.id)
            .in('status', ['pending', 'preparing', 'ready'])
            .order('queue_number')

        if (data) setOrders(data as Order[])
        setLoading(false)
    }

    const activeOrders = orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
        .sort((a, b) => a.queue_number - b.queue_number)

    const callQueue = () => {
        toast.success('🔔 เรียกคิวแล้ว!')
    }

    const skipQueue = async (orderId: string) => {
        const { error } = await supabase
            .from('orders')
            .update({ status: 'cancelled', updated_at: new Date().toISOString() })
            .eq('id', orderId)

        if (error) {
            toast.error('ข้ามคิวไม่สำเร็จ')
            return
        }

        setOrders(orders.map((o) =>
            o.id === orderId ? { ...o, status: 'cancelled' as const } : o
        ))
        toast('ข้ามคิวแล้ว')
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
            <div>
                <h2 className="text-2xl font-bold text-surface-900">จัดการคิว</h2>
                <p className="text-surface-500 text-sm mt-1">
                    คิวที่กำลังดำเนินการ {activeOrders.length} คิว
                </p>
            </div>

            {/* Queue summary */}
            <div className="bg-gradient-to-r from-primary-500 to-primary-600 rounded-2xl p-5 text-white">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm text-primary-100">คิวปัจจุบัน</p>
                        <p className="text-4xl font-bold mt-1">
                            {activeOrders.length > 0 ? `#${activeOrders[0].queue_number}` : '-'}
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="text-sm text-primary-100">ทั้งหมดที่รอ</p>
                        <p className="text-4xl font-bold mt-1">{activeOrders.length}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 mt-4 bg-white/15 rounded-xl px-3 py-2 text-sm">
                    <Timer className="w-4 h-4" />
                    <span>เวลาเฉลี่ยต่อคิว: ~{avgPrepTime} นาที</span>
                </div>
            </div>

            {/* Queue list */}
            <div className="space-y-3">
                {activeOrders.map((order, index) => {
                    const estimatedWait = index * avgPrepTime
                    return (
                        <div
                            key={order.id}
                            className={`bg-white rounded-2xl p-4 shadow-card transition-all duration-300 ${index === 0 ? 'ring-2 ring-primary-500/30' : ''
                                }`}
                        >
                            <div className="flex items-center gap-4">
                                <div className={`w-14 h-14 rounded-xl flex items-center justify-center font-bold text-xl flex-shrink-0 ${index === 0
                                    ? 'bg-gradient-to-br from-primary-500 to-primary-600 text-white'
                                    : 'bg-surface-100 text-surface-600'
                                    }`}>
                                    #{order.queue_number}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <p className="font-semibold text-surface-900">
                                            {order.customer_name || 'ลูกค้า'}
                                            {order.table_number && (
                                                <span className="ml-2 px-2 py-0.5 bg-blue-50 text-blue-600 text-xs rounded-full font-medium">
                                                    🪑 โต๊ะ {order.table_number}
                                                </span>
                                            )}
                                        </p>
                                        <span
                                            className="px-2 py-0.5 rounded-full text-xs font-medium"
                                            style={{
                                                backgroundColor: `${getStatusColor(order.status)}15`,
                                                color: getStatusColor(order.status),
                                            }}
                                        >
                                            {getStatusLabel(order.status)}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 mt-1 text-xs text-surface-400">
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-3 h-3" />
                                            สั่งเมื่อ {formatTime(order.created_at)}
                                        </span>
                                        {estimatedWait > 0 && (
                                            <span className="flex items-center gap-1">
                                                <Timer className="w-3 h-3" />
                                                รออีก ~{estimatedWait} นาที
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm text-surface-500 mt-1">
                                        {order.items?.map((i) => `${i.menu_item?.name} x${i.quantity}`).join(', ')}
                                    </p>
                                </div>

                                <div className="text-right flex-shrink-0">
                                    <p className="font-bold text-primary-600">{formatPrice(Number(order.total))}</p>
                                </div>
                            </div>

                            {index === 0 && (
                                <div className="flex gap-2 mt-3">
                                    <button
                                        onClick={() => callQueue()}
                                        className="flex-1 bg-gradient-to-r from-primary-500 to-primary-600 text-white font-medium py-2.5 rounded-xl text-sm shadow-lg shadow-primary-500/25"
                                    >
                                        🔔 เรียกคิว
                                    </button>
                                    <button
                                        onClick={() => skipQueue(order.id)}
                                        className="px-4 py-2.5 rounded-xl text-sm font-medium text-surface-500 bg-surface-100 hover:bg-surface-200 transition-colors"
                                    >
                                        ข้าม
                                    </button>
                                </div>
                            )}
                        </div>
                    )
                })}

                {activeOrders.length === 0 && (
                    <div className="text-center py-16 text-surface-400">
                        <Users className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p className="text-lg">ไม่มีคิว</p>
                        <p className="text-sm mt-1">เมื่อมีออเดอร์ใหม่ คิวจะแสดงที่นี่</p>
                    </div>
                )}
            </div>
        </div>
    )
}
