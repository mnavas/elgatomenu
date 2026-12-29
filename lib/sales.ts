// The day's sales, from paid orders. Pure: the page, the CSV and the tests share it.
import type { Order, PaymentMethod } from '@/lib/types'
import { hourIn } from './day'

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const DIGITAL: PaymentMethod[] = ['deuna', 'sipi', 'transfer']

export interface DaySales {
  total: number; count: number; average: number
  byMethod: { method: PaymentMethod; total: number; count: number }[]
  byHour: { hour: number; total: number }[]
  topDishes: { name: string; quantity: number; total: number }[]
  unchecked: { count: number; total: number }
  expectedCash: number
}

export function summarize(orders: Order[], tz: string): DaySales {
  const methods = new Map<PaymentMethod, { total: number; count: number }>()
  const hours = new Map<number, number>()
  const dishes = new Map<string, { quantity: number; total: number }>()
  let total = 0
  const unchecked = { count: 0, total: 0 }
  for (const o of orders) {
    const t = Number(o.total)
    total += t
    const m = o.payment_method ?? 'cash'
    const e = methods.get(m) ?? { total: 0, count: 0 }
    e.total += t; e.count++
    methods.set(m, e)
    const h = hourIn(tz, new Date(o.paid_at!))
    hours.set(h, (hours.get(h) ?? 0) + t)
    if (DIGITAL.includes(m) && !o.bank_checked_at) { unchecked.count++; unchecked.total += t }
    for (const i of o.order_items ?? []) {
      const d = dishes.get(i.name) ?? { quantity: 0, total: 0 }
      d.quantity += i.quantity; d.total += Number(i.subtotal)
      dishes.set(i.name, d)
    }
  }
  const hs = [...hours.keys()]
  return {
    total: r2(total), count: orders.length, average: orders.length ? r2(total / orders.length) : 0,
    byMethod: [...methods].map(([method, v]) => ({ method, total: r2(v.total), count: v.count })).sort((a, b) => b.total - a.total),
    byHour: hs.length ? Array.from({ length: Math.max(...hs) - Math.min(...hs) + 1 }, (_, i) => {
      const hour = Math.min(...hs) + i
      return { hour, total: r2(hours.get(hour) ?? 0) }
    }) : [],
    topDishes: [...dishes].map(([name, v]) => ({ name, quantity: v.quantity, total: r2(v.total) }))
      .sort((a, b) => b.quantity - a.quantity || b.total - a.total),
    unchecked: { count: unchecked.count, total: r2(unchecked.total) },
    expectedCash: r2(methods.get('cash')?.total ?? 0),
  }
}

/** IVA inside an order: added on top, or already in the price. Null when the order predates 0.4.0 and included it. */
export function ivaOf(o: Order): number | null {
  if (Number(o.tax_amount) > 0) return Number(o.tax_amount)
  if (o.tax_rate == null) return null
  const rate = Number(o.tax_rate)
  return o.tax_included ? r2(Number(o.subtotal) - Number(o.subtotal) / (1 + rate)) : 0
}

const LABEL: Record<PaymentMethod, string> = { deuna: 'DeUna', sipi: 'Sipi', transfer: 'Transferencia', cash: 'Efectivo', card: 'Tarjeta' }

/** For Excel in Spanish (Ecuador): semicolons, decimal commas, UTF-8 mark. */
export function toCsv(orders: Order[], tz: string): string {
  const num = (n: number | null) => n == null ? '' : n.toFixed(2).replace('.', ',')
  // A cell starting with = + - @ would run as a formula: customers type some of these
  const txt = (s: unknown) => { const v = String(s ?? ''); return `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"` }
  const when = (iso: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)).split(' ')
  const head = ['Fecha', 'Hora', 'Pedido', 'Mesa', 'Método', 'Platos', 'Subtotal', 'IVA', 'IVA incluido', 'Servicio', 'Total', 'Transacción', 'Visto en banco']
  const rows = orders.map(o => {
    const [d, h] = when(o.paid_at!)
    return [d, h, o.order_number, txt(o.order_type === 'mesa' ? o.table_number : 'Para llevar'), txt(LABEL[o.payment_method ?? 'cash']),
      txt((o.order_items ?? []).map(i => `${i.quantity}x ${i.name}`).join(', ')),
      num(Number(o.subtotal)), num(ivaOf(o)), o.tax_included ? 'sí' : 'no', num(Number(o.service_fee_amount)), num(Number(o.total)),
      txt(o.receipt?.extracted_tx_id), DIGITAL.includes(o.payment_method ?? 'cash') ? (o.bank_checked_at ? 'sí' : 'no') : ''].join(';')
  })
  return '\ufeff' + [head.join(';'), ...rows].join('\r\n') + '\r\n'
}
