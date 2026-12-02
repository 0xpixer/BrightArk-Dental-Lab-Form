import { and, asc, desc, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { academyArticles, academyEvents, type AcademyArticle, type AcademyEvent } from '@/lib/db/schema'
import { sanitizeArticleHtml } from './academy'

const listOrder = [asc(academyArticles.position), desc(academyArticles.publishedOn), asc(academyArticles.id)]

/** Published articles and training sessions for the Academy page. Admins previewing also see drafts. */
export async function loadAcademyHome(includeDrafts = false): Promise<{ articles: AcademyArticle[]; events: AcademyEvent[] }> {
  const db = getDb()
  const [articles, events] = await Promise.all([
    db.select().from(academyArticles).where(includeDrafts ? undefined : eq(academyArticles.status, 'published')).orderBy(...listOrder),
    db.select().from(academyEvents).where(includeDrafts ? undefined : eq(academyEvents.status, 'published')).orderBy(asc(academyEvents.position), asc(academyEvents.eventDate)),
  ])
  return { articles, events }
}

export async function loadAcademyArticle(slug: string, includeDrafts = false): Promise<AcademyArticle | null> {
  const where = includeDrafts ? eq(academyArticles.slug, slug) : and(eq(academyArticles.slug, slug), eq(academyArticles.status, 'published'))
  const [article] = await getDb().select().from(academyArticles).where(where).limit(1)
  return article ? { ...article, bodyHtml: sanitizeArticleHtml(article.bodyHtml) } : null
}

export async function loadAcademyArticleById(id: number): Promise<AcademyArticle | null> {
  const [article] = await getDb().select().from(academyArticles).where(eq(academyArticles.id, id)).limit(1)
  return article ?? null
}
