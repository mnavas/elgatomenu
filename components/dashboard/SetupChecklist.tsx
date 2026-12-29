'use client'

import Link from 'next/link'
import Icon from '@/components/ui/Icon'

export interface SetupState { name: boolean; menu: boolean; payment: boolean }

export default function SetupChecklist({ state }: { state: SetupState }) {
  const steps = [
    { done: state.menu, href: '/dashboard/menu', icon: 'menu', title: 'Pon tu carta',
      desc: 'Pégala como texto desde Word o WhatsApp, o escribe plato por plato.' },
    { done: state.name && state.payment, href: '/dashboard/settings', icon: 'wallet', title: 'Cómo te pagan',
      desc: 'Tu QR de DeUna o tu cuenta del banco, y si cobras antes o después de comer.' },
    { done: false, href: '/dashboard/share', icon: 'share', title: 'Imprime los códigos QR',
      desc: 'Uno por mesa, todos en la misma hoja.' },
    { done: false, href: '/', icon: 'phone', title: 'Haz un pedido de prueba',
      desc: 'Abre tu carta como cliente y pide algo. Al recibir el primer pedido, esta lista desaparece.' },
  ]
  const firstPending = steps.findIndex(s => !s.done)

  return (
    <div className="relative overflow-hidden rounded-3xl bg-white p-5 sm:p-6 space-y-4 ring-1 ring-brand-200 shadow-lift">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-100 blur-2xl" />
      <div className="relative">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-600">Primeros pasos</p>
        <h2 className="font-display text-2xl font-semibold text-zinc-900">Prepara tu restaurante</h2>
        <p className="text-sm text-zinc-500 mt-0.5">
          Sigue estos pasos para empezar a recibir pedidos.
        </p>
      </div>
      <ol className="relative space-y-2">
        {steps.map((step, i) => (
          <li key={step.href}>
            <Link
              target={step.href === '/' ? '_blank' : undefined}
              href={step.href}
              className={`flex items-center gap-3 rounded-2xl border bg-white px-4 py-3 transition ${
                i === firstPending
                  ? 'border-brand-400 shadow-glow hover:-translate-y-0.5'
                  : 'border-zinc-200 hover:border-zinc-300'
              }`}
            >
              <span
                className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                  step.done ? 'bg-green-600 text-white' : i === firstPending ? 'btn-brand text-white' : 'bg-zinc-100 text-zinc-500'
                }`}
              >
                {step.done ? <Icon name="check" className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`flex items-center gap-1.5 text-sm font-semibold ${step.done ? 'text-zinc-400 line-through' : 'text-zinc-900'}`}>
                  <Icon name={step.icon} className="h-4 w-4 text-brand-500" /> {step.title}
                </p>
                {!step.done && (
                  <p className="text-xs text-zinc-500 mt-0.5">{step.desc}</p>
                )}
              </div>
              <Icon name="chevron" className="h-4 w-4 text-zinc-300" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  )
}
