'use client'

import { useEffect } from 'react'

/** Opens the print window as soon as the page is ready. */
export default function PrintNow() {
  useEffect(() => { const t = setTimeout(() => window.print(), 300); return () => clearTimeout(t) }, [])
  return <button onClick={() => window.print()} className="mt-4 w-full rounded-lg bg-black py-2.5 font-sans font-semibold text-white print:hidden">Imprimir</button>
}
