import { useT } from '@/lib/i18n/client'

export function FormFooter() {
  const t = useT()
  return (
    <footer className="mt-8 pb-24 text-center text-xs text-text-muted md:pb-8">
      <p>
        {t('© BrightArk |')}{' '}
        <a
          href="mailto:cs@theBrightArk.com"
          className="text-text underline decoration-text decoration-2 underline-offset-2 transition-colors hover:text-text"
        >
          {t('cs@theBrightArk.com')}
        </a>{' '}{t('| Digital Dental Solutions')}
      </p>
    </footer>
  )
}
