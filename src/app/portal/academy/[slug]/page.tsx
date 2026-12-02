import { notFound } from 'next/navigation'
import { AcademyArticleView } from '@/components/academy/AcademyArticleView'
import { loadAcademyArticle } from '@/lib/academy/server'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const article = await loadAcademyArticle(params.slug)
  return { title: `${article?.title ?? 'Academy'} | BrightArk Order Portal` }
}

export default async function PortalAcademyArticlePage({ params }: { params: { slug: string } }) {
  const article = await loadAcademyArticle(params.slug)
  if (!article) notFound()
  return <AcademyArticleView article={article} backHref="/portal/academy" />
}
