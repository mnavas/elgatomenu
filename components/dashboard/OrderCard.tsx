'use client'

import { useState } from 'react'
import type { Order, Receipt, PaymentMethod, PaymentPolicy } from '@/lib/types'
import { PAYMENT_METHOD_LABELS } from '@/lib/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { showToast } from '@/components/ui/Toast'
import Icon from '@/components/ui/Icon'
import ItemLines from './ItemLines'
import { inKitchen, isInPerson, isPaid } from '@/lib/orders/flow'

export interface OrderActions {
  verify: (o: Order, extra?: { reason?: string; seenInBank?: boolean }) => Promise<boolean>
  reject: (o: Order, reason?: string) => Promise<boolean>
  ready: (o: Order) => Promise<boolean>
  collect: (orders: Order[]) => void
}

interface Props {
  order: Order
  policy: PaymentPolicy
  currencySymbol: string
  isNew?: boolean
  actions: OrderActions
}

const METHOD_ICONS: Record<PaymentMethod, 'phone' | 'bank' | 'cash' | 'card'> = {
  deuna:    'phone',
  sipi:     'phone',
  transfer: 'bank',
  cash:     'cash',
  card:     'card',
}

const borderColors: Record<string, string> = {
  pending_payment:  'border-l-zinc-300',
  receipt_received: 'border-l-amber-400',
  ocr_processing:   'border-l-amber-400',
  verified:         'border-l-green-500',
  rejected:         'border-l-red-500',
  fraud:            'border-l-red-600',
}

