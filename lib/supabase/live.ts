import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'

/**
 * Subscribe to live changes as the signed-in staff member.
 *
 * A channel joins with whatever token Realtime has at that moment. On a fresh
 * page load the session is still being read from cookies, so without this the
 * channel joins as an anonymous visitor, and anonymous visitors may not read
 * orders: the screen silently gets no updates. So: load the session, hand its
 * token to Realtime, then subscribe. Returns a cleanup function.
 */
export function subscribeAsStaff(
  supabase: SupabaseClient,
  build: (supabase: SupabaseClient) => RealtimeChannel,
): () => void {
  let channel: RealtimeChannel | null = null
  let cancelled = false
  supabase.auth.getSession().then(async ({ data: { session } }) => {
    if (cancelled) return
    if (session) await supabase.realtime.setAuth(session.access_token)
    channel = build(supabase).subscribe()
  })
  return () => {
    cancelled = true
    if (channel) supabase.removeChannel(channel)
  }
}
