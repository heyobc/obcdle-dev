import type { SupabaseClient } from '@supabase/supabase-js'
import { isPages, isPlaytest } from '../games/chain/playtest'
import { createPublicClient } from './createSupabaseClient'

const url = isPages ? null : parseProjectUrl(import.meta.env.VITE_SUPABASE_URL)
const key = isPages ? undefined : import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function parseProjectUrl(value: string | undefined): URL | null {
  if (!value) return null
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed : null
  } catch {
    return null
  }
}

export const supabaseProject = !isPages && !isPlaytest && url && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? '') ? url.origin : null
let client: Promise<SupabaseClient> | undefined

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (!supabaseProject || !key) return null
  client ??= createPublicClient(supabaseProject, key).catch(error => {
    client = undefined
    throw error
  })
  return client
}
