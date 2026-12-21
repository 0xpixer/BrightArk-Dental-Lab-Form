import Link from 'next/link'
import { OpenAIPixel } from '@/components/analytics/OpenAIPixel'
import { BrightArkLogo } from '@/components/BrightArkLogo'
import { LanguageSelect } from '@/components/i18n/LanguageSelect'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { browserLocale, serverT } from '@/lib/i18n/server'
import { DoctorRegistration } from '@/components/auth/DoctorRegistration'

export default function RegisterPage() {
  const t = serverT(browserLocale() ?? DEFAULT_LOCALE)
  return (
    <main className="min-h-screen bg-bg px-4 py-8">
      <OpenAIPixel />
      <div className="mx-auto w-full max-w-lg rounded-card border border-border bg-surface p-6 md:p-8">
        <div className="mb-6 flex flex-col items-center"><BrightArkLogo /><h1 className="mt-4 text-xl font-semibold text-text">{t('Create account')}</h1></div>
        <DoctorRegistration />
        <p className="mt-5 text-center text-sm text-text-muted">{t('Already registered?')}{' '}<Link href="/admin/login?callbackUrl=/portal/overview" className="font-medium text-text hover:underline">{t('Sign in')}</Link></p>
        <LanguageSelect className="mt-5 text-center" />
      </div>
    </main>
  )
}
