import { handleSiteEnquiry } from '@/lib/clinicLocator/publicHandlers'
import { listingIsPublished, storeEnquiry, takeRateLimit } from '@/lib/clinicLocator/server'
import { checkTurnstile, requestIp } from '@/lib/signup/security'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function turnstileConfig() {
  const secret = process.env.TURNSTILE_SECRET_KEY
  const appUrl = process.env.APP_URL ?? process.env.NEXTAUTH_URL
  const hosts = (process.env.TURNSTILE_ALLOWED_HOSTNAMES ?? '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean)
  if (!hosts.length && appUrl) {
    try { hosts.push(new URL(appUrl).hostname) } catch { /* no host: every check fails */ }
  }
  return secret ? { secret, hosts } : null
}

/** A patient enquiry from our own /find-a-clinic pages. */
export async function POST(request: Request) {
  const config = turnstileConfig()
  return handleSiteEnquiry(request, {
    ip: requestIp(request),
    rateLimit: takeRateLimit,
    listingIsPublished,
    saveEnquiry: storeEnquiry,
    verifyHuman: async (token) => {
      if (!config) return false
      try {
        await checkTurnstile(token, config, fetch, 'clinic-enquiry')
        return true
      } catch {
        return false
      }
    },
  })
}
