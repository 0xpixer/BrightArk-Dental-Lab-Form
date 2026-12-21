'use client'

import { useEffect, useState } from 'react'
import type { IconNode } from 'lucide'
import { CalendarRange } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import type { OverviewPeriod } from '@/lib/overview/period'
import { localizeDateLabel } from '@/lib/i18n/dates'
import { useT } from '@/lib/i18n/client'

// Filter controls shared by the Overview and Finance pages, so both look and behave the same.

const CUSTOM_PERIOD = 'custom'

/** Preset periods plus "Custom range…", which shows the PeriodRange pickers. `allLabel` adds a no-period option (value ""). */
export function PeriodSelect({ value, period, options, custom, onChange, onCustom, allLabel }: { value: string; period: OverviewPeriod | null; options?: OverviewPeriod[]; custom: boolean; onChange: (value: string) => void; onCustom: (open: boolean) => void; allLabel?: string }) {
  const t = useT()
  const isPreset = Boolean(options?.some((option) => option.value === value))
  const selected = custom ? CUSTOM_PERIOD : value
  const active = Boolean(selected) || !allLabel
  return (
    <label className="block min-w-0">
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-text-muted"><MorphIcon icon={CalendarRange} className="h-3.5 w-3.5" />{t('Period')}</span>
      <select value={selected} onChange={(event) => { if (event.target.value === CUSTOM_PERIOD) onCustom(true); else { onCustom(false); onChange(event.target.value) } }} className={`h-11 w-full rounded-card border bg-surface px-3 text-sm text-text outline-none focus:ring-2 focus:ring-text/10 md:h-10 ${active ? 'border-text font-semibold' : 'border-border'}`}>
        {!options && <option value={selected}>{t('Loading…')}</option>}
        {options && <>
          {allLabel && <option value="">{allLabel}</option>}
          {options.map((option) => <option key={option.value} value={option.value}>{localizeDateLabel(t, option.label)}</option>)}
          {/* A month or week opened from an older link stays selectable. */}
          {!isPreset && !custom && period && value && <option value={period.value}>{localizeDateLabel(t, period.label)}</option>}
          <option value={CUSTOM_PERIOD}>{t('Custom range…')}</option>
        </>}
      </select>
    </label>
  )
}

/** From / To pickers for a custom range; applies as soon as both dates are valid. */
export function PeriodRange({ period, onChange, className = 'grid' }: { period: OverviewPeriod | null; onChange: (value: string) => void; className?: string }) {
  const t = useT()
  const today = new Date().toISOString().slice(0, 10)
  const clamp = (value: string) => (value > today ? today : value)
  const [from, setFrom] = useState(period ? period.start : '')
  const [to, setTo] = useState(period ? clamp(period.end) : '')
  useEffect(() => {
    if (period?.kind === 'range') { setFrom(period.start); setTo(period.end) }
  }, [period?.kind, period?.start, period?.end])
  const apply = (nextFrom: string, nextTo: string) => {
    setFrom(nextFrom)
    setTo(nextTo)
    if (nextFrom && nextTo && nextFrom <= nextTo) onChange(`range:${nextFrom}_${nextTo}`)
  }
  const inputClass = 'h-11 w-full min-w-0 rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10 md:h-10'
  return (
    <div className={`grid-cols-2 gap-3 ${className}`}>
      <label className="min-w-0"><span className="mb-1 block text-[11px] font-medium text-text-muted">{t('From')}</span><input type="date" value={from} max={to || today} onChange={(event) => apply(event.target.value, to)} className={inputClass} /></label>
      <label className="min-w-0"><span className="mb-1 block text-[11px] font-medium text-text-muted">{t('To')}</span><input type="date" value={to} min={from || undefined} max={today} onChange={(event) => apply(from, event.target.value)} className={inputClass} /></label>
    </div>
  )
}

export function FilterSelect({ icon, label, value, onChange, options, allLabel }: { icon: IconNode; label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }>; allLabel: string }) {
  return (
    <label className="min-w-0">
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-text-muted"><MorphIcon icon={icon} className="h-3.5 w-3.5" />{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={`h-11 w-full rounded-card border bg-surface px-3 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10 md:h-10 ${value ? 'border-text font-semibold text-text' : 'border-border text-text'}`}>
        <option value="">{allLabel}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}
