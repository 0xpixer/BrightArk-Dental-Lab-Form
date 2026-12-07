import { FaqPage } from '@/components/faq/FaqPage'

export const metadata = { title: 'FAQ | BrightArk Order Portal' }

export default function AdminFaqPage() {
  return <FaqPage academyBasePath="/admin/academy" />
}
