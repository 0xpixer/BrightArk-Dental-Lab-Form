'use client'


import Link from 'next/link'
import { MapPin, MessageCircle, Navigation, Phone, ScanLine } from 'lucide'
import { Icon } from './Icon'
import { clinicPath, directionsUrl, formatAddressLines, formatDistance, PARTNER_LABEL, telUrl, treatmentLabel, whatsappUrl } from '@/lib/clinicLocator/finder'
import type { PublicClinic } from '@/lib/clinicLocator/locator'
import { OpenBadge } from './OpenBadge'

export function PartnerBadge({ level }: { level: string | null }) {
  if (!level || !PARTNER_LABEL[level]) return null
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${level === 'premier' ? 'bg-primary text-white' : 'bg-orange-50 text-primary ring-1 ring-inset ring-orange-200'}`}>{PARTNER_LABEL[level]}</span>
}

export function ActionLink({ href, children, primary, external }: { href: string; children: React.ReactNode; primary?: boolean; external?: boolean }) {
  return (
    <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors duration-brand ${primary ? 'bg-primary text-white hover:bg-orange-600' : 'border border-border bg-surface text-text hover:border-neutral-400'}`}>
      {children}
    </a>
  )
}

/** One clinic in the finder list. Selecting it highlights its pin; the name opens its page. */
export function ClinicCard({ clinic, distanceKm, selected, onSelect, anchor = true }: { clinic: PublicClinic; distanceKm?: number | null; selected?: boolean; onSelect?: () => void; anchor?: boolean }) {
  const href = clinicPath(clinic)
  const image = clinic.photos[0] ?? clinic.logoUrl
  return (
    <article id={anchor ? `clinic-${clinic.id}` : undefined} onClick={onSelect} onMouseEnter={onSelect}
      className={`rounded-card border bg-surface p-4 transition-shadow duration-brand ${selected ? 'border-neutral-900 shadow-md' : 'border-border hover:shadow-sm'}`}>
      <div className="flex gap-4">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-bg">
          {image ? <img src={image} alt="" className={`h-full w-full ${clinic.photos[0] ? 'object-cover' : 'object-contain p-2'}`} loading="lazy" />
            : <div className="flex h-full w-full items-center justify-center text-2xl font-semibold text-neutral-300">{clinic.name.slice(0, 1)}</div>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-text"><Link href={href} className="hover:underline">{clinic.name}</Link></h3>
            <PartnerBadge level={clinic.partnerLevel} />
          </div>
          <p className="mt-1 flex items-start gap-1 text-sm text-text-muted">
            <Icon node={MapPin} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{formatAddressLines(clinic).slice(0, 3).join(', ')}{distanceKm != null && <span className="font-medium text-text"> · {formatDistance(distanceKm)}</span>}</span>
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <OpenBadge clinic={clinic} />
            {clinic.treatments.length > 0 && <span className="text-xs text-text-muted">{clinic.treatments.map(treatmentLabel).join(' · ')}</span>}
            {clinic.hasScanner && <span className="inline-flex items-center gap-1 text-xs text-text-muted"><Icon node={ScanLine} className="h-3.5 w-3.5" />3D scan on site</span>}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" onClick={(event) => event.stopPropagation()}>
        {clinic.phone && <ActionLink href={telUrl(clinic.phone)}><Icon node={Phone} className="h-4 w-4" />Call</ActionLink>}
        {clinic.whatsapp && <ActionLink href={whatsappUrl(clinic.whatsapp)} external><Icon node={MessageCircle} className="h-4 w-4" />WhatsApp</ActionLink>}
        <ActionLink href={directionsUrl(clinic)} external><Icon node={Navigation} className="h-4 w-4" />Directions</ActionLink>
        {clinic.bookingUrl
          ? <ActionLink href={clinic.bookingUrl} external primary>Book</ActionLink>
          : <Link href={`${href}#enquire`} className="inline-flex h-9 items-center rounded-full bg-primary px-3.5 text-sm font-medium text-white transition-colors duration-brand hover:bg-orange-600">Contact clinic</Link>}
      </div>
    </article>
  )
}
