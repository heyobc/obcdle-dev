import type { SupabaseClient } from '@supabase/supabase-js'
import { isPages, isPlaytest } from '../games/chain/playtest'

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
  const project = supabaseProject
  const publishableKey = key
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(project, publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => {
        const timeout = AbortSignal.timeout(8000)
        const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
        return fetch(input, { ...init, signal })
      },
    },
  })).catch(error => {
    client = undefined
    throw error
  })
  return client
}