export default function OrderCard({ order, policy, currencySymbol, isNew, actions }: Props) {
  const sym = currencySymbol || '$'
  const receipt = order.receipt as Receipt | undefined
  const isDuplicate = receipt?.is_duplicate
  const borderClass = isDuplicate ? borderColors.fraud : (borderColors[order.status] ?? 'border-l-zinc-300')
  const [overrideInput, setOverrideInput] = useState('')
  const [showOverride, setShowOverride] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [zoom, setZoom] = useState(false)

  const [asking, setAsking] = useState<'reject' | 'bank' | null>(null)
  const [reason, setReason] = useState('')

  // Cash and card are both in-person: no receipt, staff verifies after collecting payment
  const isInPersonPayment = isInPerson(order.payment_method)
  const paid = isPaid(order)
  const cooking = inKitchen(order, policy)

  const canVerify =
    (isInPersonPayment && order.status === 'pending_payment') ||
    order.status === 'receipt_received' ||
    order.status === 'ocr_processing'

  const amountMatch =
    receipt?.extracted_amount !== null &&
    receipt?.extracted_amount !== undefined &&
    Math.abs(Number(receipt.extracted_amount) - Number(order.total)) <= 0.01

  async function run(job: () => Promise<boolean>) {
    setLoading(true)
    const ok = await job()
    setLoading(false)
    if (ok) { setShowOverride(false); setShowConfirm(false); setAsking(null) }
  }

  function handleVerify() {
    if (isInPersonPayment) { actions.collect([order]); return }
    if (isDuplicate && !showOverride) { setShowOverride(true); return }
    if (isDuplicate && !overrideInput.trim()) {
      showToast({ text: 'Escribe el motivo para aprobar un comprobante repetido', type: 'error' }); return
    }
    // One more tap for digital payments, to prevent misclicks
    if (!isDuplicate && !showConfirm) { setShowConfirm(true); return }
    run(() => actions.verify(order, isDuplicate ? { reason: overrideInput } : undefined))
  }

  const waitingDigital = !isInPersonPayment && order.status === 'pending_payment'
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(order.created_at).getTime()) / 60000)) // eslint-disable-line react-hooks/purity -- refreshed with every read of the list

  return (
    <div
      id={`order-${order.id}`}
      className={`card-soft rounded-3xl bg-white border-l-[6px] overflow-hidden transition-all duration-500 ${borderClass} ${
        isNew ? 'ring-2 ring-brand-400 shadow-glow' : 'ring-1 ring-zinc-200/70'
      }`}
    >
      <div className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-2xl font-semibold text-zinc-900">#{order.order_number}</span>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-zinc-600">
                <Icon name={order.order_type === 'mesa' ? 'chair' : 'bag'} className="h-4 w-4 text-brand-500" />
                {order.order_type === 'mesa' ? `Mesa ${order.table_number}` : 'Para llevar'}
              </span>
            </div>
            {order.payment_method && (
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                <Icon name={METHOD_ICONS[order.payment_method]} className="h-3.5 w-3.5" /> {PAYMENT_METHOD_LABELS[order.payment_method]} · {minutes < 1 ? 'ahora' : minutes < 90 ? `hace ${minutes} min` : `hace ${Math.round(minutes / 60)} h`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1 justify-end">
            <OrderStatusBadge status={order.status} paymentMethod={order.payment_method} />
            {isDuplicate && <Badge variant="danger">Duplicado</Badge>}
            {policy === 'at_end' && cooking && <Badge variant="info">En cocina</Badge>}
            {order.ready_at && !paid && <Badge variant="success">Servido</Badge>}
          </div>
        </div>

        {/* Items */}
        <ItemLines items={order.order_items ?? []} currencySymbol={sym} />

        <div className="flex items-baseline justify-between border-t border-dashed border-zinc-200 pt-2.5">
          <span className="text-sm text-zinc-500">Total</span>
          <span className="font-display text-xl font-semibold tabular-nums text-zinc-900">{sym}{Number(order.total).toFixed(2)}</span>
        </div>

        {/* The photo itself, so staff can check it by eye */}
        {receipt && (
          <button onClick={() => setZoom(true)}
            className="group flex w-full items-center gap-3 rounded-2xl bg-zinc-50 p-2 text-left ring-1 ring-zinc-200/70 transition hover:bg-brand-50 hover:ring-brand-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/receipts/${receipt.id}/image`} alt="" loading="lazy" className="h-14 w-14 rounded-xl object-cover bg-zinc-200" />
            <span className="flex-1 text-sm font-medium text-zinc-700 group-hover:text-brand-700">Ver comprobante</span>
            <Icon name="chevron" className="h-4 w-4 text-zinc-400" />
          </button>
        )}
        {zoom && receipt && (
          <div role="dialog" aria-label="Comprobante" onClick={() => setZoom(false)}
            className="fixed inset-0 z-50 grid place-items-center bg-cafe/85 p-4 backdrop-blur-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/receipts/${receipt.id}/image`} alt={`Comprobante del pedido #${order.order_number}`}
              className="max-h-[85vh] max-w-full rounded-2xl shadow-2xl" />
            <p className="mt-3 text-sm text-white/70">Toca en cualquier lugar para cerrar</p>
          </div>
        )}

        {/* OCR results (digital methods only) */}
        {receipt && receipt.ocr_status === 'done' && (
          <div className={`rounded-xl p-3 space-y-1 text-xs ${receipt.extracted_amount !== null && !amountMatch ? 'bg-red-50 border border-red-200' : 'bg-zinc-50'}`}>
            {receipt.extracted_tx_id && (
              <p className="text-zinc-600">Transacción: <span className="font-mono font-medium">{receipt.extracted_tx_id}</span></p>
            )}
            {receipt.extracted_amount === null && <p className="text-amber-800">No encontramos el monto en la imagen. Ábrela y compáralo tú.</p>}
            {receipt.extracted_amount !== null && (
              <p className={`font-semibold ${amountMatch ? 'text-green-700' : 'text-red-700 text-sm'}`}>
                Monto en el comprobante: {sym}{Number(receipt.extracted_amount).toFixed(2)}
                {amountMatch ? ' — coincide ✓' : ` — no coincide (el pedido es ${sym}${Number(order.total).toFixed(2)})`}
              </p>
            )}
            {receipt.extracted_sender && (
              <p className="text-zinc-600">Enviado por: {receipt.extracted_sender}</p>
            )}
          </div>
        )}
        {receipt && receipt.ocr_status === 'processing' && (
          <p className="text-xs text-amber-600 animate-pulse">Leyendo comprobante…</p>
        )}
        {receipt && receipt.ocr_status === 'failed' && (
          <p className="text-xs text-amber-700">No se pudo leer el comprobante solo. Ábrelo arriba, revisa el monto y aprueba si coincide.</p>
        )}

        {/* Fraud duplicate info */}
        {isDuplicate && receipt?.duplicate_of_order_id && (
          <div className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
            Este comprobante ya se usó en el pedido #{receipt.duplicate_of?.order_number ?? '—'}{receipt.duplicate_of?.status === 'rejected' ? ', que fue rechazado' : ''}.
          </div>
        )}

        {/* Override confirm */}
        {showOverride && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-red-700">Motivo para aprobar (obligatorio):</p>
            <input
              type="text"
              value={overrideInput}
              onChange={e => setOverrideInput(e.target.value)}
              placeholder="Ej: cliente pagó dos veces"
              className="w-full rounded-xl border border-red-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-200"
            />
          </div>
        )}

        {/* Verify confirmation step for digital payments */}
        {showConfirm && !isDuplicate && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 space-y-2">
            <p className="text-xs font-semibold text-amber-800">¿Ya viste el pago en tu banco?</p>
            <p className="text-xs text-amber-700">Hazlo solo si ya ves el dinero en la app de tu banco: una captura se puede falsificar.</p>
            <div className="flex gap-2">
              <Button onClick={handleVerify} loading={loading} size="sm" className="flex-1">
                Sí, verificar
              </Button>
              <Button onClick={() => setShowConfirm(false)} size="sm" variant="secondary" className="flex-1">
                Cancelar
              </Button>
            </div>
          </div>
        )}

        {/* A digital order without a receipt used to be a dead end */}
        {asking === 'bank' && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 space-y-2">
            <p className="text-xs text-amber-800">El cliente no ha enviado su comprobante. Continúa solo si ya ves <strong>{sym}{Number(order.total).toFixed(2)}</strong> en la app de tu banco.</p>
            <div className="flex gap-2">
              <Button size="sm" className="flex-1" loading={loading} onClick={() => run(() => actions.verify(order, { seenInBank: true }))}>Sí, ya lo vi</Button>
              <Button size="sm" variant="secondary" className="flex-1" onClick={() => setAsking(null)}>Volver</Button>
            </div>
          </div>
        )}
        {asking === 'reject' && (
          <div className="space-y-2 rounded-xl bg-red-50 px-3 py-2.5">
            <label className="block text-xs font-medium text-red-800">{paid ? 'Este pedido ya está cobrado. ¿Por qué lo anulas?' : '¿Por qué lo rechazas? (opcional; el cliente lo verá)'}
              <input autoFocus value={reason} onChange={e => setReason(e.target.value)} maxLength={140} placeholder={paid ? 'Ej: se devolvió el dinero' : 'Ej: el monto no coincide'}
                className="mt-1 w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-normal text-zinc-900 focus:outline-none focus:ring-2 focus:ring-red-200" />
            </label>
            <div className="flex gap-2">
              <Button size="sm" variant="danger" className="flex-1" loading={loading} disabled={paid && !reason.trim()} onClick={() => run(() => actions.reject(order, reason.trim() || undefined))}>{paid ? 'Anular pedido' : 'Rechazar pedido'}</Button>
              <Button size="sm" variant="secondary" className="flex-1" onClick={() => setAsking(null)}>Volver</Button>
            </div>
          </div>
        )}

        {/* Actions */}
        {!showConfirm && !asking && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {canVerify && (
              <Button onClick={handleVerify} loading={loading} size="sm" variant={isDuplicate ? 'danger' : 'primary'} className="min-h-10 flex-1">
                {isInPersonPayment ? 'Cobrar' : isDuplicate && !showOverride ? 'Aprobar de todos modos' : policy === 'upfront' ? 'Pago correcto, a cocina' : 'Pago correcto'}
              </Button>
            )}
            {waitingDigital && <Button size="sm" variant="secondary" className="min-h-10 flex-1" onClick={() => setAsking('bank')}>Ya vi el pago</Button>}
            {waitingDigital && <Button size="sm" variant="secondary" className="min-h-10 flex-1" onClick={() => actions.collect([order])}>Paga en caja</Button>}
            {cooking && <Button size="sm" variant={paid ? 'primary' : 'secondary'} className="min-h-10 flex-1" loading={loading} onClick={() => run(() => actions.ready(order))}>Entregado</Button>}
            <Button size="sm" variant="ghost" className="min-h-10" onClick={() => setAsking('reject')}>{paid ? 'Anular' : 'Rechazar'}</Button>
            <a href={`/dashboard/ticket/${order.id}`} target="_blank" rel="noopener" title="Imprimir la comanda" aria-label={`Imprimir la comanda del pedido #${order.order_number}`}
              className="grid h-10 w-10 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"><Icon name="print" className="h-5 w-5" /></a>
          </div>
        )}
      </div>
    </div>
  )
}

function OrderStatusBadge({ status, paymentMethod }: { status: string; paymentMethod: PaymentMethod | null }) {
  let pendingLabel = 'Esperando pago'
  if (paymentMethod === 'cash') pendingLabel = 'Por cobrar en efectivo'
  else if (paymentMethod === 'card') pendingLabel = 'Por cobrar con tarjeta'

  const map: Record<string, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
    pending_payment:  { label: pendingLabel,     variant: 'default' },
    receipt_received: { label: 'Por verificar',  variant: 'warning' },
    ocr_processing:   { label: 'Leyendo comprobante',     variant: 'info' },
    verified:         { label: 'Pagado',      variant: 'success' },
    rejected:         { label: 'Rechazado',       variant: 'danger' },
  }
  const config = map[status] ?? { label: status, variant: 'default' }
  return <Badge variant={config.variant}>{config.label}</Badge>
}
