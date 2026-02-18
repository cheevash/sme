'use client'

import { useState, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Download, Printer, Copy, Check, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/lib/auth-context'

export default function QRCodePage() {
    const { shop } = useAuth()
    const shopId = shop?.id || ''
    const shopName = shop?.name || 'ร้านค้า'
    const [shopUrl] = useState(`${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'}/shop/${shopId}`)
    const [copied, setCopied] = useState(false)
    const qrRef = useRef<HTMLDivElement>(null)

    const copyLink = async () => {
        await navigator.clipboard.writeText(shopUrl)
        setCopied(true)
        toast.success('คัดลอกลิงก์แล้ว')
        setTimeout(() => setCopied(false), 2000)
    }

    const downloadQR = () => {
        const svg = qrRef.current?.querySelector('svg')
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
            link.download = `qrcode-${shopName}.png`
            link.href = canvas.toDataURL('image/png')
            link.click()
            toast.success('ดาวน์โหลด QR Code แล้ว')
        }

        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)))
    }

    const printQR = () => {
        const printWindow = window.open('', '_blank')
        if (!printWindow) return

        const svg = qrRef.current?.querySelector('svg')
        if (!svg) return

        const svgData = new XMLSerializer().serializeToString(svg)

        printWindow.document.write(`
      <html>
        <head>
          <title>QR Code — ${shopName}</title>
          <style>
            body {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              font-family: 'Noto Sans Thai', sans-serif;
            }
            .qr-container { text-align: center; }
            h1 { font-size: 24px; margin-bottom: 8px; }
            p { color: #666; font-size: 14px; margin-bottom: 24px; }
            svg { width: 300px; height: 300px; }
            .footer { margin-top: 24px; font-size: 12px; color: #999; }
          </style>
        </head>
        <body>
          <div class="qr-container">
            <h1>📱 สแกนสั่งอาหาร</h1>
            <p>${shopName}</p>
            ${svgData}
            <p class="footer">Powered by SME Order</p>
          </div>
          <script>window.print(); window.close();</script>
        </body>
      </html>
    `)
        printWindow.document.close()
    }

    if (!shopId) {
        return (
            <div className="text-center py-20 text-surface-400">
                <p>กำลังโหลดข้อมูลร้าน...</p>
            </div>
        )
    }

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div>
                <h2 className="text-2xl font-bold text-surface-900">QR Code</h2>
                <p className="text-surface-500 text-sm mt-1">QR Code สำหรับให้ลูกค้าสแกนสั่งอาหาร</p>
            </div>

            {/* QR Code display */}
            <div className="bg-white rounded-3xl p-8 shadow-card text-center">
                <div ref={qrRef} className="inline-block p-6 bg-white rounded-2xl shadow-float">
                    <QRCodeSVG
                        value={shopUrl}
                        size={220}
                        level="H"
                        includeMargin={false}
                        fgColor="#1c1917"
                        bgColor="#ffffff"
                    />
                </div>

                <div className="mt-6">
                    <h3 className="text-lg font-bold text-surface-900">📱 สแกนสั่งอาหาร</h3>
                    <p className="text-sm text-surface-500 mt-1">ลูกค้าสแกน QR Code นี้เพื่อดูเมนูและสั่งอาหาร</p>
                </div>

                {/* Link */}
                <div className="mt-4 flex items-center gap-2 bg-surface-50 rounded-xl px-4 py-2.5 max-w-sm mx-auto">
                    <ExternalLink className="w-4 h-4 text-surface-400 flex-shrink-0" />
                    <span className="text-xs text-surface-500 truncate flex-1 text-left">{shopUrl}</span>
                    <button
                        onClick={copyLink}
                        className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700 flex-shrink-0"
                    >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
                    </button>
                </div>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-3">
                <button
                    onClick={downloadQR}
                    className="flex items-center justify-center gap-2 bg-white text-surface-700 font-medium py-3.5 rounded-2xl shadow-card hover:shadow-card-hover transition-all text-sm"
                >
                    <Download className="w-4 h-4" />
                    ดาวน์โหลด
                </button>
                <button
                    onClick={printQR}
                    className="flex items-center justify-center gap-2 bg-gradient-to-r from-primary-500 to-primary-600 text-white font-medium py-3.5 rounded-2xl shadow-lg shadow-primary-500/25 hover:shadow-primary-500/40 transition-all text-sm"
                >
                    <Printer className="w-4 h-4" />
                    พิมพ์
                </button>
            </div>

            {/* Tips */}
            <div className="bg-primary-50 rounded-2xl p-5">
                <h4 className="font-semibold text-primary-800 mb-3">💡 เคล็ดลับ</h4>
                <ul className="space-y-2 text-sm text-primary-700">
                    <li className="flex items-start gap-2">
                        <span className="text-primary-500 mt-0.5">•</span>
                        <span>พิมพ์ QR Code วางบนทุกโต๊ะ เพื่อให้ลูกค้าสแกนสั่งได้สะดวก</span>
                    </li>
                    <li className="flex items-start gap-2">
                        <span className="text-primary-500 mt-0.5">•</span>
                        <span>แปะ QR Code หน้าร้าน ลูกค้าที่อยู่ข้างนอกก็สั่งล่วงหน้าได้</span>
                    </li>
                    <li className="flex items-start gap-2">
                        <span className="text-primary-500 mt-0.5">•</span>
                        <span>แชร์ลิงก์ร้านค้าผ่าน LINE หรือ Facebook เพื่อรับออเดอร์เพิ่ม</span>
                    </li>
                </ul>
            </div>
        </div>
    )
}
