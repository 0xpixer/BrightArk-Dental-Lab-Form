import { auth } from '@/auth'
import { IDesignCaseDetail } from '@/components/idesign/IDesignCaseDetail'
import { redirect } from 'next/navigation'
import { canViewIDesign } from '@/lib/idesign/access'

export default async function AdminPositionerCasePage({ params }: { params: { id: string } }) {
  const session = await auth()
  if (!canViewIDesign(session?.user.role ?? '')) redirect('/admin/overview')
  const caseId = Number(params.id)
  if (!Number.isInteger(caseId)) redirect('/admin/occlusal-positioner/orders')
  return <IDesignCaseDetail caseId={caseId} />
}
