import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Fraunces } from 'next/font/google'
import './globals.css'
import { ToastProvider } from '@/components/ui/Toast'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', axes: ['SOFT', 'opsz'] })

export const metadata: Metadata = {
  title: 'ElGatoMenu',
  description: 'Pide y paga en tu restaurante favorito',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'ElGatoMenu' },
}

export const viewport: Viewport = {
  themeColor: '#c8431f',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${geist.variable} ${fraunces.variable} ${geistMono.variable} h-full`}>
      <body className="min-h-full bg-zinc-50 bg-tile font-sans antialiased">
        {children}
        <ToastProvider />
      </body>
    </html>
  )
}
