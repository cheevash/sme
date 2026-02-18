'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'
import { ShoppingBag, Plus, Minus, Search, Loader2, StoreIcon, X, Check, Clock } from 'lucide-react'
import { useCartStore } from '@/lib/cart-store'
import { supabase } from '@/lib/supabase'
import { Shop, Category, MenuItem, AddonGroup, SelectedAddon } from '@/lib/types'
import { formatPrice } from '@/lib/utils'

interface PageProps {
    params: Promise<{ shopId: string }>
}

export default function ShopMenuPage({ params }: PageProps) {
    const { shopId } = use(params)
    const [shop, setShop] = useState<Shop | null>(null)
    const [categories, setCategories] = useState<Category[]>([])
    const [menuItems, setMenuItems] = useState<MenuItem[]>([])
    const [activeCategory, setActiveCategory] = useState<string>('all')
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [notFound, setNotFound] = useState(false)

    // Addon selection modal
    const [addonModalItem, setAddonModalItem] = useState<MenuItem | null>(null)
    const [addonGroups, setAddonGroups] = useState<AddonGroup[]>([])
    const [addonSelections, setAddonSelections] = useState<Record<string, string[]>>({})

    const { items: cartItems, addItem, removeItem, getItemCount, getTotal } = useCartStore()

    useEffect(() => {
        fetchShopData()
    }, [shopId])

    const fetchShopData = async () => {
        const { data: shopData, error: shopError } = await supabase
            .from('shops')
            .select('*')
            .eq('id', shopId)
            .eq('id', shopId)
            .maybeSingle()

        if (shopError || !shopData) {
            setNotFound(true)
            setLoading(false)
            return
        }

        setShop(shopData as Shop)

        const [catsRes, itemsRes] = await Promise.all([
            supabase.from('categories').select('*').eq('shop_id', shopId).order('sort_order'),
            supabase.from('menu_items').select('*').eq('shop_id', shopId).eq('is_available', true).order('sort_order'),
        ])

        if (catsRes.data) setCategories(catsRes.data as Category[])
        if (itemsRes.data) setMenuItems(itemsRes.data as MenuItem[])
        setLoading(false)
    }

    const filteredItems = menuItems.filter((item) => {
        const matchesCategory = activeCategory === 'all' || item.category_id === activeCategory
        const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
        return matchesCategory && matchesSearch
    })

    const getItemQuantity = (menuItemId: string) => {
        return cartItems.filter((i) => i.menuItem.id === menuItemId).reduce((sum, i) => sum + i.quantity, 0)
    }

    const handleAddItem = async (item: MenuItem) => {
        // Check if item has addon groups
        const { data: links } = await supabase
            .from('menu_item_addon_groups')
            .select('addon_group_id')
            .eq('menu_item_id', item.id)

        if (links && links.length > 0) {
            // Fetch addon groups with items
            const groupIds = links.map((l) => l.addon_group_id)
            const { data: groups } = await supabase
                .from('addon_groups')
                .select('*, items:addon_items(*)')
                .in('id', groupIds)

            if (groups && groups.length > 0) {
                setAddonGroups(groups as AddonGroup[])
                setAddonModalItem(item)
                // Pre-select first item for required groups
                const defaults: Record<string, string[]> = {}
                groups.forEach((g) => {
                    if (g.is_required && g.items && g.items.length > 0) {
                        defaults[g.id] = [g.items[0].id]
                    } else {
                        defaults[g.id] = []
                    }
                })
                setAddonSelections(defaults)
                return
            }
        }

        // No addons, add directly
        addItem(item)
    }

    const toggleAddonSelection = (groupId: string, itemId: string, maxSelect: number) => {
        setAddonSelections((prev) => {
            const current = prev[groupId] || []
            if (current.includes(itemId)) {
                return { ...prev, [groupId]: current.filter((id) => id !== itemId) }
            }
            if (maxSelect === 1) {
                return { ...prev, [groupId]: [itemId] }
            }
            if (current.length >= maxSelect) {
                return prev
            }
            return { ...prev, [groupId]: [...current, itemId] }
        })
    }

    const confirmAddonSelection = () => {
        if (!addonModalItem) return

        // Check required groups
        for (const group of addonGroups) {
            if (group.is_required && (!addonSelections[group.id] || addonSelections[group.id].length === 0)) {
                return // Don't add if required group not selected
            }
        }

        // Build selected addons array
        const selectedAddons: SelectedAddon[] = []
        addonGroups.forEach((group) => {
            const selected = addonSelections[group.id] || []
            selected.forEach((itemId) => {
                const addonItem = group.items?.find((i) => i.id === itemId)
                if (addonItem) {
                    selectedAddons.push({
                        group_name: group.name,
                        item_name: addonItem.name,
                        extra_price: Number(addonItem.extra_price),
                    })
                }
            })
        })

        addItem(addonModalItem, selectedAddons)
        setAddonModalItem(null)
        setAddonGroups([])
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-surface-50 flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-8 h-8 text-primary-500 animate-spin mx-auto mb-3" />
                    <p className="text-surface-500 text-sm">กำลังโหลดเมนู...</p>
                </div>
            </div>
        )
    }

    if (notFound || !shop) {
        return (
            <div className="min-h-screen bg-surface-50 flex items-center justify-center px-4">
                <div className="text-center">
                    <StoreIcon className="w-16 h-16 text-surface-300 mx-auto mb-4" />
                    <h1 className="text-2xl font-bold text-surface-900 mb-2">ไม่พบร้านค้า</h1>
                    <p className="text-surface-500">ร้านค้านี้อาจถูกลบหรือลิงก์ไม่ถูกต้อง</p>
                    <Link href="/" className="inline-block mt-6 text-primary-600 font-medium hover:underline">
                        กลับหน้าแรก
                    </Link>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-surface-50 pb-24">
            {/* 1. Header Area */}
            <header className="relative bg-white pb-4">
                {/* Cover Image */}
                <div className="h-48 md:h-64 bg-surface-200 relative overflow-hidden">
                    {(shop.cover_image_url || shop.image_url) ? (
                        <img src={shop.cover_image_url || shop.image_url} alt={shop.name} className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center">
                            <StoreIcon className="w-16 h-16 text-primary-300" />
                        </div>
                    )}
                    {/* Top Bar Overlay */}
                    <div className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between bg-gradient-to-b from-black/50 to-transparent">
                        <Link href="/" className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white hover:bg-white/30 transition-colors">
                            <span className="sr-only">Back</span>
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                        </Link>
                        <div className="flex gap-2">
                            <button className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center text-white hover:bg-white/30 transition-colors">
                                <Search className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Shop Info Card (Floating overlap) */}
                <div className="px-4 -mt-10 relative z-10">
                    <div className="bg-white rounded-2xl shadow-card p-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <h1 className="text-xl font-bold text-surface-900 mb-1">{shop.name}</h1>
                                <p className="text-sm text-surface-500 line-clamp-2">{shop.description || 'อร่อย สะอาด ถูกหลักอนามัย'}</p>
                            </div>
                            {/* Rating badge placeholder */}
                            <div className="flex flex-col items-center bg-surface-50 px-2 py-1 rounded-lg">
                                <div className="flex items-center gap-1 text-yellow-500 font-bold text-sm">
                                    <span>★</span>
                                    <span>4.8</span>
                                </div>
                                <span className="text-[10px] text-surface-400">(200+)</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-4 mt-4 pt-4 border-t border-surface-100 text-sm">
                            <div className="flex items-center gap-1.5 text-surface-600">
                                <Clock className="w-4 h-4 text-primary-500" />
                                <span>15-20 นาที</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-surface-600">
                                <span className="w-4 h-4 flex items-center justify-center text-primary-500 font-bold">฿</span>
                                <span>ส่งเริ่มต้น ฿0</span>
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            {/* 2. Sticky Category Nav */}
            <div className="sticky top-0 z-40 bg-white shadow-sm pt-2 pb-0">
                <div className="flex overflow-x-auto scrollbar-hide px-4 gap-6">
                    <button
                        onClick={() => setActiveCategory('all')}
                        className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeCategory === 'all'
                            ? 'border-primary-500 text-primary-600'
                            : 'border-transparent text-surface-500 hover:text-surface-900'
                            }`}
                    >
                        แนะนำ
                    </button>
                    {categories.map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => {
                                setActiveCategory(cat.id)
                                // Optional: Scroll to section
                            }}
                            className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeCategory === cat.id
                                ? 'border-primary-500 text-primary-600'
                                : 'border-transparent text-surface-500 hover:text-surface-900'
                                }`}
                        >
                            {cat.name}
                        </button>
                    ))}
                </div>
            </div>

            {/* 3. Menu List */}
            <div className="px-4 py-4 space-y-6">
                {/* "Recommended" Section (Grid view for emphasis) */}
                {activeCategory === 'all' && (
                    <section>
                        <h2 className="font-bold text-lg text-surface-900 mb-3">เมนูแนะนำ 🔥</h2>
                        <div className="grid grid-cols-2 gap-3">
                            {filteredItems.slice(0, 4).map(item => { /* Best seller items rendering */
                                const qty = getItemQuantity(item.id)
                                return (
                                    <div key={item.id} className="bg-white rounded-xl overflow-hidden shadow-sm border border-surface-100 flex flex-col h-full">
                                        <div className="aspect-[4/3] bg-surface-100 relative">
                                            {item.image_url ? (
                                                <img src={item.image_url} className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-2xl">🍽️</div>
                                            )}
                                            <button
                                                onClick={() => handleAddItem(item)}
                                                className="absolute bottom-2 right-2 w-8 h-8 bg-white rounded-full shadow-md flex items-center justify-center text-primary-600"
                                            >
                                                <Plus className="w-5 h-5" />
                                            </button>
                                        </div>
                                        <div className="p-3 flex flex-col flex-1">
                                            <h3 className="font-medium text-sm text-surface-900 line-clamp-1">{item.name}</h3>
                                            <div className="mt-auto pt-2 flex items-center justify-between">
                                                <span className="font-bold text-surface-900">{formatPrice(Number(item.price))}</span>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </section>
                )}

                {/* Main List */}
                <section>
                    <h2 className="font-bold text-lg text-surface-900 mb-3">
                        {activeCategory === 'all' ? 'เมนูทั้งหมด' : categories.find(c => c.id === activeCategory)?.name}
                    </h2>
                    <div className="space-y-4">
                        {filteredItems.map((item) => {
                            const qty = getItemQuantity(item.id)
                            return (
                                <div key={item.id} className="flex gap-4 border-b border-surface-100 pb-4 last:border-0 last:pb-0">
                                    {/* Text Info */}
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-medium text-base text-surface-900 mb-1">{item.name}</h3>
                                        <p className="text-xs text-surface-500 line-clamp-2 mb-2">{item.description}</p>
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-lg text-surface-900">{formatPrice(Number(item.price))}</span>

                                            {/* Quantity Control */}
                                            {qty > 0 ? (
                                                <div className="flex items-center gap-3 bg-surface-50 rounded-lg p-1">
                                                    <button onClick={() => removeItem(item.id)} className="w-6 h-6 flex items-center justify-center bg-white rounded shadow-sm text-primary-600">
                                                        <Minus className="w-3 h-3" />
                                                    </button>
                                                    <span className="text-sm font-bold min-w-[20px] text-center">{qty}</span>
                                                    <button onClick={() => handleAddItem(item)} className="w-6 h-6 flex items-center justify-center bg-primary-500 rounded shadow-sm text-white">
                                                        <Plus className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleAddItem(item)}
                                                    className="w-8 h-8 rounded-full bg-surface-100 flex items-center justify-center text-primary-600 hover:bg-primary-50 transition-colors"
                                                >
                                                    <Plus className="w-5 h-5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Image (Right Side) */}
                                    <div className="w-28 h-28 flex-shrink-0">
                                        {item.image_url ? (
                                            <img src={item.image_url} alt={item.name} className="w-full h-full object-cover rounded-xl" />
                                        ) : (
                                            <div className="w-full h-full bg-surface-100 rounded-xl flex items-center justify-center text-2xl">🍽️</div>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </section>
            </div>

            {/* Cart floating button */}
            {getItemCount() > 0 && (
                <div className="fixed bottom-0 left-0 right-0 p-4 z-50 bg-gradient-to-t from-white to-transparent pb-6">
                    <Link
                        href={`/shop/${shopId}/cart`}
                        className="max-w-lg mx-auto flex items-center justify-between bg-primary-500 text-white rounded-xl px-4 py-3 shadow-lg hover:bg-primary-600 transition-all"
                    >
                        <div className="flex items-center gap-3">
                            <div className="bg-white/20 px-2 py-1 rounded text-xs font-bold">
                                {getItemCount()}
                            </div>
                            <span className="font-bold text-base">ดูตะกร้า</span>
                        </div>
                        <span className="font-bold text-base">{formatPrice(getTotal())}</span>
                    </Link>
                </div>
            )}

            {/* Addon Selection Modal (Keep existing logic) */}
            {addonModalItem && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 animate-slide-up max-h-[80vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-lg font-bold text-surface-900">{addonModalItem.name}</h3>
                                <p className="text-sm text-primary-600 font-medium">{formatPrice(Number(addonModalItem.price))}</p>
                            </div>
                            <button onClick={() => setAddonModalItem(null)} className="p-2 rounded-xl hover:bg-surface-100 text-surface-400">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-5">
                            {addonGroups.map((group) => (
                                <div key={group.id}>
                                    <div className="flex items-center justify-between mb-2">
                                        <h4 className="font-semibold text-surface-800 text-sm">{group.name}</h4>
                                        <span className="text-xs text-surface-400">
                                            {group.is_required ? 'จำเป็น' : 'ไม่จำเป็น'}
                                            {group.max_select > 1 ? ` · เลือกได้ ${group.max_select}` : ''}
                                        </span>
                                    </div>
                                    <div className="space-y-1.5">
                                        {group.items?.map((addonItem) => {
                                            const isSelected = addonSelections[group.id]?.includes(addonItem.id)
                                            return (
                                                <button
                                                    key={addonItem.id}
                                                    onClick={() => toggleAddonSelection(group.id, addonItem.id, group.max_select)}
                                                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm transition-all ${isSelected
                                                        ? 'bg-primary-50 border-2 border-primary-400 text-primary-700'
                                                        : 'bg-surface-50 border-2 border-transparent text-surface-700 hover:bg-surface-100'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${isSelected ? 'border-primary-500 bg-primary-500' : 'border-surface-300'}`}>
                                                            {isSelected && <Check className="w-3 h-3 text-white" />}
                                                        </div>
                                                        <span className="font-medium">{addonItem.name}</span>
                                                    </div>
                                                    {Number(addonItem.extra_price) > 0 && (
                                                        <span className="text-xs text-surface-500">+{formatPrice(Number(addonItem.extra_price))}</span>
                                                    )}
                                                </button>
                                            )
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <button
                            onClick={confirmAddonSelection}
                            className="w-full mt-5 bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-2xl shadow-lg shadow-primary-500/25 flex items-center justify-center gap-2"
                        >
                            <Plus className="w-4 h-4" />
                            เพิ่มลงตะกร้า
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
