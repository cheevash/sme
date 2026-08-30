'use client'

import { useState, useEffect, useRef } from 'react'
import { Plus, Search, Edit2, Trash2, ToggleLeft, ToggleRight, X, ChevronDown, Loader2, ImagePlus, Package } from 'lucide-react'
import { useAuth } from '@/lib/auth-context'
import { api } from '@/lib/api'
import { MenuItem, Category, AddonGroup } from '@/lib/types'
import { formatPrice } from '@/lib/utils'
import { toast } from 'sonner'

export default function MenuPage() {
    const { shop, loading: authLoading } = useAuth()
    const [items, setItems] = useState<MenuItem[]>([])
    const [categories, setCategories] = useState<Category[]>([])
    const [addonGroups, setAddonGroups] = useState<AddonGroup[]>([])
    const [activeCategory, setActiveCategory] = useState<string>('all')
    const [search, setSearch] = useState('')
    const [showAddModal, setShowAddModal] = useState(false)
    const [editItem, setEditItem] = useState<MenuItem | null>(null)
    const [loading, setLoading] = useState(true)

    // Menu form state
    const [formName, setFormName] = useState('')
    const [formDesc, setFormDesc] = useState('')
    const [formPrice, setFormPrice] = useState('')
    const [formCategory, setFormCategory] = useState('')
    const [formImagePreview, setFormImagePreview] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)

    // Category form
    const [showCategoryModal, setShowCategoryModal] = useState(false)
    const [editCategory, setEditCategory] = useState<Category | null>(null)
    const [categoryFormName, setCategoryFormName] = useState('')

    // Addon group management
    const [showAddonModal, setShowAddonModal] = useState(false)
    const [editAddonGroup, setEditAddonGroup] = useState<AddonGroup | null>(null)
    const [addonGroupName, setAddonGroupName] = useState('')
    const [addonGroupRequired, setAddonGroupRequired] = useState(false)
    const [addonGroupMaxSelect, setAddonGroupMaxSelect] = useState('1')
    const [addonItems, setAddonItems] = useState<{ name: string; extra_price: string; id?: string }[]>([])

    useEffect(() => {
        if (!authLoading && !shop?.id) {
            setLoading(false)
            return
        }
        if (!shop?.id) return
        fetchData()
    }, [shop?.id, authLoading])

    const fetchData = async () => {
        if (!shop?.id) return
        try {
            const [cats, menuItems, groups] = await Promise.all([
                api.get(`/api/menu/categories/${shop.id}`),
                api.get(`/api/menu/items/${shop.id}`),
                api.get(`/api/menu/addon-groups/${shop.id}`),
            ])
            setCategories((cats as Category[]) ?? [])
            setItems((menuItems as MenuItem[]) ?? [])
            setAddonGroups((groups as AddonGroup[]) ?? [])
        } catch (e) {
            console.error('fetchData error:', e)
            toast.error('โหลดข้อมูลไม่สำเร็จ')
        } finally {
            setLoading(false)
        }
    }

    const filteredItems = items.filter((item) => {
        const matchesCategory = activeCategory === 'all' || item.category_id === activeCategory
        const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
        return matchesCategory && matchesSearch
    })

    const toggleAvailable = async (id: string, current: boolean) => {
        try {
            await api.patch(`/api/menu/items/${id}/available`, { is_available: !current })
            setItems(items.map((i) => (i.id === id ? { ...i, is_available: !current } : i)))
            toast.success('อัปเดตสถานะเมนูแล้ว')
        } catch {
            toast.error('อัปเดตไม่สำเร็จ')
        }
    }

    const deleteItem = async (id: string) => {
        if (!confirm('ต้องการลบเมนูนี้?')) return
        try {
            await api.delete(`/api/menu/items/${id}`)
            setItems(items.filter((i) => i.id !== id))
            toast.success('ลบเมนูแล้ว')
        } catch {
            toast.error('ลบไม่สำเร็จ')
        }
    }

    const openEditModal = (item: MenuItem) => {
        setEditItem(item)
        setFormName(item.name)
        setFormDesc(item.description || '')
        setFormPrice(String(item.price))
        setFormCategory(item.category_id || '')
        setFormImagePreview(item.image_url || null)
        setShowAddModal(true)
    }

    const openAddModal = () => {
        setEditItem(null)
        setFormName('')
        setFormDesc('')
        setFormPrice('')
        setFormCategory(categories[0]?.id || '')
        setFormImagePreview(null)
        setShowAddModal(true)
    }

    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (file.size > 2 * 1024 * 1024) { toast.error('ไฟล์ใหญ่เกิน 2MB'); return }
        // Convert to base64 for preview (image upload to be implemented separately)
        const reader = new FileReader()
        reader.onload = () => setFormImagePreview(reader.result as string)
        reader.readAsDataURL(file)
    }

    const handleSave = async () => {
        if (!formName.trim() || !formPrice || !shop) {
            toast.error('กรุณากรอกชื่อและราคา')
            return
        }
        setSaving(true)
        try {
            const payload = {
                shop_id: shop.id,
                category_id: formCategory || null,
                name: formName.trim(),
                description: formDesc.trim(),
                price: Number(formPrice),
                image_url: editItem?.image_url || null,
                is_available: true,
                sort_order: editItem?.sort_order ?? items.length,
            }

            if (editItem) {
                const updated = await api.put(`/api/menu/items/${editItem.id}`, payload) as MenuItem
                setItems(items.map((i) => i.id === editItem.id ? { ...i, ...updated } : i))
                toast.success('แก้ไขเมนูสำเร็จ')
            } else {
                const created = await api.post('/api/menu/items', payload) as MenuItem
                setItems([...items, created])
                toast.success('เพิ่มเมนูสำเร็จ')
            }
            setShowAddModal(false)
        } catch (e: unknown) {
            toast.error('บันทึกไม่สำเร็จ: ' + (e instanceof Error ? e.message : ''))
        } finally {
            setSaving(false)
        }
    }

    // === Category management ===
    const openAddCategoryModal = () => {
        setEditCategory(null)
        setCategoryFormName('')
        setShowCategoryModal(true)
    }

    const openEditCategoryModal = (cat: Category) => {
        setEditCategory(cat)
        setCategoryFormName(cat.name)
        setShowCategoryModal(true)
    }

    const handleSaveCategory = async () => {
        if (!categoryFormName.trim() || !shop) { toast.error('กรุณาใส่ชื่อหมวดหมู่'); return }
        try {
            if (editCategory) {
                const updated = await api.put(`/api/menu/categories/${editCategory.id}`, {
                    ...editCategory, name: categoryFormName.trim()
                }) as Category
                setCategories(categories.map((c) => c.id === editCategory.id ? updated : c))
                toast.success('แก้ไขหมวดหมู่สำเร็จ')
            } else {
                const created = await api.post('/api/menu/categories', {
                    shop_id: shop.id, name: categoryFormName.trim(), sort_order: categories.length
                }) as Category
                setCategories([...categories, created])
                toast.success('เพิ่มหมวดหมู่สำเร็จ')
            }
            setShowCategoryModal(false)
        } catch { toast.error('บันทึกไม่สำเร็จ') }
    }

    const deleteCategory = async (id: string) => {
        if (!confirm('ต้องการลบหมวดหมู่นี้?')) return
        try {
            await api.delete(`/api/menu/categories/${id}`)
            setCategories(categories.filter((c) => c.id !== id))
            if (activeCategory === id) setActiveCategory('all')
            toast.success('ลบหมวดหมู่แล้ว')
            setShowCategoryModal(false)
        } catch { toast.error('ลบไม่สำเร็จ') }
    }

    // === Addon group management ===
    const openAddAddonModal = () => {
        setEditAddonGroup(null)
        setAddonGroupName('')
        setAddonGroupRequired(false)
        setAddonGroupMaxSelect('1')
        setAddonItems([{ name: '', extra_price: '0' }])
        setShowAddonModal(true)
    }

    const openEditAddonModal = (group: AddonGroup) => {
        setEditAddonGroup(group)
        setAddonGroupName(group.name)
        setAddonGroupRequired(group.is_required)
        setAddonGroupMaxSelect(String(group.max_select))
        setAddonItems(
            group.items?.map((i) => ({ name: i.name, extra_price: String(i.extra_price), id: i.id })) || [{ name: '', extra_price: '0' }]
        )
        setShowAddonModal(true)
    }

    const handleSaveAddonGroup = async () => {
        if (!addonGroupName.trim() || !shop) { toast.error('กรุณาใส่ชื่อกลุ่มตัวเลือก'); return }
        const validItems = addonItems.filter((i) => i.name.trim())
        if (validItems.length === 0) { toast.error('กรุณาเพิ่มตัวเลือกอย่างน้อย 1 รายการ'); return }

        const payload = {
            shop_id: shop.id,
            name: addonGroupName.trim(),
            is_required: addonGroupRequired,
            max_select: Number(addonGroupMaxSelect) || 1,
            items: validItems.map((i) => ({ name: i.name.trim(), extra_price: Number(i.extra_price) || 0 }))
        }

        try {
            if (editAddonGroup) {
                await api.put(`/api/menu/addon-groups/${editAddonGroup.id}`, payload)
                toast.success('แก้ไขกลุ่มตัวเลือกสำเร็จ')
            } else {
                await api.post('/api/menu/addon-groups', payload)
                toast.success('เพิ่มกลุ่มตัวเลือกสำเร็จ')
            }
            setShowAddonModal(false)
            fetchData()
        } catch { toast.error('บันทึกไม่สำเร็จ') }
    }

    const deleteAddonGroup = async (id: string) => {
        if (!confirm('ต้องการลบกลุ่มตัวเลือกนี้?')) return
        try {
            await api.delete(`/api/menu/addon-groups/${id}`)
            setAddonGroups(addonGroups.filter((g) => g.id !== id))
            toast.success('ลบกลุ่มตัวเลือกแล้ว')
            setShowAddonModal(false)
        } catch { toast.error('ลบไม่สำเร็จ') }
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
        )
    }

    return (
        <div className="space-y-5 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold text-surface-900">จัดการเมนู</h2>
                    <p className="text-surface-500 text-sm mt-1">{items.length} รายการ · {addonGroups.length} กลุ่มตัวเลือก</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={openAddAddonModal} className="flex items-center gap-1 bg-purple-50 text-purple-600 font-medium px-3 py-2.5 rounded-xl text-sm hover:bg-purple-100 transition-colors">
                        <Package className="w-4 h-4" />
                        ตัวเลือก
                    </button>
                    <button onClick={openAddCategoryModal} className="flex items-center gap-1 bg-surface-100 text-surface-700 font-medium px-3 py-2.5 rounded-xl text-sm hover:bg-surface-200 transition-colors">
                        <Plus className="w-4 h-4" />
                        หมวดหมู่
                    </button>
                    <button onClick={openAddModal} className="flex items-center gap-2 bg-gradient-to-r from-primary-500 to-primary-600 text-white font-medium px-4 py-2.5 rounded-xl text-sm shadow-lg shadow-primary-500/25 hover:shadow-primary-500/40 transition-all">
                        <Plus className="w-4 h-4" />
                        เมนู
                    </button>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="w-4 h-4 text-surface-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาเมนู..."
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 shadow-card transition-all" />
            </div>

            {/* Addon groups summary */}
            {addonGroups.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                    {addonGroups.map((group) => (
                        <button key={group.id} onClick={() => openEditAddonModal(group)}
                            className="px-3 py-1.5 bg-purple-50 text-purple-600 rounded-full text-xs font-medium hover:bg-purple-100 transition-colors">
                            <Package className="w-3 h-3 inline mr-1" />
                            {group.name} ({group.items?.length || 0})
                        </button>
                    ))}
                </div>
            )}

            {/* Category tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                <button onClick={() => setActiveCategory('all')}
                    className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-all ${activeCategory === 'all' ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25' : 'bg-white text-surface-600 shadow-card hover:bg-surface-50'}`}>
                    ทั้งหมด
                </button>
                {categories.map((cat) => (
                    <button key={cat.id} onClick={() => setActiveCategory(cat.id)} onDoubleClick={() => openEditCategoryModal(cat)}
                        className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-medium transition-all ${activeCategory === cat.id ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/25' : 'bg-white text-surface-600 shadow-card hover:bg-surface-50'}`}
                        title="ดับเบิ้ลคลิกเพื่อแก้ไข">
                        {cat.name}
                    </button>
                ))}
            </div>

            {/* Menu items */}
            <div className="space-y-3">
                {filteredItems.map((item) => (
                    <div key={item.id} className={`bg-white rounded-2xl p-4 shadow-card hover:shadow-card-hover transition-all duration-300 ${!item.is_available ? 'opacity-60' : ''}`}>
                        <div className="flex items-start gap-3">
                            {item.image_url ? (
                                <img src={item.image_url} alt={item.name} className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                            ) : (
                                <div className="w-16 h-16 bg-gradient-to-br from-primary-100 to-primary-200 rounded-xl flex items-center justify-center flex-shrink-0 text-2xl">🍽️</div>
                            )}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-semibold text-surface-900 text-sm">{item.name}</h3>
                                            {!item.is_available && (
                                                <span className="text-xs bg-red-100 text-red-500 font-medium px-2 py-0.5 rounded-full">หมดแล้ว</span>
                                            )}
                                        </div>
                                        <p className="text-xs text-surface-400 mt-0.5 line-clamp-1">{item.description}</p>
                                    </div>
                                </div>
                                <div className="flex items-center justify-between mt-2">
                                    <span className="text-primary-600 font-bold text-sm">{formatPrice(Number(item.price))}</span>
                                    <div className="flex items-center gap-1">
                                        <button onClick={() => toggleAvailable(item.id, item.is_available)}
                                            className={`p-1.5 rounded-lg transition-colors ${item.is_available ? 'text-emerald-500 hover:bg-emerald-50' : 'text-surface-400 hover:bg-surface-100'}`}
                                            title={item.is_available ? 'มีสินค้า' : 'หมด'}>
                                            {item.is_available ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                                        </button>
                                        <button onClick={() => openEditModal(item)} className="p-1.5 rounded-lg text-surface-400 hover:text-blue-500 hover:bg-blue-50 transition-colors">
                                            <Edit2 className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => deleteItem(item.id)} className="p-1.5 rounded-lg text-surface-400 hover:text-danger hover:bg-red-50 transition-colors">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}

                {filteredItems.length === 0 && (
                    <div className="text-center py-12 text-surface-400">
                        <p className="text-lg">ไม่พบเมนู</p>
                        <p className="text-sm mt-1">ลองค้นหาคำอื่น หรือเพิ่มเมนูใหม่</p>
                    </div>
                )}
            </div>

            {/* Add/Edit Menu Modal */}
            {showAddModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 animate-slide-up max-h-[85vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-lg font-bold text-surface-900">{editItem ? 'แก้ไขเมนู' : 'เพิ่มเมนูใหม่'}</h3>
                            <button onClick={() => setShowAddModal(false)} className="p-2 rounded-xl hover:bg-surface-100 text-surface-400 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="space-y-4">
                            {/* Image upload */}
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">รูปเมนู</label>
                                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
                                <button type="button" onClick={() => fileInputRef.current?.click()}
                                    className="w-full h-32 bg-surface-50 border-2 border-dashed border-surface-200 rounded-xl flex flex-col items-center justify-center gap-2 text-surface-400 hover:border-primary-400 hover:text-primary-500 transition-colors overflow-hidden">
                                    {formImagePreview ? (
                                        <img src={formImagePreview} alt="preview" className="w-full h-full object-cover rounded-lg" />
                                    ) : (
                                        <>
                                            <ImagePlus className="w-6 h-6" />
                                            <span className="text-xs">คลิกเพื่อเลือกรูป (ไม่เกิน 2MB)</span>
                                        </>
                                    )}
                                </button>
                            </div>

                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">ชื่อเมนู</label>
                                <input type="text" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="เช่น ข้าวผัดหมู"
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                            </div>

                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">รายละเอียด</label>
                                <input type="text" value={formDesc} onChange={(e) => setFormDesc(e.target.value)} placeholder="เช่น ข้าวผัดหมูสูตรพิเศษ"
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">ราคา (บาท)</label>
                                    <input type="number" value={formPrice} onChange={(e) => setFormPrice(e.target.value)} placeholder="0"
                                        className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                                </div>
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">หมวดหมู่</label>
                                    <div className="relative">
                                        <select value={formCategory || ''} onChange={(e) => setFormCategory(e.target.value)}
                                            className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all appearance-none">
                                            <option value="">ไม่ระบุ</option>
                                            {categories.map((cat) => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
                                        </select>
                                        <ChevronDown className="w-4 h-4 text-surface-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    </div>
                                </div>
                            </div>

                            <button onClick={handleSave} disabled={saving}
                                className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all duration-300 shadow-lg shadow-primary-500/25 disabled:opacity-60 flex items-center justify-center gap-2">
                                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : editItem ? 'บันทึกการแก้ไข' : 'เพิ่มเมนู'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Category Modal */}
            {showCategoryModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 animate-slide-up">
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-lg font-bold text-surface-900">{editCategory ? 'แก้ไขหมวดหมู่' : 'เพิ่มหมวดหมู่'}</h3>
                            <button onClick={() => setShowCategoryModal(false)} className="p-2 rounded-xl hover:bg-surface-100 text-surface-400"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="space-y-4">
                            <input type="text" value={categoryFormName} onChange={(e) => setCategoryFormName(e.target.value)} placeholder="เช่น 🍚 จานเดียว"
                                className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                            <button onClick={handleSaveCategory} className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-xl shadow-lg shadow-primary-500/25">
                                {editCategory ? 'บันทึก' : 'เพิ่มหมวดหมู่'}
                            </button>
                            {editCategory && (
                                <button onClick={() => deleteCategory(editCategory.id)} className="w-full border border-red-200 text-red-500 font-medium py-3 rounded-xl hover:bg-red-50 text-sm">
                                    <Trash2 className="w-4 h-4 inline mr-1" /> ลบหมวดหมู่นี้
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Addon Group Modal */}
            {showAddonModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 animate-slide-up max-h-[85vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-lg font-bold text-surface-900">{editAddonGroup ? 'แก้ไขกลุ่มตัวเลือก' : 'เพิ่มกลุ่มตัวเลือก'}</h3>
                            <button onClick={() => setShowAddonModal(false)} className="p-2 rounded-xl hover:bg-surface-100 text-surface-400"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-1.5 block">ชื่อกลุ่ม</label>
                                <input type="text" value={addonGroupName} onChange={(e) => setAddonGroupName(e.target.value)} placeholder="เช่น ระดับเผ็ด, ท็อปปิ้ง"
                                    className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all" />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <label className="flex items-center gap-2 px-3 py-2.5 bg-surface-50 rounded-xl cursor-pointer">
                                    <input type="checkbox" checked={addonGroupRequired} onChange={(e) => setAddonGroupRequired(e.target.checked)} className="w-4 h-4 text-primary-500 rounded" />
                                    <span className="text-sm text-surface-700">จำเป็นต้องเลือก</span>
                                </label>
                                <div>
                                    <input type="number" value={addonGroupMaxSelect} onChange={(e) => setAddonGroupMaxSelect(e.target.value)} placeholder="เลือกได้สูงสุด"
                                        className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30" />
                                    <span className="text-xs text-surface-400 mt-1 block">เลือกได้สูงสุด</span>
                                </div>
                            </div>

                            <div>
                                <label className="text-sm font-medium text-surface-600 mb-2 block">ตัวเลือก</label>
                                <div className="space-y-2">
                                    {addonItems.map((item, idx) => (
                                        <div key={idx} className="flex gap-2">
                                            <input type="text" value={item.name} onChange={(e) => {
                                                const copy = [...addonItems]; copy[idx].name = e.target.value; setAddonItems(copy)
                                            }} placeholder="ชื่อ เช่น เผ็ดมาก"
                                                className="flex-1 px-3 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-primary-500/30" />
                                            <input type="number" value={item.extra_price} onChange={(e) => {
                                                const copy = [...addonItems]; copy[idx].extra_price = e.target.value; setAddonItems(copy)
                                            }} placeholder="+฿"
                                                className="w-20 px-3 py-2.5 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-primary-500/30" />
                                            {addonItems.length > 1 && (
                                                <button onClick={() => setAddonItems(addonItems.filter((_, i) => i !== idx))} className="p-2 text-surface-400 hover:text-red-500">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <button onClick={() => setAddonItems([...addonItems, { name: '', extra_price: '0' }])}
                                    className="mt-2 text-sm text-primary-600 font-medium hover:underline flex items-center gap-1">
                                    <Plus className="w-3.5 h-3.5" /> เพิ่มตัวเลือก
                                </button>
                            </div>

                            <button onClick={handleSaveAddonGroup}
                                className="w-full bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3.5 rounded-xl shadow-lg shadow-primary-500/25">
                                {editAddonGroup ? 'บันทึก' : 'เพิ่มกลุ่มตัวเลือก'}
                            </button>
                            {editAddonGroup && (
                                <button onClick={() => deleteAddonGroup(editAddonGroup.id)}
                                    className="w-full border border-red-200 text-red-500 font-medium py-3 rounded-xl hover:bg-red-50 text-sm">
                                    <Trash2 className="w-4 h-4 inline mr-1" /> ลบกลุ่มตัวเลือกนี้
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
