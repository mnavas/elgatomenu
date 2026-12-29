'use client'

import { useState } from 'react'
import type { Restaurant, CartItem, OrderType, PaymentMethod } from '@/lib/types'
import { PAYMENT_METHOD_LABELS } from '@/lib/types'
import { calcBreakdown } from '@/lib/pricing'
import { Button } from '@/components/ui/Button'
import OrderTypeSelector from './OrderTypeSelector'
import { getOrCreateSessionId } from '@/lib/session'
import { currentTable, rememberTable } from '@/lib/cart'
import { Stepper } from '@/components/menu/ItemSheet'
import { showToast } from '@/components/ui/Toast'
import Icon from '@/components/ui/Icon'

const METHOD_ICONS: Record<PaymentMethod, string> = {
  deuna:    'wallet',
  sipi:     'phone',
  transfer: 'bank',
  cash:     'cash',
  card:     'card',
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rise" style={{ ['--i' as string]: n }}>
      <h3 className="mb-2.5 flex items-center gap-2 font-display text-lg font-semibold text-zinc-900">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-cafe font-sans text-xs font-bold text-white">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  )
}

// 0.125 → "12.5", 0.15 → "15" (Math.round would show 12.5% as 13%)
function formatRate(rate: number): string {
  return String(parseFloat((rate * 100).toFixed(2)))
}

const METHOD_DESC: Record<PaymentMethod, string> = {
  deuna:    'Billetera Pichincha',
  sipi:     'Billetera digital',
  transfer: 'Transferencia bancaria',
  cash:     'Pago en caja',
  card:     'Datáfono / terminal',
}

interface Props {
  restaurant: Restaurant
  cart: CartItem[]
  onClose: () => void
  onChange: (key: string, by: number) => void
  onStale: () => void
  onOrderCreated: (orderId: string) => void
}

