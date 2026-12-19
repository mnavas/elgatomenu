import type { Order } from '@/lib/types'
import Icon from '@/components/ui/Icon'

interface Props { orders: Order[]; currencySymbol: string }

export default function DashboardStats({ orders, currencySymbol }: Props) {
  const today = new Date().toDateString()

  // Paid today, including orders the kitchen has already served
  const collectedToday = orders
    .filter(o => (o.status === 'verified' || o.status === 'completed') && new Date(o.created_at).toDateString() === today)
    .reduce((s, o) => s + Number(o.total), 0)

  const pendingReview = orders.filter(o =>
    o.status === 'receipt_received' || o.status === 'ocr_processing'
  ).length

  const fraudAlerts = orders.filter(o => o.receipt?.is_duplicate).length

  return (
    <div className="grid grid-cols-3 gap-3">
      <StatCard icon="wallet" label="Cobrado hoy" value={`${currencySymbol}${collectedToday.toFixed(2)}`} tone="green" />
      <StatCard icon="clock" label="Por verificar" value={String(pendingReview)} tone={pendingReview > 0 ? 'amber' : 'calm'} />
      <StatCard icon="alert" label="Alertas" value={String(fraudAlerts)} tone={fraudAlerts > 0 ? 'red' : 'calm'} />
    </div>
  )
}

const TONES = {
  green: { card: 'bg-white', tile: 'bg-green-100 text-green-700', value: 'text-zinc-900' },
  amber: { card: 'bg-amber-50 ring-amber-200', tile: 'bg-amber-400 text-white', value: 'text-amber-900' },
  red:   { card: 'bg-red-50 ring-red-200', tile: 'bg-red-500 text-white', value: 'text-red-800' },
  calm:  { card: 'bg-white', tile: 'bg-zinc-100 text-zinc-400', value: 'text-zinc-400' },
} as const

function StatCard({ icon, label, value, tone }: { icon: 'wallet' | 'clock' | 'alert'; label: string; value: string; tone: keyof typeof TONES }) {
  const t = TONES[tone]
  return (
    <div className={`card-soft rounded-2xl p-3 sm:p-4 ring-1 ring-zinc-200/70 ${t.card}`}>
      <span className={`grid h-8 w-8 place-items-center rounded-xl ${t.tile}`}><Icon name={icon} className="h-4 w-4" /></span>
      <p className={`mt-2 font-display text-2xl font-semibold tabular-nums leading-none ${t.value}`}>{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{label}</p>
    </div>
  )
}
