'use client'

import { createContext, useContext, useEffect, useState, useMemo, useCallback, ReactNode } from 'react'
import { api } from './api'
import type { Shop, Subscription } from './types'

export interface User {
    id: string;
    email: string;
    role?: string;
}

type ApiShop = Partial<Shop> & { Id?: string; ownerId?: string; OwnerId?: string }

export interface CreateShopData {
    name: string
    description?: string
    is_open?: boolean
    avg_prep_time?: number
}

interface AuthContextType {
    user: User | null
    shop: Shop | null
    subscription: Subscription | null
    loading: boolean
    shopLoading: boolean
    isAdmin: boolean
    signOut: () => void
    signIn: (token: string, user: User) => void
    createShop: (data: CreateShopData) => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    shop: null,
    subscription: null,
    loading: true,
    shopLoading: false,
    isAdmin: false,
    signOut: () => { },
    signIn: () => { },
    createShop: async () => { },
})

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [shop, setShop] = useState<Shop | null>(null)
    const [subscription, setSubscription] = useState<Subscription | null>(null)
    const [loading, setLoading] = useState(true)
    const [shopLoading, setShopLoading] = useState(false)

    const isAdmin = user?.role?.toLowerCase() === 'admin'

    useEffect(() => {
        const initSession = async () => {
            const token = localStorage.getItem('token')
            const storedUser = localStorage.getItem('user')
            if (token && storedUser) {
                try {
                    const raw = JSON.parse(storedUser)
                    // Handle both PascalCase (old) and camelCase/snake_case (new) format
                    const u: User = {
                        id: raw.id || raw.Id || raw.userId || raw.UserId || '',
                        email: raw.email || raw.Email || '',
                        role: raw.role || raw.Role,
                    }
                    if (!u.id) {
                        // If no id found, force re-login
                        localStorage.removeItem('token')
                        localStorage.removeItem('user')
                        setLoading(false)
                        return
                    }
                    setUser(u)
                    // Persist normalized user
                    localStorage.setItem('user', JSON.stringify(u))
                    await fetchShop(u.id)
                } catch (e) {
                    console.error('Session error', e)
                    localStorage.removeItem('token')
                    localStorage.removeItem('user')
                }
            }
            setLoading(false)
        }
        initSession()
    }, [])

    function normalizeShop(raw: ApiShop): Shop {
        return {
            ...raw,
            id: raw.id || raw.Id,
            owner_id: raw.owner_id || raw.ownerId || raw.OwnerId,
        } as Shop
    }

    async function fetchShop(userId: string) {
        if (!userId) { setShop(null); setShopLoading(false); return }
        setShopLoading(true)
        try {
            const shops = await api.get('/api/shops') as ApiShop[]
            // Handle both snake_case (owner_id) and PascalCase (OwnerId) from API
            const myShop = shops.find(s =>
                (s.owner_id && s.owner_id === userId) ||
                (s.ownerId && s.ownerId === userId) ||
                (s.OwnerId && s.OwnerId === userId)
            ) ?? shops[0]
            if (myShop) {
                setShop(normalizeShop(myShop))
            } else {
                console.warn('No shop found for userId:', userId, 'shops returned:', shops)
                setShop(null)
            }
        } catch (e) {
            console.error('Fetch shop error:', e)
            setShop(null)
        } finally {
            setShopLoading(false)
        }
    }

    const createShop = useCallback(async (data: CreateShopData) => {
        const created = await api.post('/api/shops', {
            name: data.name,
            description: data.description ?? '',
            is_open: data.is_open ?? true,
            avg_prep_time: data.avg_prep_time ?? 15,
        }) as ApiShop
        setShop(normalizeShop(created))
    }, [])

    const signIn = useCallback((token: string, u: User) => {
        // Normalize user to always have lowercase 'id'
        const normalized: User = {
            id: u.id,
            email: u.email,
            role: u.role,
        }
        localStorage.setItem('token', token)
        localStorage.setItem('user', JSON.stringify(normalized))
        setUser(normalized)
        fetchShop(normalized.id)
    }, [])

    const signOut = useCallback(() => {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        setUser(null)
        setShop(null)
        setShopLoading(false)
        setSubscription(null)
    }, [])

    const value = useMemo(() => ({
        user,
        shop,
        subscription,
        loading,
        shopLoading,
        isAdmin,
        signOut,
        signIn,
        createShop
    }), [user, shop, subscription, loading, shopLoading, isAdmin, signOut, signIn, createShop])

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)
