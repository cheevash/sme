'use client'

import { useState } from 'react'
import Link from 'next/link'
import { UtensilsCrossed, Mail, ArrowRight, ArrowLeft } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('')
    const [loading, setLoading] = useState(false)
    const [sent, setSent] = useState(false)

    const handleReset = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!email.trim()) {
            toast.error('กรุณาใส่อีเมล')
            return
        }

        setLoading(true)
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/login`,
            })

            if (error) {
                toast.error(error.message)
                setLoading(false)
                return
            }

            setSent(true)
            toast.success('ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว')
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
                    <h1 className="text-2xl font-bold text-white">ลืมรหัสผ่าน</h1>
                    <p className="text-primary-100 mt-1">ระบุอีเมลเพื่อรีเซ็ตรหัสผ่าน</p>
                </div>

                {sent ? (
                    <div className="bg-white rounded-3xl p-6 shadow-float text-center space-y-4">
                        <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto">
                            <Mail className="w-8 h-8 text-emerald-600" />
                        </div>
                        <h2 className="text-lg font-bold text-surface-900">ส่งอีเมลแล้ว!</h2>
                        <p className="text-sm text-surface-500">
                            เราได้ส่งลิงก์รีเซ็ตรหัสผ่านไปที่<br />
                            <span className="font-medium text-surface-700">{email}</span>
                        </p>
                        <p className="text-xs text-surface-400">กรุณาตรวจสอบในกล่อง inbox หรือ spam</p>
                        <Link href="/login" className="inline-flex items-center gap-1 text-primary-600 font-medium text-sm hover:underline">
                            <ArrowLeft className="w-4 h-4" />
                            กลับหน้าเข้าสู่ระบบ
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={handleReset} className="bg-white rounded-3xl p-6 shadow-float space-y-5">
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

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-primary-500/25 disabled:opacity-60"
                        >
                            {loading ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <>
                                    ส่งลิงก์รีเซ็ต
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </button>

                        <p className="text-sm text-center text-surface-500">
                            <Link href="/login" className="text-primary-600 font-medium hover:underline">
                                กลับไปเข้าสู่ระบบ
                            </Link>
                        </p>
                    </form>
                )}
            </div>
        </div>
    )
}
