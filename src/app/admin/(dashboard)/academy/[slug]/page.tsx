import { notFound } from 'next/navigation'
import { auth } from '@/auth'
import { AcademyArticleView } from '@/components/academy/AcademyArticleView'
import { canManageAcademy } from '@/lib/academy/academy'
import { loadAcademyArticle } from '@/lib/academy/server'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const session = await auth()
  const article = await loadAcademyArticle(params.slug, canManageAcademy(session?.user.role))
  return { title: `${article?.title ?? 'Academy'} | BrightArk Order Portal` }
}

export default async function AdminAcademyArticlePage({ params }: { params: { slug: string } }) {
  const session = await auth()
  const canManage = canManageAcademy(session?.user.role)
  const article = await loadAcademyArticle(params.slug, canManage)
  if (!article) notFound()
  return <AcademyArticleView article={article} backHref="/admin/academy" editHref={canManage ? `/admin/academy/manage/${article.id}` : undefined} />
}
