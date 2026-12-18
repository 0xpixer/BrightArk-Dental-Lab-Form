import { auth } from '@/auth'
import { DoctorProfileForm } from '@/components/portal/DoctorProfileForm'
import { SignOutCard } from '@/components/ui/SignOutCard'
import { TourSetting } from '@/components/onboarding/TourSetting'
import { isTourEligible } from '@/lib/onboarding/tourServer'

export default async function PortalProfilePage() {
  const session = await auth()
  const userId = session?.user.id
  return <>
    <DoctorProfileForm />
    {userId && <TourSetting userId={userId} eligible={await isTourEligible(Number(userId))} />}
    <SignOutCard />
  </>
}
