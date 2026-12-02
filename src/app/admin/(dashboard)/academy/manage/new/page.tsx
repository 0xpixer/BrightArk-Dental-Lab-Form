import { ArticleEditor } from '@/components/academy/ArticleEditor'
import { requireAcademyManager } from '@/lib/academy/guard'

export const metadata = { title: 'New Academy Article | BrightArk Order Portal' }

export default async function NewAcademyArticlePage() {
  await requireAcademyManager()
  return <ArticleEditor article={null} />
}
