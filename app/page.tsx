'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  UtensilsCrossed, QrCode, ClipboardList, Timer, ArrowRight, ChefHat, Smartphone,
  Star, Check, Crown, Zap, Shield
} from 'lucide-react'
import { supabase } from '@/lib/supabase'

// ========== Default content (fallback if DB is empty) ==========
const defaultHero = {
  title: 'สั่งอาหารง่ายๆ',
  titleHighlight: 'แค่สแกน QR Code',
  subtitle: 'ช่วยร้านอาหารขายได้ง่ายขึ้น ลูกค้าสแกน QR ดูเมนู สั่งจากมือถือ ร้านค้าจัดการออเดอร์และคิวได้สะดวก',
  ctaPrimary: 'เปิดร้านเลย',
  ctaSecondary: 'เข้าสู่ระบบ',
}

const defaultPricingPlans = [
  {
    name: 'ฟรี',
    icon: 'Zap',
    monthlyPrice: 0,
    yearlyPrice: 0,
    highlighted: false,
    features: ['เมนูไม่จำกัด', 'QR Code 1 โต๊ะ', 'รับออเดอร์พื้นฐาน', 'รายงานรายวัน'],
  },
  {
    name: 'Pro',
    icon: 'Crown',
    monthlyPrice: 299,
    yearlyPrice: 2499,
    highlighted: true,
    features: ['ทุกอย่างใน ฟรี', 'QR Code ไม่จำกัดโต๊ะ', 'ระบบจัดคิวอัจฉริยะ', 'รายงานวิเคราะห์', 'แจ้งเตือน Real-time', 'Addon ตัวเลือกเมนู'],
  },
  {
    name: 'Enterprise',
    icon: 'Shield',
    monthlyPrice: 799,
    yearlyPrice: 6999,
    highlighted: false,
    features: ['ทุกอย่างใน Pro', 'หลายสาขา', 'API เชื่อมต่อระบบ', 'Support ตลอด 24 ชม.', 'Custom branding', 'ระบบสมาชิกลูกค้า'],
  },
]

const defaultReviews = [
  {
    id: '1',
    name: 'คุณสมชาย',
    role: 'เจ้าของร้านข้าวแกง',
    content: 'ใช้ง่ายมาก ลูกค้าสแกน QR สั่งเองได้เลย ไม่ต้องจ้างพนักงานเพิ่ม ยอดขายเพิ่มขึ้น 30%!',
    rating: 5,
    avatar_url: null,
  },
  {
    id: '2',
    name: 'คุณนิดา',
    role: 'ร้านกาแฟ Nida Café',
    content: 'ระบบคิวดีมาก ลูกค้าไม่ต้องรอนาน ร้านจัดการออเดอร์ได้ง่ายขึ้น ประทับใจค่ะ',
    rating: 5,
    avatar_url: null,
  },
  {
    id: '3',
    name: 'คุณวิทย์',
    role: 'ร้านอาหารตามสั่ง',
    content: 'เมื่อก่อนจดออเดอร์มือ ผิดบ่อย ตอนนี้ลูกค้าสั่งเองได้ ไม่ผิดพลาดแล้ว แถมดูรายงานยอดขายได้ด้วย',
    rating: 4,
    avatar_url: null,
  },
]

const defaultCta = {
  title: 'พร้อมเปิดร้านออนไลน์แล้วหรือยัง?',
  subtitle: 'เริ่มต้นใช้งานฟรี ไม่มีค่าบริการรายเดือน',
  buttonText: 'สมัครเปิดร้าน',
}

const defaultFeatures = [
  {
    icon: 'QrCode',
    title: 'สแกน QR สั่งได้เลย',
    desc: 'ลูกค้าสแกน QR Code บนโต๊ะ ดูเมนูและสั่งอาหารจากมือถือ',
    color: 'from-primary-400 to-primary-600',
  },
  {
    icon: 'UtensilsCrossed',
    title: 'จัดการเมนูง่าย',
    desc: 'เพิ่ม แก้ไข ลบเมนู เปลี่ยนราคา ตั้งสถานะหมดได้ทันที',
    color: 'from-emerald-400 to-emerald-600',
  },
  {
    icon: 'ClipboardList',
    title: 'ดูออเดอร์ Real-time',
    desc: 'ออเดอร์เข้ามาทันที อัปเดตสถานะ กำลังทำ → พร้อมเสิร์ฟ',
    color: 'from-blue-400 to-blue-600',
  },
  {
    icon: 'Timer',
    title: 'ระบบจัดคิว',
    desc: 'บอกลูกค้าว่าคิวที่เท่าไหร่ รอกี่นาที จัดการคิวสะดวก',
    color: 'from-violet-400 to-violet-600',
  },
]

