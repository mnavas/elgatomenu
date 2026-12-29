'use client'

import { useEffect, useState } from 'react'
import type { PaymentMethod } from '@/lib/types'
import { PAYMENT_METHOD_LABELS } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import Icon from '@/components/ui/Icon'

const ICONS: Record<PaymentMethod, string> = { deuna: 'phone', sipi: 'phone', transfer: 'bank', cash: 'cash', card: 'card' }

interface Props {
  title: string
  total: number
  currencySymbol: string
  methods: PaymentMethod[]
  initial: PaymentMethod
  onClose: () => void
  onCollect: (method: PaymentMethod) => Promise<boolean>
}

/** Charging in person: how they pay, and how much change to give back. */
export default function CollectDialog({ title, total, currencySymbol: sym, methods, initial, onClose, onCollect }: Props) {
  const [method, setMethod] = useState<PaymentMethod>(methods.includes(initial) ? initial : methods[0])
  const [received, setReceived] = useState('')
  const [busy, setBusy] = useState(false)
  const got = parseFloat(received.replace(',', '.'))
  const change = isNaN(got) ? null : Math.round((got - total) * 100) / 100
  // The bills a customer is likely to hand over for this total
  const bills = [...new Set([total, ...[1, 5, 10, 20, 50, 100].map(b => Math.ceil(total / b) * b)])].filter(b => b >= total).sort((a, b) => a - b).slice(0, 5)

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  async function collect() {
    setBusy(true)
    if (!await onCollect(method)) setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-cafe/70 backdrop-blur-sm sm:place-items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`Cobrar ${title}`} onClick={e => e.stopPropagation()}
        className="animate-rise max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-crema p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-zinc-500">Cobrar {title}</p>
            <p className="font-display text-4xl font-semibold tabular-nums text-zinc-900">{sym}{total.toFixed(2)}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="grid h-10 w-10 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100"><Icon name="close" className="h-5 w-5" /></button>
        </div>

        <div role="radiogroup" aria-label="Cómo paga" className="mt-4 grid grid-cols-2 gap-2">
          {methods.map(m => (
            <button key={m} role="radio" aria-checked={m === method} onClick={() => setMethod(m)}
              className={`flex items-center gap-2 rounded-2xl border-2 bg-white px-3 py-3 text-sm font-semibold transition ${m === method ? 'border-brand-500 text-brand-700' : 'border-transparent text-zinc-600 shadow-soft hover:border-zinc-200'}`}>
              <Icon name={ICONS[m]} className="h-5 w-5" />{PAYMENT_METHOD_LABELS[m]}
            </button>
          ))}
        </div>

        {method === 'cash' ? (
          <div className="mt-4 space-y-2.5">
            <label className="block text-sm font-medium text-zinc-700" htmlFor="received">¿Con cuánto paga? <span className="font-normal text-zinc-500">(opcional)</span></label>
            <div className="flex flex-wrap gap-2">
              {bills.map(b => (
                <button key={b} onClick={() => setReceived(b.toFixed(2))} className={`rounded-full px-3.5 py-2 text-sm font-semibold tabular-nums ring-1 transition ${got === b ? 'bg-cafe text-white ring-cafe' : 'bg-white text-zinc-700 ring-zinc-200 hover:ring-zinc-400'}`}>
                  {b === total ? 'Exacto' : `${sym}${b}`}
                </button>
              ))}
              <input id="received" value={received} onChange={e => setReceived(e.target.value)} inputMode="decimal" placeholder="Otro"
                className="w-24 rounded-full border border-zinc-300 bg-white px-3.5 py-2 text-sm tabular-nums focus:border-brand-500 focus:outline-none" />
            </div>
            {change !== null && (
              <p className={`rounded-2xl px-4 py-3 ${change < 0 ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-800'}`} aria-live="polite">
                {change < 0 ? 'Todavía faltan ' : 'Vuelto: '}
                <span className="font-display text-2xl font-semibold tabular-nums">{sym}{Math.abs(change).toFixed(2)}</span>
              </p>
            )}
          </div>
        ) : method !== 'card' && (
          <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Confirma solo si ya ves el dinero en la app de tu banco. Una captura se puede falsificar.</p>
        )}

        <Button size="lg" className="mt-5 w-full" loading={busy} disabled={change !== null && change < 0 && method === 'cash'} onClick={collect}>
          {method === 'cash' ? 'Ya cobré en efectivo' : method === 'card' ? 'Ya cobré con tarjeta' : 'Ya lo vi en mi banco'}
        </Button>
      </div>
    </div>
  )
}
