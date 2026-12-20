// Browser helpers that also work on plain http://192.168.x.x pages.
//
// Phones and other computers open ElGatoMenu over the local network without
// https. Browsers treat that as an insecure page and leave out
// crypto.randomUUID and navigator.clipboard, so calling them crashed the page:
// no toasts (a wrong password left "Entrar" spinning forever), no customer
// session (the menu couldn't take an order), no payment page. It only showed up
// on other devices: on the server computer, "localhost" counts as secure.

/** A random id (UUID v4 format), with or without a secure page. */
export function uuid(): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') {
    try { return c.randomUUID() } catch { /* insecure page */ }
  }
  const b = new Uint8Array(16)
  if (c?.getRandomValues) c.getRandomValues(b)
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Copies text; true only if it really reached the clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* blocked: try the old way */ }
  // http pages: a hidden text box and the old copy command (needs a tap first)
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
    document.body.appendChild(ta)
    ta.select()
    ta.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}
