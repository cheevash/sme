'use client'

import { useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import { useCartStore } from '@/lib/cart-store'

interface PageProps {
    params: Promise<{ shopId: string; tableId: string }>
}

export default function TableLandingPage({ params }: PageProps) {
    const { shopId, tableId } = use(params)
    const router = useRouter()
    const setTableNumber = useCartStore((s) => s.setTableNumber)

    useEffect(() => {
        const resolve = async () => {
            try {
                const table = await api.get(`/api/public/tables/${tableId}`) as { id: string; shop_id: string; name: string }
                setTableNumber(table.name)
            } catch {
                // Invalid/deleted table QR — proceed without a table number rather than blocking the customer
            }
            router.replace(`/shop/${shopId}`)
        }
        resolve()
    }, [shopId, tableId, setTableNumber, router])

    return (
        <div className="min-h-screen bg-surface-50 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
        </div>
    )
}
