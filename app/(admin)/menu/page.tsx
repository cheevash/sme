'use client'

import { useState, useEffect, useRef } from 'react'
import { Plus, Search, Edit2, Trash2, ToggleLeft, ToggleRight, X, ChevronDown, Loader2, ImagePlus, Package } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import { MenuItem, Category, AddonGroup, AddonItem } from '@/lib/types'
import { formatPrice } from '@/lib/utils'
import { toast } from 'sonner'

export default function MenuPage() {
    const { shop } = useAuth()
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
    const [formImage, setFormImage] = useState<File | null>(null)
    const [formImagePreview, setFormImagePreview] = useState<string | null>(null)
    const [formSelectedAddonGroups, setFormSelectedAddonGroups] = useState<string[]>([])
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
        if (!shop?.id) return
        fetchData()
    }, [shop?.id])

    const fetchData = async () => {
        if (!shop?.id) return

        const [catsRes, itemsRes, groupsRes] = await Promise.all([
            supabase.from('categories').select('*').eq('shop_id', shop.id).order('sort_order'),
            supabase.from('menu_items').select('*').eq('shop_id', shop.id).order('sort_order'),
            supabase.from('addon_groups').select('*, items:addon_items(*)').eq('shop_id', shop.id),
        ])

        if (catsRes.data) setCategories(catsRes.data as Category[])
        if (itemsRes.data) setItems(itemsRes.data as MenuItem[])
        if (groupsRes.data) setAddonGroups(groupsRes.data as AddonGroup[])
        setLoading(false)
    }

    const filteredItems = items.filter((item) => {
        const matchesCategory = activeCategory === 'all' || item.category_id === activeCategory
        const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
        return matchesCategory && matchesSearch
    })

    const toggleAvailable = async (id: string, current: boolean) => {
        const { error } = await supabase
            .from('menu_items')
            .update({ is_available: !current })
            .eq('id', id)

        if (error) {
            toast.error('อัปเดตไม่สำเร็จ')
            return
        }

        setItems(items.map((i) => (i.id === id ? { ...i, is_available: !current } : i)))
        toast.success('อัปเดตสถานะเมนูแล้ว')
    }

    const deleteItem = async (id: string) => {
        if (!confirm('ต้องการลบเมนูนี้?')) return
        const { error } = await supabase.from('menu_items').delete().eq('id', id)
        if (error) {
            toast.error('ลบไม่สำเร็จ')
            return
        }
        setItems(items.filter((i) => i.id !== id))
        toast.success('ลบเมนูแล้ว')
    }

    const openEditModal = async (item: MenuItem) => {
        setEditItem(item)
        setFormName(item.name)
        setFormDesc(item.description || '')
        setFormPrice(String(item.price))
        setFormCategory(item.category_id)
        setFormImage(null)
        setFormImagePreview(item.image_url || null)

        // Load linked addon groups for this item
        const { data } = await supabase
            .from('menu_item_addon_groups')
            .select('addon_group_id')
            .eq('menu_item_id', item.id)

        setFormSelectedAddonGroups(data?.map((d) => d.addon_group_id) || [])
        setShowAddModal(true)
    }

    const openAddModal = () => {
        setEditItem(null)
        setFormName('')
        setFormDesc('')
        setFormPrice('')
        setFormCategory(categories[0]?.id || '')
        setFormImage(null)
        setFormImagePreview(null)
        setFormSelectedAddonGroups([])
        setShowAddModal(true)
    }

    const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        if (file.size > 2 * 1024 * 1024) {
            toast.error('ไฟล์ใหญ่เกิน 2MB')
            return
        }
        setFormImage(file)
        setFormImagePreview(URL.createObjectURL(file))
    }

    const uploadImage = async (file: File): Promise<string | null> => {
        if (!shop) return null
        const ext = file.name.split('.').pop()
        const fileName = `${shop.id}/${Date.now()}.${ext}`

        const { error } = await supabase.storage
            .from('menu-images')
            .upload(fileName, file, { upsert: true })

        if (error) {
            console.error('Upload error:', error)
            return null
        }

        const { data: urlData } = supabase.storage.from('menu-images').getPublicUrl(fileName)
        return urlData.publicUrl
    }

    const handleSave = async () => {
        if (!formName.trim() || !formPrice || !shop) {
            toast.error('กรุณากรอกชื่อและราคา')
            return
        }

        setSaving(true)

        let imageUrl = editItem?.image_url || null

        if (formImage) {
            const url = await uploadImage(formImage)
            if (url) imageUrl = url
            else toast.error('อัปโหลดรูปไม่สำเร็จ แต่จะบันทึกข้อมูลอื่น')
        }

        let menuItemId: string

        if (editItem) {
            const { error } = await supabase
                .from('menu_items')
                .update({
                    name: formName.trim(),
                    description: formDesc.trim(),
                    price: Number(formPrice),
                    category_id: formCategory || null,
                    image_url: imageUrl,
                })
                .eq('id', editItem.id)

            if (error) {
                toast.error('แก้ไขไม่สำเร็จ: ' + error.message)
                setSaving(false)
                return
            }

            menuItemId = editItem.id
            setItems(items.map((i) =>
                i.id === editItem.id
                    ? { ...i, name: formName.trim(), description: formDesc.trim(), price: Number(formPrice), category_id: formCategory, image_url: imageUrl || undefined }
                    : i
            ))
            toast.success('แก้ไขเมนูสำเร็จ')
        } else {
            const { data, error } = await supabase
                .from('menu_items')
                .insert({
                    shop_id: shop.id,
                    category_id: formCategory || null,
                    name: formName.trim(),
                    description: formDesc.trim(),
                    price: Number(formPrice),
                    image_url: imageUrl,
                    is_available: true,
                    sort_order: items.length,
                })
                .select()
                .single()

            if (error) {
                toast.error('เพิ่มไม่สำเร็จ: ' + error.message)
                setSaving(false)
                return
            }

            menuItemId = data.id
            setItems([...items, data as MenuItem])
            toast.success('เพิ่มเมนูสำเร็จ')
        }

        // Update addon group links
        await supabase.from('menu_item_addon_groups').delete().eq('menu_item_id', menuItemId)
        if (formSelectedAddonGroups.length > 0) {
            await supabase.from('menu_item_addon_groups').insert(
                formSelectedAddonGroups.map((gid) => ({ menu_item_id: menuItemId, addon_group_id: gid }))
            )
        }

        setShowAddModal(false)
        setSaving(false)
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
        if (!categoryFormName.trim() || !shop) {
            toast.error('กรุณาใส่ชื่อหมวดหมู่')
            return
        }

        if (editCategory) {
            const { error } = await supabase
                .from('categories')
                .update({ name: categoryFormName.trim() })
                .eq('id', editCategory.id)

            if (error) { toast.error('แก้ไขไม่สำเร็จ'); return }
            setCategories(categories.map((c) => c.id === editCategory.id ? { ...c, name: categoryFormName.trim() } : c))
            toast.success('แก้ไขหมวดหมู่สำเร็จ')
        } else {
            const { data, error } = await supabase.from('categories').insert({ shop_id: shop.id, name: categoryFormName.trim(), sort_order: categories.length }).select().single()
            if (error) { toast.error('เพิ่มไม่สำเร็จ'); return }
            setCategories([...categories, data as Category])
            toast.success('เพิ่มหมวดหมู่สำเร็จ')
        }
        setShowCategoryModal(false)
    }

    const deleteCategory = async (id: string) => {
        if (!confirm('ต้องการลบหมวดหมู่นี้?')) return
        await supabase.from('categories').delete().eq('id', id)
        setCategories(categories.filter((c) => c.id !== id))
        if (activeCategory === id) setActiveCategory('all')
        toast.success('ลบหมวดหมู่แล้ว')
        setShowCategoryModal(false)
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
        if (!addonGroupName.trim() || !shop) {
            toast.error('กรุณาใส่ชื่อกลุ่มตัวเลือก')
            return
        }

        const validItems = addonItems.filter((i) => i.name.trim())
        if (validItems.length === 0) {
            toast.error('กรุณาเพิ่มตัวเลือกอย่างน้อย 1 รายการ')
            return
        }

        if (editAddonGroup) {
            // Update group
            await supabase.from('addon_groups').update({
                name: addonGroupName.trim(),
                is_required: addonGroupRequired,
                max_select: Number(addonGroupMaxSelect) || 1,
            }).eq('id', editAddonGroup.id)

            // Delete old items, re-insert new
            await supabase.from('addon_items').delete().eq('group_id', editAddonGroup.id)
            await supabase.from('addon_items').insert(
                validItems.map((i) => ({ group_id: editAddonGroup.id, name: i.name.trim(), extra_price: Number(i.extra_price) || 0 }))
            )

            toast.success('แก้ไขกลุ่มตัวเลือกสำเร็จ')
        } else {
            const { data, error } = await supabase.from('addon_groups').insert({
                shop_id: shop.id,
                name: addonGroupName.trim(),
                is_required: addonGroupRequired,
                max_select: Number(addonGroupMaxSelect) || 1,
            }).select().single()

            if (error) { toast.error('เพิ่มไม่สำเร็จ: ' + error.message); return }

            await supabase.from('addon_items').insert(
                validItems.map((i) => ({ group_id: data.id, name: i.name.trim(), extra_price: Number(i.extra_price) || 0 }))
            )

            toast.success('เพิ่มกลุ่มตัวเลือกสำเร็จ')
        }

        setShowAddonModal(false)
        fetchData()
    }

    const deleteAddonGroup = async (id: string) => {
        if (!confirm('ต้องการลบกลุ่มตัวเลือกนี้?')) return
        await supabase.from('addon_groups').delete().eq('id', id)
        setAddonGroups(addonGroups.filter((g) => g.id !== id))
        toast.success('ลบกลุ่มตัวเลือกแล้ว')
        setShowAddonModal(false)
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

                            {/* Addon group selection */}
                            {addonGroups.length > 0 && (
                                <div>
                                    <label className="text-sm font-medium text-surface-600 mb-1.5 block">กลุ่มตัวเลือก (Addon)</label>
                                    <div className="space-y-2">
                                        {addonGroups.map((group) => (
                                            <label key={group.id} className="flex items-center gap-3 px-3 py-2.5 bg-surface-50 rounded-xl cursor-pointer hover:bg-surface-100 transition-colors">
                                                <input
                                                    type="checkbox"
                                                    checked={formSelectedAddonGroups.includes(group.id)}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setFormSelectedAddonGroups([...formSelectedAddonGroups, group.id])
                                                        } else {
                                                            setFormSelectedAddonGroups(formSelectedAddonGroups.filter((id) => id !== group.id))
                                                        }
                                                    }}
                                                    className="w-4 h-4 text-primary-500 rounded"
                                                />
                                                <div className="flex-1">
                                                    <span className="text-sm font-medium text-surface-700">{group.name}</span>
                                                    <span className="text-xs text-surface-400 ml-2">
                                                        ({group.items?.map((i) => i.name).join(', ')})
                                                    </span>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}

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
