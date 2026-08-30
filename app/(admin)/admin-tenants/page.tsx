'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
    Building2, Loader2, Store, ShoppingBag, Clock, DollarSign, Ban, CheckCircle2,
    Crown, Save, Zap, Shield
} from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { toast } from 'sonner'
import { formatPrice } from '@/lib/utils'

interface Tenant {
    id: string
    name: string
    owner_email: string | null
    is_open: boolean
    is_suspended: boolean
    created_at: string
    plan: string
    subscription_status: string | null
    expires_at: string | null
    order_count: number
}

interface Stats {
    total_shops: number
    suspended_shops: number
    open_shops: number
    total_orders: number
    pending_payments: number
    approved_revenue: number
    plan_counts: Record<string, number>
}

interface PlanLimit {
    max_menu_items: number
    allow_addons: boolean
    allow_promotions: boolean
    max_tables: number
}

const planLabels: Record<string, string> = { free: 'ฟรี', pro: 'Pro', enterprise: 'Enterprise' }
const planIcons: Record<string, React.ElementType> = { free: Zap, pro: Crown, enterprise: Shield }

export default function AdminTenantsPage() {
    const { isAdmin, loading: authLoading } = useAuth()
    const router = useRouter()
    const [tenants, setTenants] = useState<Tenant[]>([])
    const [stats, setStats] = useState<Stats | null>(null)
    const [loading, setLoading] = useState(true)
    const [processingId, setProcessingId] = useState<string | null>(null)

    // Plan limits editor
    const [limits, setLimits] = useState<Record<string, PlanLimit>>({
        free: { max_menu_items: 20, allow_addons: false, allow_promotions: false, max_tables: 1 },
        pro: { max_menu_items: -1, allow_addons: true, allow_promotions: true, max_tables: -1 },
        enterprise: { max_menu_items: -1, allow_addons: true, allow_promotions: true, max_tables: -1 },
    })
    const [savingLimits, setSavingLimits] = useState(false)

    useEffect(() => {
        if (!authLoading && !isAdmin) {
            router.push('/dashboard')
        }
    }, [authLoading, isAdmin, router])

    useEffect(() => {
        if (isAdmin) loadAll()
    }, [isAdmin])

    const loadAll = async () => {
        setLoading(true)
        try {
            const [tenantsData, statsData, contentData] = await Promise.all([
                api.get('/api/admin-tenants') as Promise<Tenant[]>,
                api.get('/api/admin-tenants/stats') as Promise<Stats>,
                api.get('/api/public/landing-content') as Promise<{ id: string; content: string }[]>,
            ])
            setTenants(tenantsData)
            setStats(statsData)

            const limitsRow = contentData.find((c) => c.id === 'plan_limits')
            if (limitsRow) {
                try {
                    const parsed = JSON.parse(limitsRow.content) as Record<string, PlanLimit>
                    setLimits((prev) => ({ ...prev, ...parsed }))
                } catch { /* keep defaults */ }
            }
        } catch (e) {
            console.error('Load admin-tenants error:', e)
            toast.error('โหลดข้อมูลไม่สำเร็จ')
        }
        setLoading(false)
    }

    const toggleSuspend = async (tenant: Tenant) => {
        setProcessingId(tenant.id)
        try {
            await api.put(`/api/admin-tenants/${tenant.id}/suspend`, { is_suspended: !tenant.is_suspended })
            setTenants((prev) => prev.map((t) => t.id === tenant.id ? { ...t, is_suspended: !t.is_suspended } : t))
            toast.success(tenant.is_suspended ? `เปิดใช้งานร้าน "${tenant.name}" แล้ว` : `ระงับร้าน "${tenant.name}" แล้ว`)
        } catch {
            toast.error('ดำเนินการไม่สำเร็จ')
        }
        setProcessingId(null)
    }

    const updateLimit = (plan: string, field: keyof PlanLimit, value: number | boolean) => {
        setLimits((prev) => ({ ...prev, [plan]: { ...prev[plan], [field]: value } }))
    }

    const saveLimits = async () => {
        setSavingLimits(true)
        try {
            await api.put('/api/admin-site/landing-content', {
                id: 'plan_limits',
                section: 'plan_limits',
                content: limits,
            })
            toast.success('บันทึกการตั้งค่าแพ็กเกจแล้ว ✅')
        } catch (e: any) {
            toast.error('บันทึกไม่สำเร็จ: ' + (e?.message || 'เกิดข้อผิดพลาด'))
        }
        setSavingLimits(false)
    }

    if (authLoading || (!isAdmin && !authLoading)) return null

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
                <h2 className="text-2xl font-bold text-surface-900">จัดการ SaaS</h2>
                <p className="text-surface-500 text-sm mt-1">ภาพรวมแพลตฟอร์ม จัดการร้านค้า และตั้งค่าสิทธิ์ตามแพ็กเกจ</p>
            </div>

            {/* Stats cards */}
            {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white rounded-2xl p-4 shadow-card">
                        <div className="flex items-center gap-2 text-surface-400 text-xs mb-1">
                            <Store className="w-3.5 h-3.5" />
                            ร้านค้าทั้งหมด
                        </div>
                        <p className="text-2xl font-bold text-surface-900">{stats.total_shops}</p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 shadow-card">
                        <div className="flex items-center gap-2 text-surface-400 text-xs mb-1">
                            <Ban className="w-3.5 h-3.5" />
                            ถูกระงับ
                        </div>
                        <p className="text-2xl font-bold text-red-500">{stats.suspended_shops}</p>
                    </div>
                    <div className="bg-white rounded-2xl p-4 shadow-card">
                        <div className="flex items-center gap-2 text-surface-400 text-xs mb-1">
                            <ShoppingBag className="w-3.5 h-3.5" />
                            ออเดอร์ทั้งหมด
                        </div>
                        <p className="text-2xl font-bold text-surface-900">{stats.total_orders}</p>
                    </div>
                    <div className="bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl p-4 text-white">
                        <div className="flex items-center gap-2 text-primary-100 text-xs mb-1">
                            <DollarSign className="w-3.5 h-3.5" />
                            รายได้ (อนุมัติแล้ว)
                        </div>
                        <p className="text-2xl font-bold">{formatPrice(stats.approved_revenue)}</p>
                    </div>
                </div>
            )}

            {stats && (
                <div className="flex items-center gap-3 flex-wrap">
                    {Object.entries(stats.plan_counts).map(([plan, count]) => {
                        const Icon = planIcons[plan] || Zap
                        return (
                            <div key={plan} className="flex items-center gap-2 bg-white rounded-xl px-4 py-2.5 shadow-card">
                                <Icon className="w-4 h-4 text-primary-500" />
                                <span className="text-sm text-surface-600">{planLabels[plan] || plan}</span>
                                <span className="text-sm font-bold text-surface-900">{count}</span>
                            </div>
                        )
                    })}
                    {stats.pending_payments > 0 && (
                        <div className="flex items-center gap-2 bg-amber-50 rounded-xl px-4 py-2.5">
                            <Clock className="w-4 h-4 text-amber-600" />
                            <span className="text-sm text-amber-700">รอตรวจสอบการชำระเงิน {stats.pending_payments} รายการ</span>
                        </div>
                    )}
                </div>
            )}

            {/* Tenants list */}
            <div className="space-y-3">
                <h3 className="text-lg font-bold text-surface-900">ร้านค้าทั้งหมด ({tenants.length})</h3>
                {tenants.map((t) => {
                    const Icon = planIcons[t.plan] || Zap
                    return (
                        <div key={t.id} className={`bg-white rounded-2xl p-4 shadow-card ${t.is_suspended ? 'opacity-60' : ''}`}>
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <p className="text-sm font-bold text-surface-900">{t.name}</p>
                                        {t.is_suspended && (
                                            <span className="text-xs bg-red-100 text-red-600 font-medium px-2 py-0.5 rounded-full">ถูกระงับ</span>
                                        )}
                                        {!t.is_open && !t.is_suspended && (
                                            <span className="text-xs bg-surface-100 text-surface-500 font-medium px-2 py-0.5 rounded-full">ปิดร้าน</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-surface-400 mt-0.5">{t.owner_email || 'ไม่ทราบเจ้าของ'}</p>
                                    <div className="flex items-center gap-3 mt-1.5 text-xs text-surface-500 flex-wrap">
                                        <span className="flex items-center gap-1">
                                            <Icon className="w-3.5 h-3.5 text-primary-500" />
                                            {planLabels[t.plan] || t.plan}
                                            {t.subscription_status === 'pending' && ' (รออนุมัติ)'}
                                        </span>
                                        <span>•</span>
                                        <span>{t.order_count} ออเดอร์</span>
                                        <span>•</span>
                                        <span>สมัคร {new Date(t.created_at).toLocaleDateString('th-TH')}</span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => toggleSuspend(t)}
                                    disabled={processingId === t.id}
                                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50 ${t.is_suspended
                                        ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                                        : 'bg-red-50 text-red-500 hover:bg-red-100'
                                        }`}
                                >
                                    {processingId === t.id ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : t.is_suspended ? (
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : (
                                        <Ban className="w-3.5 h-3.5" />
                                    )}
                                    {t.is_suspended ? 'เปิดใช้งาน' : 'ระงับร้าน'}
                                </button>
                            </div>
                        </div>
                    )
                })}
                {tenants.length === 0 && (
                    <div className="text-center py-12 text-surface-400">
                        <Building2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p>ยังไม่มีร้านค้าในระบบ</p>
                    </div>
                )}
            </div>

            {/* Plan limits */}
            <div className="space-y-3">
                <h3 className="text-lg font-bold text-surface-900">ตั้งค่าสิทธิ์ตามแพ็กเกจ</h3>
                <p className="text-sm text-surface-500 -mt-2">กำหนดว่าแต่ละแพ็กเกจใช้ฟีเจอร์ไหนได้บ้าง มีผลบังคับใช้จริงกับทุกร้านค้าทันที</p>
                <div className="grid sm:grid-cols-3 gap-4">
                    {(['free', 'pro', 'enterprise'] as const).map((plan) => {
                        const Icon = planIcons[plan]
                        const limit = limits[plan]
                        return (
                            <div key={plan} className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                                <h4 className="font-semibold text-surface-900 flex items-center gap-2">
                                    <Icon className="w-4 h-4 text-primary-500" />
                                    {planLabels[plan]}
                                </h4>
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">จำนวนเมนูสูงสุด</label>
                                    <input
                                        type="number"
                                        value={limit.max_menu_items}
                                        onChange={(e) => updateLimit(plan, 'max_menu_items', Number(e.target.value))}
                                        className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm"
                                    />
                                    <p className="text-xs text-surface-400 mt-1">-1 = ไม่จำกัด</p>
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">จำนวนโต๊ะสูงสุด</label>
                                    <input
                                        type="number"
                                        value={limit.max_tables}
                                        onChange={(e) => updateLimit(plan, 'max_tables', Number(e.target.value))}
                                        className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm"
                                    />
                                    <p className="text-xs text-surface-400 mt-1">-1 = ไม่จำกัด</p>
                                </div>
                                <label className="flex items-center justify-between text-sm text-surface-700">
                                    ใช้ Addon เมนูได้
                                    <input
                                        type="checkbox"
                                        checked={limit.allow_addons}
                                        onChange={(e) => updateLimit(plan, 'allow_addons', e.target.checked)}
                                        className="w-4 h-4"
                                    />
                                </label>
                                <label className="flex items-center justify-between text-sm text-surface-700">
                                    ใช้โปรโมชั่นได้
                                    <input
                                        type="checkbox"
                                        checked={limit.allow_promotions}
                                        onChange={(e) => updateLimit(plan, 'allow_promotions', e.target.checked)}
                                        className="w-4 h-4"
                                    />
                                </label>
                            </div>
                        )
                    })}
                </div>
                <button
                    onClick={saveLimits}
                    disabled={savingLimits}
                    className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold rounded-xl shadow-lg shadow-primary-500/25 disabled:opacity-60"
                >
                    {savingLimits ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    บันทึกการตั้งค่าแพ็กเกจ
                </button>
            </div>
        </div>
    )
}
