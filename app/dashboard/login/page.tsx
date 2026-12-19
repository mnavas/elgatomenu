'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/Button'
import { showToast } from '@/components/ui/Toast'
import CatMark from '@/components/ui/CatMark'
import Icon from '@/components/ui/Icon'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<'login' | 'reset'>('login')
  const router = useRouter()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      showToast({ text: 'Correo o contraseña incorrectos', type: 'error' })
      setLoading(false)
    } else {
      router.push('/dashboard')
      router.refresh()
    }
  }

  const input = 'w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-[15px] shadow-sm transition focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100'

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <Showcase />
      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm rise">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <CatMark className="h-11 w-11" />
            <span className="font-display text-2xl font-semibold text-zinc-900">ElGatoMenu</span>
          </div>

          {mode === 'login' ? (
            <>
              <h1 className="font-display text-3xl font-semibold text-zinc-900">Hola de nuevo</h1>
              <p className="mt-1.5 text-zinc-500">Entra para ver los pedidos de hoy.</p>
              <form onSubmit={handleLogin} className="mt-8 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-zinc-700">Correo</span>
                  <input type="email" required autoComplete="email" autoFocus value={email}
                    onChange={e => setEmail(e.target.value)} className={input} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium text-zinc-700">Contraseña</span>
                  <input type="password" required autoComplete="current-password" value={password}
                    onChange={e => setPassword(e.target.value)} className={input} />
                </label>
                <Button type="submit" loading={loading} className="w-full !py-3 !text-base">Entrar</Button>
              </form>
              <button onClick={() => setMode('reset')} className="mt-6 text-sm text-zinc-500 underline-offset-4 hover:text-brand-600 hover:underline">
                ¿Olvidaste tu contraseña?
              </button>
            </>
          ) : (
            // Self-hosted installs have no email server, so recovery happens from the
            // server's terminal instead of a reset-by-email flow.
            <>
              <h1 className="font-display text-3xl font-semibold text-zinc-900">Recuperar contraseña</h1>
              <p className="mt-1.5 text-zinc-500">Se hace desde el computador donde está instalado ElGatoMenu.</p>
              <ol className="mt-8 space-y-4 text-sm text-zinc-600">
                <li className="flex gap-3"><Num n={1} />Abre una terminal en la carpeta <strong className="text-zinc-800">elgatomenu</strong>.</li>
                <li className="flex gap-3"><Num n={2} /><span className="min-w-0 flex-1">Escribe:
                  <code className="mt-2 block rounded-xl bg-cafe px-3 py-2.5 font-mono text-[13px] text-saffron">./elgatomenu reset-password</code>
                  <span className="mt-1 block text-xs text-zinc-400">En Windows: elgatomenu reset-password</span></span></li>
                <li className="flex gap-3"><Num n={3} />Escribe el correo de la cuenta y la contraseña nueva.</li>
              </ol>
              <button onClick={() => setMode('login')} className="mt-8 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600 hover:text-brand-700">
                <Icon name="back" className="h-4 w-4" />Volver a entrar
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

function Num({ n }: { n: number }) {
  return <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{n}</span>
}

/* The dark side: what the app does, shown rather than told */
function Showcase() {
  return (
    <aside className="stage relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between p-12">
      <div className="stage-glow -left-20 top-10 h-80 w-80 bg-brand-500/35" />
      <div className="stage-glow bottom-0 right-0 h-72 w-72 bg-saffron/20" />
      <div className="relative flex items-center gap-3">
        <CatMark className="h-12 w-12" />
        <span className="font-display text-2xl font-semibold">ElGatoMenu</span>
      </div>

      <div className="relative mx-auto h-[360px] w-full max-w-md">
        <div className="float-a absolute left-0 top-0 w-64 rounded-3xl bg-white p-4 text-zinc-900 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="font-display text-2xl font-semibold">#24</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700"><Icon name="chair" className="h-3.5 w-3.5" />Mesa 5</span>
          </div>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li className="flex justify-between"><span>2× Encebollado</span><span className="text-zinc-500">$9,00</span></li>
            <li className="flex justify-between"><span>1× Jugo de mora</span><span className="text-zinc-500">$2,50</span></li>
          </ul>
        </div>
        <div className="float-b absolute right-0 top-28 w-60 rounded-3xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-md">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-green-500 text-cafe"><Icon name="check" className="h-5 w-5" strokeWidth={2.8} /></span>
          <p className="mt-3 font-semibold">Pago verificado</p>
          <p className="text-sm text-white/60">Transferencia · $11,50</p>
        </div>
        <div className="float-c absolute bottom-0 left-12 flex w-64 items-center gap-3 rounded-3xl bg-saffron p-4 text-cafe shadow-2xl">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-cafe/10"><Icon name="kitchen" className="h-5 w-5" /></span>
          <div><p className="font-semibold">A la cocina</p><p className="text-sm opacity-75">Listo en 12 min</p></div>
        </div>
      </div>

      <div className="relative">
        <p className="font-display text-3xl font-semibold leading-tight">Tu carta en el celular.<br /><span className="text-terracota">Tus pagos, sin enredos.</span></p>
        <p className="mt-3 max-w-sm text-white/60">Los clientes piden desde la mesa, pagan como prefieran y la cocina recibe el pedido al instante.</p>
      </div>
    </aside>
  )
}
