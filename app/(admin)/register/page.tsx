'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { UtensilsCrossed, Mail, Lock, Store, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'

export default function RegisterPage() {
    const router = useRouter()
    const [shopName, setShopName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!shopName.trim()) {
            toast.error('กรุณาใส่ชื่อร้าน')
            return
        }
        if (!email.trim()) {
            toast.error('กรุณาใส่อีเมล')
            return
        }
        if (password.length < 6) {
            toast.error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
            return
        }

        setLoading(true)

        try {
            // 1. Sign up user
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email,
                password,
            })

            if (authError) {
                toast.error(authError.message)
                setLoading(false)
                return
            }

            if (!authData.user) {
                toast.error('สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่')
                setLoading(false)
                return
            }

            // 2. Create shop for this user
            const { error: shopError } = await supabase.from('shops').insert({
                owner_id: authData.user.id,
                name: shopName.trim(),
                description: '',
                is_open: true,
                avg_prep_time: 15,
            })

            if (shopError) {
                toast.error('สร้างร้านค้าไม่สำเร็จ: ' + shopError.message)
                setLoading(false)
                return
            }

            toast.success('สมัครสมาชิกสำเร็จ! 🎉')
            router.push('/dashboard')
        } catch {
            toast.error('เกิดข้อผิดพลาด กรุณาลองใหม่')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-500 via-primary-600 to-primary-700 flex items-center justify-center px-4">
            <div className="w-full max-w-sm animate-scale-in">
                {/* Logo */}
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <UtensilsCrossed className="w-8 h-8 text-white" />
                    </div>
                    <h1 className="text-2xl font-bold text-white">SME Order</h1>
                    <p className="text-primary-100 mt-1">สมัครเปิดร้าน</p>
                </div>

                {/* Form */}
                <form onSubmit={handleRegister} className="bg-white rounded-3xl p-6 shadow-float space-y-5">
                    <div>
                        <label className="text-sm font-medium text-surface-600 mb-1.5 block">ชื่อร้าน</label>
                        <div className="relative">
                            <Store className="w-4.5 h-4.5 text-surface-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={shopName}
                                onChange={(e) => setShopName(e.target.value)}
                                placeholder="เช่น ครัวคุณแม่"
                                className="w-full pl-11 pr-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-sm font-medium text-surface-600 mb-1.5 block">อีเมล</label>
                        <div className="relative">
                            <Mail className="w-4.5 h-4.5 text-surface-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="your@email.com"
                                className="w-full pl-11 pr-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="text-sm font-medium text-surface-600 mb-1.5 block">รหัสผ่าน</label>
                        <div className="relative">
                            <Lock className="w-4.5 h-4.5 text-surface-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="อย่างน้อย 6 ตัวอักษร"
                                className="w-full pl-11 pr-11 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600"
                            >
                                {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-primary-500/25 disabled:opacity-60"
                    >
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                สมัครสมาชิก
                                <ArrowRight className="w-4 h-4" />
                            </>
                        )}
                    </button>

                    <p className="text-sm text-center text-surface-500">
                        มีบัญชีอยู่แล้ว?{' '}
                        <Link href="/login" className="text-primary-600 font-medium hover:underline">
                            เข้าสู่ระบบ
                        </Link>
                    </p>
                </form>
            </div>
        </div>
    )
}
