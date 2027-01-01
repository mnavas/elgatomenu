'use client'

import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { showToast } from '@/components/ui/Toast'
import { copyText } from '@/lib/browser'
import { APP_DOWNLOAD_URL } from '@/lib/apps'
import CatMark from '@/components/ui/CatMark'
import Icon from '@/components/ui/Icon'

interface Props {
  restaurantName: string
  appUrl: string
}

// The menu link, optionally for one table: ?mesa=5 fills in the table number at checkout
function menuUrl(appUrl: string, table: string) {
  const t = table.trim()
  if (!t) return appUrl
  try {
    const u = new URL(appUrl)
    u.searchParams.set('mesa', t)
    return u.toString()
  } catch {
    return `${appUrl.replace(/\/$/, '')}/?mesa=${encodeURIComponent(t)}`
  }
}

export default function ShareMenu({ restaurantName, appUrl }: Props) {
  const [table, setTable] = useState('')
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [tables, setTables] = useState('')
  const [sheet, setSheet] = useState<{ table: string; src: string }[] | null>(null)
  const [appQr, setAppQr] = useState('')
  const url = menuUrl(appUrl, table)

  useEffect(() => {
    QRCode.toDataURL(APP_DOWNLOAD_URL, { width: 264, margin: 2, color: { dark: '#1f1813', light: '#ffffff' } }).then(setAppQr).catch(() => {})
  }, [])

  useEffect(() => {
    QRCode.toDataURL(url, { width: 480, margin: 2, color: { dark: '#1f1813', light: '#ffffff' } })
      .then(setQrDataUrl)
      .catch(() => showToast({ text: 'No se pudo generar el código QR', type: 'error' }))
  }, [url])

  async function makeSheet() {
    const n = Math.min(100, Math.max(0, parseInt(tables, 10) || 0))
    if (!n) { showToast({ text: 'Escribe cuántas mesas tienes', type: 'error' }); return }
    const codes = await Promise.all(Array.from({ length: n }, (_, i) => String(i + 1)).map(async t => ({
      table: t, src: await QRCode.toDataURL(menuUrl(appUrl, t), { width: 480, margin: 1, color: { dark: '#1f1813', light: '#ffffff' } }),
    })))
    setSheet(codes)
    // Wait for the codes to be on the page before the print window copies it
    setTimeout(() => window.print(), 400)
  }
  useEffect(() => {
    const done = () => setSheet(null)
    window.addEventListener('afterprint', done)
    return () => window.removeEventListener('afterprint', done)
  }, [])

  async function copyUrl() {
    if (await copyText(url)) showToast({ text: 'Enlace copiado', type: 'success' })
    else showToast({ text: 'No se pudo copiar. Copia el enlace manualmente.', type: 'error' })
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 space-y-6">
      <div className="print:hidden">
        <h1 className="font-display text-3xl font-semibold text-zinc-900">Código QR de tu carta</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Al escanearlo se abre tu carta. Tus clientes deben estar conectados al <strong>WiFi del restaurante</strong>.
        </p>
      </div>

      <section className="card-soft flex flex-wrap items-end gap-3 p-5 print:hidden">
        <div className="mr-auto min-w-52 flex-1">
          <h2 className="font-display text-xl font-semibold text-zinc-900">Todas las mesas de una vez</h2>
          <p className="text-sm text-zinc-600">Un código por mesa, seis por hoja, listos para recortar. El pedido ya llega con su número de mesa.</p>
        </div>
        <label className="text-xs font-medium text-zinc-600">¿Cuántas mesas?
          <input value={tables} onChange={e => setTables(e.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" placeholder="12"
            className="mt-1 block h-11 w-24 rounded-xl border border-zinc-300 bg-white px-3 text-lg" />
        </label>
        <button type="button" onClick={makeSheet} className="btn-brand flex h-11 items-center gap-2 rounded-xl px-5 text-sm"><Icon name="print" className="h-4 w-4" />Imprimir todas</button>
      </section>
      {sheet && (
        <div data-testid="qr-sheet" className="hidden grid-cols-2 gap-4 print:grid">
          {sheet.map(c => (
            <div key={c.table} className="break-inside-avoid rounded-2xl border border-dashed border-zinc-400 p-4 text-center">
              <p className="font-display text-lg font-semibold">{restaurantName}</p>
              <p className="font-display text-3xl font-semibold text-brand-600">Mesa {c.table}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.src} alt={`Código QR de la mesa ${c.table}`} className="mx-auto h-44 w-44" />
              <p className="text-xs">Escanea para ver la carta y pedir</p>
            </div>
          ))}
        </div>
      )}

      <label className="block print:hidden">
        <span className="mb-1.5 block text-sm font-medium text-zinc-700">O un solo código: número de mesa <span className="font-normal text-zinc-400">(opcional)</span></span>
        <input value={table} onChange={e => setTable(e.target.value)} inputMode="numeric" placeholder="Vacío = un código para todas las mesas"
          className="w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-[15px] shadow-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100" />
        <span className="mt-1.5 block text-xs text-zinc-500">Con número, el pedido ya llega con la mesa puesta. Imprime uno por mesa.</span>
      </label>

      {/* Printable card */}
      <div className={`card-soft mx-auto max-w-sm overflow-hidden ${sheet ? 'print:hidden' : ''} rounded-3xl bg-white text-center ring-1 ring-zinc-200/70 print:shadow-none print:ring-0 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]`}>
        <div className="stage flex items-center justify-center gap-3 px-6 py-5">
          <CatMark className="h-10 w-10" />
          <h2 className="font-display text-2xl font-semibold">{restaurantName}</h2>
        </div>
        <div className="space-y-3 p-6">
          {table.trim() && <p className="font-display text-4xl font-semibold text-brand-600">Mesa {table.trim()}</p>}
          <p className="text-sm font-medium text-zinc-600">Escanea para ver la carta y pedir</p>
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt={`Código QR de la carta de ${restaurantName}${table.trim() ? `, mesa ${table.trim()}` : ''}`} className="mx-auto h-60 w-60" />
          ) : (
            <div className="mx-auto h-60 w-60 animate-pulse rounded-2xl bg-zinc-100" />
          )}
          <p className="font-mono text-xs text-zinc-500 break-all">{url}</p>
        </div>
      </div>

      <div className="flex gap-3 print:hidden">
        <button type="button" onClick={() => window.print()}
          className="btn-brand flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 font-semibold text-white">
          <Icon name="print" className="h-5 w-5" />Imprimir
        </button>
        <button type="button" onClick={copyUrl}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white py-3 font-semibold text-zinc-700 ring-1 ring-zinc-300 transition hover:bg-zinc-50">
          <Icon name="copy" className="h-5 w-5" />Copiar enlace
        </button>
      </div>

      <section className="card-soft flex flex-wrap items-center gap-5 p-5 print:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {appQr && <img src={appQr} alt="QR para descargar la app" className="h-32 w-32 rounded-xl ring-1 ring-zinc-200" />}
        <div className="min-w-60 flex-1">
          <h2 className="font-display text-xl font-semibold text-zinc-900">App para tus clientes</h2>
          <p className="mt-1 text-sm text-zinc-600">Es opcional. Quienes vuelven la instalan, escanean el código de tu carta una vez y tu restaurante queda guardado. Gratis y para Android; no está en Google Play. También la encuentran al final de tu carta.</p>
          <a href={APP_DOWNLOAD_URL} className="mt-3 inline-flex h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-zinc-700 ring-1 ring-zinc-300 transition hover:bg-zinc-50">Descargar la app</a>
        </div>
      </section>

      <div className="rounded-2xl bg-white/70 p-4 text-xs text-zinc-500 space-y-1 ring-1 ring-zinc-200/70 print:hidden">
        <p className="font-semibold text-zinc-700">Consejos</p>
        <p>• Plastifica los códigos para que duren.</p>
        <p>• Si el código deja de funcionar, la dirección IP del computador pudo haber cambiado: pide a tu router o proveedor una IP fija.</p>
      </div>
    </div>
  )
}
