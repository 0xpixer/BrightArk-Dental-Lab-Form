import type { Metadata } from 'next'
import { FinderShell } from '@/components/clinicFinder/FinderShell'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? 'https://order.thebrightark.com'),
  title: { default: 'Find a BrightArk clinic', template: '%s | BrightArk' },
  description: 'Find a dental clinic near you that offers BrightArk clear aligners and treatments.',
  robots: { index: true, follow: true },
}

export default function FinderLayout({ children }: { children: React.ReactNode }) {
  return <FinderShell>{children}</FinderShell>
}
