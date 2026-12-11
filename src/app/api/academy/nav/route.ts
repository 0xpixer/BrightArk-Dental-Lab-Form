import { asc, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { academyArticles } from '@/lib/db/schema'

/** Published article titles for the sidebar's Academy tree. */
export async function GET() {
  const { error } = await requireSession()
  if (error) return error
  const rows = await getDb()
    .select({ slug: academyArticles.slug, section: academyArticles.section, title: academyArticles.title, cardTitle: academyArticles.cardTitle })
    .from(academyArticles)
    .where(eq(academyArticles.status, 'published'))
    .orderBy(asc(academyArticles.position), desc(academyArticles.publishedOn), asc(academyArticles.id))
  return NextResponse.json({ articles: rows.map((row) => ({ slug: row.slug, section: row.section, title: row.cardTitle || row.title })) })
}
