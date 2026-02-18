'use client'

import { usePathname } from 'next/navigation'

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="min-h-screen bg-surface-50">
            {children}
        </div>
    )
}
