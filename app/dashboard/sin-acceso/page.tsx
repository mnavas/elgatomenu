import { redirect } from 'next/navigation'
import DashShell from '@/components/dashboard/DashShell'
import { getProfile } from '@/lib/getProfile'

export const dynamic = 'force-dynamic'

export default async function NoAccessPage() {
  if (!await getProfile()) redirect('/dashboard/login')
  return (
    <DashShell>
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-zinc-900">Tu cuenta todavía no tiene permisos</h1>
        <p className="mt-2 text-zinc-600">Pídele al dueño que abra <strong>Equipo</strong> y marque lo que puedes usar: pedidos, cocina o carta. Si eres de cocina, también debe encender la pantalla de cocina en <strong>Ajustes</strong>.</p>
      </div>
    </DashShell>
  )
}
