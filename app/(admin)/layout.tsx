'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, UtensilsCrossed, ClipboardList, Users, QrCode, Settings, BarChart3, LogOut, Loader2, Globe, Crown, CreditCard, Menu, X, ChefHat, Tag, Store, Building2, LayoutGrid } from 'lucide-react'
import { AuthProvider, useAuth } from '@/lib/auth-context'
import { toast } from 'sonner'
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'

function CreateShopOnboarding() {
    const { createShop, signOut } = useAuth()
    const router = useRouter()
    const [name, setName] = useState('')
    const [submitting, setSubmitting] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!name.trim()) {
            toast.error('กรุณาใส่ชื่อร้าน')
            return
        }
        setSubmitting(true)
        try {
            await createShop({ name: name.trim() })
            toast.success('สร้างร้านค้าสำเร็จ! 🎉')
        } catch (err: any) {
            toast.error('สร้างร้านค้าไม่สำเร็จ: ' + (err?.message || 'เกิดข้อผิดพลาด'))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="min-h-screen bg-surface-50 flex items-center justify-center px-4">
            <div className="w-full max-w-sm bg-white rounded-3xl shadow-card p-6 space-y-5">
                <div className="text-center">
                    <div className="w-14 h-14 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                        <Store className="w-7 h-7 text-primary-600" />
                    </div>
                    <h2 className="text-lg font-bold text-surface-900">บัญชีนี้ยังไม่มีร้านค้า</h2>
                    <p className="text-sm text-surface-500 mt-1">สร้างร้านค้าของคุณเพื่อเริ่มใช้งาน</p>
                </div>
                <form onSubmit={handleSubmit} className="space-y-3">
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="ชื่อร้านค้า"
                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
                    />
                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all disabled:opacity-60"
                    >
                        {submitting ? 'กำลังสร้าง...' : 'สร้างร้านค้า'}
                    </button>
                </form>
                <button
                    onClick={async () => { await signOut(); router.push('/') }}
                    className="w-full text-center text-sm text-surface-400 hover:text-red-500"
                >
                    ออกจากระบบ
                </button>
            </div>
        </div>
    )
}

const navItems = [
    { href: '/dashboard', icon: LayoutDashboard, label: 'แดชบอร์ด' },
    { href: '/menu', icon: UtensilsCrossed, label: 'เมนู' },
    { href: '/orders', icon: ClipboardList, label: 'ออเดอร์' },
    { href: '/kitchen', icon: ChefHat, label: 'ครัว' },
    { href: '/queue', icon: Users, label: 'คิว' },
    { href: '/qrcode', icon: QrCode, label: 'QR Code' },
    { href: '/tables', icon: LayoutGrid, label: 'โต๊ะ' },
    { href: '/promotions', icon: Tag, label: 'โปรโมชั่น' },
    { href: '/reports', icon: BarChart3, label: 'รายงาน' },
    { href: '/subscription', icon: Crown, label: 'แพ็กเกจ' },
    { href: '/website', icon: Globe, label: 'เว็บไซต์', adminOnly: true },
    { href: '/admin-payments', icon: CreditCard, label: 'ชำระเงิน', adminOnly: true },
    { href: '/admin-tenants', icon: Building2, label: 'จัดการ SaaS', adminOnly: true },
    { href: '/settings', icon: Settings, label: 'ตั้งค่า' },
]

function AdminContent({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const router = useRouter()
    const { user, shop, loading, shopLoading, signOut } = useAuth()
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

    // Real-time order notifications via SignalR
    const hubRef = useRef<import('@microsoft/signalr').HubConnection | null>(null)

    useEffect(() => {
        if (!shop?.id) return
        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
        if (!token) return

        let connection: import('@microsoft/signalr').HubConnection

        const startHub = async () => {
            const { HubConnectionBuilder, LogLevel } = await import('@microsoft/signalr')
            connection = new HubConnectionBuilder()
                .withUrl(`http://localhost:5214/hubs/order?access_token=${token}`)
                .withAutomaticReconnect()
                .configureLogging(LogLevel.Warning)
                .build()

            connection.on('ReceiveOrder', (order) => {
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

                toast.success(`มีออเดอร์ใหม่! #${order.queue_number}`, {
                    description: `โต๊ะ: ${order.table_number || 'ไม่ระบุ'} | ฿${order.total}`,
                    duration: 5000,
                    action: {
                        label: 'ดูออเดอร์',
                        onClick: () => router.push(`/orders`)
                    }
                })
            })

            try {
                await connection.start()
                await connection.invoke('JoinShopGroup', shop.id)
                hubRef.current = connection
            } catch (e) {
                console.warn('SignalR connection failed:', e)
            }
        }

        startHub()

        return () => {
            connection?.stop().catch(() => {})
        }
    }, [shop?.id, router])

    const visibleNavItems = navItems.filter(item => !item.adminOnly || user?.role?.toLowerCase() === 'admin')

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

    if (shopLoading) {
        return (
            <div className="min-h-screen bg-surface-50 flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-8 h-8 text-primary-500 animate-spin mx-auto mb-3" />
                    <p className="text-surface-500 text-sm">กำลังโหลดข้อมูลร้าน...</p>
                </div>
            </div>
        )
    }

    if (!shop) {
        return <CreateShopOnboarding />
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
