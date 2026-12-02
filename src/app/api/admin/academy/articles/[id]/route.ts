import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/session'
import { parseArticleInput } from '@/lib/academy/academy'
import { readJson, routeId, slugTaken, statusOnly } from '@/lib/academy/api'
import { getDb } from '@/lib/db/client'
import { academyArticles } from '@/lib/db/schema'

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireAdmin()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return NextResponse.json({ error: 'Invalid article.' }, { status: 400 })
  const body = await readJson(request)
  if (body instanceof NextResponse) return body

  const status = statusOnly(body)
  let values: Partial<typeof academyArticles.$inferInsert>
  if (status) values = { status }
  else {
    const parsed = parseArticleInput(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    values = parsed.values
  }
  try {
    const [article] = await getDb().update(academyArticles)
      .set({ ...values, updatedBy: Number(session!.user.id), updatedAt: new Date() })
      .where(eq(academyArticles.id, id)).returning()
    if (!article) return NextResponse.json({ error: 'Article not found.' }, { status: 404 })
    return NextResponse.json({ article })
  } catch (updateError) {
    const conflict = slugTaken(updateError)
    if (conflict) return conflict
    throw updateError
  }
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const { error } = await requireAdmin()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return NextResponse.json({ error: 'Invalid article.' }, { status: 400 })
  const [deleted] = await getDb().delete(academyArticles).where(eq(academyArticles.id, id)).returning({ id: academyArticles.id })
  if (!deleted) return NextResponse.json({ error: 'Article not found.' }, { status: 404 })
  return NextResponse.json({ success: true })
}
