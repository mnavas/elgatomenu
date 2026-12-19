import { useId } from 'react'

/** ElGatoMenu's mark: a cat's head in a terracotta tile. Drawn, so it stays crisp at any size. */
export default function CatMark({ className = 'h-9 w-9' }: { className?: string }) {
  // Each logo gets its own gradient id: a shared id breaks when the first logo is
  // hidden (e.g. the top bar when printing), since the others point into it.
  const grad = `egm-terracota-${useId().replace(/:/g, '')}`
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2744a" />
          <stop offset=".5" stopColor="#e2552c" />
          <stop offset="1" stopColor="#b93a1c" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill={`url(#${grad})`} />
      {/* head with ears */}
      <path d="M12 33c0-6.5 5.4-11.5 12-11.5S36 26.5 36 33c0 4.4-5.4 7-12 7s-12-2.6-12-7Z" fill="#fbf7f1" />
      <path d="M13.2 27.5 12 12.5l9 8.2M34.8 27.5 36 12.5l-9 8.2" fill="#fbf7f1" />
      {/* eyes, nose, whiskers */}
      <ellipse cx="19.5" cy="30" rx="1.7" ry="2.3" fill="#221c18" />
      <ellipse cx="28.5" cy="30" rx="1.7" ry="2.3" fill="#221c18" />
      <path d="M22.6 33.6h2.8L24 35.2Z" fill="#e2552c" />
      <path d="M17 34.5h-5M17 36.5l-4.5 1.5M31 34.5h5M31 36.5l4.5 1.5" stroke="#221c18" strokeOpacity=".45" strokeWidth="1" strokeLinecap="round" />
    </svg>
  )
}
