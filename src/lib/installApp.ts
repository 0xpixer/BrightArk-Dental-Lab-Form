/**
 * "Install as an app" support. Only Chromium browsers (Android Chrome/Edge/Samsung, desktop Chrome/Edge)
 * fire `beforeinstallprompt`, which lets a button open the browser's own install dialog. Everywhere else
 * the user has to use the browser's menu, so we detect the platform and show the right steps.
 */

export type InstallPlatform =
  | 'ios' // iPhone / iPad, any browser: Share → Add to Home Screen
  | 'mac-safari' // Safari on macOS: File → Add to Dock
  | 'in-app' // Facebook / Instagram / WeChat / LINE… in-app browsers can't install; open in Safari/Chrome first
  | 'android' // Android browser without the install event: ⋮ → Add to Home screen / Install app
  | 'desktop-edge' // Edge without the install event: … → Apps → Install this site as an app
  | 'desktop-chrome' // Chrome without the install event: install icon in the address bar or ⋮ menu
  | 'unsupported' // e.g. Firefox / Safari-less desktop browsers

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|Line\/|WhatsApp|LinkedInApp|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|Pinterest|GSA\//i

export function detectInstallPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  const ua = userAgent
  if (IN_APP.test(ua)) return 'in-app'
  // iPadOS reports a Mac user agent but has touch.
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)
  if (ios) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  if (/Edg\//i.test(ua)) return 'desktop-edge'
  if (/Chrome\//i.test(ua) && !/OPR\/|Firefox/i.test(ua)) return 'desktop-chrome'
  if (/Macintosh/i.test(ua) && /Safari\//i.test(ua) && !/Chrome|Chromium|Firefox/i.test(ua)) return 'mac-safari'
  return 'unsupported'
}

export function isMobilePlatform(platform: InstallPlatform) {
  return platform === 'ios' || platform === 'android' || platform === 'in-app'
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type InstallState = { event: BeforeInstallPromptEvent | null; installed: boolean }

let state: InstallState = { event: null, installed: false }
const listeners = new Set<() => void>()
const emit = (next: Partial<InstallState>) => { state = { ...state, ...next }; listeners.forEach((listener) => listener()) }

// Captured once per page at module load so the sidebar button and the banner share the same event.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); emit({ event: event as BeforeInstallPromptEvent }) })
  window.addEventListener('appinstalled', () => emit({ event: null, installed: true }))
}

export const installStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  getSnapshot: () => state,
  getServerSnapshot: () => state,
  /** Opens the browser's install dialog. Returns null when no one-click install is available. */
  async prompt(): Promise<'accepted' | 'dismissed' | null> {
    const event = state.event
    if (!event) return null
    await event.prompt()
    const { outcome } = await event.userChoice
    // An install event can only be used once.
    emit({ event: null, installed: state.installed || outcome === 'accepted' })
    return outcome
  },
}

export function isRunningInstalled() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}
