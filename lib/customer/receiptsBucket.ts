import type { createServiceClient } from '@/lib/supabase/server'

let ready = false

/**
 * Receipt photos live in a private "receipts" bucket (staff see them through
 * /api/receipts/[id]/image). Nothing created it, so on a fresh install every
 * receipt upload failed with "Upload failed". Create it on first use.
 */
export async function ensureReceiptsBucket(supabase: ReturnType<typeof createServiceClient>) {
  if (ready) return
  const { error } = await supabase.storage.createBucket('receipts', {
    public: false,
    fileSizeLimit: 10 * 1024 * 1024,
    allowedMimeTypes: ['image/jpeg', 'image/png'],
  })
  if (error && !/already exists|duplicate/i.test(error.message)) throw error
  ready = true
}
