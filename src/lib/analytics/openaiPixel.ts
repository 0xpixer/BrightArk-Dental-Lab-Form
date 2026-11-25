/** Set by the OpenAI pixel when a visitor arrives from a ChatGPT ad (30 days). */
const CLICK_COOKIE = '__oppref'

export function hasChatGptAdClick(cookie: string) {
  return cookie.split(';').some((part) => {
    const [name, value] = part.trim().split('=')
    return name === CLICK_COOKIE && Boolean(value)
  })
}

/**
 * Reports a submitted aligner case that came from a ChatGPT ad. The SDK runs in a hidden blank page rather
 * than here, because it listens to form input and this page holds patient data. Never throws.
 */
export function trackAlignerOrderCreated() {
  try {
    if (!hasChatGptAdClick(document.cookie)) return
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.title = ''
    frame.referrerPolicy = 'no-referrer'
    frame.src = '/oaiq-order-created.html'
    document.body.appendChild(frame)
    window.setTimeout(() => frame.remove(), 30_000)
  } catch (error) {
    console.warn('Unable to report the order to the OpenAI pixel', error)
  }
}
