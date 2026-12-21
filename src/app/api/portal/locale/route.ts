import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { adminUsers } from '@/lib/db/schema'
import { requirePortalUser } from '@/lib/admin/session'
import { parseLocale } from '@/lib/i18n/locales'

/** Saves the signed-in user's own portal language. */
export async function PUT(request: Request) {
  const { session, error } = await requirePortalUser()
  if (error) return error
  const body = await request.json().catch(() => null)
  const locale = parseLocale(body?.locale)
  if (!locale) return NextResponse.json({ error: 'Unsupported language' }, { status: 400 })
  await getDb().update(adminUsers).set({ locale }).where(eq(adminUsers.id, Number(session!.user.id)))
  return NextResponse.json({ locale })
}
