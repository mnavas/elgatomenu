'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const KEY = 'elgatomenu_sound'

/**
 * A two-note bell made by the browser itself (no sound file). Browsers only let a
 * page make noise after somebody touches it, so `blocked` says when to ask for a tap.
 */
export function useBell() {
  const ctx = useRef<AudioContext | null>(null)
  const [on, setOn] = useState(true)
  const [blocked, setBlocked] = useState(true)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the choice lives in the browser, not on the server
    if (localStorage.getItem(KEY) === 'off') setOn(false)
    const unlock = () => {
      ctx.current ??= new AudioContext()
      ctx.current.resume().then(() => setBlocked(false)).catch(() => {})
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); ctx.current?.close() }
  }, [])

  const play = useCallback(() => {
    const c = ctx.current
    if (!c || c.state !== 'running') return
    ;[[880, 0], [1318.5, 0.16]].forEach(([freq, at]) => {
      const osc = c.createOscillator(), gain = c.createGain()
      osc.type = 'sine'; osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, c.currentTime + at)
      gain.gain.exponentialRampToValueAtTime(0.5, c.currentTime + at + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + 0.7)
      osc.connect(gain).connect(c.destination)
      osc.start(c.currentTime + at); osc.stop(c.currentTime + at + 0.75)
    })
  }, [])

  const ring = useCallback(() => { if (on) play() }, [on, play])
  const toggle = useCallback(() => {
    const next = !on
    setOn(next); localStorage.setItem(KEY, next ? 'on' : 'off')
    if (next) setTimeout(play, 80) // so they hear what it sounds like
  }, [on, play])
  return { on, blocked: on && blocked, ring, toggle }
}
