// The customer phone app (elgatomenu-app) talks only to this server, never to
// Supabase directly: one address to reach (the one in the table QR), and no
// database keys on the phone. Everything under /api/app is public and
// cookie-free, so any origin may call it (needed by the app's browser preview).

export const APP_API_VERSION = 1

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
}

export function appJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } })
}

export function appOptions(): Response {
  return new Response(null, { status: 204, headers: CORS })
}
