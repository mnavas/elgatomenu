// "Today" is the restaurant's day, not the server's: containers run in UTC, where
// a dinner at 19:30 in Ecuador already belongs to tomorrow.

export function dayIn(tz: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
}

export function hourIn(tz: string, at: Date): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(at))
}

export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s)

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** The instant a day starts in a time zone. */
export function dayStart(day: string, tz: string): Date {
  const utc = Date.parse(`${day}T00:00:00Z`)
  // Offset of the zone near that moment, refined once for places with daylight saving
  const offset = (t: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(new Date(t)).map(x => [x.type, Number(x.value)]))
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t
  }
  const guess = utc - offset(utc)
  return new Date(utc - offset(guess))
}

export const dayRange = (day: string, tz: string) =>
  ({ from: dayStart(day, tz).toISOString(), to: dayStart(addDays(day, 1), tz).toISOString() })
