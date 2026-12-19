import { createClient as createSupabaseClient } from '@supabase/supabase-js'

// Server-only: never import this in client components
export function createServiceClient() {
  // SUPABASE_INTERNAL_URL is the Docker-network address (http://kong:8000).
  // It is NOT NEXT_PUBLIC so it is never baked into the bundle — always runtime.
  const url = process.env.SUPABASE_INTERNAL_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL!
  return createSupabaseClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!)
}

/**
 * The name of the sign-in cookie, for every server-side client that reads the session.
 *
 * Supabase names it after the API's hostname: `sb-<first part of hostname>-auth-token`.
 * The browser signs in through the public address (e.g. 192.168.1.50:8000 → `sb-192-…`)
 * while the server talks to `kong:8000` (→ `sb-kong-…`). Left to the default, the
 * server looks for a cookie that doesn't exist, every page sees "not signed in", and
 * signing in appears to do nothing. So: always use the name the browser uses.
 */
export const AUTH_COOKIE = {
  name: `sb-${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]}-auth-token`,
}
