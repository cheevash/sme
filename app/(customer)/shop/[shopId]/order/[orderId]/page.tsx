'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { Clock, CheckCircle, ChefHat, PartyPopper, ArrowLeft, Timer, Utensils, Loader2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Order } from '@/lib/types'
import { getStatusLabel } from '@/lib/utils'

const statusSteps = [
    { key: 'pending', label: 'รอรับออเดอร์', icon: Clock, color: '#f59e0b' },
    { key: 'preparing', label: 'กำลังเตรียม', icon: ChefHat, color: '#3b82f6' },
    { key: 'ready', label: 'พร้อมเสิร์ฟ!', icon: PartyPopper, color: '#10b981' },
]

interface PageProps {
    params: Promise<{ shopId: string; orderId: string }>
}

export default function OrderStatusPage({ params }: PageProps) {
    const { shopId, orderId } = use(params)
    const [order, setOrder] = useState<Order | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchOrder()

        // Realtime subscription for order status updates
        const channel = supabase
            .channel(`order-${orderId}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'orders',
                    filter: `id=eq.${orderId}`,
                },
                (payload) => {
                    setOrder((prev) => prev ? { ...prev, ...payload.new } as Order : null)
                }
            )
            .subscribe()

        return () => { try { supabase.removeChannel(channel) } catch { /* HMR */ } }
    }, [orderId])

    const fetchOrder = async () => {
        const { data } = await supabase
            .from('orders')
            .select(`*, items:order_items(*, menu_item:menu_items(*))`)
            .eq('id', orderId)
            .eq('id', orderId)
            .maybeSingle()

        if (data) setOrder(data as Order)
        setLoading(false)
    }

    const getStatusIndex = (status: string) => {
        const map: Record<string, number> = { pending: 0, preparing: 1, ready: 2, completed: 2 }
        return map[status] ?? 0
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-surface-50 flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    if (!order) {
        return (
            <div className="min-h-screen bg-surface-50 flex items-center justify-center px-4">
                <div className="text-center">
                    <p className="text-xl mb-2">😕</p>
                    <h2 className="text-lg font-bold text-surface-900">ไม่พบออเดอร์</h2>
                    <Link href={`/shop/${shopId}`} className="text-primary-600 font-medium mt-4 inline-block hover:underline">
                        กลับหน้าเมนู
                    </Link>
                </div>
            </div>
        )
    }

    const currentStatusIndex = getStatusIndex(order.status)
    const currentStep = statusSteps[currentStatusIndex]
    const isCompleted = order.status === 'completed'

    return (
        <div className="min-h-screen bg-surface-50">
            {/* Header */}
            <header className="sticky top-0 z-50 glass border-b border-surface-200/50">
                <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
                    <Link
                        href={`/shop/${shopId}`}
                        className="p-2 -ml-2 rounded-xl hover:bg-surface-100 transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5 text-surface-600" />
                    </Link>
                    <h1 className="font-semibold text-surface-900 text-sm">สถานะออเดอร์</h1>
                </div>
            </header>

            <div className="max-w-lg mx-auto px-4 pt-8 space-y-6 animate-fade-in">
                {/* Queue number */}
                <div className="text-center">
                    <p className="text-sm text-surface-500 mb-2">หมายเลขคิว</p>
                    <div className="inline-flex items-center justify-center w-28 h-28 bg-gradient-to-br from-primary-500 to-primary-600 rounded-3xl text-white shadow-float">
                        <span className="text-5xl font-bold">#{order.queue_number}</span>
                    </div>
                </div>

                {/* Current status */}
                <div
                    className="rounded-2xl p-6 text-center transition-all duration-500"
                    style={{ backgroundColor: `${currentStep.color}10` }}
                >
                    <div
                        className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 transition-all duration-500"
                        style={{ backgroundColor: `${currentStep.color}20` }}
                    >
                        <currentStep.icon className="w-8 h-8" style={{ color: currentStep.color }} />
                    </div>
                    <h2 className="text-xl font-bold text-surface-900">
                        {isCompleted ? 'เสร็จสิ้น' : currentStep.label}
                    </h2>
                    {currentStatusIndex < 2 && !isCompleted && (
                        <div className="flex items-center justify-center gap-2 mt-3 text-sm text-surface-500">
                            <Timer className="w-4 h-4" />
                            <span>กรุณารอสักครู่...</span>
                        </div>
                    )}
                    {(currentStatusIndex === 2 || isCompleted) && (
                        <p className="text-sm mt-3 font-medium" style={{ color: currentStep.color }}>
                            กรุณามารับอาหารได้เลย! 🎉
                        </p>
                    )}
                </div>

                {/* Progress steps */}
                <div className="bg-white rounded-2xl p-6 shadow-card">
                    <h3 className="font-semibold text-surface-900 text-sm mb-5">ความคืบหน้า</h3>
                    <div className="space-y-0">
                        {statusSteps.map((step, i) => {
                            const isStepCompleted = i < currentStatusIndex || isCompleted
                            const isCurrent = i === currentStatusIndex && !isCompleted
                            const isPending = i > currentStatusIndex && !isCompleted

                            return (
                                <div key={step.key} className="flex items-start gap-4">
                                    <div className="flex flex-col items-center">
                                        <div
                                            className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500 ${isStepCompleted
                                                ? 'bg-emerald-500'
                                                : isCurrent
                                                    ? ''
                                                    : 'bg-surface-200'
                                                }`}
                                            style={isCurrent ? { backgroundColor: step.color } : {}}
                                        >
                                            {isStepCompleted ? (
                                                <CheckCircle className="w-4 h-4 text-white" />
                                            ) : (
                                                <step.icon className={`w-4 h-4 ${isPending ? 'text-surface-400' : 'text-white'}`} />
                                            )}
                                        </div>
                                        {i < statusSteps.length - 1 && (
                                            <div className={`w-0.5 h-8 transition-all duration-500 ${isStepCompleted ? 'bg-emerald-500' : 'bg-surface-200'
                                                }`} />
                                        )}
                                    </div>

                                    <div className="pb-6">
                                        <p className={`text-sm font-medium transition-colors ${isPending ? 'text-surface-400' : 'text-surface-900'
                                            }`}>
                                            {step.label}
                                        </p>
                                        {isCurrent && (
                                            <p className="text-xs text-surface-500 mt-0.5">กำลังดำเนินการ...</p>
                                        )}
                                        {isStepCompleted && (
                                            <p className="text-xs text-emerald-500 mt-0.5">✓ เสร็จแล้ว</p>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* Action button */}
                <Link
                    href={`/shop/${shopId}`}
                    className="flex items-center justify-center gap-2 w-full bg-white text-surface-700 font-medium py-3.5 rounded-2xl shadow-card hover:shadow-card-hover transition-all text-sm"
                >
                    <Utensils className="w-4 h-4" />
                    สั่งเพิ่ม
                </Link>
            </div>
        </div>
    )
}
