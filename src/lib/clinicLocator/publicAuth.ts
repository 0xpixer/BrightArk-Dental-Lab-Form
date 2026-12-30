import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Checks the website's `X-Locator-Key` header against CLINIC_LOCATOR_API_KEY (several keys may be
 * given comma-separated, e.g. while rotating or for a test key). Fails closed when no key is configured.
 */
export function isValidLocatorKey(header: string | null | undefined, configured: string | undefined = process.env.CLINIC_LOCATOR_API_KEY) {
  const keys = (configured ?? '').split(',').map((key) => key.trim()).filter((key) => key.length >= 24)
  if (!header || keys.length === 0) return false
  const given = digest(header.trim())
  let match = false
  for (const key of keys) if (timingSafeEqual(given, digest(key))) match = true
  return match
}

function digest(value: string) {
  return createHash('sha256').update(value).digest()
}

/** A short, non-reversible label for a key, used to scope rate limits per key. */
export function locatorKeyId(header: string) {
  return createHash('sha256').update(`locator:${header.trim()}`).digest('hex').slice(0, 16)
}
