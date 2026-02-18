'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
    Globe, Save, Loader2, Type, FileText, DollarSign, Star,
    Plus, Trash2, Eye, EyeOff, GripVertical, Check,
    Zap, Crown, Shield, QrCode, UtensilsCrossed, ClipboardList, Timer, Smartphone, ChefHat,
    HelpCircle, MapPin, Phone, Mail, Facebook
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { toast } from 'sonner'

type Tab = 'hero' | 'features' | 'how_it_works' | 'pricing' | 'reviews' | 'faq' | 'cta' | 'contact'

interface PricingPlan {
    name: string
    icon: string
    monthlyPrice: number
    yearlyPrice: number
    highlighted: boolean
    features: string[]
}

interface Review {
    id?: string
    name: string
    role: string
    content: string
    rating: number
    avatar_url: string | null
    is_visible: boolean
    sort_order: number
    isNew?: boolean
}

interface FeatureItem {
    icon: string
    title: string
    desc: string
    color: string
}

interface HowItWorksItem {
    step: string
    title: string
    desc: string
}

interface FaqItem {
    question: string
    answer: string
}

interface ContactInfo {
    address: string
    phone: string
    email: string
    line: string
    facebook: string
}

// Defaults
const defaultPlans: PricingPlan[] = [
    {
        name: 'ฟรี', icon: 'Zap', monthlyPrice: 0, yearlyPrice: 0, highlighted: false,
        features: ['เมนูไม่จำกัด', 'QR Code 1 โต๊ะ', 'รับออเดอร์พื้นฐาน', 'รายงานรายวัน'],
    },
    {
        name: 'Pro', icon: 'Crown', monthlyPrice: 299, yearlyPrice: 2499, highlighted: true,
        features: ['ทุกอย่างใน ฟรี', 'QR Code ไม่จำกัดโต๊ะ', 'ระบบจัดคิวอัจฉริยะ', 'รายงานวิเคราะห์', 'แจ้งเตือน Real-time', 'Addon ตัวเลือกเมนู'],
    },
    {
        name: 'Enterprise', icon: 'Shield', monthlyPrice: 799, yearlyPrice: 6999, highlighted: false,
        features: ['ทุกอย่างใน Pro', 'หลายสาขา', 'API เชื่อมต่อระบบ', 'Support ตลอด 24 ชม.', 'Custom branding', 'ระบบสมาชิกลูกค้า'],
    },
]

const defaultFeatures: FeatureItem[] = [
    { icon: 'QrCode', title: 'สแกน QR สั่งได้เลย', desc: 'ลูกค้าสแกน QR Code บนโต๊ะ ดูเมนูและสั่งอาหารจากมือถือ', color: 'from-primary-400 to-primary-600' },
    { icon: 'UtensilsCrossed', title: 'จัดการเมนูง่าย', desc: 'เพิ่ม แก้ไข ลบเมนู เปลี่ยนราคา ตั้งสถานะหมดได้ทันที', color: 'from-emerald-400 to-emerald-600' },
    { icon: 'ClipboardList', title: 'ดูออเดอร์ Real-time', desc: 'ออเดอร์เข้ามาทันที อัปเดตสถานะ กำลังทำ → พร้อมเสิร์ฟ', color: 'from-blue-400 to-blue-600' },
    { icon: 'Timer', title: 'ระบบจัดคิว', desc: 'บอกลูกค้าว่าคิวที่เท่าไหร่ รอกี่นาที จัดการคิวสะดวก', color: 'from-violet-400 to-violet-600' },
]

const defaultHowItWorks: HowItWorksItem[] = [
    { step: '1', title: 'เปิดร้าน', desc: 'สมัครสมาชิก ใส่ชื่อร้าน เพิ่มเมนูอาหาร' },
    { step: '2', title: 'สร้าง QR Code', desc: 'พิมพ์ QR Code วางบนโต๊ะ หรือแปะหน้าร้าน' },
    { step: '3', title: 'รับออเดอร์', desc: 'ลูกค้าสแกนสั่ง ออเดอร์เข้ามาทันที เริ่มทำเลย!' },
]

