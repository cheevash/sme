'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, UtensilsCrossed, ClipboardList, Users, QrCode, Settings, BarChart3, LogOut, Loader2, Globe, Crown, CreditCard, Menu, X, ChefHat, Tag } from 'lucide-react'
import { AuthProvider, useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import { useState, useEffect, useMemo, useCallback } from 'react'

const navItems = [
    { href: '/dashboard', icon: LayoutDashboard, label: 'แดชบอร์ด' },
    { href: '/menu', icon: UtensilsCrossed, label: 'เมนู' },
    { href: '/orders', icon: ClipboardList, label: 'ออเดอร์' },
    { href: '/kitchen', icon: ChefHat, label: 'ครัว' },
    { href: '/queue', icon: Users, label: 'คิว' },
    { href: '/qrcode', icon: QrCode, label: 'QR Code' },
    { href: '/promotions', icon: Tag, label: 'โปรโมชั่น' },
    { href: '/reports', icon: BarChart3, label: 'รายงาน' },
    { href: '/subscription', icon: Crown, label: 'แพ็กเกจ' },
    { href: '/website', icon: Globe, label: 'เว็บไซต์', adminOnly: true },
    { href: '/admin-payments', icon: CreditCard, label: 'ชำระเงิน', adminOnly: true },
    { href: '/settings', icon: Settings, label: 'ตั้งค่า' },
]

function AdminContent({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const router = useRouter()
    const { user, shop, loading, signOut } = useAuth()
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

    const isAuthPage = pathname === '/login' || pathname === '/register' || pathname === '/forgot-password'
    const handleSignOut = useCallback(async () => {
        await signOut()
        router.push('/')
    }, [signOut, router])

    // Auth check
    useEffect(() => {
        if (!loading && !user && !isAuthPage) {
            router.push('/login')
        }
    }, [user, loading, router, isAuthPage])

    // Real-time order notifications
    useEffect(() => {
        if (!shop?.id) return

        const channel = supabase
            .channel(`global-orders-${shop.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'orders',
                    filter: `shop_id=eq.${shop.id}`,
                },
                (payload) => {
                    // Play sound
                    try {
                        const ctx = new AudioContext()
                        const osc = ctx.createOscillator()
                        const gain = ctx.createGain()
                        osc.connect(gain)
                        gain.connect(ctx.destination)
                        osc.frequency.setValueAtTime(880, ctx.currentTime)
                        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15)
                        gain.gain.setValueAtTime(0.35, ctx.currentTime)
                        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
                        osc.start()
                        osc.stop(ctx.currentTime + 0.5)
                    } catch { /* browser may block */ }

                    // Show notification
                    toast.success(`มีออเดอร์ใหม่! #${payload.new.queue_number}`, {
                        description: `โต๊ะ: ${payload.new.table_number || 'ไม่ระบุ'} | ฿${payload.new.total}`,
                        duration: 5000,
                        action: {
                            label: 'ดูออเดอร์',
                            onClick: () => router.push(`/orders?id=${payload.new.id}`)
                        }
                    })
                }
            )
            .subscribe((status) => {
                if (status === 'CHANNEL_ERROR') {
                    console.warn('Realtime channel error, will retry...')
                }
            })

        return () => {
            try { supabase.removeChannel(channel) } catch { /* AbortError during HMR */ }
        }
    }, [shop?.id, router])

    const visibleNavItems = navItems.filter(item => !item.adminOnly || user?.user_metadata?.role === 'admin')

    const sidebarContent = useMemo(() => (
        <div className="flex flex-col h-full">
            {/* Logo / Shop name */}
            <div className="px-5 py-6 border-b border-surface-200/60">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center shrink-0">
                        <UtensilsCrossed className="w-5 h-5 text-white" />
                    </div>
                    <div className="min-w-0">
                        <p className="font-bold text-surface-900 text-sm leading-tight truncate">
                            {shop?.name || 'ร้านของฉัน'}
                        </p>
                        <p className="text-xs text-surface-400 mt-0.5">จัดการร้าน</p>
                    </div>
                </div>
            </div>

            {/* Nav items */}
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
                {visibleNavItems.map((item) => {
                    const isActive = pathname === item.href
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileSidebarOpen(false)}
                            className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${isActive
                                ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25'
                                : 'text-surface-500 hover:bg-surface-100 hover:text-surface-800'
                                }`}
                        >
                            <item.icon className="w-4.5 h-4.5 shrink-0" style={{ width: '18px', height: '18px' }} />
                            {item.label}
                        </Link>
                    )
                })}
            </nav>

            {/* Sign out */}
            <div className="px-3 py-4 border-t border-surface-200/60">
                <button
                    onClick={handleSignOut}
                    className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-surface-400 hover:bg-red-50 hover:text-red-500 transition-all w-full"
                >
                    <LogOut style={{ width: '18px', height: '18px' }} className="shrink-0" />
                    ออกจากระบบ
                </button>
            </div>
        </div>
    ), [visibleNavItems, pathname, shop?.name, handleSignOut])

    if (isAuthPage) {
        return <>{children}</>
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-surface-50 flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-8 h-8 text-primary-500 animate-spin mx-auto mb-3" />
                    <p className="text-surface-500 text-sm">กำลังโหลด...</p>
                </div>
            </div>
        )
    }

    if (!user) {
        return null
    }

    return (
        <div className="min-h-screen bg-surface-50 flex">
            {/* ── Desktop Sidebar ── */}
            <aside className="hidden lg:flex flex-col w-60 shrink-0 fixed top-0 left-0 h-screen bg-white border-r border-surface-200/60 z-40">
                {sidebarContent}
            </aside>

            {/* ── Mobile: overlay sidebar ── */}
            {mobileSidebarOpen && (
                <div className="lg:hidden fixed inset-0 z-50 flex">
                    <div className="fixed inset-0 bg-black/40" onClick={() => setMobileSidebarOpen(false)} />
                    <aside className="relative w-64 bg-white h-full shadow-xl flex flex-col">
                        <button
                            onClick={() => setMobileSidebarOpen(false)}
                            className="absolute top-4 right-4 p-1.5 rounded-lg text-surface-400 hover:bg-surface-100"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        {sidebarContent}
                    </aside>
                </div>
            )}

            {/* ── Main area ── */}
            <div className="flex-1 flex flex-col lg:ml-60 min-w-0">
                {/* Top bar (mobile: hamburger, desktop: breadcrumb area) */}
                <header className="sticky top-0 z-30 bg-white/80 backdrop-blur border-b border-surface-200/50">
                    <div className="h-14 px-6 flex items-center gap-4">
                        {/* Mobile hamburger */}
                        <button
                            className="lg:hidden p-2 -ml-2 text-surface-500 hover:text-surface-700"
                            onClick={() => setMobileSidebarOpen(true)}
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        {/* Page title from nav */}
                        <span className="text-sm font-semibold text-surface-700">
                            {visibleNavItems.find(n => n.href === pathname)?.label ?? 'จัดการร้าน'}
                        </span>
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 p-6 lg:p-8">
                    <div className="max-w-6xl mx-auto">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    )
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return (
        <AuthProvider>
            <AdminContent>{children}</AdminContent>
        </AuthProvider>
    )
}
