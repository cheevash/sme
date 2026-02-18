'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { Clock, ChefHat, CheckCircle, XCircle, Bell, ClipboardList, Loader2, Printer, History } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { Order } from '@/lib/types'
import { formatPrice, formatTime, getStatusLabel, getStatusColor } from '@/lib/utils'
import { getCache, setCache } from '@/lib/cache'
import { toast } from 'sonner'

const statusTabs = [
    { key: 'all', label: 'ทั้งหมด', icon: Bell },
    { key: 'pending', label: 'รอรับ', icon: Clock },
    { key: 'preparing', label: 'กำลังทำ', icon: ChefHat },
    { key: 'ready', label: 'พร้อมเสิร์ฟ', icon: CheckCircle },
    { key: 'history', label: 'ประวัติ', icon: History },
]



export default function OrdersPage() {
    const { shop } = useAuth()
    const [orders, setOrders] = useState<Order[]>([])
    const [activeTab, setActiveTab] = useState('all')
    const [loading, setLoading] = useState(true)
    const [printOrder, setPrintOrder] = useState<Order | null>(null)
    const knownPendingIds = useRef<Set<string>>(new Set())
    const isFirstLoad = useRef(true)

    const fetchOrders = useCallback(async (showLoader = false) => {
        if (!shop?.id) return

        const cacheKey = `orders-${shop.id}`
        if (showLoader) {
            const cached = getCache<Order[]>(cacheKey)
            if (cached) {
                setOrders(cached)
                setLoading(false)
            } else {
                setLoading(true)
            }
        }

        const { data } = await supabase
            .from('orders')
            .select('*, items:order_items(*, menu_item:menu_items(*))')
            .eq('shop_id', shop.id)
            .order('created_at', { ascending: false })
            .limit(50)

        if (data) {
            const freshOrders = data as Order[]

            // Sound notification handled globally in layout.tsx

            // Update known pending IDs
            knownPendingIds.current = new Set(
                freshOrders.filter((o) => o.status === 'pending').map((o) => o.id)
            )
            isFirstLoad.current = false

            setOrders(freshOrders)
            setCache(cacheKey, freshOrders)
        }
        setLoading(false)
    }, [shop?.id])

    useEffect(() => {
        if (!shop?.id) return
        fetchOrders(true)

        const channel = supabase
            .channel(`orders-${shop.id}`)
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'orders', filter: `shop_id=eq.${shop.id}` },
                () => fetchOrders(false)
            )
            .subscribe()

        return () => { try { supabase.removeChannel(channel) } catch { /* HMR */ } }
    }, [shop?.id, fetchOrders])

    const filteredOrders = orders.filter((o) => {
        if (activeTab === 'all') return o.status !== 'completed' && o.status !== 'cancelled'
        if (activeTab === 'history') return o.status === 'completed' || o.status === 'cancelled'
        return o.status === activeTab
    })

    const updateStatus = async (orderId: string, newStatus: Order['status']) => {
        const { error } = await supabase
            .from('orders')
            .update({ status: newStatus, updated_at: new Date().toISOString() })
            .eq('id', orderId)

        if (error) {
            toast.error('อัปเดตสถานะไม่สำเร็จ')
            return
        }

        setOrders(orders.map((o) =>
            o.id === orderId ? { ...o, status: newStatus, updated_at: new Date().toISOString() } : o
        ))

        const labels: Record<string, string> = {
            preparing: '🍳 เริ่มทำอาหารแล้ว',
            ready: '✅ อาหารพร้อมเสิร์ฟ!',
            completed: '🎉 เสร็จสิ้น',
            cancelled: '❌ ยกเลิกออเดอร์แล้ว',
        }
        toast.success(labels[newStatus] || 'อัปเดตสถานะแล้ว')
    }

    const handlePrint = (order: Order) => {
        setPrintOrder(order)
        setTimeout(() => {
            window.print()
            setPrintOrder(null)
        }, 100)
    }

    const getActionButtons = (order: Order) => {
        switch (order.status) {
            case 'pending':
                return (
                    <div className="flex gap-2">
                        <button
                            onClick={() => updateStatus(order.id, 'preparing')}
                            className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-medium py-2.5 rounded-xl text-sm hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg shadow-blue-500/25"
                        >
                            <ChefHat className="w-4 h-4 inline mr-1.5" />
                            เริ่มทำ
                        </button>
                        <button
                            onClick={() => handlePrint(order)}
                            className="px-3 py-2.5 rounded-xl text-sm font-medium text-surface-500 bg-surface-100 hover:bg-surface-200 transition-colors"
                            title="พิมพ์ใบเสร็จ"
                        >
                            <Printer className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => updateStatus(order.id, 'cancelled')}
                            className="px-4 py-2.5 rounded-xl text-sm font-medium text-danger bg-red-50 hover:bg-red-100 transition-colors"
                        >
                            <XCircle className="w-4 h-4" />
                        </button>
                    </div>
                )
            case 'preparing':
                return (
                    <div className="flex gap-2">
                        <button
                            onClick={() => updateStatus(order.id, 'ready')}
                            className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-2.5 rounded-xl text-sm hover:from-emerald-600 hover:to-emerald-700 transition-all shadow-lg shadow-emerald-500/25"
                        >
                            <CheckCircle className="w-4 h-4 inline mr-1.5" />
                            พร้อมเสิร์ฟ
                        </button>
                        <button
                            onClick={() => handlePrint(order)}
                            className="px-3 py-2.5 rounded-xl text-sm font-medium text-surface-500 bg-surface-100 hover:bg-surface-200 transition-colors"
                            title="พิมพ์ใบเสร็จ"
                        >
                            <Printer className="w-4 h-4" />
                        </button>
                    </div>
                )
            case 'ready':
                return (
                    <div className="flex gap-2">
                        <button
                            onClick={() => updateStatus(order.id, 'completed')}
                            className="flex-1 bg-surface-100 text-surface-700 font-medium py-2.5 rounded-xl text-sm hover:bg-surface-200 transition-colors"
                        >
                            เสร็จสิ้น
                        </button>
                        <button
                            onClick={() => handlePrint(order)}
                            className="px-3 py-2.5 rounded-xl text-sm font-medium text-surface-500 bg-surface-100 hover:bg-surface-200 transition-colors"
                            title="พิมพ์ใบเสร็จ"
                        >
                            <Printer className="w-4 h-4" />
                        </button>
                    </div>
                )
            default:
                return null
        }
    }

    const pendingCount = orders.filter((o) => o.status === 'pending').length

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    return (
        <>
            {/* Hidden receipt for printing */}
            {printOrder && (
                <div id="receipt-print" className="hidden print:block p-6 font-mono text-sm">
                    <div className="text-center mb-4">
                        <p className="font-bold text-lg">{shop?.name || 'ร้านค้า'}</p>
                        <p className="text-xs text-gray-500">{new Date().toLocaleString('th-TH')}</p>
                    </div>
                    <hr className="border-dashed mb-3" />
                    <div className="mb-3">
                        <p><strong>คิว #{printOrder.queue_number}</strong></p>
                        <p>ชื่อ: {printOrder.customer_name || 'ลูกค้า'}</p>
                        {printOrder.table_number && <p>โต๊ะ: {printOrder.table_number}</p>}
                    </div>
                    <hr className="border-dashed mb-3" />
                    <div className="space-y-1 mb-3">
                        {printOrder.items?.map((item) => (
                            <div key={item.id} className="flex justify-between">
                                <span>{item.quantity}x {item.menu_item?.name}</span>
                                <span>{formatPrice(Number(item.price) * item.quantity)}</span>
                            </div>
                        ))}
                    </div>
                    <hr className="border-dashed mb-3" />
                    <div className="flex justify-between font-bold">
                        <span>รวมทั้งหมด</span>
                        <span>{formatPrice(Number(printOrder.total))}</span>
                    </div>
                    {printOrder.customer_note && (
                        <p className="mt-3 text-xs">หมายเหตุ: {printOrder.customer_note}</p>
                    )}
                    <div className="text-center mt-6 text-xs text-gray-400">ขอบคุณที่ใช้บริการ</div>
                </div>
            )}

            <div className="space-y-5 animate-fade-in">
                {/* Header */}
                <div>
                    <h2 className="text-2xl font-bold text-surface-900">จัดการออเดอร์</h2>
                    <p className="text-surface-500 text-sm mt-1">
                        {pendingCount > 0 && (
                            <span className="text-amber-500 font-medium">มี {pendingCount} ออเดอร์รอรับ</span>
                        )}
                    </p>
                </div>

                {/* Status tabs */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                    {statusTabs.map((tab) => {
                        const count = tab.key === 'all'
                            ? orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length
                            : tab.key === 'history'
                                ? orders.filter((o) => o.status === 'completed' || o.status === 'cancelled').length
                                : orders.filter((o) => o.status === tab.key).length
                        return (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`relative whitespace-nowrap flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${activeTab === tab.key
                                    ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                                    : 'bg-white text-surface-600 shadow-card hover:bg-surface-50'
                                    }`}
                            >
                                <tab.icon className="w-3.5 h-3.5" />
                                {tab.label}
                                {count > 0 && (
                                    <span className={`ml-1 text-xs px-1.5 py-0.5 rounded-full ${activeTab === tab.key ? 'bg-white/25' : 'bg-surface-100'
                                        }`}>
                                        {count}
                                    </span>
                                )}
                            </button>
                        )
                    })}
                </div>

                {/* Orders list */}
                <div className="space-y-3">
                    {filteredOrders.map((order) => (
                        <div
                            key={order.id}
                            className={`bg-white rounded-2xl p-4 shadow-card transition-all duration-300 ${order.status === 'pending' ? 'border-l-4 border-l-amber-400' :
                                order.status === 'preparing' ? 'border-l-4 border-l-blue-400' :
                                    order.status === 'ready' ? 'border-l-4 border-l-emerald-400' :
                                        order.status === 'completed' ? 'border-l-4 border-l-surface-300 opacity-70' :
                                            order.status === 'cancelled' ? 'border-l-4 border-l-red-300 opacity-60' : ''
                                }`}
                        >
                            {/* Order header */}
                            <div className="flex items-start justify-between mb-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xl font-bold text-surface-900">#{order.queue_number}</span>
                                        <span
                                            className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                                            style={{
                                                backgroundColor: `${getStatusColor(order.status)}15`,
                                                color: getStatusColor(order.status),
                                            }}
                                        >
                                            {getStatusLabel(order.status)}
                                        </span>
                                    </div>
                                    <p className="text-sm text-surface-600 mt-0.5">
                                        {order.customer_name || 'ลูกค้า'}
                                        {order.table_number && (
                                            <span className="ml-2 px-2 py-0.5 bg-blue-50 text-blue-600 text-xs rounded-full font-medium">
                                                🪑 โต๊ะ {order.table_number}
                                            </span>
                                        )}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-lg font-bold text-primary-600">{formatPrice(Number(order.total))}</p>
                                    <div className="flex items-center gap-1 text-xs text-surface-400 mt-0.5">
                                        <Clock className="w-3 h-3" />
                                        {formatTime(order.created_at)}
                                    </div>
                                </div>
                            </div>

                            {/* Order items */}
                            <div className="bg-surface-50 rounded-xl p-3 mb-3 space-y-1.5">
                                {order.items?.map((item) => (
                                    <div key={item.id} className="flex items-center justify-between text-sm">
                                        <span className="text-surface-700">
                                            <span className="font-medium">{item.quantity}x</span> {item.menu_item?.name}
                                        </span>
                                        <span className="text-surface-500">{formatPrice(Number(item.price) * item.quantity)}</span>
                                    </div>
                                ))}
                                {order.customer_note && (
                                    <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-2 py-1 mt-2">
                                        📝 {order.customer_note}
                                    </p>
                                )}
                            </div>

                            {/* Action buttons */}
                            {getActionButtons(order)}
                        </div>
                    ))}

                    {filteredOrders.length === 0 && (
                        <div className="text-center py-16 text-surface-400">
                            <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
                            <p className="text-lg">ไม่มีออเดอร์</p>
                            <p className="text-sm mt-1">ออเดอร์ใหม่จะแสดงที่นี่</p>
                        </div>
                    )}
                </div>
            </div>
        </>
    )
}
