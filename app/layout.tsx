import type { Metadata, Viewport } from 'next'
// Fonts ship inside the app (@fontsource), not fetched from Google: the Docker
// build and the restaurant's network may have no internet.
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource-variable/fraunces/full.css'
import './globals.css'
import { ToastProvider } from '@/components/ui/Toast'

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
    <html lang="es" className="h-full">
      <body className="min-h-full bg-zinc-50 bg-tile font-sans antialiased">
        {children}
        <ToastProvider />
      </body>
    </html>
  )
}
