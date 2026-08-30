'use client'

import { useState, useEffect } from 'react'
import { Plus, Trash2, ToggleLeft, ToggleRight, Loader2, Tag, Percent, X } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { Promotion } from '@/lib/types'
import { formatPrice } from '@/lib/utils'
import { toast } from 'sonner'

export default function PromotionsPage() {
    const { shop, loading: authLoading } = useAuth()
    const [promos, setPromos] = useState<Promotion[]>([])
    const [loading, setLoading] = useState(true)
    const [showModal, setShowModal] = useState(false)
    const [saving, setSaving] = useState(false)

    // Form
    const [formCode, setFormCode] = useState('')
    const [formName, setFormName] = useState('')
    const [formType, setFormType] = useState<'percent' | 'fixed'>('percent')
    const [formValue, setFormValue] = useState('')
    const [formMinOrder, setFormMinOrder] = useState('')
    const [formMaxDiscount, setFormMaxDiscount] = useState('')
    const [formUsageLimit, setFormUsageLimit] = useState('')
    const [formExpiresAt, setFormExpiresAt] = useState('')

    useEffect(() => {
        if (!authLoading && !shop?.id) {
            setLoading(false)
            return
        }
        if (shop?.id) fetchPromos()
    }, [shop?.id, authLoading])

    async function fetchPromos() {
        if (!shop?.id) return
        try {
            const data = await api.get(`/api/promotions/shop/${shop.id}`) as Promotion[]
            setPromos(data)
        } catch (e) {
            console.error('Fetch promotions error:', e)
        } finally {
            setLoading(false)
        }
    }

    const handleSave = async () => {
        if (!shop?.id || !formCode.trim() || !formName.trim() || !formValue) {
            toast.error('กรุณากรอกรหัส ชื่อ และมูลค่าส่วนลด')
            return
        }
        setSaving(true)

        const payload = {
            shop_id: shop.id,
            code: formCode.trim().toUpperCase(),
            name: formName.trim(),
            type: formType,
            value: Number(formValue),
            min_order: formMinOrder ? Number(formMinOrder) : 0,
            max_discount: formMaxDiscount ? Number(formMaxDiscount) : null,
            usage_limit: formUsageLimit ? Number(formUsageLimit) : null,
            expires_at: formExpiresAt || null,
        }

        try {
            await api.post('/api/promotions', payload)
            toast.success('สร้างโปรโมชั่นแล้ว!')
            setShowModal(false)
            resetForm()
            fetchPromos()
        } catch (e: any) {
            toast.error('สร้างโปรโมชั่นไม่สำเร็จ: ' + (e?.message || 'เกิดข้อผิดพลาด'))
        } finally {
            setSaving(false)
        }
    }

    const resetForm = () => {
        setFormCode('')
        setFormName('')
        setFormType('percent')
        setFormValue('')
        setFormMinOrder('')
        setFormMaxDiscount('')
        setFormUsageLimit('')
        setFormExpiresAt('')
    }

    const toggleActive = async (id: string, current: boolean) => {
        try {
            await api.patch(`/api/promotions/${id}/active`, { is_active: !current })
            setPromos(promos.map((p) => p.id === id ? { ...p, is_active: !current } : p))
        } catch {
            toast.error('อัปเดตไม่สำเร็จ')
        }
    }

    const deletePromo = async (id: string) => {
        if (!confirm('ต้องการลบโปรโมชั่นนี้?')) return
        try {
            await api.delete(`/api/promotions/${id}`)
            setPromos(promos.filter((p) => p.id !== id))
            toast.success('ลบโปรโมชั่นแล้ว')
        } catch {
            toast.error('ลบไม่สำเร็จ')
        }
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
                    <h2 className="text-2xl font-bold text-surface-900">โปรโมชั่น</h2>
                    <p className="text-surface-500 text-sm mt-1">จัดการรหัสส่วนลดสำหรับลูกค้า</p>
                </div>
                <button
                    onClick={() => { resetForm(); setShowModal(true) }}
                    className="flex items-center gap-1.5 px-4 py-2.5 bg-primary-500 text-white rounded-xl text-sm font-medium hover:bg-primary-600 transition-colors shadow-lg shadow-primary-500/25"
                >
                    <Plus className="w-4 h-4" />
                    เพิ่มโปรโมชั่น
                </button>
            </div>

            {/* Promo list */}
            <div className="space-y-3">
                {promos.map((promo) => (
                    <div key={promo.id} className={`bg-white rounded-2xl p-4 shadow-card ${!promo.is_active ? 'opacity-60' : ''}`}>
                        <div className="flex items-start justify-between">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="bg-primary-100 text-primary-700 font-mono font-bold text-sm px-3 py-1 rounded-lg">{promo.code}</span>
                                    {!promo.is_active && (
                                        <span className="text-xs bg-red-100 text-red-500 font-medium px-2 py-0.5 rounded-full">ปิดใช้งาน</span>
                                    )}
                                </div>
                                <p className="text-surface-900 font-medium text-sm mt-2">{promo.name}</p>
                                <p className="text-surface-500 text-xs mt-1">
                                    ลด {promo.type === 'percent' ? `${promo.value}%` : formatPrice(promo.value)}
                                    {promo.min_order ? ` | ขั้นต่ำ ${formatPrice(promo.min_order)}` : ''}
                                    {promo.max_discount ? ` | สูงสุด ${formatPrice(promo.max_discount)}` : ''}
                                </p>
                                <p className="text-surface-400 text-xs mt-1">
                                    ใช้แล้ว {promo.used_count} ครั้ง
                                    {promo.usage_limit ? ` / ${promo.usage_limit}` : ''}
                                    {promo.expires_at ? ` | หมดอายุ ${new Date(promo.expires_at).toLocaleDateString('th-TH')}` : ''}
                                </p>
                            </div>
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => toggleActive(promo.id, promo.is_active)}
                                    className={`p-1.5 rounded-lg transition-colors ${promo.is_active ? 'text-emerald-500 hover:bg-emerald-50' : 'text-surface-400 hover:bg-surface-100'}`}
                                >
                                    {promo.is_active ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                                </button>
                                <button
                                    onClick={() => deletePromo(promo.id)}
                                    className="p-1.5 rounded-lg text-surface-400 hover:text-danger hover:bg-red-50 transition-colors"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}

                {promos.length === 0 && (
                    <div className="text-center py-16 text-surface-400">
                        <Tag className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p className="text-lg">ยังไม่มีโปรโมชั่น</p>
                        <p className="text-sm mt-1">สร้างโปรโมชั่นเพื่อดึงดูดลูกค้า</p>
                    </div>
                )}
            </div>

            {/* Add promo modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 animate-slide-up max-h-[85vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-lg text-surface-900">สร้างโปรโมชั่นใหม่</h3>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-surface-100 rounded-full">
                                <X className="w-5 h-5 text-surface-400" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="text-sm font-medium text-surface-700">รหัสโปรโมชั่น *</label>
                                <input
                                    type="text"
                                    value={formCode}
                                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                                    placeholder="เช่น WELCOME20"
                                    className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                />
                            </div>

                            <div>
                                <label className="text-sm font-medium text-surface-700">ชื่อโปรโมชั่น *</label>
                                <input
                                    type="text"
                                    value={formName}
                                    onChange={(e) => setFormName(e.target.value)}
                                    placeholder="เช่น ลดต้อนรับลูกค้าใหม่"
                                    className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-sm font-medium text-surface-700">ประเภท</label>
                                    <select
                                        value={formType}
                                        onChange={(e) => setFormType(e.target.value as 'percent' | 'fixed')}
                                        className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                    >
                                        <option value="percent">เปอร์เซ็นต์ (%)</option>
                                        <option value="fixed">ลดคงที่ (บาท)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-surface-700">
                                        {formType === 'percent' ? 'ลด (%)' : 'ลด (บาท)'} *
                                    </label>
                                    <input
                                        type="number"
                                        value={formValue}
                                        onChange={(e) => setFormValue(e.target.value)}
                                        placeholder={formType === 'percent' ? '10' : '50'}
                                        className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-sm font-medium text-surface-700">ขั้นต่ำ (บาท)</label>
                                    <input
                                        type="number"
                                        value={formMinOrder}
                                        onChange={(e) => setFormMinOrder(e.target.value)}
                                        placeholder="0"
                                        className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-surface-700">ลดสูงสุด (บาท)</label>
                                    <input
                                        type="number"
                                        value={formMaxDiscount}
                                        onChange={(e) => setFormMaxDiscount(e.target.value)}
                                        placeholder="ไม่จำกัด"
                                        className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-sm font-medium text-surface-700">จำกัดการใช้ (ครั้ง)</label>
                                    <input
                                        type="number"
                                        value={formUsageLimit}
                                        onChange={(e) => setFormUsageLimit(e.target.value)}
                                        placeholder="ไม่จำกัด"
                                        className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-surface-700">หมดอายุ</label>
                                    <input
                                        type="date"
                                        value={formExpiresAt}
                                        onChange={(e) => setFormExpiresAt(e.target.value)}
                                        className="w-full mt-1 px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                                    />
                                </div>
                            </div>
                        </div>

                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="w-full mt-6 bg-primary-500 text-white font-semibold py-3 rounded-xl hover:bg-primary-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                        >
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Percent className="w-4 h-4" /> สร้างโปรโมชั่น</>}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