const defaultFaq: FaqItem[] = [
    { question: 'มีค่าบริการรายเดือนไหม?', answer: 'เรามีแพ็กเกจฟรีสำหรับร้านขนาดเล็ก และแพ็กเกจ Pro/Enterprise สำหรับร้านที่ต้องการฟีเจอร์เพิ่มเติม' },
    { question: 'ต้องซื้ออุปกรณ์เพิ่มไหม?', answer: 'ไม่ต้องครับ สามารถใช้งานผ่านมือถือ Tablet หรือคอมพิวเตอร์ที่มีอยู่ได้เลย' },
    { question: 'ลูกค้าต้องโหลดแอปไหม?', answer: 'ไม่ต้องครับ ลูกค้าสแกน QR Code แล้วสั่งผ่านเว็บเบราว์เซอร์ได้ทันที' },
]

const defaultContact: ContactInfo = {
    address: '123 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110',
    phone: '02-123-4567',
    email: 'contact@smeorder.com',
    line: '@smeorder',
    facebook: 'SME Order',
}

export default function WebsitePage() {
    const { shop, isAdmin, loading: authLoading } = useAuth()
    const router = useRouter()
    const [tab, setTab] = useState<Tab>('hero')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        if (!authLoading && !isAdmin) {
            router.push('/dashboard')
        }
    }, [authLoading, isAdmin, router])

    if (authLoading || (!isAdmin && !authLoading)) {
        return null
    }

    // Hero
    const [heroTitle, setHeroTitle] = useState('สั่งอาหารง่ายๆ')
    const [heroHighlight, setHeroHighlight] = useState('แค่สแกน QR Code')
    const [heroSubtitle, setHeroSubtitle] = useState('ช่วยร้านอาหารขายได้ง่ายขึ้น ลูกค้าสแกน QR ดูเมนู สั่งจากมือถือ ร้านค้าจัดการออเดอร์และคิวได้สะดวก')
    const [heroCta, setHeroCta] = useState('เปิดร้านเลย')
    const [heroCtaSecondary, setHeroCtaSecondary] = useState('เข้าสู่ระบบ')

    // Features
    const [features, setFeatures] = useState<FeatureItem[]>(defaultFeatures)

    // How It Works
    const [howItWorks, setHowItWorks] = useState<HowItWorksItem[]>(defaultHowItWorks)

    // Pricing
    const [plans, setPlans] = useState<PricingPlan[]>(defaultPlans)

    // Reviews
    const [reviews, setReviews] = useState<Review[]>([])
    const [deletedReviewIds, setDeletedReviewIds] = useState<string[]>([])

    // FAQ
    const [faq, setFaq] = useState<FaqItem[]>(defaultFaq)

    // CTA
    const [ctaTitle, setCtaTitle] = useState('พร้อมเปิดร้านออนไลน์แล้วหรือยัง?')
    const [ctaSubtitle, setCtaSubtitle] = useState('เริ่มต้นใช้งานฟรี ไม่มีค่าบริการรายเดือน')
    const [ctaButton, setCtaButton] = useState('สมัครเปิดร้าน')

    // Contact
    const [contact, setContact] = useState<ContactInfo>(defaultContact)

    useEffect(() => {
        loadAll()
    }, [])

    const loadAll = async () => {
        try {
            // Load landing_content
            const { data: contentData } = await supabase.from('landing_content').select('*')
            if (contentData) {
                contentData.forEach((item: { id: string; content: Record<string, unknown> }) => {
                    if (item.id === 'hero') {
                        const c = item.content as Record<string, string>
                        setHeroTitle(c.title || heroTitle)
                        setHeroHighlight(c.titleHighlight || heroHighlight)
                        setHeroSubtitle(c.subtitle || heroSubtitle)
                        setHeroCta(c.ctaPrimary || heroCta)
                        setHeroCtaSecondary(c.ctaSecondary || heroCtaSecondary)
                    }
                    if (item.id === 'features') {
                        const f = item.content as { items?: FeatureItem[] }
                        if (f.items && Array.isArray(f.items)) setFeatures(f.items)
                    }
                    if (item.id === 'how_it_works') {
                        const h = item.content as { steps?: HowItWorksItem[] }
                        if (h.steps && Array.isArray(h.steps)) setHowItWorks(h.steps)
                    }
                    if (item.id === 'pricing') {
                        const p = item.content as { plans?: PricingPlan[] }
                        if (p.plans && Array.isArray(p.plans) && p.plans.length > 0) setPlans(p.plans)
                    }
                    if (item.id === 'faq') {
                        const f = item.content as { items?: FaqItem[] }
                        if (f.items && Array.isArray(f.items)) setFaq(f.items)
                    }
                    if (item.id === 'cta') {
                        const c = item.content as Record<string, string>
                        setCtaTitle(c.title || ctaTitle)
                        setCtaSubtitle(c.subtitle || ctaSubtitle)
                        setCtaButton(c.buttonText || ctaButton)
                    }
                    if (item.id === 'contact') {
                        setContact({ ...defaultContact, ...item.content })
                    }
                })
            }

            // Load reviews
            const { data: reviewData } = await supabase
                .from('reviews')
                .select('*')
                .order('sort_order')
            if (reviewData && reviewData.length > 0) setReviews(reviewData)
        } catch {
            // use defaults
        }
        setLoading(false)
    }

    // ========== Save handlers ==========
    const saveSection = async (id: string, content: object, successMsg: string) => {
        setSaving(true)
        const { error } = await supabase.from('landing_content').upsert({
            id,
            section: id,
            content,
            updated_at: new Date().toISOString(),
        })
        if (error) toast.error('บันทึกไม่สำเร็จ: ' + error.message)
        else toast.success(successMsg)
        setSaving(false)
    }

    const saveHero = () => saveSection('hero', {
        title: heroTitle, titleHighlight: heroHighlight, subtitle: heroSubtitle,
        ctaPrimary: heroCta, ctaSecondary: heroCtaSecondary
    }, 'บันทึก Hero สำเร็จ ✅')

    const saveFeatures = () => saveSection('features', { items: features }, 'บันทึก Features สำเร็จ ✅')
    const saveHowItWorks = () => saveSection('how_it_works', { steps: howItWorks }, 'บันทึก How It Works สำเร็จ ✅')
    const savePricing = () => saveSection('pricing', { plans }, 'บันทึก Pricing สำเร็จ ✅')
    const saveFaq = () => saveSection('faq', { items: faq }, 'บันทึก FAQ สำเร็จ ✅')
    const saveCta = () => saveSection('cta', { title: ctaTitle, subtitle: ctaSubtitle, buttonText: ctaButton }, 'บันทึก CTA สำเร็จ ✅')
    const saveContact = () => saveSection('contact', contact, 'บันทึก Contact สำเร็จ ✅')

    const saveReviews = async () => {
        setSaving(true)
        try {
            if (deletedReviewIds.length > 0) {
                await supabase.from('reviews').delete().in('id', deletedReviewIds)
            }
            for (const review of reviews) {
                const data = {
                    name: review.name,
                    role: review.role,
                    content: review.content,
                    rating: review.rating,
                    avatar_url: review.avatar_url,
                    is_visible: review.is_visible,
                    sort_order: review.sort_order,
                }
                if (review.isNew || !review.id) {
                    await supabase.from('reviews').insert(data)
                } else {
                    await supabase.from('reviews').update(data).eq('id', review.id)
                }
            }
            setDeletedReviewIds([])
            toast.success('บันทึกรีวิวสำเร็จ ✅')
            const { data } = await supabase.from('reviews').select('*').order('sort_order')
            if (data) setReviews(data)
        } catch (err) {
            toast.error('บันทึกไม่สำเร็จ')
        }
        setSaving(false)
    }

    const handleSave = () => {
        switch (tab) {
            case 'hero': saveHero(); break;
            case 'features': saveFeatures(); break;
            case 'how_it_works': saveHowItWorks(); break;
            case 'pricing': savePricing(); break;
            case 'reviews': saveReviews(); break;
            case 'faq': saveFaq(); break;
            case 'cta': saveCta(); break;
            case 'contact': saveContact(); break;
        }
    }

    // ========== Feature helpers ==========
    const updateFeature = (idx: number, field: keyof FeatureItem, value: string) => {
        setFeatures(prev => prev.map((f, i) => i === idx ? { ...f, [field]: value } : f))
    }

    // ========== HowItWorks helpers ==========
    const updateHowItWorks = (idx: number, field: keyof HowItWorksItem, value: string) => {
        setHowItWorks(prev => prev.map((h, i) => i === idx ? { ...h, [field]: value } : h))
    }

    // ========== FAQ helpers ==========
    const addFaq = () => setFaq(prev => [...prev, { question: '', answer: '' }])
    const removeFaq = (idx: number) => setFaq(prev => prev.filter((_, i) => i !== idx))
    const updateFaq = (idx: number, field: keyof FaqItem, value: string) => {
        setFaq(prev => prev.map((f, i) => i === idx ? { ...f, [field]: value } : f))
    }

    // ========== Plan helpers ==========
    const updatePlan = (idx: number, field: string, value: unknown) => {
        setPlans(prev => prev.map((p, i) => i === idx ? { ...p, [field]: value } : p))
    }
    const updatePlanFeature = (planIdx: number, featureIdx: number, value: string) => {
        setPlans(prev => prev.map((p, i) => {
            if (i !== planIdx) return p
            const features = [...p.features]
            features[featureIdx] = value
            return { ...p, features }
        }))
    }
    const addPlanFeature = (planIdx: number) => {
        setPlans(prev => prev.map((p, i) =>
            i === planIdx ? { ...p, features: [...p.features, ''] } : p
        ))
    }
    const removePlanFeature = (planIdx: number, featureIdx: number) => {
        setPlans(prev => prev.map((p, i) => {
            if (i !== planIdx) return p
            return { ...p, features: p.features.filter((_, fi) => fi !== featureIdx) }
        }))
    }

    // ========== Review helpers ==========
    const addReview = () => {
        setReviews(prev => [...prev, {
            name: '', role: '', content: '', rating: 5,
            avatar_url: null, is_visible: true, sort_order: prev.length, isNew: true,
        }])
    }
    const updateReview = (idx: number, field: string, value: unknown) => {
        setReviews(prev => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r))
    }
    const removeReview = (idx: number) => {
        const review = reviews[idx]
        if (review.id && !review.isNew) {
            setDeletedReviewIds(prev => [...prev, review.id!])
        }
        setReviews(prev => prev.filter((_, i) => i !== idx))
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
        { key: 'hero', label: 'Hero', icon: Type },
        { key: 'features', label: 'ฟีเจอร์', icon: Zap },
        { key: 'how_it_works', label: 'การทำงาน', icon: ClipboardList },
        { key: 'pricing', label: 'ราคา', icon: DollarSign },
        { key: 'reviews', label: 'รีวิว', icon: Star },
        { key: 'faq', label: 'FAQ', icon: HelpCircle },
        { key: 'cta', label: 'CTA', icon: FileText },
        { key: 'contact', label: 'ติดต่อ', icon: MapPin },
    ]

    return (
        <div className="space-y-5 animate-fade-in pb-8">
            {/* Header */}
            <div>
                <h2 className="text-2xl font-bold text-surface-900">จัดการเว็บไซต์</h2>
                <p className="text-surface-500 text-sm mt-1">แก้ไขเนื้อหาที่แสดงหน้าเว็บไซต์หลัก</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
                {tabs.map(t => (
                    <button
                        key={t.key}
                        onClick={() => setTab(t.key)}
                        className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex-shrink-0 ${tab === t.key
                            ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                            : 'bg-white text-surface-500 hover:text-surface-700 shadow-card'
                            }`}
                    >
                        <t.icon className="w-4 h-4" />
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ==================== Hero ==================== */}
            {tab === 'hero' && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                        <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                            <Type className="w-4 h-4 text-primary-500" />
                            ส่วน Hero
                        </h3>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">หัวข้อหลัก</label>
                            <input type="text" value={heroTitle} onChange={e => setHeroTitle(e.target.value)}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">ข้อความเน้น</label>
                            <input type="text" value={heroHighlight} onChange={e => setHeroHighlight(e.target.value)}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">คำอธิบาย</label>
                            <textarea value={heroSubtitle} onChange={e => setHeroSubtitle(e.target.value)} rows={3}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm resize-none" />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">ปุ่มหลัก</label>
                                <input type="text" value={heroCta} onChange={e => setHeroCta(e.target.value)}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">ปุ่มรอง</label>
                                <input type="text" value={heroCtaSecondary} onChange={e => setHeroCtaSecondary(e.target.value)}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ==================== Features ==================== */}
            {tab === 'features' && (
                <div className="space-y-4">
                    {features.map((item, i) => (
                        <div key={i} className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                            <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                                <Zap className="w-4 h-4 text-primary-500" />
                                ฟีเจอร์ที่ {i + 1}
                            </h3>
                            <div className="grid sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">หัวข้อ</label>
                                    <input type="text" value={item.title} onChange={e => updateFeature(i, 'title', e.target.value)}
                                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">ไอคอน (Lucide name)</label>
                                    <input type="text" value={item.icon} onChange={e => updateFeature(i, 'icon', e.target.value)}
                                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                                </div>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">คำอธิบาย</label>
                                <input type="text" value={item.desc} onChange={e => updateFeature(i, 'desc', e.target.value)}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">Class สี (bg-gradient...)</label>
                                <input type="text" value={item.color} onChange={e => updateFeature(i, 'color', e.target.value)}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm font-mono text-xs" />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ==================== How It Works ==================== */}
            {tab === 'how_it_works' && (
                <div className="space-y-4">
                    {howItWorks.map((item, i) => (
                        <div key={i} className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                            <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                                <ClipboardList className="w-4 h-4 text-primary-500" />
                                ขั้นตอนที่ {item.step}
                            </h3>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">หัวข้อ</label>
                                <input type="text" value={item.title} onChange={e => updateHowItWorks(i, 'title', e.target.value)}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">คำอธิบาย</label>
                                <textarea value={item.desc} onChange={e => updateHowItWorks(i, 'desc', e.target.value)} rows={2}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm resize-none" />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ==================== Pricing ==================== */}
            {tab === 'pricing' && (
                <div className="space-y-4">
                    {plans.map((plan, pi) => (
                        <div key={pi} className={`bg-white rounded-2xl p-5 shadow-card space-y-4 ${plan.highlighted ? 'ring-2 ring-primary-500/30' : ''}`}>
                            <div className="flex items-center justify-between">
                                <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                                    <DollarSign className="w-4 h-4 text-primary-500" />
                                    แพ็กเกจ {pi + 1}
                                </h3>
                                <button onClick={() => updatePlan(pi, 'highlighted', !plan.highlighted)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${plan.highlighted ? 'bg-primary-100 text-primary-600' : 'bg-surface-100 text-surface-500'}`}>
                                    {plan.highlighted ? '⭐ แนะนำ' : 'ตั้งเป็นแนะนำ'}
                                </button>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">ชื่อแพ็กเกจ</label>
                                <input type="text" value={plan.name} onChange={e => updatePlan(pi, 'name', e.target.value)}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">ราคา/เดือน</label>
                                    <input type="number" value={plan.monthlyPrice} onChange={e => updatePlan(pi, 'monthlyPrice', Number(e.target.value))}
                                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">ราคา/ปี</label>
                                    <input type="number" value={plan.yearlyPrice} onChange={e => updatePlan(pi, 'yearlyPrice', Number(e.target.value))}
                                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                                </div>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-2 block">ฟีเจอร์</label>
                                <div className="space-y-2">
                                    {plan.features.map((feat, fi) => (
                                        <div key={fi} className="flex items-center gap-2">
                                            <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                                            <input type="text" value={feat} onChange={e => updatePlanFeature(pi, fi, e.target.value)}
                                                className="flex-1 px-3 py-2 bg-surface-50 border border-surface-200 rounded-lg text-sm" />
                                            <button onClick={() => removePlanFeature(pi, fi)} className="text-red-400 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                                        </div>
                                    ))}
                                    <button onClick={() => addPlanFeature(pi)} className="text-primary-500 text-xs flex items-center gap-1 mt-2">
                                        <Plus className="w-3 h-3" /> เพิ่มฟีเจอร์
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ==================== Reviews ==================== */}
            {tab === 'reviews' && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-surface-500">{reviews.length} รีวิว</p>
                        <button onClick={addReview} className="flex items-center gap-1.5 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-xl hover:bg-primary-600">
                            <Plus className="w-4 h-4" /> เพิ่มรีวิว
                        </button>
                    </div>
                    {reviews.map((review, ri) => (
                        <div key={review.id || ri} className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-surface-700">รีวิว #{ri + 1}</span>
                                <div className="flex items-center gap-2">
                                    <button onClick={() => updateReview(ri, 'is_visible', !review.is_visible)}
                                        className={`p-2 rounded-lg ${review.is_visible ? 'text-emerald-500 bg-emerald-50' : 'text-surface-400 bg-surface-50'}`}>
                                        {review.is_visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                    </button>
                                    <button onClick={() => removeReview(ri)} className="p-2 rounded-lg text-red-400 hover:bg-red-50">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <input type="text" value={review.name} onChange={e => updateReview(ri, 'name', e.target.value)} placeholder="ชื่อ" className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                                <input type="text" value={review.role} onChange={e => updateReview(ri, 'role', e.target.value)} placeholder="ตำแหน่ง" className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <textarea value={review.content} onChange={e => updateReview(ri, 'content', e.target.value)} placeholder="ข้อความ" rows={2} className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm resize-none" />
                            <div className="flex gap-1">
                                {[1, 2, 3, 4, 5].map(s => (
                                    <button key={s} onClick={() => updateReview(ri, 'rating', s)} className="p-1 hover:scale-110 transition-transform">
                                        <Star className={`w-5 h-5 ${s <= review.rating ? 'text-amber-400 fill-amber-400' : 'text-surface-300'}`} />
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ==================== FAQ ==================== */}
            {tab === 'faq' && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <p className="text-sm text-surface-500">{faq.length} คำถาม</p>
                        <button onClick={addFaq} className="flex items-center gap-1.5 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-xl hover:bg-primary-600">
                            <Plus className="w-4 h-4" /> เพิ่มคำถาม
                        </button>
                    </div>
                    {faq.map((item, i) => (
                        <div key={i} className="bg-white rounded-2xl p-5 shadow-card space-y-4 relative group">
                            <button onClick={() => removeFaq(i)} className="absolute top-4 right-4 text-surface-300 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Trash2 className="w-4 h-4" />
                            </button>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">คำถาม</label>
                                <input type="text" value={item.question} onChange={e => updateFaq(i, 'question', e.target.value)}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">คำตอบ</label>
                                <textarea value={item.answer} onChange={e => updateFaq(i, 'answer', e.target.value)} rows={2}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm resize-none" />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ==================== CTA ==================== */}
            {tab === 'cta' && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                        <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-primary-500" />
                            ส่วน Call to Action
                        </h3>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">หัวข้อ</label>
                            <input type="text" value={ctaTitle} onChange={e => setCtaTitle(e.target.value)}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">คำอธิบาย</label>
                            <input type="text" value={ctaSubtitle} onChange={e => setCtaSubtitle(e.target.value)}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                        </div>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">ข้อความปุ่ม</label>
                            <input type="text" value={ctaButton} onChange={e => setCtaButton(e.target.value)}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                        </div>
                    </div>
                </div>
            )}

            {/* ==================== Contact ==================== */}
            {tab === 'contact' && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl p-5 shadow-card space-y-4">
                        <h3 className="font-semibold text-surface-900 flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-primary-500" />
                            ข้อมูลติดต่อ (Footer)
                        </h3>
                        <div>
                            <label className="text-sm font-medium text-surface-600 mb-1.5 block">ที่อยู่</label>
                            <textarea value={contact.address} onChange={e => setContact({ ...contact, address: e.target.value })} rows={3}
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm resize-none" />
                        </div>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">เบอร์โทร</label>
                                <input type="text" value={contact.phone} onChange={e => setContact({ ...contact, phone: e.target.value })}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">อีเมล</label>
                                <input type="text" value={contact.email} onChange={e => setContact({ ...contact, email: e.target.value })}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">Line ID</label>
                                <input type="text" value={contact.line} onChange={e => setContact({ ...contact, line: e.target.value })}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">Facebook</label>
                                <input type="text" value={contact.facebook} onChange={e => setContact({ ...contact, facebook: e.target.value })}
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm" />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Save Button */}
            <div className="fixed bottom-6 right-6 z-10 sm:static sm:mt-8">
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-4 px-8 rounded-full sm:rounded-xl shadow-float hover:shadow-card-hover hover:scale-105 transition-all duration-300 flex items-center gap-2 disabled:opacity-70 disabled:hover:scale-100"
                >
                    {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    <span className="hidden sm:inline">บันทึกการเปลี่ยนแปลง</span>
                    <span className="sm:hidden">บันทึก</span>
                </button>
            </div>

            <a href="/" target="_blank" className="block text-center text-sm text-primary-500 font-medium hover:underline mt-4">
                ดูหน้าเว็บไซต์จริง
            </a>
        </div>
    )
}
