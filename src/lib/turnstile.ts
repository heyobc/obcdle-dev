type Turnstile = {
  render: (container: HTMLElement, options: {
    sitekey: string
    callback: (token: string) => void
    'expired-callback': () => void
    'error-callback': () => void
    'timeout-callback': () => void
    'unsupported-callback': () => void
    'refresh-expired': 'never'
    'refresh-timeout': 'never'
    retry: 'never'
    size: 'flexible'
    language: 'tr'
    theme: 'light' | 'dark'
  }) => string
  remove: (widget: string) => void
}

type Browser = Window & { turnstile?: Turnstile }

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()
export const hasTurnstileKey = /^[A-Za-z0-9_-]{16,64}$/.test(siteKey ?? '')
let loading: Promise<Turnstile> | undefined

function loadTurnstile() {
  const browser = window as Browser
  if (browser.turnstile) return Promise.resolve(browser.turnstile)
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    const finish = (api?: Turnstile) => {
      window.clearTimeout(timer)
      script.onload = script.onerror = null
      if (api) resolve(api)
      else {
        script.remove()
        reject(new Error('Verification unavailable'))
      }
    }
    const timer = window.setTimeout(() => finish(), 12000)
    script.onload = () => finish(browser.turnstile)
    script.onerror = () => finish()
    document.head.append(script)
  }).catch(error => {
    loading = undefined
    throw error
  })
  return loading
}

export async function requestTurnstileToken(): Promise<string> {
  if (!siteKey || !hasTurnstileKey) throw new Error('Verification unavailable')
  const api = await loadTurnstile()
  return new Promise((resolve, reject) => {
    const dialog = document.createElement('dialog')
    const title = document.createElement('h2')
    const container = document.createElement('div')
    const cancel = document.createElement('button')
    title.id = 'feedback-verification-title'
    title.textContent = 'Geri bildirim doğrulaması'
    cancel.type = 'button'
    cancel.className = 'site-button site-button-ghost'
    cancel.textContent = 'Vazgeç'
    dialog.className = 'feedback-verification'
    dialog.setAttribute('aria-labelledby', title.id)
    dialog.append(title, container, cancel)
    let widget: string | undefined
    let settled = false
    const finish = (token?: string) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      try {
        if (widget) api.remove(widget)
      } finally {
        dialog.close()
        dialog.remove()
        if (token) resolve(token)
        else reject(new Error('Verification did not complete'))
      }
    }
    const stop = () => finish()
    const timer = window.setTimeout(stop, 90000)
    dialog.addEventListener('cancel', event => { event.preventDefault(); stop() })
    cancel.addEventListener('click', stop)
    try {
      document.body.append(dialog)
      dialog.showModal()
      widget = api.render(container, {
        sitekey: siteKey,
        size: 'flexible',
        language: 'tr',
        theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
        callback: finish,
        'error-callback': stop,
        'expired-callback': stop,
        'timeout-callback': stop,
        'unsupported-callback': stop,
        'refresh-expired': 'never',
        'refresh-timeout': 'never',
        retry: 'never',
      })
      if (settled && widget) api.remove(widget)
    } catch {
      stop()
    }
  })
}