export default function OrderSummary({ restaurant, cart, onClose, onChange, onStale, onOrderCreated }: Props) {
  const [orderType, setOrderType] = useState<OrderType>('mesa')
  // A table's own QR code opens the menu with ?mesa=N: start with that table filled in
  const [tableNumber, setTableNumber] = useState(currentTable)
  const [tableError, setTableError] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    restaurant.accepted_payment_methods[0] ?? 'cash'
  )
  const [loading, setLoading] = useState(false)

  const rawSubtotal = cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0)
  const { subtotal, taxAmount, serviceFeeAmount, total } = calcBreakdown(rawSubtotal, restaurant)
  const methods = restaurant.accepted_payment_methods

  async function handleSubmit() {
    if (orderType === 'mesa' && !tableNumber.trim()) {
      setTableError(true)
      showToast({ text: 'Ingresa el número de mesa', type: 'error' })
      return
    }
    setTableError(false)
    setLoading(true)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: getOrCreateSessionId(),
          orderType,
          tableNumber: orderType === 'mesa' ? tableNumber.trim() : undefined,
          paymentMethod,
          items: cart.map(c => ({ menuItemId: c.id, quantity: c.quantity, options: c.chosen.map(o => ({ group: o.group, choice: o.choice })), notes: c.note || undefined })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (/unavailable or invalid|Falta elegir|solo una opción/.test(data.error ?? '')) {
          showToast({ text: 'La carta acaba de cambiar. Revisa tu pedido.', type: 'error' })
          onStale()
          return
        }
        throw new Error(/^[A-Z][a-z]+ (to|method|one)/.test(data.error ?? '') || res.status >= 500 ? 'No pudimos enviar tu pedido. Intenta de nuevo.' : data.error)
      }
      if (orderType === 'mesa') rememberTable(tableNumber.trim())
      onOrderCreated(data.orderId)
    } catch (err) {
      showToast({ text: err instanceof TypeError ? 'Sin conexión. Revisa el WiFi e intenta de nuevo.' : (err as Error).message, type: 'error' })
      setLoading(false)
    }
  }

  const sym = restaurant.currency_symbol ?? '$'
  const submitLabel = `${restaurant.payment_policy === 'at_end' ? 'Enviar a cocina' : 'Confirmar pedido'} — ${sym}${total.toFixed(2)}`

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-crema bg-tile animate-rise">
      <div className="flex items-center gap-3 px-3 py-3 border-b border-zinc-200/70 bg-crema/90 backdrop-blur-md">
        <button onClick={onClose} className="flex items-center gap-0.5 rounded-full px-2 py-1 text-sm text-zinc-600 hover:bg-white hover:text-zinc-900">
          <Icon name="back" className="h-4 w-4" />Seguir pidiendo
        </button>
        <h2 className="flex-1 text-right pr-2 font-display text-xl font-semibold text-zinc-900">Tu pedido</h2>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6 mx-auto w-full max-w-2xl">
        <Step n={1} title="Lo que pediste">
        <div className="card-soft p-4">
        <div className="space-y-2.5">
          {cart.map(item => (
            <div key={item.key} className="flex items-center gap-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-zinc-900">{item.name}</span>
                {item.chosen.length > 0 && <span className="block text-xs text-zinc-500">{item.chosen.map(c => c.choice).join(' · ')}</span>}
                {item.note && <span className="block text-xs font-medium text-amber-800">{item.note}</span>}
                <span className="font-medium text-brand-700 tabular-nums">{sym}{(item.unitPrice * item.quantity).toFixed(2)}</span>
              </span>
              <Stepper qty={item.quantity} name={item.name} onMinus={() => onChange(item.key, -1)} onPlus={() => onChange(item.key, 1)} />
            </div>
          ))}
        </div>

        <div className="mt-3 border-t border-dashed border-zinc-200 pt-3 space-y-1.5">
          {restaurant.show_price_breakdown && (taxAmount > 0 || serviceFeeAmount > 0) && (
            <div className="flex justify-between text-sm text-zinc-500">
              <span>Subtotal</span>
              <span>{sym}{subtotal.toFixed(2)}</span>
            </div>
          )}
          {restaurant.show_price_breakdown && taxAmount > 0 && (
            <div className="flex justify-between text-sm text-zinc-500">
              <span>IVA ({formatRate(restaurant.tax_rate)}%)</span>
              <span>{sym}{taxAmount.toFixed(2)}</span>
            </div>
          )}
          {restaurant.show_price_breakdown && serviceFeeAmount > 0 && (
            <div className="flex justify-between text-sm text-zinc-500">
              <span>Servicio{restaurant.service_fee_rate > 0 ? ` (${formatRate(restaurant.service_fee_rate)}%)` : ''}</span>
              <span>{sym}{serviceFeeAmount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between pt-1">
            <span className="font-semibold">Total</span>
            <span className="font-display text-2xl font-semibold text-brand-700">{sym}{total.toFixed(2)}</span>
          </div>
        </div>
        </div>
        </Step>

        <Step n={2} title="¿Dónde comes?">
        <OrderTypeSelector
          value={orderType}
          onChange={v => { setOrderType(v); setTableError(false) }}
          tableNumber={tableNumber}
          onTableChange={v => { setTableNumber(v); if (v.trim()) setTableError(false) }}
          tableError={tableError}
        />
        </Step>

        <Step n={3} title={restaurant.payment_policy === 'at_end' ? '¿Cómo vas a pagar? (al final)' : '¿Cómo pagas?'}>

        {/* Payment method — single accepted method shows as a fixed row */}
        {methods.length === 1 && (
          <div className="space-y-2">
            <div className="card-soft flex items-center gap-3 px-3 py-3 text-sm text-zinc-700">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name={METHOD_ICONS[methods[0]]} className="h-5 w-5" /></span>
              <div>
                <p className="font-medium leading-tight">{PAYMENT_METHOD_LABELS[methods[0]]}</p>
                <p className="text-xs text-zinc-500 leading-tight">{METHOD_DESC[methods[0]]}</p>
              </div>
            </div>
          </div>
        )}
        {methods.length > 1 && (
          <div className="space-y-2">
            <div role="radiogroup" aria-label="Método de pago" className="grid grid-cols-2 gap-2">
              {methods.map(m => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={paymentMethod === m}
                  onClick={() => setPaymentMethod(m)}
                  className={`relative flex items-center gap-2.5 rounded-2xl border-2 px-3 py-3 text-left text-sm transition ${
                    paymentMethod === m
                      ? 'border-brand-500 bg-white text-zinc-900 shadow-glow'
                      : 'border-transparent bg-white text-zinc-700 shadow-soft hover:border-zinc-200'
                  }`}
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition ${paymentMethod === m ? 'text-white' : 'bg-zinc-100 text-zinc-600'}`}
                    style={paymentMethod === m ? { backgroundImage: 'var(--terracota)' } : undefined}>
                    <Icon name={METHOD_ICONS[m]} className="h-5 w-5" />
                  </span>
                  {paymentMethod === m && <span className="animate-pop absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white ring-2 ring-crema"><Icon name="check" className="h-3 w-3" strokeWidth={3} /></span>}
                  <div>
                    <p className="font-medium leading-tight">{PAYMENT_METHOD_LABELS[m]}</p>
                    <p className="text-xs text-zinc-500 leading-tight">{METHOD_DESC[m]}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
        </Step>
      </div>

      <div className="px-4 pt-3 border-t border-zinc-200/70 bg-crema/95 backdrop-blur-md" style={{ paddingBottom: 'max(2rem, calc(1rem + env(safe-area-inset-bottom, 0px)))' }}>
        <Button
          onClick={handleSubmit}
          loading={loading}
          size="lg"
          className="w-full mx-auto max-w-2xl flex"
        >
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
