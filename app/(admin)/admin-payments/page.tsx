'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
    CreditCard, Loader2, CheckCircle, XCircle, Clock, Eye,
    ChevronDown, Store, ArrowRight, X, ImageIcon
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { toast } from 'sonner'
import type { PaymentProof } from '@/lib/types'

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected'

interface PaymentWithShop extends PaymentProof {
    shops?: { name: string; id: string } | null
}

export default function AdminPaymentsPage() {
    const { isAdmin, loading: authLoading } = useAuth()
    const router = useRouter()
    const [payments, setPayments] = useState<PaymentWithShop[]>([])
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState<FilterStatus>('pending')
    const [processingId, setProcessingId] = useState<string | null>(null)
    const [viewImage, setViewImage] = useState<string | null>(null)
    const [rejectNote, setRejectNote] = useState('')
    const [showRejectModal, setShowRejectModal] = useState<string | null>(null)

    useEffect(() => {
        if (!authLoading && !isAdmin) {
            router.push('/dashboard')
        }
    }, [authLoading, isAdmin, router])

    useEffect(() => {
        if (isAdmin) loadPayments()
    }, [isAdmin, filter])

    const loadPayments = async () => {
        setLoading(true)
        let query = supabase
            .from('payment_proofs')
            .select('*, shops(name, id)')
            .order('created_at', { ascending: false })

        if (filter !== 'all') {
            query = query.eq('status', filter)
        }

        const { data } = await query
        setPayments((data as PaymentWithShop[]) || [])
        setLoading(false)
    }

    const handleApprove = async (payment: PaymentWithShop) => {
        setProcessingId(payment.id)
        try {
            // Update payment proof
            const { error: proofError } = await supabase.from('payment_proofs').update({
                status: 'approved',
                reviewed_at: new Date().toISOString(),
            }).eq('id', payment.id)
            if (proofError) throw proofError

            // Update/create subscription — set active + expiry
            const cycle = payment.billing_cycle
            const now = new Date()
            const expiresAt = new Date(now)
            if (cycle === 'yearly') {
                expiresAt.setFullYear(expiresAt.getFullYear() + 1)
            } else {
                expiresAt.setMonth(expiresAt.getMonth() + 1)
            }

            if (payment.subscription_id) {
                const { error: subError } = await supabase.from('subscriptions').update({
                    status: 'active',
                    plan: payment.plan,
                    started_at: now.toISOString(),
                    expires_at: expiresAt.toISOString(),
                    billing_cycle: cycle,
                }).eq('id', payment.subscription_id)
                if (subError) throw subError
            } else {
                const { error: subError } = await supabase.from('subscriptions').insert({
                    shop_id: payment.shop_id,
                    plan: payment.plan,
                    status: 'active',
                    started_at: now.toISOString(),
                    expires_at: expiresAt.toISOString(),
                    billing_cycle: cycle,
                })
                if (subError) throw subError
            }

            toast.success('อนุมัติการชำระเงินเรียบร้อย ✅')
            loadPayments()
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : (err as { message?: string })?.message
            toast.error(msg ? `เกิดข้อผิดพลาด: ${msg}` : 'เกิดข้อผิดพลาด')
        }
        setProcessingId(null)
    }

    const handleReject = async (paymentId: string) => {
        setProcessingId(paymentId)
        try {
            const { error: proofError } = await supabase.from('payment_proofs').update({
                status: 'rejected',
                admin_note: rejectNote || undefined,
                reviewed_at: new Date().toISOString(),
            }).eq('id', paymentId)
            if (proofError) throw proofError

            // Also revert subscription to pending/free if needed
            const payment = payments.find(p => p.id === paymentId)
            if (payment?.subscription_id) {
                const { error: subError } = await supabase.from('subscriptions').update({
                    status: 'cancelled',
                }).eq('id', payment.subscription_id)
                if (subError) throw subError
            }

            toast.success('ปฏิเสธการชำระเงินเรียบร้อย')
            setShowRejectModal(null)
            setRejectNote('')
            loadPayments()
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : (err as { message?: string })?.message
            toast.error(msg ? `เกิดข้อผิดพลาด: ${msg}` : 'เกิดข้อผิดพลาด')
        }
        setProcessingId(null)
    }

    if (authLoading || (!isAdmin && !authLoading)) return null

    const statusLabel = (s: string) =>
        s === 'approved' ? 'อนุมัติ' : s === 'rejected' ? 'ปฏิเสธ' : 'รออนุมัติ'

    const statusColor = (s: string) =>
        s === 'approved' ? 'bg-emerald-100 text-emerald-600' :
            s === 'rejected' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'

    const statusIcon = (s: string) =>
        s === 'approved' ? <CheckCircle className="w-5 h-5 text-emerald-500" /> :
            s === 'rejected' ? <XCircle className="w-5 h-5 text-red-500" /> :
                <Clock className="w-5 h-5 text-amber-500" />

    const pendingCount = payments.filter(p => p.status === 'pending').length

    return (
        <div className="space-y-5 animate-fade-in pb-8">
            {/* Header */}
            <div>
                <h2 className="text-2xl font-bold text-surface-900">จัดการการชำระเงิน</h2>
                <p className="text-surface-500 text-sm mt-1">ตรวจสอบและอนุมัติหลักฐานการชำระเงินของร้านค้า</p>
            </div>

            {/* Filter tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1">
                {([
                    { key: 'pending' as FilterStatus, label: 'รออนุมัติ', icon: Clock },
                    { key: 'approved' as FilterStatus, label: 'อนุมัติแล้ว', icon: CheckCircle },
                    { key: 'rejected' as FilterStatus, label: 'ปฏิเสธ', icon: XCircle },
                    { key: 'all' as FilterStatus, label: 'ทั้งหมด', icon: CreditCard },
                ]).map(f => (
                    <button
                        key={f.key}
                        onClick={() => setFilter(f.key)}
                        className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex-shrink-0 ${filter === f.key ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25' :
                                'bg-white text-surface-500 hover:text-surface-700 shadow-card'
                            }`}
                    >
                        <f.icon className="w-4 h-4" />
                        {f.label}
                        {f.key === 'pending' && pendingCount > 0 && (
                            <span className="bg-white/20 text-xs px-1.5 py-0.5 rounded-full">{pendingCount}</span>
                        )}
                    </button>
                ))}
            </div>

            {/* Content */}
            {loading ? (
                <div className="flex items-center justify-center py-16">
                    <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
                </div>
            ) : payments.length === 0 ? (
                <div className="text-center py-16">
                    <CreditCard className="w-12 h-12 text-surface-300 mx-auto mb-3" />
                    <p className="text-surface-500">ไม่มีรายการ{filter !== 'all' ? statusLabel(filter) : ''}</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {payments.map((payment) => (
                        <div key={payment.id} className="bg-white rounded-2xl shadow-card overflow-hidden">
                            <div className="p-4 sm:p-5">
                                <div className="flex items-start gap-4">
                                    {/* Status icon */}
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${payment.status === 'approved' ? 'bg-emerald-100' :
                                            payment.status === 'rejected' ? 'bg-red-100' : 'bg-amber-100'
                                        }`}>
                                        {statusIcon(payment.status)}
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <p className="text-sm font-bold text-surface-900">
                                                {(payment.shops as unknown as { name: string })?.name || 'ร้านค้า'}
                                            </p>
                                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusColor(payment.status)}`}>
                                                {statusLabel(payment.status)}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-3 mt-1 text-xs text-surface-400 flex-wrap">
                                            <span>แพ็กเกจ: <span className="font-semibold text-surface-600">{payment.plan === 'pro' ? 'Pro' : payment.plan === 'enterprise' ? 'Enterprise' : payment.plan}</span></span>
                                            <span>•</span>
                                            <span>฿{payment.amount.toLocaleString()}</span>
                                            <span>•</span>
                                            <span>{payment.billing_cycle === 'yearly' ? 'รายปี' : 'รายเดือน'}</span>
                                            <span>•</span>
                                            <span>{new Date(payment.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                        </div>

                                        {payment.admin_note && (
                                            <p className="text-xs text-surface-500 mt-2 bg-surface-50 rounded-lg p-2">
                                                💬 {payment.admin_note}
                                            </p>
                                        )}
                                    </div>

                                    {/* Slip thumbnail */}
                                    <button
                                        onClick={() => setViewImage(payment.proof_url)}
                                        className="shrink-0 w-14 h-14 rounded-xl overflow-hidden bg-surface-100 border border-surface-200 hover:ring-2 hover:ring-primary-300 transition-all relative group"
                                    >
                                        <img src={payment.proof_url} alt="slip" className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <Eye className="w-4 h-4 text-white" />
                                        </div>
                                    </button>
                                </div>

                                {/* Actions for pending */}
                                {payment.status === 'pending' && (
                                    <div className="flex items-center gap-2 mt-4 pt-4 border-t border-surface-100">
                                        <button
                                            onClick={() => handleApprove(payment)}
                                            disabled={processingId === payment.id}
                                            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 text-white hover:bg-emerald-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                                        >
                                            {processingId === payment.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                                            อนุมัติ
                                        </button>
                                        <button
                                            onClick={() => { setShowRejectModal(payment.id); setRejectNote('') }}
                                            disabled={processingId === payment.id}
                                            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-red-50 text-red-500 hover:bg-red-100 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                                        >
                                            <XCircle className="w-4 h-4" />
                                            ปฏิเสธ
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Full Image Viewer */}
            {viewImage && (
                <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4" onClick={() => setViewImage(null)}>
                    <button onClick={() => setViewImage(null)} className="absolute top-4 right-4 text-white bg-white/20 rounded-full p-2 hover:bg-white/30">
                        <X className="w-6 h-6" />
                    </button>
                    <img src={viewImage} alt="Payment proof" className="max-w-full max-h-[85vh] object-contain rounded-2xl" />
                </div>
            )}

            {/* Reject Modal */}
            {showRejectModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowRejectModal(null)}>
                    <div className="bg-white rounded-2xl w-full max-w-sm p-6 space-y-4" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-bold text-surface-900">ปฏิเสธการชำระเงิน</h3>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">หมายเหตุ (ไม่บังคับ)</label>
                            <textarea
                                value={rejectNote}
                                onChange={e => setRejectNote(e.target.value)}
                                placeholder="เช่น สลิปไม่ตรง จำนวนเงินไม่ถูก..."
                                rows={3}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm resize-none"
                            />
                        </div>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowRejectModal(null)}
                                className="flex-1 py-3 rounded-xl text-sm font-medium bg-surface-100 text-surface-600"
                            >
                                ยกเลิก
                            </button>
                            <button
                                onClick={() => handleReject(showRejectModal)}
                                disabled={processingId === showRejectModal}
                                className="flex-1 py-3 rounded-xl text-sm font-semibold bg-red-500 text-white hover:bg-red-600 flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {processingId === showRejectModal ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                                ยืนยันปฏิเสธ
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
