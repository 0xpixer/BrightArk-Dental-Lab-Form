'use client'

import { useState } from 'react'
import { Download, MonitorDown } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { InstallAppGuide, useInstallApp } from './InstallAppGuide'
import { useT } from '@/lib/i18n/client'

/** Permanent sidebar entry: one-click install where the browser allows it, otherwise the steps for this device. */
export function InstallAppButton({ showLabels }: { showLabels: boolean }) {
  const t = useT()
  const { platform, canPrompt, installed, prompt } = useInstallApp()
  const [guideOpen, setGuideOpen] = useState(false)

  const onClick = async () => {
    if (canPrompt && (await prompt()) !== null) return
    setGuideOpen(true)
  }

  return <>
    <button type="button" data-tour="install" onClick={() => void onClick()} title={t('Install App')} className={`flex h-10 w-full items-center justify-start gap-3 rounded-card px-3 max-md:h-11 text-xs font-medium text-text-muted hover:bg-bg hover:text-text ${showLabels ? '' : 'md:justify-center md:px-2'}`}>
      <MorphIcon icon={Download} hoverIcon={MonitorDown} className="h-4 w-4" /><span className={showLabels ? '' : 'md:hidden'}>{t('Install App')}</span>
    </button>
    {guideOpen && platform && <InstallAppGuide platform={platform} installed={installed} onClose={() => setGuideOpen(false)} />}
  </>
}
