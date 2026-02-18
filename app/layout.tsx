import type { Metadata, Viewport } from "next"
import { Toaster } from "sonner"
import "./globals.css"
import { PwaRegister } from "./pwa-register"

export const metadata: Metadata = {
  title: "SME Order | ระบบสั่งอาหารออนไลน์",
  description: "ระบบสั่งอาหารออนไลน์สำหรับร้านค้า SME — สแกน QR สั่งง่าย จัดการคิวสะดวก",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SME Order",
  },
}

export const viewport: Viewport = {
  themeColor: "#f97316",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="th">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@300;400;500;600;700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body>
        {children}
        <PwaRegister />
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              borderRadius: '12px',
              fontSize: '14px',
            },
          }}
        />
      </body>
    </html>
  )
}
