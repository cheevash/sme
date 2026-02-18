'use client'

import { useState, use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Minus, Plus, Trash2, MessageSquare, ChevronRight, Loader2, Tag, Check } from 'lucide-react'
import { useCartStore } from '@/lib/cart-store'
import { supabase } from '@/lib/supabase'
import { formatPrice } from '@/lib/utils'
import { toast } from 'sonner'

interface PageProps {
    params: Promise<{ shopId: string }>
}

export default function CartPage({ params }: PageProps) {
    const { shopId } = use(params)
    const router = useRouter()
    const { items, updateQuantity, updateNote, removeItem, clearCart, getTotal, getItemCount } = useCartStore()

    const [customerName, setCustomerName] = useState('')
    const [customerNote, setCustomerNote] = useState('')
    const [tableNumber, setTableNumber] = useState('')
    const [loading, setLoading] = useState(false)
    const [promoCode, setPromoCode] = useState('')
    const [promoApplied, setPromoApplied] = useState<{ code: string; discount: number } | null>(null)
    const [promoLoading, setPromoLoading] = useState(false)

    const applyPromo = async () => {
        if (!promoCode.trim()) return
        setPromoLoading(true)

        const { data, error } = await supabase
            .from('promotions')
            .select('*')
            .eq('shop_id', shopId)
            .eq('code', promoCode.trim().toUpperCase())
            .eq('is_active', true)
            .maybeSingle()

        if (error || !data) {
            toast.error('ไม่พบรหัสส่วนลดนี้')
            setPromoLoading(false)
            return
        }

        const now = new Date()
        if (data.expires_at && new Date(data.expires_at) < now) {
            toast.error('รหัสส่วนลดหมดอายุแล้ว')
            setPromoLoading(false)
            return
        }
        if (data.usage_limit && data.used_count >= data.usage_limit) {
            toast.error('รหัสส่วนลดถูกใช้ครบจำนวนแล้ว')
            setPromoLoading(false)
            return
        }

        const total = getTotal()
        if (data.min_order && total < Number(data.min_order)) {
            toast.error(`ยอดขั้นต่ำ ${data.min_order} บาท`)
            setPromoLoading(false)
            return
        }

        let discount = data.type === 'percent' ? total * (Number(data.value) / 100) : Number(data.value)
        if (data.max_discount) discount = Math.min(discount, Number(data.max_discount))
        discount = Math.min(discount, total)

        setPromoApplied({ code: data.code, discount: Math.round(discount) })
        toast.success(`ใช้รหัส ${data.code} ลด ${Math.round(discount)} บาท!`)
        setPromoLoading(false)
    }

    const handlePlaceOrder = async () => {
        if (items.length === 0) {
            toast.error('ตะกร้าว่าง กรุณาเลือกเมนู')
            return
        }

        setLoading(true)

        try {
            // Get next queue number
            const { data: lastOrder } = await supabase
                .from('orders')
                .select('queue_number')
                .eq('shop_id', shopId)
                .order('queue_number', { ascending: false })
                .limit(1)
                .limit(1)
                .maybeSingle()

            const queueNumber = lastOrder ? lastOrder.queue_number + 1 : 1

            // Create order
            const finalTotal = promoApplied ? getTotal() - promoApplied.discount : getTotal()
            const { data: orderData, error: orderError } = await supabase
                .from('orders')
                .insert({
                    shop_id: shopId,
                    queue_number: queueNumber,
                    table_number: tableNumber.trim() || null,
                    customer_name: customerName.trim() || null,
                    customer_note: customerNote.trim() || null,
                    status: 'pending',
                    total: finalTotal,
                    discount_amount: promoApplied?.discount || 0,
                    promo_code: promoApplied?.code || null,
                })
                .select()
                .single()

            if (orderError || !orderData) {
                toast.error('สั่งอาหารไม่สำเร็จ: ' + (orderError?.message || 'ลองใหม่'))
                setLoading(false)
                return
            }

            // Create order items
            const orderItems = items.map((item) => {
                const addonText = item.selectedAddons?.map(a => `${a.group_name}: ${a.item_name}`).join(', ') || ''
                const noteText = [item.note, addonText].filter(Boolean).join(' | ')
                const addonExtra = item.selectedAddons?.reduce((sum, a) => sum + a.extra_price, 0) || 0
                return {
                    order_id: orderData.id,
                    menu_item_id: item.menuItem.id,
                    quantity: item.quantity,
                    price: Number(item.menuItem.price) + addonExtra,
                    note: noteText || null,
                }
            })

            const { error: itemsError } = await supabase
                .from('order_items')
                .insert(orderItems)

            if (itemsError) {
                toast.error('บันทึกรายการไม่สำเร็จ: ' + itemsError.message)
                setLoading(false)
                return
            }

            // Increment promo usage
            if (promoApplied) {
                await supabase.rpc('increment_promo_usage', { promo_code: promoApplied.code, promo_shop_id: shopId }).catch(() => {})
            }

            clearCart()
            toast.success('สั่งอาหารสำเร็จ! 🎉')
            router.push(`/shop/${shopId}/order/${orderData.id}?queue=${queueNumber}`)
        } catch {
            toast.error('เกิดข้อผิดพลาด กรุณาลองใหม่')
        } finally {
            setLoading(false)
        }
    }

    if (items.length === 0) {
        return (
            <div className="min-h-screen bg-surface-50 px-4 py-8">
                <div className="max-w-lg mx-auto text-center">
                    <Link href={`/shop/${shopId}`} className="inline-flex items-center gap-1 text-primary-600 font-medium mb-8">
                        <ArrowLeft className="w-4 h-4" />
                        กลับหน้าเมนู
                    </Link>
                    <div className="py-16">
                        <p className="text-4xl mb-4">🛒</p>
                        <h2 className="text-xl font-bold text-surface-900 mb-2">ตะกร้าว่าง</h2>
                        <p className="text-surface-500 text-sm">ยังไม่มีรายการ กลับไปเลือกเมนูกันเถอะ!</p>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-surface-50 pb-32">
            {/* Header */}
            <div className="sticky top-0 z-40 glass border-b border-surface-200/50">
                <div className="max-w-lg mx-auto px-4 h-14 flex items-center">
                    <Link href={`/shop/${shopId}`} className="p-2 -ml-2 text-surface-600 hover:text-surface-900 transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <h1 className="ml-2 font-semibold text-surface-900">ตะกร้าของฉัน ({getItemCount()})</h1>
                </div>
            </div>

            <div className="max-w-lg mx-auto px-4 pt-6 space-y-4">
                {/* Cart items */}
                {items.map((item) => (
                    <div key={item.menuItem.id} className="bg-white rounded-2xl p-4 shadow-card">
                        <div className="flex items-start gap-3">
                            <div className="w-14 h-14 bg-gradient-to-br from-primary-100 to-primary-200 rounded-xl flex items-center justify-center flex-shrink-0 text-xl">
                                🍽️
                            </div>

                            <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h3 className="font-semibold text-surface-900 text-sm">{item.menuItem.name}</h3>
                                        {item.selectedAddons && item.selectedAddons.length > 0 && (
                                            <p className="text-xs text-surface-400 mt-0.5">
                                                {item.selectedAddons.map(a => a.item_name).join(', ')}
                                            </p>
                                        )}
                                        <p className="text-primary-600 font-bold text-sm mt-0.5">
                                            {formatPrice((Number(item.menuItem.price) + (item.selectedAddons?.reduce((s, a) => s + a.extra_price, 0) || 0)) * item.quantity)}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => removeItem(item.menuItem.id)}
                                        className="p-1.5 text-surface-400 hover:text-danger transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                <div className="flex items-center justify-between mt-3">
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => updateQuantity(item.menuItem.id, Math.max(1, item.quantity - 1))}
                                            className="w-7 h-7 bg-surface-100 rounded-full flex items-center justify-center text-surface-600 hover:bg-surface-200 transition-colors"
                                        >
                                            <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="text-sm font-bold w-5 text-center">{item.quantity}</span>
                                        <button
                                            onClick={() => updateQuantity(item.menuItem.id, item.quantity + 1)}
                                            className="w-7 h-7 bg-primary-500 rounded-full flex items-center justify-center text-white hover:bg-primary-600 transition-colors"
                                        >
                                            <Plus className="w-3 h-3" />
                                        </button>
                                    </div>

                                    <div className="flex-1 ml-3">
                                        <input
                                            type="text"
                                            value={item.note || ''}
                                            onChange={(e) => updateNote(item.menuItem.id, e.target.value)}
                                            placeholder="หมายเหตุ..."
                                            className="w-full text-xs px-3 py-1.5 bg-surface-50 border border-surface-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}

                {/* Promo code */}
                <div className="bg-white rounded-2xl p-4 shadow-card">
                    <h3 className="font-semibold text-surface-900 text-sm flex items-center gap-2 mb-3">
                        <Tag className="w-4 h-4 text-primary-500" />
                        รหัสส่วนลด
                    </h3>
                    {promoApplied ? (
                        <div className="flex items-center justify-between bg-emerald-50 px-4 py-2.5 rounded-xl">
                            <div className="flex items-center gap-2">
                                <Check className="w-4 h-4 text-emerald-600" />
                                <span className="text-sm font-medium text-emerald-700">{promoApplied.code}</span>
                                <span className="text-xs text-emerald-600">-{formatPrice(promoApplied.discount)}</span>
                            </div>
                            <button onClick={() => setPromoApplied(null)} className="text-xs text-surface-400 hover:text-danger">ยกเลิก</button>
                        </div>
                    ) : (
                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={promoCode}
                                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                                placeholder="กรอกรหัสส่วนลด"
                                className="flex-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                            />
                            <button
                                onClick={applyPromo}
                                disabled={promoLoading || !promoCode.trim()}
                                className="px-4 py-2.5 bg-primary-500 text-white text-sm font-medium rounded-xl hover:bg-primary-600 transition-colors disabled:opacity-40"
                            >
                                {promoLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'ใช้'}
                            </button>
                        </div>
                    )}
                </div>

                {/* Customer info */}
                <div className="bg-white rounded-2xl p-4 shadow-card space-y-3">
                    <h3 className="font-semibold text-surface-900 text-sm flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-primary-500" />
                        ข้อมูลเพิ่มเติม
                    </h3>
                    <input
                        type="text"
                        value={tableNumber}
                        onChange={(e) => setTableNumber(e.target.value)}
                        placeholder="หมายเลขโต๊ะ (ไม่จำเป็น)"
                        className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
                    />
                    <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="ชื่อผู้สั่ง (ไม่จำเป็น)"
                        className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
                    />
                    <textarea
                        value={customerNote}
                        onChange={(e) => setCustomerNote(e.target.value)}
                        placeholder="หมายเหตุถึงร้าน (ไม่จำเป็น)"
                        rows={2}
                        className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all resize-none"
                    />
                </div>
            </div>

            {/* Bottom order bar */}
            <div className="fixed bottom-0 left-0 right-0 z-50 glass border-t border-surface-200/50 p-4">
                <div className="max-w-lg mx-auto">
                    <div className="space-y-1 mb-3 text-sm">
                        <div className="flex items-center justify-between">
                            <span className="text-surface-600">รวม ({getItemCount()} รายการ)</span>
                            <span className={promoApplied ? 'line-through text-surface-400' : 'text-xl font-bold text-primary-600'}>{formatPrice(getTotal())}</span>
                        </div>
                        {promoApplied && (
                            <>
                                <div className="flex items-center justify-between text-emerald-600">
                                    <span>ส่วนลด ({promoApplied.code})</span>
                                    <span>-{formatPrice(promoApplied.discount)}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-surface-600 font-medium">รวมสุทธิ</span>
                                    <span className="text-xl font-bold text-primary-600">{formatPrice(getTotal() - promoApplied.discount)}</span>
                                </div>
                            </>
                        )}
                    </div>
                    <button
                        onClick={handlePlaceOrder}
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-2xl hover:from-primary-600 hover:to-primary-700 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-primary-500/25 disabled:opacity-60"
                    >
                        {loading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <>
                                สั่งอาหาร
                                <ChevronRight className="w-4 h-4" />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    )
}
