import { NextResponse } from 'next/server'
import { isUniqueViolation } from '@/lib/crm/server'
import { ACADEMY_STATUSES, type AcademyStatus } from './academy'

export async function readJson(request: Request): Promise<Record<string, unknown> | NextResponse> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' ? body as Record<string, unknown> : NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
  }
}

export function routeId(value: string): number | null {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

/** A body of just { status } publishes or unpublishes without touching anything else. */
export function statusOnly(body: Record<string, unknown>): AcademyStatus | null {
  const keys = Object.keys(body)
  return keys.length === 1 && keys[0] === 'status' && ACADEMY_STATUSES.includes(body.status as AcademyStatus) ? body.status as AcademyStatus : null
}

export function slugTaken(error: unknown): NextResponse | null {
  return isUniqueViolation(error) ? NextResponse.json({ error: 'Another article already uses this URL slug.' }, { status: 409 }) : null
}