const defaultHowItWorks = [
  { step: '1', title: 'เปิดร้าน', desc: 'สมัครสมาชิก ใส่ชื่อร้าน เพิ่มเมนูอาหาร' },
  { step: '2', title: 'สร้าง QR Code', desc: 'พิมพ์ QR Code วางบนโต๊ะ หรือแปะหน้าร้าน' },
  { step: '3', title: 'รับออเดอร์', desc: 'ลูกค้าสแกนสั่ง ออเดอร์เข้ามาทันที เริ่มทำเลย!' },
]

const defaultFaq = [
  { question: 'มีค่าบริการรายเดือนไหม?', answer: 'เรามีแพ็กเกจฟรีสำหรับร้านขนาดเล็ก และแพ็กเกจ Pro/Enterprise สำหรับร้านที่ต้องการฟีเจอร์เพิ่มเติม' },
  { question: 'ต้องซื้ออุปกรณ์เพิ่มไหม?', answer: 'ไม่ต้องครับ สามารถใช้งานผ่านมือถือ Tablet หรือคอมพิวเตอร์ที่มีอยู่ได้เลย' },
  { question: 'ลูกค้าต้องโหลดแอปไหม?', answer: 'ไม่ต้องครับ ลูกค้าสแกน QR Code แล้วสั่งผ่านเว็บเบราว์เซอร์ได้ทันที' },
]

const defaultContact = {
  address: '123 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110',
  phone: '02-123-4567',
  email: 'contact@smeorder.com',
  line: '@smeorder',
  facebook: 'SME Order',
}

const iconMap: Record<string, React.ElementType> = {
  Zap, Crown, Shield, QrCode, UtensilsCrossed, ClipboardList, Timer, Smartphone, ChefHat
}

