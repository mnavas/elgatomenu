'use client'

import { useState } from 'react'
import type { Order, Receipt, PaymentMethod, PaymentPolicy } from '@/lib/types'
import { PAYMENT_METHOD_LABELS } from '@/lib/types'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { showToast } from '@/components/ui/Toast'
import Icon from '@/components/ui/Icon'

interface Props {
  order: Order
  policy: PaymentPolicy
  currencySymbol: string
  isNew?: boolean
  onVerify: (id: string, overrideReason?: string) => void
  onReject: (id: string) => void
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

export default function OrderCard({ order, policy, currencySymbol, isNew, onVerify, onReject }: Props) {
  const sym = currencySymbol || '$'
  const receipt = order.receipt as Receipt | undefined
  const isDuplicate = receipt?.is_duplicate
  const borderClass = isDuplicate ? borderColors.fraud : (borderColors[order.status] ?? 'border-l-zinc-300')
  const [overrideInput, setOverrideInput] = useState('')
  const [showOverride, setShowOverride] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [zoom, setZoom] = useState(false)

  // Cash and card are both in-person: no receipt, staff verifies after collecting payment
  const isInPersonPayment = order.payment_method === 'cash' || order.payment_method === 'card'

  const canVerify =
    (isInPersonPayment && order.status === 'pending_payment') ||
    order.status === 'receipt_received' ||
    order.status === 'ocr_processing'

  const amountMatch =
    receipt?.extracted_amount !== null &&
    receipt?.extracted_amount !== undefined &&
    Math.abs(Number(receipt.extracted_amount) - Number(order.total)) <= 0.01

  async function handleVerify() {
    if (isDuplicate && !showOverride) { setShowOverride(true); return }
    if (isDuplicate && !overrideInput.trim()) {
      showToast({ text: 'Escribe el motivo para sobrepasar la alerta', type: 'error' }); return
    }
    // Require inline confirmation for digital payments to prevent misclicks
    if (!isInPersonPayment && !isDuplicate && !showConfirm) { setShowConfirm(true); return }
    setLoading(true)
    onVerify(order.id, isDuplicate ? overrideInput : undefined)
    setLoading(false)
    setShowOverride(false)
    setShowConfirm(false)
  }

  async function handleReject() {
    setLoading(true)
    onReject(order.id)
    setLoading(false)
  }

  // In at_end mode, flag orders still needing payment
  const needsPaymentAtEnd = policy === 'at_end' && order.status === 'pending_payment' && !isInPersonPayment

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
                <Icon name={METHOD_ICONS[order.payment_method]} className="h-3.5 w-3.5" /> {PAYMENT_METHOD_LABELS[order.payment_method]}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1 justify-end">
            <OrderStatusBadge status={order.status} paymentMethod={order.payment_method} />
            {isDuplicate && <Badge variant="danger">Duplicado</Badge>}
            {needsPaymentAtEnd && (
              <Badge variant="warning">Por cobrar</Badge>
            )}
          </div>
        </div>

        {/* Items */}
        <ul className="text-sm text-zinc-700 space-y-1">
          {(order.order_items ?? []).map(item => (
            <li key={item.id} className="flex justify-between gap-3">
              <span><span className="font-semibold text-brand-600">{item.quantity}×</span> {item.name}</span>
              <span className="tabular-nums text-zinc-500">{sym}{(Number(item.price) * item.quantity).toFixed(2)}</span>
            </li>
          ))}
        </ul>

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
          <div className={`rounded-xl p-3 space-y-1 text-xs ${amountMatch === false ? 'bg-red-50 border border-red-200' : 'bg-zinc-50'}`}>
            {receipt.extracted_tx_id && (
              <p className="text-zinc-600">Transacción: <span className="font-mono font-medium">{receipt.extracted_tx_id}</span></p>
            )}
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
            Comprobante ya usado en orden #{receipt.duplicate_of_order_id.slice(0, 8)}…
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
            <p className="text-xs font-semibold text-amber-800">¿Confirmar verificación?</p>
            <p className="text-xs text-amber-700">El pedido pasa a cocina y no se puede deshacer.</p>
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

        {/* Actions */}
        {canVerify && !showConfirm && (
          <div className="flex gap-2 pt-1">
            <Button
              onClick={handleVerify}
              loading={loading}
              size="sm"
              variant={isDuplicate ? 'danger' : 'primary'}
              className="flex-1"
            >
              {order.payment_method === 'cash'
                ? 'Ya cobré en efectivo'
                : order.payment_method === 'card'
                  ? 'Ya cobré con tarjeta'
                  : isDuplicate && !showOverride
                    ? 'Aprobar de todos modos'
                    : 'Pago correcto, a cocina'
              }
            </Button>
            <Button
              onClick={handleReject}
              loading={loading}
              size="sm"
              variant="secondary"
              className="flex-1"
            >
              Rechazar
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

function OrderStatusBadge({ status, paymentMethod }: { status: string; paymentMethod: PaymentMethod | null }) {
  let pendingLabel = 'Esperando pago'
  if (paymentMethod === 'cash') pendingLabel = 'Efectivo pendiente'
  else if (paymentMethod === 'card') pendingLabel = 'Tarjeta pendiente'

  const map: Record<string, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
    pending_payment:  { label: pendingLabel,     variant: 'default' },
    receipt_received: { label: 'Por verificar',  variant: 'warning' },
    ocr_processing:   { label: 'Procesando',     variant: 'info' },
    verified:         { label: 'Verificado',      variant: 'success' },
    rejected:         { label: 'Rechazado',       variant: 'danger' },
  }
  const config = map[status] ?? { label: status, variant: 'default' }
  return <Badge variant={config.variant}>{config.label}</Badge>
}
