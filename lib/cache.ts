type CacheEntry<T> = { data: T; ts: number }
const store: Record<string, CacheEntry<unknown>> = {}

export function getCache<T>(key: string, ttlMs = 60_000): T | null {
    const entry = store[key] as CacheEntry<T> | undefined
    if (!entry || Date.now() - entry.ts > ttlMs) return null
    return entry.data
}

export function setCache<T>(key: string, data: T): void {
    store[key] = { data, ts: Date.now() }
}
