import { notFound } from 'next/navigation'
import { ArticleEditor } from '@/components/academy/ArticleEditor'
import { requireAcademyManager } from '@/lib/academy/guard'
import { loadAcademyArticleById } from '@/lib/academy/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Edit Academy Article | BrightArk Order Portal' }

export default async function EditAcademyArticlePage({ params }: { params: { id: string } }) {
  await requireAcademyManager()
  const id = Number(params.id)
  const article = Number.isInteger(id) && id > 0 ? await loadAcademyArticleById(id) : null
  if (!article) notFound()
  return <ArticleEditor key={article.id} article={article} />
}
