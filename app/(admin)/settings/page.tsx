'use client'

import { useState, useEffect, useRef } from 'react'
import {
    Store, Save, Type, FileText, Clock, ToggleLeft, ToggleRight, Loader2,
    Phone, MessageCircle, Facebook, CreditCard, Bell, BellOff, Trash2,
    ImagePlus, Building2, Image
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { toast } from 'sonner'

const DAYS = [
    { key: 'mon', label: 'จันทร์' },
    { key: 'tue', label: 'อังคาร' },
    { key: 'wed', label: 'พุธ' },
    { key: 'thu', label: 'พฤหัสบดี' },
    { key: 'fri', label: 'ศุกร์' },
    { key: 'sat', label: 'เสาร์' },
    { key: 'sun', label: 'อาทิตย์' },
]

export default function SettingsPage() {
    const { shop } = useAuth()
    const [shopName, setShopName] = useState('')
    const [description, setDescription] = useState('')
    const [avgPrepTime, setAvgPrepTime] = useState('15')
    const [isOpen, setIsOpen] = useState(true)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    // Contact
    const [phone, setPhone] = useState('')
    const [lineId, setLineId] = useState('')
    const [facebook, setFacebook] = useState('')

    // Business hours
    const [businessHours, setBusinessHours] = useState<Record<string, { open: string; close: string; closed?: boolean }>>({})

    // Logo
    const [logoFile, setLogoFile] = useState<File | null>(null)
    const [logoPreview, setLogoPreview] = useState<string | null>(null)
    const logoInputRef = useRef<HTMLInputElement>(null)

    // Cover image
    const [coverFile, setCoverFile] = useState<File | null>(null)
    const [coverPreview, setCoverPreview] = useState<string | null>(null)
    const coverInputRef = useRef<HTMLInputElement>(null)

    // Payment
    const [promptpayId, setPromptpayId] = useState('')
    const [bankName, setBankName] = useState('')
    const [bankAccount, setBankAccount] = useState('')

    // Notifications
    const [notifEnabled, setNotifEnabled] = useState(false)
    const notifAudioRef = useRef<HTMLAudioElement | null>(null)

    useEffect(() => {
        if (!shop?.id) return
        setShopName(shop.name)
        setDescription(shop.description || '')
        setAvgPrepTime(String(shop.avg_prep_time))
        setIsOpen(shop.is_open)

        // Contact
        setPhone(shop.phone || '')
        setLineId(shop.line_id || '')
        setFacebook(shop.facebook || '')

        // Business hours
        if (shop.business_hours && Object.keys(shop.business_hours).length > 0) {
            setBusinessHours(shop.business_hours)
        } else {
            // Default hours
            const defaults: Record<string, { open: string; close: string; closed?: boolean }> = {}
            DAYS.forEach((d) => {
                defaults[d.key] = { open: '09:00', close: '21:00', closed: false }
            })
            setBusinessHours(defaults)
        }

        // Logo
        setLogoPreview(shop.image_url || null)
        setCoverPreview(shop.cover_image_url || null)

        // Payment
        setPromptpayId(shop.promptpay_id || '')
        setBankName(shop.bank_name || '')
        setBankAccount(shop.bank_account || '')

        // Notification from localStorage
        setNotifEnabled(localStorage.getItem('sme_notif_enabled') === 'true')

        setLoading(false)
    }, [shop?.id])

    // Notification handled globally in layout.tsx

    const toggleNotif = () => {
        const newVal = !notifEnabled
        setNotifEnabled(newVal)
        localStorage.setItem('sme_notif_enabled', String(newVal))
        if (newVal) {
            toast.success('🔔 เปิดแจ้งเตือนแล้ว')
        } else {
            toast.info('🔕 ปิดแจ้งเตือนแล้ว')
        }
    }

    const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (file.size > 2 * 1024 * 1024) {
            toast.error('ไฟล์ใหญ่เกิน 2MB')
            return
        }
        setLogoFile(file)
        setLogoPreview(URL.createObjectURL(file))
    }

    const handleCoverSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (file.size > 5 * 1024 * 1024) {
            toast.error('ไฟล์ใหญ่เกิน 5MB')
            return
        }
        setCoverFile(file)
        setCoverPreview(URL.createObjectURL(file))
    }

    const uploadCover = async (file: File): Promise<string | null> => {
        if (!shop) return null
        const ext = file.name.split('.').pop()
        const fileName = `covers/${shop.id}.${ext}`

        const { error } = await supabase.storage
            .from('menu-images')
            .upload(fileName, file, { upsert: true })

        if (error) {
            console.error('Cover upload error:', error)
            return null
        }

        const { data } = supabase.storage.from('menu-images').getPublicUrl(fileName)
        return data.publicUrl
    }

    const uploadLogo = async (file: File): Promise<string | null> => {
        if (!shop) return null
        const ext = file.name.split('.').pop()
        const fileName = `logos/${shop.id}.${ext}`

        const { error } = await supabase.storage
            .from('menu-images')
            .upload(fileName, file, { upsert: true })

        if (error) {
            console.error('Upload error:', error)
            return null
        }

        const { data } = supabase.storage.from('menu-images').getPublicUrl(fileName)
        return data.publicUrl
    }

    const updateDayHours = (dayKey: string, field: 'open' | 'close', value: string) => {
        setBusinessHours((prev) => ({
            ...prev,
            [dayKey]: { ...prev[dayKey], [field]: value },
        }))
    }

    const toggleDayClosed = (dayKey: string) => {
        setBusinessHours((prev) => ({
            ...prev,
            [dayKey]: { ...prev[dayKey], closed: !prev[dayKey]?.closed },
        }))
    }

    const toggleOpen = async () => {
        if (!shop) return
        const newIsOpen = !isOpen
        setIsOpen(newIsOpen)

        const { error } = await supabase
            .from('shops')
            .update({ is_open: newIsOpen })
            .eq('id', shop.id)

        if (error) {
            toast.error('อัปเดตไม่สำเร็จ')
            setIsOpen(!newIsOpen)
        } else {
            toast.success(newIsOpen ? '🟢 เปิดร้านแล้ว' : '🔴 ปิดร้านแล้ว')
        }
    }

    const handleResetQueue = async () => {
        if (!shop) return
        if (!confirm('ต้องการล้างหมายเลขคิวทั้งหมด? ออเดอร์เก่าจะถูกเปลี่ยนเป็นสถานะ "สำเร็จ"')) return

        const { error } = await supabase
            .from('orders')
            .update({ status: 'completed' })
            .eq('shop_id', shop.id)
            .in('status', ['pending', 'preparing', 'ready'])

        if (error) {
            toast.error('รีเซ็ตไม่สำเร็จ: ' + error.message)
        } else {
            toast.success('🗑️ รีเซ็ตคิวสำเร็จ! ออเดอร์ที่ค้างถูกปิดแล้ว')
        }
    }

    const handleSave = async () => {
        if (!shop) return
        if (!shopName.trim()) {
            toast.error('กรุณาใส่ชื่อร้าน')
            return
        }

        setSaving(true)

        let imageUrl = shop.image_url || null
        if (logoFile) {
            const url = await uploadLogo(logoFile)
            if (url) imageUrl = url
            else toast.error('อัปโหลดโลโก้ไม่สำเร็จ')
        }

        let coverImageUrl = shop.cover_image_url || null
        if (coverFile) {
            const url = await uploadCover(coverFile)
            if (url) coverImageUrl = url
            else toast.error('อัปโหลดรูปหน้าปกไม่สำเร็จ')
        }

        const { error } = await supabase
            .from('shops')
            .update({
                name: shopName.trim(),
                description: description.trim(),
                avg_prep_time: Number(avgPrepTime) || 15,
                is_open: isOpen,
                image_url: imageUrl,
                cover_image_url: coverImageUrl,
                phone: phone.trim() || null,
                line_id: lineId.trim() || null,
                facebook: facebook.trim() || null,
                business_hours: businessHours,
                promptpay_id: promptpayId.trim() || null,
                bank_name: bankName.trim() || null,
                bank_account: bankAccount.trim() || null,
            })
            .eq('id', shop.id)

        if (error) {
            toast.error('บันทึกไม่สำเร็จ: ' + error.message)
        } else {
            toast.success('บันทึกการตั้งค่าแล้ว ✅')
            window.location.reload()
        }

        setSaving(false)
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    return (
        <div className="space-y-5 animate-fade-in pb-8">
            {/* Header */}
            <div>
                <h2 className="text-2xl font-bold text-surface-900">ตั้งค่าร้าน</h2>
                <p className="text-surface-500 text-sm mt-1">จัดการข้อมูลร้านของคุณ</p>
            </div>

            {/* Shop open/close toggle */}
            <div className="bg-white rounded-2xl p-5 shadow-card">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isOpen ? 'bg-emerald-50' : 'bg-red-50'}`}>
                            <Store className={`w-5 h-5 ${isOpen ? 'text-emerald-600' : 'text-red-500'}`} />
                        </div>
                        <div>
                            <p className="font-semibold text-surface-900 text-sm">สถานะร้าน</p>
                            <p className={`text-xs font-medium ${isOpen ? 'text-emerald-600' : 'text-red-500'}`}>
                                {isOpen ? '🟢 เปิดให้บริการ' : '🔴 ปิดให้บริการ'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={toggleOpen}
                        className={`p-2 rounded-xl transition-colors ${isOpen ? 'text-emerald-500 hover:bg-emerald-50' : 'text-surface-400 hover:bg-surface-100'}`}
                    >
                        {isOpen ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
                    </button>
                </div>
            </div>

            {/* 🖼️ Shop logo */}
            <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                    <ImagePlus className="w-4 h-4 text-primary-500" />
                    รูปร้าน / โลโก้
                </h3>
                <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoSelect} className="hidden" />
                <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="w-full h-40 bg-surface-50 border-2 border-dashed border-surface-200 rounded-xl flex flex-col items-center justify-center gap-2 text-surface-400 hover:border-primary-400 hover:text-primary-500 transition-colors overflow-hidden"
                >
                    {logoPreview ? (
                        <img src={logoPreview} alt="logo" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                        <>
                            <ImagePlus className="w-8 h-8" />
                            <span className="text-sm">คลิกเพื่อเลือกรูป (ไม่เกิน 2MB)</span>
                        </>
                    )}
                </button>
            </div>

            {/* 🖼️ Cover image */}
            <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                    <Image className="w-4 h-4 text-primary-500" />
                    รูปหน้าปก (Cover)
                </h3>
                <p className="text-xs text-surface-400">รูปนี้จะแสดงเป็นแบนเนอร์ด้านบนหน้าร้านของคุณ แนะนำขนาด 1200×400px</p>
                <input ref={coverInputRef} type="file" accept="image/*" onChange={handleCoverSelect} className="hidden" />
                <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="w-full h-48 bg-surface-50 border-2 border-dashed border-surface-200 rounded-xl flex flex-col items-center justify-center gap-2 text-surface-400 hover:border-primary-400 hover:text-primary-500 transition-colors overflow-hidden"
                >
                    {coverPreview ? (
                        <img src={coverPreview} alt="cover" className="w-full h-full object-cover rounded-lg" />
                    ) : (
                        <>
                            <Image className="w-8 h-8" />
                            <span className="text-sm">คลิกเพื่อเลือกรูปหน้าปก (ไม่เกิน 5MB)</span>
                        </>
                    )}
                </button>
            </div>

            {/* Shop info form */}
            <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                    <Store className="w-4 h-4 text-primary-500" />
                    ข้อมูลร้าน
                </h3>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <Type className="w-4 h-4" />
                        ชื่อร้าน
                    </label>
                    <input type="text" value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="ชื่อร้านของคุณ"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <FileText className="w-4 h-4" />
                        คำอธิบายร้าน
                    </label>
                    <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="บอกลูกค้าเกี่ยวกับร้านของคุณ..." rows={3}
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all resize-none" />
                </div>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <Clock className="w-4 h-4" />
                        เวลาเตรียมอาหารเฉลี่ย (นาที)
                    </label>
                    <input type="number" value={avgPrepTime} onChange={(e) => setAvgPrepTime(e.target.value)} placeholder="15"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>
            </div>

            {/* 📞 Contact info */}
            <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-primary-500" />
                    ข้อมูลติดต่อ
                </h3>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <Phone className="w-4 h-4" />
                        เบอร์โทร
                    </label>
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0xx-xxx-xxxx"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <MessageCircle className="w-4 h-4" />
                        LINE ID
                    </label>
                    <input type="text" value={lineId} onChange={(e) => setLineId(e.target.value)} placeholder="@lineid"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <Facebook className="w-4 h-4" />
                        Facebook
                    </label>
                    <input type="text" value={facebook} onChange={(e) => setFacebook(e.target.value)} placeholder="ลิงก์ Facebook หรือชื่อเพจ"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>
            </div>

            {/* 🕐 Business hours */}
            <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-primary-500" />
                    เวลาเปิด-ปิด
                </h3>

                <div className="space-y-2">
                    {DAYS.map((day) => {
                        const hours = businessHours[day.key] || { open: '09:00', close: '21:00', closed: false }
                        return (
                            <div key={day.key} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${hours.closed ? 'bg-red-50/50' : 'bg-surface-50'}`}>
                                <span className="text-sm font-medium text-surface-700 w-20">{day.label}</span>
                                <button
                                    onClick={() => toggleDayClosed(day.key)}
                                    className={`px-2 py-1 rounded-lg text-xs font-medium transition-colors ${hours.closed ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}
                                >
                                    {hours.closed ? 'ปิด' : 'เปิด'}
                                </button>
                                {!hours.closed && (
                                    <>
                                        <input type="time" value={hours.open} onChange={(e) => updateDayHours(day.key, 'open', e.target.value)}
                                            className="px-2 py-1.5 bg-white border border-surface-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary-500/30" />
                                        <span className="text-surface-400 text-xs">ถึง</span>
                                        <input type="time" value={hours.close} onChange={(e) => updateDayHours(day.key, 'close', e.target.value)}
                                            className="px-2 py-1.5 bg-white border border-surface-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary-500/30" />
                                    </>
                                )}
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* 💳 Payment info */}
            <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-primary-500" />
                    ข้อมูลชำระเงิน
                </h3>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4" />
                        PromptPay (เบอร์/เลขบัตร)
                    </label>
                    <input type="text" value={promptpayId} onChange={(e) => setPromptpayId(e.target.value)} placeholder="0xx-xxx-xxxx หรือเลขบัตรประชาชน"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4" />
                        ธนาคาร
                    </label>
                    <input type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="เช่น กสิกร, ไทยพาณิชย์"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>

                <div>
                    <label className="text-sm font-medium text-surface-600 mb-1.5 flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4" />
                        เลขบัญชี
                    </label>
                    <input type="text" value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} placeholder="xxx-x-xxxxx-x"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                </div>
            </div>

            {/* 🔔 Notifications */}
            <div className="bg-white rounded-2xl p-5 shadow-card">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${notifEnabled ? 'bg-amber-50' : 'bg-surface-100'}`}>
                            {notifEnabled ? <Bell className="w-5 h-5 text-amber-600" /> : <BellOff className="w-5 h-5 text-surface-400" />}
                        </div>
                        <div>
                            <p className="font-semibold text-surface-900 text-sm">แจ้งเตือนออเดอร์ใหม่</p>
                            <p className="text-xs text-surface-400">
                                {notifEnabled ? '🔔 เปิดอยู่ — จะได้ยินเสียงเมื่อมีออเดอร์ใหม่' : '🔕 ปิดอยู่'}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={toggleNotif}
                        className={`p-2 rounded-xl transition-colors ${notifEnabled ? 'text-amber-500 hover:bg-amber-50' : 'text-surface-400 hover:bg-surface-100'}`}
                    >
                        {notifEnabled ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8" />}
                    </button>
                </div>
            </div>

            {/* 🗑️ Reset queue */}
            <div className="bg-white rounded-2xl p-5 shadow-card">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
                            <Trash2 className="w-5 h-5 text-red-500" />
                        </div>
                        <div>
                            <p className="font-semibold text-surface-900 text-sm">รีเซ็ตคิว</p>
                            <p className="text-xs text-surface-400">ล้างหมายเลขคิว ออเดอร์ค้างจะเปลี่ยนเป็นสำเร็จ</p>
                        </div>
                    </div>
                    <button
                        onClick={handleResetQueue}
                        className="px-4 py-2 bg-red-50 text-red-600 text-sm font-medium rounded-xl hover:bg-red-100 transition-colors"
                    >
                        รีเซ็ต
                    </button>
                </div>
            </div>

            {/* Save button */}
            <button
                onClick={handleSave}
                disabled={saving}
                className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-primary-500/25 disabled:opacity-60"
            >
                {saving ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                    <>
                        <Save className="w-4 h-4" />
                        บันทึกการตั้งค่า
                    </>
                )}
            </button>
        </div>
    )
}
