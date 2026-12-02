import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/session'
import { parseArticleInput } from '@/lib/academy/academy'
import { readJson, slugTaken } from '@/lib/academy/api'
import { getDb } from '@/lib/db/client'
import { academyArticles } from '@/lib/db/schema'

export async function POST(request: Request) {
  const { session, error } = await requireAdmin()
  if (error) return error
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = parseArticleInput(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const userId = Number(session!.user.id)
  try {
    const [article] = await getDb().insert(academyArticles).values({ ...parsed.values, createdBy: userId, updatedBy: userId }).returning()
    return NextResponse.json({ article }, { status: 201 })
  } catch (insertError) {
    const conflict = slugTaken(insertError)
    if (conflict) return conflict
    throw insertError
  }
}
