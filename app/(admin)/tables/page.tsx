'use client'

import { useState, useEffect, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Plus, Trash2, Pencil, Download, Copy, Check, LayoutGrid, X, Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { toast } from 'sonner'

interface TableRow {
    id: string
    shop_id: string
    name: string
    created_at: string
}

export default function TablesPage() {
    const { shop, loading: authLoading } = useAuth()
    const [tables, setTables] = useState<TableRow[]>([])
    const [loading, setLoading] = useState(true)
    const [showModal, setShowModal] = useState(false)
    const [editingTable, setEditingTable] = useState<TableRow | null>(null)
    const [name, setName] = useState('')
    const [saving, setSaving] = useState(false)
    const [copiedId, setCopiedId] = useState<string | null>(null)
    const qrRefs = useRef<Record<string, HTMLDivElement | null>>({})

    useEffect(() => {
        if (!authLoading && !shop?.id) {
            setLoading(false)
            return
        }
        if (shop?.id) fetchTables()
    }, [shop?.id, authLoading])

    async function fetchTables() {
        if (!shop?.id) return
        try {
            const data = await api.get(`/api/tables/shop/${shop.id}`) as TableRow[]
            setTables(data)
        } catch (e) {
            console.error('Fetch tables error:', e)
        } finally {
            setLoading(false)
        }
    }

    const openCreateModal = () => {
        setEditingTable(null)
        setName('')
        setShowModal(true)
    }

    const openEditModal = (table: TableRow) => {
        setEditingTable(table)
        setName(table.name)
        setShowModal(true)
    }

    const handleSave = async () => {
        if (!shop?.id || !name.trim()) {
            toast.error('กรุณาใส่ชื่อโต๊ะ')
            return
        }
        setSaving(true)
        try {
            if (editingTable) {
                await api.put(`/api/tables/${editingTable.id}`, { name: name.trim() })
                toast.success('แก้ไขชื่อโต๊ะแล้ว')
            } else {
                await api.post('/api/tables', { shop_id: shop.id, name: name.trim() })
                toast.success('เพิ่มโต๊ะแล้ว')
            }
            setShowModal(false)
            fetchTables()
        } catch (e: any) {
            toast.error((editingTable ? 'แก้ไขไม่สำเร็จ: ' : 'เพิ่มโต๊ะไม่สำเร็จ: ') + (e?.message || 'เกิดข้อผิดพลาด'))
        }
        setSaving(false)
    }

    const deleteTable = async (id: string) => {
        if (!confirm('ต้องการลบโต๊ะนี้? QR Code ของโต๊ะนี้จะใช้งานไม่ได้อีก')) return
        try {
            await api.delete(`/api/tables/${id}`)
            setTables((prev) => prev.filter((t) => t.id !== id))
            toast.success('ลบโต๊ะแล้ว')
        } catch {
            toast.error('ลบไม่สำเร็จ')
        }
    }

    const tableUrl = (tableId: string) =>
        `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/shop/${shop?.id}/table/${tableId}`

    const copyLink = async (table: TableRow) => {
        await navigator.clipboard.writeText(tableUrl(table.id))
        setCopiedId(table.id)
        toast.success('คัดลอกลิงก์แล้ว')
        setTimeout(() => setCopiedId(null), 2000)
    }

    const downloadQR = (table: TableRow) => {
        const container = qrRefs.current[table.id]
        const svg = container?.querySelector('svg')
        if (!svg) return

        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        const svgData = new XMLSerializer().serializeToString(svg)
        const img = new Image()

        canvas.width = 800
        canvas.height = 800

        img.onload = () => {
            if (!ctx) return
            ctx.fillStyle = 'white'
            ctx.fillRect(0, 0, 800, 800)
            ctx.drawImage(img, 0, 0, 800, 800)

            const link = document.createElement('a')
            link.download = `qrcode-${table.name}.png`
            link.href = canvas.toDataURL('image/png')
            link.click()
            toast.success('ดาวน์โหลด QR Code แล้ว')
        }

        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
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
                    <h2 className="text-2xl font-bold text-surface-900">จัดการโต๊ะ</h2>
                    <p className="text-surface-500 text-sm mt-1">สร้าง QR Code เฉพาะโต๊ะ ลูกค้าสแกนแล้วระบุโต๊ะอัตโนมัติ</p>
                </div>
                <button
                    onClick={openCreateModal}
                    className="flex items-center gap-1.5 px-4 py-2.5 bg-primary-500 text-white rounded-xl text-sm font-medium hover:bg-primary-600 transition-colors shadow-lg shadow-primary-500/25"
                >
                    <Plus className="w-4 h-4" />
                    เพิ่มโต๊ะ
                </button>
            </div>

            {/* Tables grid */}
            {tables.length === 0 ? (
                <div className="text-center py-16 text-surface-400">
                    <LayoutGrid className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p className="text-lg">ยังไม่มีโต๊ะ</p>
                    <p className="text-sm mt-1">เพิ่มโต๊ะเพื่อสร้าง QR Code เฉพาะโต๊ะ</p>
                </div>
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {tables.map((table) => (
                        <div key={table.id} className="bg-white rounded-2xl p-5 shadow-card text-center space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="font-bold text-surface-900">{table.name}</h3>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => openEditModal(table)} className="p-1.5 rounded-lg text-surface-400 hover:bg-surface-100">
                                        <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => deleteTable(table.id)} className="p-1.5 rounded-lg text-surface-400 hover:text-danger hover:bg-red-50">
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>

                            <div ref={(el) => { qrRefs.current[table.id] = el }} className="inline-block p-3 bg-white rounded-xl shadow-sm border border-surface-100">
                                <QRCodeSVG value={tableUrl(table.id)} size={140} level="H" fgColor="#1c1917" bgColor="#ffffff" />
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => copyLink(table)}
                                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium bg-surface-50 text-surface-600 hover:bg-surface-100 transition-colors"
                                >
                                    {copiedId === table.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copiedId === table.id ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
                                </button>
                                <button
                                    onClick={() => downloadQR(table)}
                                    className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium bg-primary-50 text-primary-600 hover:bg-primary-100 transition-colors"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    ดาวน์โหลด
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in">
                    <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl p-6 animate-slide-up">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-lg text-surface-900">{editingTable ? 'แก้ไขชื่อโต๊ะ' : 'เพิ่มโต๊ะใหม่'}</h3>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-surface-100 rounded-full">
                                <X className="w-5 h-5 text-surface-400" />
                            </button>
                        </div>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="เช่น โต๊ะ 1 หรือ A1"
                            className="w-full px-4 py-3 bg-surface-50 border border-surface-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                            autoFocus
                        />
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="w-full mt-5 bg-gradient-to-r from-primary-500 to-primary-600 text-white font-semibold py-3 rounded-xl hover:from-primary-600 hover:to-primary-700 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                        >
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : (editingTable ? 'บันทึก' : 'เพิ่มโต๊ะ')}
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
