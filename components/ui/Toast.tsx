'use client'

import { uuid } from '@/lib/browser'
import { useEffect, useState } from 'react'

export type ToastMessage = { id: string; text: string; type?: 'success' | 'error'; action?: { label: string; run: () => void } }

let _show: ((msg: Omit<ToastMessage, 'id'>) => void) | null = null

export function showToast(msg: Omit<ToastMessage, 'id'>) {
  _show?.(msg)
}

export function ToastProvider() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  useEffect(() => {
    _show = (msg) => {
      const id = uuid()
      setToasts(t => [...t, { ...msg, id }])
      setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), msg.action ? 8000 : msg.type === 'error' ? 5000 : 3000)
    }
    return () => { _show = null }
  }, [])

  return (
    <div role="status" aria-live="polite" className="fixed bottom-4 left-1/2 z-[60] flex w-max max-w-[92vw] -translate-x-1/2 flex-col gap-2">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-lg transition-all ${
            t.type === 'error' ? 'bg-red-600' : 'bg-zinc-900'
          }`}
        >
          {t.text}
          {t.action && (
            <button onClick={() => { t.action!.run(); setToasts(x => x.filter(y => y.id !== t.id)) }} className="ml-3 font-bold text-saffron underline-offset-2 hover:underline">{t.action.label}</button>
          )}
        </div>
      ))}
    </div>
  )
}
