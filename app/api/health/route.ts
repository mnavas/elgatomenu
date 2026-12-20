// Liveness check for Docker and start.js: answers as soon as the server runs,
// without touching the database.
export function GET() {
  return Response.json({ ok: true })
}
