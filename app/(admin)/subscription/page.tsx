'use client'

import { useState, useEffect, useRef } from 'react'
import {
    Zap, Crown, Shield, Check, ArrowRight, Upload, Loader2,
    Clock, CheckCircle, XCircle, ImagePlus, CreditCard, QrCode,
    ChevronDown, Star
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { toast } from 'sonner'
import type { Subscription, PaymentProof } from '@/lib/types'

const iconMap: Record<string, React.ElementType> = { Zap, Crown, Shield }

const defaultPlans = [
    {
        key: 'free', name: 'ฟรี', icon: 'Zap', monthlyPrice: 0, yearlyPrice: 0, highlighted: false,
        features: ['เมนูไม่จำกัด', 'QR Code 1 โต๊ะ', 'รับออเดอร์พื้นฐาน', 'รายงานรายวัน'],
        color: 'from-surface-400 to-surface-600',
    },
    {
        key: 'pro', name: 'Pro', icon: 'Crown', monthlyPrice: 299, yearlyPrice: 2499, highlighted: true,
        features: ['ทุกอย่างใน ฟรี', 'QR Code ไม่จำกัดโต๊ะ', 'ระบบจัดคิวอัจฉริยะ', 'รายงานวิเคราะห์', 'แจ้งเตือน Real-time', 'Addon ตัวเลือกเมนู'],
        color: 'from-primary-400 to-primary-600',
    },
    {
        key: 'enterprise', name: 'Enterprise', icon: 'Shield', monthlyPrice: 799, yearlyPrice: 6999, highlighted: false,
        features: ['ทุกอย่างใน Pro', 'หลายสาขา', 'API เชื่อมต่อระบบ', 'Support ตลอด 24 ชม.', 'Custom branding', 'ระบบสมาชิกลูกค้า'],
        color: 'from-violet-400 to-violet-600',
    },
]

export default function SubscriptionPage() {
    const { shop, subscription: currentSub } = useAuth()
    const [isYearly, setIsYearly] = useState(false)
    const [plans, setPlans] = useState(defaultPlans)
    const [subscription, setSubscription] = useState<Subscription | null>(currentSub)
    const [payments, setPayments] = useState<PaymentProof[]>([])
    const [loading, setLoading] = useState(true)

    // Payment modal
    const [showPayment, setShowPayment] = useState(false)
    const [selectedPlan, setSelectedPlan] = useState<typeof defaultPlans[0] | null>(null)
    const [uploading, setUploading] = useState(false)
    const [slipFile, setSlipFile] = useState<File | null>(null)
    const [slipPreview, setSlipPreview] = useState<string | null>(null)
    const fileRef = useRef<HTMLInputElement>(null)

    // Platform payment info
    const [paymentInfo, setPaymentInfo] = useState<{
        promptpay_id?: string
        qr_image_url?: string
        bank_name?: string
        bank_account?: string
        account_name?: string
    }>({})

    useEffect(() => {
        loadData()
    }, [shop?.id])

    useEffect(() => {
        setSubscription(currentSub)
    }, [currentSub])

    const loadData = async () => {
        if (!shop?.id) return

        try {
            // Load pricing plans from CMS
            const { data: pricingData } = await supabase
                .from('landing_content')
                .select('content')
                .eq('id', 'pricing')
                .maybeSingle()
            if (pricingData?.content) {
                const cms = pricingData.content as { plans?: typeof defaultPlans }
                if (cms.plans && Array.isArray(cms.plans) && cms.plans.length > 0) {
                    setPlans(cms.plans.map((p, i) => ({
                        ...defaultPlans[i] || defaultPlans[0],
                        ...p,
                        key: defaultPlans[i]?.key || p.name.toLowerCase(),
                    })))
                }
            }

            // Load platform payment info
            const { data: payData } = await supabase
                .from('landing_content')
                .select('content')
                .eq('id', 'platform_payment')
                .maybeSingle()
            if (payData?.content) {
                setPaymentInfo(payData.content as typeof paymentInfo)
            }

            // Load latest subscription
            const { data: subData } = await supabase
                .from('subscriptions')
                .select('*')
                .eq('shop_id', shop.id)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle()
            if (subData) setSubscription(subData)

            // Load payment history
            const { data: paymentData } = await supabase
                .from('payment_proofs')
                .select('*')
                .eq('shop_id', shop.id)
                .order('created_at', { ascending: false })
            if (paymentData) setPayments(paymentData)
        } catch {
            // defaults
        }
        setLoading(false)
    }

    const handleSelectPlan = (plan: typeof defaultPlans[0]) => {
        if (plan.key === 'free') return
        if (subscription?.plan === plan.key && subscription?.status === 'active') return
        setSelectedPlan(plan)
        setShowPayment(true)
        setSlipFile(null)
        setSlipPreview(null)
    }

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (!file.type.startsWith('image/')) {
            toast.error('กรุณาเลือกไฟล์รูปภาพ')
            return
        }
        setSlipFile(file)
        setSlipPreview(URL.createObjectURL(file))
    }

    const handleSubmitPayment = async () => {
        if (!slipFile || !selectedPlan || !shop) return
        setUploading(true)

        try {
            // Upload slip
            const ext = slipFile.name.split('.').pop()
            const fileName = `${shop.id}/${Date.now()}.${ext}`
            const { error: uploadErr } = await supabase.storage
                .from('payment-proofs')
                .upload(fileName, slipFile)
            if (uploadErr) throw uploadErr

            const { data: urlData } = supabase.storage
                .from('payment-proofs')
                .getPublicUrl(fileName)

            const price = isYearly ? selectedPlan.yearlyPrice : selectedPlan.monthlyPrice

            // Create subscription (pending) if not exists for this plan
            let subId = subscription?.id
            if (!subscription || subscription.plan !== selectedPlan.key) {
                const { data: newSub } = await supabase
                    .from('subscriptions')
                    .insert({
                        shop_id: shop.id,
                        plan: selectedPlan.key,
                        status: 'pending',
                        billing_cycle: isYearly ? 'yearly' : 'monthly',
                    })
                    .select()
                    .single()
                if (newSub) {
                    subId = newSub.id
                    setSubscription(newSub)
                }
            }

            // Create payment proof
            await supabase.from('payment_proofs').insert({
                shop_id: shop.id,
                subscription_id: subId,
                plan: selectedPlan.key,
                billing_cycle: isYearly ? 'yearly' : 'monthly',
                amount: price,
                proof_url: urlData.publicUrl,
                status: 'pending',
            })

            toast.success('ส่งหลักฐานการชำระเงินเรียบร้อย! รอการตรวจสอบจากแอดมิน')
            setShowPayment(false)
            loadData()
        } catch (err) {
            toast.error('เกิดข้อผิดพลาด กรุณาลองใหม่')
        }
        setUploading(false)
    }

    const currentPlan = subscription?.plan || 'free'
    const isActive = subscription?.status === 'active'

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    return (
        <div className="space-y-6 animate-fade-in pb-8">
            {/* Header */}
            <div>
                <h2 className="text-2xl font-bold text-surface-900">แพ็กเกจของคุณ</h2>
                <p className="text-surface-500 text-sm mt-1">จัดการแพ็กเกจและดูประวัติการชำระเงิน</p>
            </div>

            {/* Current Plan Banner */}
            <div className={`rounded-2xl p-5 text-white bg-gradient-to-br ${currentPlan === 'enterprise' ? 'from-violet-500 to-violet-700' :
                currentPlan === 'pro' ? 'from-primary-500 to-primary-700' :
                    'from-surface-500 to-surface-700'
                }`}>
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-sm opacity-80">แพ็กเกจปัจจุบัน</p>
                        <h3 className="text-2xl font-bold mt-1">
                            {currentPlan === 'enterprise' ? 'Enterprise' : currentPlan === 'pro' ? 'Pro' : 'ฟรี'}
                        </h3>
                        {subscription?.expires_at && (
                            <p className="text-sm opacity-80 mt-1">
                                หมดอายุ: {new Date(subscription.expires_at).toLocaleDateString('th-TH')}
                            </p>
                        )}
                    </div>
                    <div className={`px-3 py-1.5 rounded-full text-xs font-semibold ${subscription?.status === 'active' ? 'bg-white/20 text-white' :
                        subscription?.status === 'pending' ? 'bg-amber-500/80 text-white' :
                            'bg-white/20 text-white'
                        }`}>
                        {subscription?.status === 'active' ? '✅ ใช้งานอยู่' :
                            subscription?.status === 'pending' ? '⏳ รออนุมัติ' :
                                subscription?.status === 'expired' ? '⏰ หมดอายุ' : '✅ ใช้งานอยู่'}
                    </div>
                </div>
            </div>

            {/* Billing Toggle */}
            <div className="flex justify-center">
                <div className="inline-flex items-center gap-3 bg-white rounded-full p-1.5 shadow-card">
                    <button
                        onClick={() => setIsYearly(false)}
                        className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${!isYearly ? 'bg-primary-500 text-white shadow-lg' : 'text-surface-500'}`}
                    >
                        รายเดือน
                    </button>
                    <button
                        onClick={() => setIsYearly(true)}
                        className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all flex items-center gap-1.5 ${isYearly ? 'bg-primary-500 text-white shadow-lg' : 'text-surface-500'}`}
                    >
                        รายปี
                        <span className={`text-xs px-2 py-0.5 rounded-full ${isYearly ? 'bg-white/20' : 'bg-emerald-100 text-emerald-600'}`}>
                            ประหยัด 30%
                        </span>
                    </button>
                </div>
            </div>

            {/* Plans Grid */}
            <div className="grid sm:grid-cols-3 gap-4">
                {plans.map((plan, i) => {
                    const Icon = iconMap[plan.icon] || Zap
                    const price = isYearly ? plan.yearlyPrice : plan.monthlyPrice
                    const isCurrent = currentPlan === plan.key && isActive
                    return (
                        <div
                            key={i}
                            className={`relative rounded-2xl p-5 transition-all ${plan.highlighted
                                ? 'bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-float ring-2 ring-primary-500/20'
                                : 'bg-white shadow-card'
                                } ${isCurrent ? 'ring-2 ring-emerald-500/50' : ''}`}
                        >
                            {isCurrent && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                                    <span className="bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full">
                                        ใช้งานอยู่
                                    </span>
                                </div>
                            )}
                            {plan.highlighted && !isCurrent && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                                    <span className="bg-amber-400 text-amber-900 text-xs font-bold px-3 py-1 rounded-full">
                                        ⭐ แนะนำ
                                    </span>
                                </div>
                            )}

                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${plan.highlighted ? 'bg-white/20' : 'bg-primary-50'
                                }`}>
                                <Icon className={`w-5 h-5 ${plan.highlighted ? 'text-white' : 'text-primary-500'}`} />
                            </div>

                            <h3 className={`text-lg font-bold mb-1 ${plan.highlighted ? '' : 'text-surface-900'}`}>{plan.name}</h3>
                            <div className="mb-4">
                                <span className={`text-3xl font-bold ${plan.highlighted ? '' : 'text-surface-900'}`}>
                                    {price === 0 ? 'ฟรี' : `฿${price.toLocaleString()}`}
                                </span>
                                {price > 0 && (
                                    <span className={`text-sm ${plan.highlighted ? 'text-primary-100' : 'text-surface-400'}`}>
                                        /{isYearly ? 'ปี' : 'เดือน'}
                                    </span>
                                )}
                            </div>

                            <ul className="space-y-2 mb-6">
                                {plan.features.map((f, fi) => (
                                    <li key={fi} className="flex items-start gap-2">
                                        <Check className={`w-4 h-4 mt-0.5 shrink-0 ${plan.highlighted ? 'text-primary-100' : 'text-emerald-500'}`} />
                                        <span className={`text-sm ${plan.highlighted ? 'text-primary-50' : 'text-surface-600'}`}>{f}</span>
                                    </li>
                                ))}
                            </ul>

                            <button
                                onClick={() => handleSelectPlan(plan)}
                                disabled={isCurrent || plan.key === 'free'}
                                className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${isCurrent ? 'bg-emerald-100 text-emerald-600 cursor-default' :
                                    plan.key === 'free' ? 'bg-surface-100 text-surface-400 cursor-default' :
                                        plan.highlighted ? 'bg-white text-primary-600 hover:bg-primary-50 shadow-lg' :
                                            'bg-primary-50 text-primary-600 hover:bg-primary-100'
                                    }`}
                            >
                                {isCurrent ? '✅ ใช้งานอยู่' : plan.key === 'free' ? 'แพ็กเกจเริ่มต้น' : 'สมัครแพ็กเกจนี้'}
                            </button>
                        </div>
                    )
                })}
            </div>

            {/* Payment History */}
            {payments.length > 0 && (
                <div className="space-y-3">
                    <h3 className="text-lg font-bold text-surface-900">ประวัติการชำระเงิน</h3>
                    {payments.map((p) => (
                        <div key={p.id} className="bg-white rounded-2xl p-4 shadow-card flex items-center gap-4">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${p.status === 'approved' ? 'bg-emerald-100' :
                                p.status === 'rejected' ? 'bg-red-100' : 'bg-amber-100'
                                }`}>
                                {p.status === 'approved' ? <CheckCircle className="w-5 h-5 text-emerald-500" /> :
                                    p.status === 'rejected' ? <XCircle className="w-5 h-5 text-red-500" /> :
                                        <Clock className="w-5 h-5 text-amber-500" />}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-surface-900">
                                    แพ็กเกจ {p.plan === 'pro' ? 'Pro' : p.plan === 'enterprise' ? 'Enterprise' : p.plan} — ฿{p.amount.toLocaleString()}
                                </p>
                                <p className="text-xs text-surface-400">
                                    {new Date(p.created_at).toLocaleDateString('th-TH')} • {p.billing_cycle === 'yearly' ? 'รายปี' : 'รายเดือน'}
                                </p>
                                {p.admin_note && <p className="text-xs text-surface-500 mt-1">หมายเหตุ: {p.admin_note}</p>}
                            </div>
                            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${p.status === 'approved' ? 'bg-emerald-100 text-emerald-600' :
                                p.status === 'rejected' ? 'bg-red-100 text-red-600' :
                                    'bg-amber-100 text-amber-600'
                                }`}>
                                {p.status === 'approved' ? 'อนุมัติ' : p.status === 'rejected' ? 'ปฏิเสธ' : 'รออนุมัติ'}
                            </span>
                        </div>
                    ))}
                </div>
            )}

            {/* Payment Modal */}
            {showPayment && selectedPlan && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setShowPayment(false)}>
                    <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="p-6 space-y-5">
                            {/* Header */}
                            <div className="text-center">
                                <h3 className="text-xl font-bold text-surface-900">ชำระเงิน</h3>
                                <p className="text-surface-500 text-sm mt-1">
                                    แพ็กเกจ {selectedPlan.name} — ฿{(isYearly ? selectedPlan.yearlyPrice : selectedPlan.monthlyPrice).toLocaleString()}/{isYearly ? 'ปี' : 'เดือน'}
                                </p>
                            </div>

                            {/* Payment Options */}
                            <div className="space-y-4">
                                {/* PromptPay QR */}
                                {(paymentInfo.promptpay_id || paymentInfo.qr_image_url) && (
                                    <div className="bg-surface-50 rounded-2xl p-4 text-center space-y-3">
                                        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-surface-700">
                                            <QrCode className="w-4 h-4 text-blue-500" />
                                            PromptPay QR Code
                                        </div>
                                        {paymentInfo.qr_image_url && (
                                            <img src={paymentInfo.qr_image_url} alt="QR Code" className="w-48 h-48 mx-auto rounded-xl object-contain bg-white p-2 border border-surface-200" />
                                        )}
                                        {paymentInfo.promptpay_id && (
                                            <p className="text-sm text-surface-600">
                                                หมายเลข PromptPay: <span className="font-mono font-bold">{paymentInfo.promptpay_id}</span>
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Bank Transfer */}
                                {(paymentInfo.bank_name || paymentInfo.bank_account) && (
                                    <div className="bg-surface-50 rounded-2xl p-4 space-y-2">
                                        <div className="flex items-center gap-2 text-sm font-semibold text-surface-700">
                                            <CreditCard className="w-4 h-4 text-emerald-500" />
                                            โอนผ่านบัญชีธนาคาร
                                        </div>
                                        <div className="text-sm text-surface-600 space-y-1 pl-6">
                                            {paymentInfo.bank_name && <p>ธนาคาร: <span className="font-semibold">{paymentInfo.bank_name}</span></p>}
                                            {paymentInfo.bank_account && <p>เลขบัญชี: <span className="font-mono font-bold">{paymentInfo.bank_account}</span></p>}
                                            {paymentInfo.account_name && <p>ชื่อบัญชี: <span className="font-semibold">{paymentInfo.account_name}</span></p>}
                                        </div>
                                    </div>
                                )}

                                {!paymentInfo.promptpay_id && !paymentInfo.qr_image_url && !paymentInfo.bank_name && (
                                    <div className="bg-amber-50 rounded-2xl p-4 text-center text-sm text-amber-700">
                                        ⚠️ ยังไม่มีข้อมูลชำระเงิน กรุณาติดต่อแอดมิน
                                    </div>
                                )}

                                {/* Upload Slip */}
                                <div className="space-y-3">
                                    <p className="text-sm font-semibold text-surface-700">อัปโหลดหลักฐานการจ่ายเงิน (สลิป)</p>

                                    <input type="file" ref={fileRef} accept="image/*" onChange={handleFileSelect} className="hidden" />

                                    {slipPreview ? (
                                        <div className="relative">
                                            <img src={slipPreview} alt="slip" className="w-full max-h-60 object-contain rounded-xl border border-surface-200 bg-surface-50" />
                                            <button
                                                onClick={() => { setSlipFile(null); setSlipPreview(null) }}
                                                className="absolute top-2 right-2 bg-red-500 text-white text-xs px-3 py-1 rounded-full"
                                            >
                                                ✕ ลบ
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => fileRef.current?.click()}
                                            className="w-full py-8 border-2 border-dashed border-surface-300 rounded-2xl flex flex-col items-center gap-2 text-surface-400 hover:border-primary-400 hover:text-primary-500 transition-colors"
                                        >
                                            <ImagePlus className="w-8 h-8" />
                                            <span className="text-sm font-medium">กดเพื่อเลือกรูปสลิป</span>
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowPayment(false)}
                                    className="flex-1 py-3 rounded-xl text-sm font-medium bg-surface-100 text-surface-600 hover:bg-surface-200 transition-colors"
                                >
                                    ยกเลิก
                                </button>
                                <button
                                    onClick={handleSubmitPayment}
                                    disabled={!slipFile || uploading}
                                    className="flex-1 py-3 rounded-xl text-sm font-semibold bg-primary-500 text-white hover:bg-primary-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                                    {uploading ? 'กำลังส่ง...' : 'ส่งหลักฐาน'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