export default function Home() {
  const [isYearly, setIsYearly] = useState(false)
  const [hero, setHero] = useState(defaultHero)
  const [pricingPlans, setPricingPlans] = useState(defaultPricingPlans)
  const [reviews, setReviews] = useState(defaultReviews)
  const [cta, setCta] = useState(defaultCta)

  // New dynamic sections
  const [features, setFeatures] = useState(defaultFeatures)
  const [howItWorks, setHowItWorks] = useState(defaultHowItWorks)
  const [faq, setFaq] = useState(defaultFaq)
  const [contact, setContact] = useState(defaultContact)

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null)

  useEffect(() => {
    loadLandingContent()
    loadReviews()
  }, [])

  const loadLandingContent = async () => {
    try {
      const { data } = await supabase.from('landing_content').select('*')
      if (!data || data.length === 0) return

      data.forEach((item: { id: string; content: Record<string, unknown> }) => {
        if (item.id === 'hero') setHero({ ...defaultHero, ...item.content })
        if (item.id === 'pricing') {
          const plans = item.content.plans as typeof defaultPricingPlans | undefined
          if (plans && Array.isArray(plans) && plans.length > 0) setPricingPlans(plans)
        }
        if (item.id === 'cta') setCta({ ...defaultCta, ...item.content })

        // New sections
        if (item.id === 'features') {
          const f = item.content as { items?: typeof defaultFeatures }
          if (f.items && Array.isArray(f.items)) setFeatures(f.items)
        }
        if (item.id === 'how_it_works') {
          const h = item.content as { steps?: typeof defaultHowItWorks }
          if (h.steps && Array.isArray(h.steps)) setHowItWorks(h.steps)
        }
        if (item.id === 'faq') {
          const f = item.content as { items?: typeof defaultFaq }
          if (f.items && Array.isArray(f.items)) setFaq(f.items)
        }
        if (item.id === 'contact') setContact({ ...defaultContact, ...item.content })
      })
    } catch {
      // Use defaults silently
    }
  }

  const loadReviews = async () => {
    try {
      const { data } = await supabase
        .from('reviews')
        .select('*')
        .eq('is_visible', true)
        .order('sort_order')
      if (data && data.length > 0) setReviews(data)
    } catch {
      // Use defaults
    }
  }

  return (
    <div className="min-h-screen bg-surface-50 font-sans">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-500 via-primary-600 to-primary-700 text-white">
        {/* Decorative circles */}
        <div className="absolute -top-20 -right-20 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -left-32 w-80 h-80 bg-white/5 rounded-full blur-3xl" />

        <div className="relative max-w-5xl mx-auto px-4 py-20 sm:py-28">
          <div className="text-center animate-fade-in">
            <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm rounded-full px-4 py-2 mb-6 text-sm font-medium">
              <ChefHat className="w-4 h-4" />
              ระบบสั่งอาหารสำหรับร้านค้า SME
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6 leading-tight">
              {hero.title}
              <br />
              <span className="text-primary-100">{hero.titleHighlight}</span>
            </h1>
            <p className="text-lg sm:text-xl text-primary-100 mb-10 max-w-2xl mx-auto leading-relaxed">
              {hero.subtitle}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/register"
                className="group flex items-center gap-2 bg-white text-primary-600 font-semibold px-8 py-4 rounded-2xl text-lg shadow-float hover:shadow-card-hover transition-all duration-300 hover:-translate-y-0.5"
              >
                {hero.ctaPrimary}
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                href="/login"
                className="flex items-center gap-2 bg-white/15 backdrop-blur-sm font-medium px-8 py-4 rounded-2xl text-lg border border-white/20 hover:bg-white/25 transition-all duration-300"
              >
                <Smartphone className="w-5 h-5" />
                {hero.ctaSecondary}
              </Link>
            </div>
          </div>
        </div>

        {/* Wave separator */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 80" fill="none" className="w-full">
            <path d="M0 80L60 74.7C120 69 240 59 360 53.3C480 48 600 48 720 53.3C840 59 960 69 1080 69.3C1200 69 1320 59 1380 53.3L1440 48V80H1380C1320 80 1200 80 1080 80C960 80 840 80 720 80C600 80 480 80 360 80C240 80 120 80 60 80H0Z" fill="var(--color-surface-50)" />
          </svg>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-5xl mx-auto px-4 py-16 sm:py-24">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
            ทำไมต้องใช้ SME Order?
          </h2>
          <p className="text-lg text-surface-500 max-w-2xl mx-auto">
            ระบบออกแบบมาให้ใช้ง่าย ไม่ซับซ้อน เหมาะกับร้านอาหารทุกขนาด
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((feature, i) => {
            const Icon = iconMap[feature.icon] || Zap
            return (
              <div
                key={i}
                className="group p-6 bg-white rounded-2xl shadow-card hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1 animate-slide-up"
                style={{ animationDelay: `${i * 100}ms` }}
              >
                <div className={`w-14 h-14 bg-gradient-to-br ${feature.color} rounded-xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-300 shadow-sm`}>
                  <Icon className="w-7 h-7 text-white" />
                </div>
                <h3 className="text-lg font-semibold text-surface-900 mb-2">{feature.title}</h3>
                <p className="text-sm text-surface-500 leading-relaxed">{feature.desc}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-white py-16 sm:py-24">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
              ใช้งานง่ายมาก 3 ขั้นตอน
            </h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-8 sm:gap-12">
            {howItWorks.map((item, i) => (
              <div key={i} className="text-center group">
                <div className="w-16 h-16 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-5 text-2xl font-bold text-white shadow-lg group-hover:scale-110 transition-transform duration-300">
                  {item.step}
                </div>
                <h3 className="text-xl font-semibold text-surface-900 mb-3">{item.title}</h3>
                <p className="text-surface-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-4 py-16 sm:py-24">
        <div className="text-center mb-12 animate-fade-in">
          <h2 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
            แพ็กเกจราคา
          </h2>
          <p className="text-lg text-surface-500 max-w-2xl mx-auto mb-8">
            เลือกแผนที่เหมาะกับร้านคุณ เริ่มต้นฟรี อัปเกรดเมื่อพร้อม
          </p>

          {/* Monthly / Yearly toggle */}
          <div className="inline-flex items-center gap-3 bg-white rounded-full p-1.5 shadow-card">
            <button
              onClick={() => setIsYearly(false)}
              className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 ${!isYearly ? 'bg-primary-500 text-white shadow-lg' : 'text-surface-500 hover:text-surface-700'}`}
            >
              รายเดือน
            </button>
            <button
              onClick={() => setIsYearly(true)}
              className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center gap-1.5 ${isYearly ? 'bg-primary-500 text-white shadow-lg' : 'text-surface-500 hover:text-surface-700'}`}
            >
              รายปี
              <span className={`text-xs px-2 py-0.5 rounded-full ${isYearly ? 'bg-white/20' : 'bg-emerald-100 text-emerald-600'}`}>
                ประหยัด 30%
              </span>
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-6 lg:gap-8">
          {pricingPlans.map((plan, i) => {
            const Icon = iconMap[plan.icon] || Zap
            const price = isYearly ? plan.yearlyPrice : plan.monthlyPrice
            return (
              <div
                key={i}
                className={`relative rounded-2xl p-6 sm:p-8 transition-all duration-300 hover:-translate-y-1 animate-slide-up ${plan.highlighted
                  ? 'bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-float ring-4 ring-primary-500/20 scale-[1.02]'
                  : 'bg-white shadow-card hover:shadow-card-hover'
                  }`}
                style={{ animationDelay: `${i * 100}ms` }}
              >
                {plan.highlighted && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-amber-400 text-amber-900 text-xs font-bold px-4 py-1.5 rounded-full shadow-lg">
                      ⭐ แนะนำ
                    </span>
                  </div>
                )}

                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-5 ${plan.highlighted ? 'bg-white/20' : 'bg-primary-50'
                  }`}>
                  <Icon className={`w-6 h-6 ${plan.highlighted ? 'text-white' : 'text-primary-500'}`} />
                </div>

                <h3 className={`text-xl font-bold mb-2 ${plan.highlighted ? '' : 'text-surface-900'}`}>
                  {plan.name}
                </h3>

                <div className="mb-6">
                  <div className="flex items-baseline gap-1">
                    <span className={`text-4xl font-bold ${plan.highlighted ? '' : 'text-surface-900'}`}>
                      {price === 0 ? 'ฟรี' : `฿${price.toLocaleString()}`}
                    </span>
                    {price > 0 && (
                      <span className={`text-sm ${plan.highlighted ? 'text-primary-100' : 'text-surface-400'}`}>
                        /{isYearly ? 'ปี' : 'เดือน'}
                      </span>
                    )}
                  </div>
                  {isYearly && plan.yearlyPrice > 0 && (
                    <p className={`text-xs mt-1 ${plan.highlighted ? 'text-primary-100' : 'text-surface-400'}`}>
                      เฉลี่ย ฿{Math.round(plan.yearlyPrice / 12).toLocaleString()}/เดือน
                    </p>
                  )}
                </div>

                <ul className="space-y-3 mb-8">
                  {plan.features.map((feature, fi) => (
                    <li key={fi} className="flex items-start gap-2.5">
                      <Check className={`w-4 h-4 mt-0.5 shrink-0 ${plan.highlighted ? 'text-primary-100' : 'text-emerald-500'}`} />
                      <span className={`text-sm ${plan.highlighted ? 'text-primary-50' : 'text-surface-600'}`}>
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  href="/register"
                  className={`block text-center font-semibold py-3.5 rounded-xl transition-all duration-300 ${plan.highlighted
                    ? 'bg-white text-primary-600 hover:bg-primary-50 shadow-lg'
                    : 'bg-primary-50 text-primary-600 hover:bg-primary-100'
                    }`}
                >
                  {price === 0 ? 'เริ่มใช้ฟรี' : 'เลือกแผนนี้'}
                </Link>
              </div>
            )
          })}
        </div>
      </section>

      {/* Reviews */}
      <section className="bg-white py-16 sm:py-24">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-12 animate-fade-in">
            <h2 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
              ลูกค้าพูดถึงเรา
            </h2>
            <p className="text-lg text-surface-500 max-w-2xl mx-auto">
              ร้านอาหารกว่าร้อยร้านเลือกใช้ SME Order
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {reviews.map((review, i) => (
              <div
                key={review.id || i}
                className="group p-6 bg-surface-50 rounded-2xl hover:bg-white hover:shadow-card-hover transition-all duration-300 animate-slide-up"
                style={{ animationDelay: `${i * 100}ms` }}
              >
                {/* Stars */}
                <div className="flex gap-0.5 mb-4">
                  {Array.from({ length: 5 }).map((_, si) => (
                    <Star
                      key={si}
                      className={`w-4 h-4 ${si < review.rating ? 'text-amber-400 fill-amber-400' : 'text-surface-300'}`}
                    />
                  ))}
                </div>

                {/* Content */}
                <p className="text-surface-600 text-sm leading-relaxed mb-5">
                  &ldquo;{review.content}&rdquo;
                </p>

                {/* Author */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                    {review.avatar_url ? (
                      <img src={review.avatar_url} alt={review.name} className="w-full h-full object-cover rounded-full" />
                    ) : (
                      review.name?.charAt(0) || '?'
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-surface-900 text-sm">{review.name}</p>
                    {review.role && (
                      <p className="text-xs text-surface-400">{review.role}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-3xl mx-auto px-4 py-16 sm:py-24">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold text-surface-900 mb-4">
            คำถามที่พบบ่อย
          </h2>
        </div>
        <div className="space-y-4">
          {faq.map((item, i) => (
            <div key={i} className="bg-white rounded-2xl overflow-hidden shadow-card hover:shadow-card-hover transition-all">
              <button
                onClick={() => setOpenFaqIndex(openFaqIndex === i ? null : i)}
                className="w-full flex items-center justify-between p-6 text-left font-semibold text-surface-900"
              >
                <span>{item.question}</span>
                <ArrowRight className={`w-5 h-5 transition-transform duration-300 ${openFaqIndex === i ? 'rotate-90 text-primary-500' : 'text-surface-400'}`} />
              </button>
              <div className={`overflow-hidden transition-all duration-300 ${openFaqIndex === i ? 'max-h-96' : 'max-h-0'}`}>
                <div className="px-6 pb-6 text-surface-600 leading-relaxed">
                  {item.answer}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-5xl mx-auto px-4 py-16 sm:py-24">
        <div className="bg-gradient-to-br from-primary-500 to-primary-700 rounded-3xl p-8 sm:p-12 text-center text-white relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
          <h2 className="text-2xl sm:text-3xl font-bold mb-4 relative">
            {cta.title}
          </h2>
          <p className="text-primary-100 mb-8 max-w-md mx-auto relative">
            {cta.subtitle}
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 bg-white text-primary-600 font-semibold px-8 py-4 rounded-2xl text-lg shadow-float hover:shadow-card-hover transition-all duration-300 hover:-translate-y-0.5 relative"
          >
            {cta.buttonText}
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface-900 text-surface-300 py-12 sm:py-16">
        <div className="max-w-5xl mx-auto px-4 grid sm:grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 text-white font-bold text-xl mb-4">
              <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center">
                <ChefHat className="w-5 h-5 text-white" />
              </div>
              SME Order
            </div>
            <p className="text-sm leading-relaxed max-w-xs mb-6">
              ระบบสั่งอาหาร QR Code ที่ช่วยให้ร้านอาหารของคุณจัดการง่ายขึ้น ลดต้นทุน เพิ่มยอดขาย
            </p>
          </div>

          <div>
            <h4 className="text-white font-bold mb-4">ติดต่อเรา</h4>
            <ul className="space-y-3 text-sm">
              <li>{contact.address}</li>
              <li>โทร: {contact.phone}</li>
              <li>อีเมล: {contact.email}</li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-bold mb-4">ติดตามเรา</h4>
            <ul className="space-y-3 text-sm">
              {contact.facebook && <li>Facebook: {contact.facebook}</li>}
              {contact.line && <li>Line: {contact.line}</li>}
            </ul>
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-4 mt-12 pt-8 border-t border-surface-800 text-center text-xs">
          <p>© 2026 SME Order — ระบบสั่งอาหารสำหรับร้านค้า SME</p>
        </div>
      </footer>
    </div>
  )
}
