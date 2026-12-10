export function createPublicClient(project: string, publishableKey: string) {
  return import('@supabase/supabase-js').then(({ createClient }) => createClient(project, publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => {
        const timeout = AbortSignal.timeout(8000)
        const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout
        return fetch(input, { ...init, signal })
      },
    },
  }))
}
