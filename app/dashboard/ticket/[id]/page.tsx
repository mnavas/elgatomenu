import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import { getRestaurant } from '@/lib/restaurant'
import { guardPage } from '@/lib/guard'
import { ORDER_FIELDS } from '@/lib/orders/server'
import { isPaid } from '@/lib/orders/flow'
import { PAYMENT_METHOD_LABELS, type Order } from '@/lib/types'
import PrintNow from '@/components/dashboard/PrintNow'

export const dynamic = 'force-dynamic'

// One order on a till printer (80 mm paper), or any other printer.
export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  await guardPage('payment', 'kitchen')
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const [r, { data }] = await Promise.all([getRestaurant(), createServiceClient().from('orders').select(ORDER_FIELDS).eq('id', id).maybeSingle()])
  if (!data) notFound()
  const o = data as Order
  const sym = r.currency_symbol ?? '$'
  const money = (n: number) => `${sym}${Number(n).toFixed(2)}`
  const row = (label: string, value: string, bold = false) => <p className={`flex justify-between ${bold ? 'text-lg font-bold' : ''}`}><span>{label}</span><span>{value}</span></p>
  return (
    <main className="mx-auto min-h-screen w-[72mm] bg-white py-4 font-mono text-[13px] leading-snug text-black">
      <style>{'@page{size:80mm auto;margin:3mm} @media print{body{background:#fff!important}}'}</style>
      <header className="text-center">
        <p className="text-base font-bold">{r.name}</p>
        {r.address && <p>{r.address}</p>}
        {r.ruc && <p>RUC {r.ruc}</p>}
      </header>
      <div className="my-2 border-y border-dashed border-black py-2 text-center">
        <p className="text-3xl font-bold">#{o.order_number}</p>
        <p className="text-lg font-bold">{o.order_type === 'mesa' ? `Mesa ${o.table_number}` : 'Para llevar'}</p>
        <p>{new Intl.DateTimeFormat('es-EC', { timeZone: r.timezone, dateStyle: 'short', timeStyle: 'short' }).format(new Date(o.created_at))}</p>
      </div>
      <ul className="space-y-1.5">
        {(o.order_items ?? []).map(i => (
          <li key={i.id}>
            <p className="flex justify-between gap-2"><span className="font-bold">{i.quantity}x {i.name}</span><span>{money(i.subtotal)}</span></p>
            {i.options?.map(c => <p key={c.group + c.choice} className="pl-4">- {c.choice}</p>)}
            {i.notes && <p className="pl-4 font-bold">» {i.notes}</p>}
          </li>
        ))}
      </ul>
      <div className="mt-2 border-t border-dashed border-black pt-2">
        {Number(o.total) !== Number(o.subtotal) && row('Subtotal', money(o.subtotal))}
        {Number(o.tax_amount) > 0 && row('IVA', money(o.tax_amount))}
        {Number(o.service_fee_amount) > 0 && row('Servicio', money(o.service_fee_amount))}
        {row('TOTAL', money(o.total), true)}
        {row(isPaid(o) ? 'Pagado' : 'Por cobrar', o.payment_method ? PAYMENT_METHOD_LABELS[o.payment_method] : '')}
      </div>
      <p className="mt-3 text-center text-[11px]">Comanda interna. No es factura ni nota de venta.</p>
      <PrintNow />
    </main>
  )
}
