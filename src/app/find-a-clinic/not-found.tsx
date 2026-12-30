import Link from 'next/link'
import { FINDER_PATH } from '@/lib/clinicLocator/finder'

export default function FinderNotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-2xl font-semibold">This clinic is no longer listed</h1>
      <p className="mt-2 text-text-muted">It may have moved or stopped working with BrightArk. Find another clinic near you.</p>
      <Link href={FINDER_PATH} className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-white hover:bg-orange-600">Find a clinic</Link>
    </div>
  )
}
