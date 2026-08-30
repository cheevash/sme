'use client'

import { useState } from 'react'
import Link from 'next/link'
import { UtensilsCrossed, Mail, ArrowRight, ArrowLeft, MessageCircle } from 'lucide-react'

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('')
    const [sent, setSent] = useState(false)

    const handleReset = (e: React.FormEvent) => {
        e.preventDefault()
        if (!email.trim()) return
        // No email provider is configured yet, so we can't actually deliver a reset link.
        // Show an honest message instead of a fake "email sent" confirmation.
        setSent(true)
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
                    <p className="text-primary-100 mt-1">ยังไม่รองรับการรีเซ็ตรหัสผ่านอัตโนมัติ</p>
                </div>

                {sent ? (
                    <div className="bg-white rounded-3xl p-6 shadow-float text-center space-y-4">
                        <div className="w-16 h-16 bg-amber-100 rounded-2xl flex items-center justify-center mx-auto">
                            <MessageCircle className="w-8 h-8 text-amber-600" />
                        </div>
                        <h2 className="text-lg font-bold text-surface-900">กรุณาติดต่อผู้ดูแลระบบ</h2>
                        <p className="text-sm text-surface-500">
                            ระบบยังไม่รองรับการส่งอีเมลรีเซ็ตรหัสผ่านอัตโนมัติ<br />
                            กรุณาติดต่อผู้ดูแลระบบเพื่อขอรีเซ็ตรหัสผ่านให้บัญชี<br />
                            <span className="font-medium text-surface-700">{email}</span>
                        </p>
                        <Link href="/login" className="inline-flex items-center gap-1 text-primary-600 font-medium text-sm hover:underline">
                            <ArrowLeft className="w-4 h-4" />
                            กลับหน้าเข้าสู่ระบบ
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={handleReset} className="bg-white rounded-3xl p-6 shadow-float space-y-5">
                        <div className="bg-amber-50 text-amber-700 text-xs rounded-xl p-3">
                            ตอนนี้ระบบยังไม่มีบริการส่งอีเมลรีเซ็ตรหัสผ่าน กรอกอีเมลไว้เพื่อแจ้งผู้ดูแลระบบ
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

                        <button
                            type="submit"
                            className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all duration-300 flex items-center justify-center gap-2 shadow-lg shadow-primary-500/25"
                        >
                            ดูวิธีติดต่อผู้ดูแลระบบ
                            <ArrowRight className="w-4 h-4" />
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
