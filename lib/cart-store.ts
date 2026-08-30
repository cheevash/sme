import { create } from 'zustand'
import { CartItem, MenuItem, SelectedAddon } from './types'

interface CartStore {
    items: CartItem[]
    tableNumber: string | null
    setTableNumber: (name: string | null) => void
    addItem: (menuItem: MenuItem, addons?: SelectedAddon[]) => void
    removeItem: (menuItemId: string) => void
    updateQuantity: (menuItemId: string, quantity: number) => void
    updateNote: (menuItemId: string, note: string) => void
    clearCart: () => void
    getTotal: () => number
    getItemCount: () => number
}

export const useCartStore = create<CartStore>((set, get) => ({
    items: [],
    tableNumber: null,
    setTableNumber: (name) => set({ tableNumber: name }),

    addItem: (menuItem: MenuItem, addons?: SelectedAddon[]) => {
        set((state) => {
            // If item has addons, always add as new entry (different addon combo = different item)
            if (addons && addons.length > 0) {
                return { items: [...state.items, { menuItem, quantity: 1, selectedAddons: addons }] }
            }
            // No addons: merge with existing
            const existing = state.items.find((i) => i.menuItem.id === menuItem.id && !i.selectedAddons?.length)
            if (existing) {
                return {
                    items: state.items.map((i) =>
                        i.menuItem.id === menuItem.id && !i.selectedAddons?.length
                            ? { ...i, quantity: i.quantity + 1 }
                            : i
                    ),
                }
            }
            return { items: [...state.items, { menuItem, quantity: 1 }] }
        })
    },

    removeItem: (menuItemId: string) => {
        set((state) => ({
            items: state.items.filter((i) => i.menuItem.id !== menuItemId),
        }))
    },

    updateQuantity: (menuItemId: string, quantity: number) => {
        if (quantity <= 0) {
            get().removeItem(menuItemId)
            return
        }
        set((state) => ({
            items: state.items.map((i) =>
                i.menuItem.id === menuItemId ? { ...i, quantity } : i
            ),
        }))
    },

    updateNote: (menuItemId: string, note: string) => {
        set((state) => ({
            items: state.items.map((i) =>
                i.menuItem.id === menuItemId ? { ...i, note } : i
            ),
        }))
    },

    clearCart: () => set({ items: [] }),

    getTotal: () => {
        return get().items.reduce((total, item) => {
            const addonExtra = item.selectedAddons?.reduce((sum, a) => sum + a.extra_price, 0) || 0
            return total + (item.menuItem.price + addonExtra) * item.quantity
        }, 0)
    },

    getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0)
    },
}))
