import { NextResponse } from 'next/server'

export async function readBody(request: Request): Promise<Record<string, unknown> | NextResponse> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : badRequest('Invalid request body.')
  } catch {
    return badRequest('Invalid request body.')
  }
}

export function badRequest(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}

export function routeId(value: string): number | null {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function parseInstant(value: unknown): Date | null {
  if (typeof value !== 'string' || !value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function optionalText(value: unknown, max: number): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (typeof value !== 'string') return undefined
  const text = value.trim().slice(0, max)
  return text || null
}

/** http(s) links only; empty clears. Returns undefined when the value is not a usable URL. */
export function parseUrl(value: unknown): string | null | undefined {
  if (value === null || value === '') return null
  if (typeof value !== 'string' || value.length > 1000) return undefined
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

export function parseAttachmentUrls(value: unknown): string[] | null {
  if (value === undefined || value === null) return []
  if (!Array.isArray(value) || value.length > 10) return null
  const urls = value.map(parseUrl)
  return urls.every((url): url is string => typeof url === 'string') ? urls : null
}

/** Serialises a booking for the browser (dates as ISO strings). */
export function bookingJson<T extends { startsAt: Date; endsAt: Date; createdAt: Date; cancelledAt: Date | null; meetingUrl: string | null; defaultMeetingUrl: string | null }>(booking: T) {
  return {
    ...booking,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    createdAt: booking.createdAt.toISOString(),
    cancelledAt: booking.cancelledAt?.toISOString() ?? null,
    joinUrl: booking.meetingUrl?.trim() || booking.defaultMeetingUrl?.trim() || null,
  }
}
