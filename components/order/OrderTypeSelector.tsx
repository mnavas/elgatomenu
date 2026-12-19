import type { OrderType } from '@/lib/types'
import Icon from '@/components/ui/Icon'

interface Props {
  value: OrderType
  onChange: (v: OrderType) => void
  tableNumber: string
  onTableChange: (v: string) => void
  tableError?: boolean
}

export default function OrderTypeSelector({ value, onChange, tableNumber, onTableChange, tableError }: Props) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {(['mesa', 'llevar'] as OrderType[]).map(type => (
          <button
            key={type}
            onClick={() => onChange(type)}
            role="radio"
            aria-checked={value === type}
            className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 py-4 text-sm font-semibold transition ${
              value === type
                ? 'border-brand-500 bg-white text-brand-700 shadow-glow'
                : 'border-transparent bg-white text-zinc-600 shadow-soft hover:border-zinc-200'
            }`}
          >
            <Icon name={type === 'mesa' ? 'chair' : 'bag'} className="h-7 w-7" strokeWidth={1.6} />
            {type === 'mesa' ? 'En mi mesa' : 'Para llevar'}
          </button>
        ))}
      </div>
      {value === 'mesa' && (
        <div className="animate-rise">
          <label htmlFor="table-number" className="mb-1.5 block text-sm font-medium text-zinc-700">Número de tu mesa</label>
          <input
            id="table-number"
            type="text"
            inputMode="numeric"
            placeholder="Está en la mesa, p. ej. 5"
            value={tableNumber}
            onChange={e => onTableChange(e.target.value)}
            aria-label="Número de mesa"
            aria-invalid={tableError}
            className={`w-full rounded-2xl border bg-white px-4 py-3 font-display text-lg placeholder:font-sans placeholder:text-base placeholder:text-zinc-400 focus:outline-none focus:ring-4 ${
              tableError
                ? 'border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-200'
                : 'border-zinc-300 focus:border-brand-500 focus:ring-brand-200'
            }`}
          />
          {tableError && (
            <p className="mt-1 text-xs text-red-600">Ingresa el número de mesa</p>
          )}
        </div>
      )}
    </div>
  )
}
