import Icon from '@/components/ui/Icon'

/** Says whether the list is really up to date, and whether new orders will ring. */
export default function LiveBar({ online, bell, dark }: { online: boolean; bell: { on: boolean; blocked: boolean; toggle: () => void }; dark?: boolean }) {
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
      {online ? (
        <span className={`flex items-center gap-1.5 ${dark ? 'text-white/65' : 'text-zinc-500'}`}>
          <span className="h-2 w-2 rounded-full bg-green-500" />En vivo
        </span>
      ) : (
        <span role="alert" className="flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 font-semibold text-white">
          <Icon name="alert" className="h-4 w-4" />Sin conexión con el servidor. Reintentando…
        </span>
      )}
      <button onClick={bell.toggle} aria-pressed={bell.on}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ring-1 transition ${dark ? 'text-white/80 ring-white/15 hover:bg-white/10' : 'bg-white text-zinc-600 ring-zinc-200 hover:text-zinc-900'}`}>
        <Icon name={bell.on ? 'sound' : 'mute'} className="h-4 w-4" />
        {!bell.on ? 'Sonido apagado' : bell.blocked ? 'Toca la pantalla para activar el sonido' : 'Sonido encendido'}
      </button>
    </div>
  )
}
