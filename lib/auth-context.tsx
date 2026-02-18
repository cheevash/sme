'use client'

import { createContext, useContext, useEffect, useState, useMemo, useCallback, ReactNode } from 'react'
import { supabase } from './supabase'
import type { User } from '@supabase/supabase-js'
import type { Shop, Subscription } from './types'

interface AuthContextType {
    user: User | null
    shop: Shop | null
    subscription: Subscription | null
    loading: boolean
    isAdmin: boolean
    signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    shop: null,
    subscription: null,
    loading: true,
    isAdmin: false,
    signOut: async () => { },
})

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null)
    const [shop, setShop] = useState<Shop | null>(null)
    const [subscription, setSubscription] = useState<Subscription | null>(null)
    const [loading, setLoading] = useState(true)

    const isAdmin = user?.user_metadata?.role === 'admin'

    useEffect(() => {
        let cancelled = false

        // Get initial session
        const getSession = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession()
                if (cancelled) return
                setUser(session?.user ?? null)
                setLoading(false)
                if (session?.user) {
                    await fetchShop(session.user.id, cancelled)
                }
            } catch (e: unknown) {
                if (cancelled || (e instanceof Error && e.name === 'AbortError')) return
                console.warn('Session fetch warning:', e)
                if (!cancelled) setLoading(false)
            }
        }

        getSession()

        // Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (_event, session) => {
                if (cancelled) return
                setUser(session?.user ?? null)
                setLoading(false)
                if (session?.user) {
                    await fetchShop(session.user.id, cancelled)
                } else {
                    setShop(null)
                }
            }
        )

        return () => {
            cancelled = true
            subscription.unsubscribe()
        }
    }, [])

    const fetchShop = async (userId: string, cancelled?: boolean) => {
        if (!userId) return

        try {
            const { data, error } = await supabase
                .from('shops')
                .select('*')
                .eq('owner_id', userId)
                .maybeSingle()

            if (cancelled) return

            if (error) {
                if (error.code !== 'PGRST116') {
                    console.warn('Fetch shop warning:', error.message || error)
                }
                setShop(null)
                return
            }

            setShop((data as Shop) || null)

            // Fetch subscription in background
            if (data) {
                supabase
                    .from('subscriptions')
                    .select('*')
                    .eq('shop_id', data.id)
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .maybeSingle()
                    .then(({ data: subData }) => {
                        if (!cancelled) setSubscription((subData as Subscription) || null)
                    })
            }
        } catch (e: unknown) {
            if (cancelled || (e instanceof Error && e.name === 'AbortError')) return
            console.warn('Fetch shop error:', e)
        }
    }

    const signOut = useCallback(async () => {
        await supabase.auth.signOut()
        setUser(null)
        setShop(null)
        setSubscription(null)
    }, [])

    const value = useMemo(() => ({
        user,
        shop,
        subscription,
        loading,
        isAdmin,
        signOut
    }), [user, shop, subscription, loading, isAdmin, signOut])

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)
