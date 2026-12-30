/** Server-side address lookup with Google Geocoding (GOOGLE_GEOCODING_API_KEY). Only clinic addresses are sent, never patient data. */
export interface GeocodeResult { lat: number; lng: number; accuracy: string; formattedAddress: string | null }

export async function geocodeAddress(address: string, countryCode: string | null, options: { apiKey?: string; fetcher?: typeof fetch } = {}): Promise<GeocodeResult | null> {
  const apiKey = options.apiKey ?? process.env.GOOGLE_GEOCODING_API_KEY
  if (!apiKey || !address.trim()) return null
  const params = new URLSearchParams({ address, key: apiKey })
  if (countryCode) params.set('components', `country:${countryCode}`)
  try {
    const response = await (options.fetcher ?? fetch)(`https://maps.googleapis.com/maps/api/geocode/json?${params}`, { signal: AbortSignal.timeout(8000), cache: 'no-store' })
    if (!response.ok) return null
    const data = await response.json() as { status: string; results?: { geometry: { location: { lat: number; lng: number }; location_type: string }; formatted_address?: string }[] }
    const first = data.status === 'OK' ? data.results?.[0] : undefined
    if (!first) return null
    return { lat: first.geometry.location.lat, lng: first.geometry.location.lng, accuracy: first.geometry.location_type, formattedAddress: first.formatted_address ?? null }
  } catch {
    return null
  }
}

export function geocodingConfigured() {
  return Boolean(process.env.GOOGLE_GEOCODING_API_KEY)
}
