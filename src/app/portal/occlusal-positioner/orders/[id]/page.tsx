import { IDesignCaseDetail } from '@/components/idesign/IDesignCaseDetail'

export default function PortalPositionerCasePage({ params }: { params: { id: string } }) {
  return <IDesignCaseDetail caseId={Number(params.id)} />
}
