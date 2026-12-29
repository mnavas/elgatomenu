'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Order } from '@/lib/types'
import { PAYMENT_METHOD_LABELS } from '@/lib/types'
import { DIGITAL, type DaySales } from '@/lib/sales'
import { addDays } from '@/lib/day'
import { showToast } from '@/components/ui/Toast'
import { Button } from '@/components/ui/Button'
import Icon from '@/components/ui/Icon'

interface Closing { expected_cash: number; counted_cash: number; notes: string | null; closed_at: string }
interface Props {
  day: string; today: string; timezone: string; sym: string; isAdmin: boolean
  orders: Order[]; sales: DaySales; week: { day: string; total: number }[]
  voided: { id: string; order_number: number; total: number; cancel_reason: string }[]
  closing: Closing | null
}

const dayName = (d: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-EC', { ...opts, timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`))

export default function SalesScreen({ day, today, timezone, sym, isAdmin, orders, sales, week, voided, closing }: Props) {
  const router = useRouter()
  const [seen, setSeen] = useState<Record<string, boolean>>(() => Object.fromEntries(orders.map(o => [o.id, !!o.bank_checked_at])))
  const [counted, setCounted] = useState(closing ? Number(closing.counted_cash).toFixed(2) : '')
  const [notes, setNotes] = useState(closing?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const [voiding, setVoiding] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const money = (n: number) => `${sym}${n.toFixed(2)}`
  const time = (iso: string) => new Intl.DateTimeFormat('es-EC', { timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))
  const digital = orders.filter(o => o.payment_method && DIGITAL.includes(o.payment_method))
  const pending = digital.filter(o => !seen[o.id])
  const pendingTotal = pending.reduce((s, o) => s + Number(o.total), 0)
  const cash = parseFloat(counted.replace(',', '.'))
  const diff = isNaN(cash) ? null : Math.round((cash - sales.expectedCash) * 100) / 100

  async function post(url: string, body: unknown, method = 'POST') {
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (res.ok) return true
      showToast({ text: (await res.json().catch(() => null))?.error ?? 'No se pudo guardar', type: 'error' })
    } catch { showToast({ text: 'Sin conexión con el servidor. No se guardó.', type: 'error' }) }
    return false
  }

  async function tick(o: Order) {
    const next = !seen[o.id]
    setSeen(p => ({ ...p, [o.id]: next }))
    if (!await post('/api/sales/bank', { orderId: o.id, seen: next })) setSeen(p => ({ ...p, [o.id]: !next }))
  }

  async function close() {
    setBusy(true)
    if (await post('/api/sales/close', { day, counted: isNaN(cash) ? '' : cash, notes })) {
      showToast({ text: 'Cierre guardado', type: 'success' })
      router.refresh()
    }
    setBusy(false)
  }

  async function voidOrder(o: Order) {
    setBusy(true)
    if (await post(`/api/orders/${o.id}`, { status: 'rejected', reason }, 'PATCH')) {
      showToast({ text: `Pedido #${o.order_number} anulado`, type: 'success' })
      setVoiding(null); setReason('')
      router.refresh()
    }
    setBusy(false)
  }

  const go = (d: string) => `/dashboard/sales?dia=${d}`

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-zinc-900">Ventas</h1>
          <p className="mt-1 text-zinc-600 first-letter:uppercase">{dayName(day, { weekday: 'long', day: 'numeric', month: 'long' })}{day === today ? ' (hoy)' : ''}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={go(addDays(day, -1))} aria-label="Día anterior" className="grid h-11 w-11 place-items-center rounded-xl bg-white text-zinc-700 ring-1 ring-zinc-200 hover:ring-zinc-400"><Icon name="back" className="h-5 w-5" /></Link>
          <input type="date" aria-label="Elegir día" value={day} max={today} onChange={e => e.target.value && router.push(go(e.target.value))}
            className="h-11 rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-800" />
          {day < today && <Link href={go(addDays(day, 1))} aria-label="Día siguiente" className="grid h-11 w-11 place-items-center rounded-xl bg-white text-zinc-700 ring-1 ring-zinc-200 hover:ring-zinc-400"><Icon name="chevron" className="h-5 w-5" /></Link>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <section className="stage rounded-3xl p-6">
          <p className="text-sm text-white/65">Vendido</p>
          <p className="font-display text-5xl font-semibold tabular-nums">{money(sales.total)}</p>
          <p className="mt-1 text-sm text-white/65">{sales.count === 1 ? '1 pedido' : `${sales.count} pedidos`}{sales.count > 0 && ` · ${money(sales.average)} en promedio`}</p>
          {sales.byMethod.length > 0 && (
            <dl className="mt-5 space-y-2 border-t border-white/10 pt-4">
              {sales.byMethod.map(m => (
                <div key={m.method} className="flex items-baseline justify-between text-sm">
                  <dt className="text-white/80">{PAYMENT_METHOD_LABELS[m.method]} <span className="text-white/50">({m.count})</span></dt>
                  <dd className="font-display text-lg font-semibold tabular-nums">{money(m.total)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
        <Bars title="Últimos 7 días" money={money} rows={week.map(w => ({ key: w.day, label: dayName(w.day, { weekday: 'short' }).replace('.', ''), full: dayName(w.day, { weekday: 'long', day: 'numeric', month: 'long' }), total: w.total, on: w.day === day, href: go(w.day) }))} />
      </div>

      {/* The close */}
      <section className="card-soft p-5 sm:p-6">
        <h2 className="font-display text-2xl font-semibold text-zinc-900">Cuadre del día</h2>
        <p className="mt-0.5 text-sm text-zinc-600">Una captura se puede falsificar; el dinero en tu banco no. Abre la app del banco y marca cada pago que veas.</p>
        <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="min-w-0">
            <h3 className="mb-2 flex flex-wrap items-baseline justify-between gap-2 font-semibold text-zinc-900">
              Pagos digitales
              {digital.length > 0 && (pending.length
                ? <span className="text-sm font-medium text-amber-800">{pending.length === 1 ? 'Falta 1' : `Faltan ${pending.length}`} por ver en el banco: {money(pendingTotal)}</span>
                : <span className="text-sm font-medium text-green-700">Todos vistos en el banco ✓</span>)}
            </h3>
            {digital.length === 0 ? <p className="rounded-2xl border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500">Ningún pago digital este día.</p> : (
              <ul className="divide-y divide-zinc-200/70 rounded-2xl ring-1 ring-zinc-200/70">
                {digital.map(o => (
                  <li key={o.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3.5 py-3 hover:bg-zinc-50">
                      <input type="checkbox" checked={!!seen[o.id]} onChange={() => tick(o)} className="h-5 w-5 shrink-0 accent-green-600" />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-medium text-zinc-900">{PAYMENT_METHOD_LABELS[o.payment_method!]} · {time(o.paid_at!)}</span>
                        <span className="block truncate text-xs text-zinc-500">
                          Pedido #{o.order_number}{o.receipt?.extracted_sender ? ` · ${o.receipt.extracted_sender}` : ''}{o.receipt?.extracted_tx_id ? ` · ${o.receipt.extracted_tx_id}` : ''}{!o.receipt ? ' · sin comprobante' : ''}
                        </span>
                      </span>
                      <span className={`font-display text-lg font-semibold tabular-nums ${seen[o.id] ? 'text-green-700' : 'text-zinc-900'}`}>{money(Number(o.total))}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="mb-2 font-semibold text-zinc-900">Efectivo en caja</h3>
            <div className="space-y-3 rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200/70">
              <p className="flex items-baseline justify-between text-sm text-zinc-600">Ventas en efectivo <span className="font-display text-xl font-semibold tabular-nums text-zinc-900">{money(sales.expectedCash)}</span></p>
              <label className="block text-sm font-medium text-zinc-700">Efectivo contado <span className="font-normal text-zinc-500">(sin la base de la caja)</span>
                <input value={counted} onChange={e => setCounted(e.target.value)} inputMode="decimal" placeholder="0.00"
                  className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 font-display text-xl tabular-nums focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100" />
              </label>
              {diff !== null && (
                <p aria-live="polite" className={`rounded-xl px-3 py-2 text-sm font-semibold ${diff === 0 ? 'bg-green-100 text-green-800' : diff > 0 ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-800'}`}>
                  {diff === 0 ? 'Cuadra exacto ✓' : diff > 0 ? `Sobran ${money(diff)}` : `Faltan ${money(-diff)}`}
                </p>
              )}
              <input value={notes} onChange={e => setNotes(e.target.value)} maxLength={300} placeholder="Nota (opcional)" aria-label="Nota del cierre"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none" />
              <Button className="w-full" onClick={close} loading={busy} disabled={diff === null}>{closing ? 'Actualizar cierre' : 'Guardar cierre'}</Button>
              {closing && <p className="text-center text-xs text-zinc-500">Cerrado a las {time(closing.closed_at)}{Number(closing.expected_cash) !== sales.expectedCash && ' · hubo ventas o anulaciones después del cierre'}</p>}
            </div>
          </div>
        </div>
      </section>

      {orders.length > 0 && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section className="card-soft min-w-0 p-5">
            <h2 className="mb-3 font-display text-xl font-semibold text-zinc-900">Lo más pedido</h2>
            <ol className="space-y-2.5">
              {sales.topDishes.slice(0, 8).map(d => (
                <li key={d.name}>
                  <div className="flex items-baseline justify-between gap-3 text-sm"><span className="truncate text-zinc-800"><b className="tabular-nums">{d.quantity}×</b> {d.name}</span><span className="tabular-nums text-zinc-500">{money(d.total)}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-zinc-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${d.quantity / sales.topDishes[0].quantity * 100}%` }} /></div>
                </li>
              ))}
            </ol>
          </section>
          <Bars title="Por hora" money={money} rows={sales.byHour.map(h => ({ key: String(h.hour), label: `${h.hour}h`, full: `De ${h.hour}:00 a ${h.hour + 1}:00`, total: h.total, on: true }))} />
        </div>
      )}

      <section className="card-soft overflow-hidden">
        <h2 className="px-5 pt-5 font-display text-xl font-semibold text-zinc-900">Pedidos cobrados</h2>
        {orders.length === 0 ? <p className="px-5 pb-6 pt-2 text-sm text-zinc-500">{day === today ? 'Todavía no hay ventas hoy.' : 'No hubo ventas este día.'}</p> : (
          <ul className="mt-3 divide-y divide-zinc-200/70">
            {orders.map(o => (
              <li key={o.id} className="px-5 py-3 text-sm">
                <div className="flex items-center gap-3">
                  <span className="w-12 shrink-0 tabular-nums text-zinc-500">{time(o.paid_at!)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold text-zinc-900">#{o.order_number}</span> <span className="text-zinc-600">{o.order_type === 'mesa' ? `Mesa ${o.table_number}` : 'Para llevar'} · {PAYMENT_METHOD_LABELS[o.payment_method!]}</span>
                    <span className="block truncate text-xs text-zinc-500">{(o.order_items ?? []).map(i => `${i.quantity}× ${i.name}`).join(', ')}</span>
                  </span>
                  <span className="font-display text-base font-semibold tabular-nums">{money(Number(o.total))}</span>
                  <button onClick={() => { setVoiding(voiding === o.id ? null : o.id); setReason('') }} className="rounded-lg px-2 py-2 text-xs font-medium text-zinc-500 hover:bg-red-50 hover:text-red-700">Anular</button>
                </div>
                {voiding === o.id && (
                  <div className="mt-2 flex flex-wrap gap-2 rounded-xl bg-red-50 p-3">
                    <input autoFocus value={reason} onChange={e => setReason(e.target.value)} maxLength={140} aria-label="Motivo de la anulación" placeholder="Motivo. Ej: se devolvió el dinero"
                      className="min-w-48 flex-1 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm" />
                    <Button size="sm" variant="danger" disabled={!reason.trim()} loading={busy} onClick={() => voidOrder(o)}>Anular {money(Number(o.total))}</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {voided.length > 0 && (
          <div className="border-t border-zinc-200/70 bg-zinc-50 px-5 py-4 text-sm">
            <h3 className="font-semibold text-zinc-700">Anulados o rechazados (no suman)</h3>
            <ul className="mt-1 space-y-0.5 text-zinc-600">{voided.map(v => <li key={v.id}>#{v.order_number} · {money(Number(v.total))} · {v.cancel_reason}</li>)}</ul>
          </div>
        )}
      </section>

      {isAdmin && <ExportBox day={day} today={today} />}
    </div>
  )
}

function ExportBox({ day, today }: { day: string; today: string }) {
  const [from, setFrom] = useState(`${day.slice(0, 8)}01`)
  const [to, setTo] = useState(day)
  const input = 'mt-1 block h-11 rounded-xl border border-zinc-300 bg-white px-3 text-sm'
  return (
    <section className="card-soft flex flex-wrap items-end gap-3 p-5">
      <div className="mr-auto">
        <h2 className="font-display text-xl font-semibold text-zinc-900">Para tu contador</h2>
        <p className="text-sm text-zinc-600">Un archivo de Excel con cada pedido, su IVA y cómo se pagó.</p>
      </div>
      <label className="text-xs font-medium text-zinc-600">Desde<input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={input} /></label>
      <label className="text-xs font-medium text-zinc-600">Hasta<input type="date" value={to} max={today} onChange={e => setTo(e.target.value)} className={input} /></label>
      <a href={`/api/sales/csv?from=${from}&to=${to}`} download className="inline-flex h-11 items-center gap-2 rounded-xl bg-cafe px-5 text-sm font-semibold text-white hover:bg-cafe-700"><Icon name="download" className="h-4 w-4" />Descargar</a>
    </section>
  )
}

function Bars({ title, rows, money }: { title: string; money: (n: number) => string; rows: { key: string; label: string; full: string; total: number; on: boolean; href?: string }[] }) {
  const max = Math.max(...rows.map(r => r.total), 0.01)
  const [hover, setHover] = useState<string | null>(null)
  const shown = rows.find(r => r.key === hover)
  return (
    <section className="card-soft flex min-w-0 flex-col justify-between p-5">
      <div className="flex min-h-7 items-baseline justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-zinc-900">{title}</h2>
        <p className="text-right text-xs text-zinc-600" aria-live="polite">{shown ? <>{shown.full}: <b className="tabular-nums">{money(shown.total)}</b></> : ''}</p>
      </div>
      <div className="mt-4 flex h-44 shrink-0 items-end gap-0.5">
        {rows.map(r => {
          const body = (
            <>
              <span className={`text-[11px] tabular-nums ${r.total === max || r.on && r.href ? 'text-zinc-700' : 'text-transparent'}`}>{Math.round(r.total)}</span>
              <span className={`w-full max-w-12 rounded-t transition-colors ${r.on ? 'bg-brand-500' : 'bg-brand-200 group-hover:bg-brand-300'}`} style={{ height: `${r.total ? Math.max(2, r.total / max * 78) : 0}%` }} />
              <span className={`mt-1 border-t border-zinc-200 pt-1 text-xs ${r.on && r.href ? 'font-semibold text-zinc-900' : 'text-zinc-500'} w-full text-center`}>{r.label}</span>
            </>
          )
          const cls = 'group flex h-full min-w-0 flex-1 flex-col items-center justify-end'
          const on = { onMouseEnter: () => setHover(r.key), onMouseLeave: () => setHover(null), onFocus: () => setHover(r.key), onBlur: () => setHover(null), 'aria-label': `${r.full}: ${money(r.total)}` }
          return r.href ? <Link key={r.key} href={r.href} className={cls} {...on}>{body}</Link> : <div key={r.key} className={cls} role="img" {...on}>{body}</div>
        })}
      </div>
    </section>
  )
}
