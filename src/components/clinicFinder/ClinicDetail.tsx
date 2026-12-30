import Link from 'next/link'
import { Clock, Globe, Languages, Mail, MapPin, MessageCircle, Navigation, Phone, ScanLine, Stethoscope } from 'lucide'
import { Icon } from './Icon'
import { clinicPath, directionsUrl, formatAddressLines, formatDistance, languageName, telUrl, treatmentLabel, weeklyHours, whatsappUrl } from '@/lib/clinicLocator/finder'
import type { PublicClinic } from '@/lib/clinicLocator/locator'
import { ActionLink, PartnerBadge } from './ClinicCard'
import { EnquiryForm } from './EnquiryForm'
import { FinderMap } from './FinderMap'
import { OpenBadge } from './OpenBadge'

const section = 'rounded-card border border-border bg-surface p-5 sm:p-6'

/** One clinic's public page. `closures` are the upcoming ones, worked out by the page. */
export function ClinicDetail({ clinic, nearby, closures, humanCheck = true, enquiryEndpoint }: {
  clinic: PublicClinic
  nearby: { clinic: PublicClinic; km: number }[]
  closures: PublicClinic['closures']
  humanCheck?: boolean
  enquiryEndpoint?: string
}) {
  const [cover, ...gallery] = clinic.photos
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-card border border-border bg-surface">
        {cover && <img src={cover} alt={`${clinic.name}`} className="h-56 w-full object-cover sm:h-72" />}
        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-4">
            {clinic.logoUrl && <img src={clinic.logoUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg border border-border bg-surface object-contain p-1" />}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{clinic.name}</h1>
                <PartnerBadge level={clinic.partnerLevel} />
              </div>
              <p className="mt-1.5 flex items-start gap-1.5 text-text-muted"><Icon node={MapPin} className="mt-1 h-4 w-4 shrink-0" />{formatAddressLines(clinic).join(', ')}</p>
              <OpenBadge clinic={clinic} className="mt-2" />
            </div>
          </div>
          {clinic.description && <p className="mt-4 max-w-3xl whitespace-pre-line leading-relaxed text-text">{clinic.description}</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            {clinic.bookingUrl
              ? <ActionLink href={clinic.bookingUrl} external primary>Book an appointment</ActionLink>
              : <a href="#enquire" className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600">Contact this clinic</a>}
            {clinic.phone && <ActionLink href={telUrl(clinic.phone)}><Icon node={Phone} className="h-4 w-4" />{clinic.phone}</ActionLink>}
            {clinic.whatsapp && <ActionLink href={whatsappUrl(clinic.whatsapp)} external><Icon node={MessageCircle} className="h-4 w-4" />WhatsApp</ActionLink>}
            <ActionLink href={directionsUrl(clinic)} external><Icon node={Navigation} className="h-4 w-4" />Directions</ActionLink>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className={section}>
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Icon node={Stethoscope} className="h-5 w-5 text-primary" />Treatments</h2>
            {clinic.treatments.length || clinic.hasScanner ? (
              <ul className="mt-3 flex flex-wrap gap-2">
                {clinic.treatments.map((code) => <li key={code} className="rounded-full bg-bg px-3 py-1 text-sm">{treatmentLabel(code)}</li>)}
                {clinic.hasScanner && <li className="inline-flex items-center gap-1 rounded-full bg-bg px-3 py-1 text-sm"><Icon node={ScanLine} className="h-4 w-4" />3D intraoral scan on site</li>}
              </ul>
            ) : <p className="mt-2 text-sm text-text-muted">Ask the clinic which BrightArk treatments they offer.</p>}
            {clinic.languages.length > 0 && <p className="mt-4 flex items-center gap-2 text-sm text-text-muted"><Icon node={Languages} className="h-4 w-4" />Languages: {clinic.languages.map(languageName).join(', ')}</p>}
          </section>

          {clinic.doctors.length > 0 && (
            <section className={section}>
              <h2 className="text-lg font-semibold">Dentists</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {clinic.doctors.map((doctor) => (
                  <li key={doctor.name} className="flex items-center gap-3">
                    {doctor.photoUrl ? <img src={doctor.photoUrl} alt="" className="h-12 w-12 rounded-full object-cover" />
                      : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-bg text-sm font-semibold text-text-muted">{doctor.name.replace(/^Dr\.?\s*/i, '').slice(0, 1)}</span>}
                    <span><span className="block font-medium">{doctor.name}</span>{doctor.title && <span className="block text-sm text-text-muted">{doctor.title}</span>}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {gallery.length > 0 && (
            <section className={section}>
              <h2 className="text-lg font-semibold">Photos</h2>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {gallery.map((photo) => <img key={photo} src={photo} alt={`${clinic.name}`} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />)}
              </div>
            </section>
          )}

          <section id="enquire" className={`${section} scroll-mt-6`}>
            <h2 className="text-lg font-semibold">{clinic.bookingUrl ? 'Prefer us to contact you?' : 'Contact this clinic'}</h2>
            <p className="mb-4 mt-1 text-sm text-text-muted">Send your details and {clinic.name} or the BrightArk team will get back to you.</p>
            <EnquiryForm clinicId={clinic.id} clinicName={clinic.name} treatments={clinic.treatments} humanCheck={humanCheck} endpoint={enquiryEndpoint} />
          </section>
        </div>

        <div className="space-y-6">
          <section className={section}>
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Icon node={Clock} className="h-5 w-5 text-primary" />Opening hours</h2>
            {clinic.hours.length ? (
              <dl className="mt-3 divide-y divide-border text-sm">
                {weeklyHours(clinic.hours).map((row) => (
                  <div key={row.day} className="flex justify-between gap-4 py-2"><dt className="text-text-muted">{row.name}</dt><dd className={row.text === 'Closed' ? 'text-text-muted' : 'font-medium'}>{row.text}</dd></div>
                ))}
              </dl>
            ) : <p className="mt-2 text-sm text-text-muted">Please call the clinic for opening hours.</p>}
            {closures.length > 0 && (
              <div className="mt-3 rounded-lg bg-bg p-3 text-sm">
                <p className="font-medium">Closed on</p>
                <ul className="mt-1 space-y-0.5 text-text-muted">{closures.map((closure) => <li key={closure.date}>{new Date(`${closure.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}{closure.note ? ` · ${closure.note}` : ''}</li>)}</ul>
              </div>
            )}
          </section>

          <section className={section}>
            <FinderMap points={[{ id: clinic.id, lat: clinic.lat, lng: clinic.lng, label: clinic.name }]} selectedId={clinic.id} className="h-64" />
            <ul className="mt-4 space-y-2 text-sm">
              {clinic.phone && <li className="flex items-center gap-2"><Icon node={Phone} className="h-4 w-4 text-text-muted" /><a href={telUrl(clinic.phone)} className="hover:underline">{clinic.phone}</a></li>}
              {clinic.email && <li className="flex items-center gap-2"><Icon node={Mail} className="h-4 w-4 text-text-muted" /><a href={`mailto:${clinic.email}`} className="break-all hover:underline">{clinic.email}</a></li>}
              {clinic.website && <li className="flex items-center gap-2"><Icon node={Globe} className="h-4 w-4 text-text-muted" /><a href={clinic.website} target="_blank" rel="noopener noreferrer" className="break-all hover:underline">{clinic.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></li>}
            </ul>
          </section>

          {nearby.length > 0 && (
            <section className={section}>
              <h2 className="text-lg font-semibold">Other clinics nearby</h2>
              <ul className="mt-3 space-y-3">
                {nearby.map(({ clinic: other, km }) => (
                  <li key={other.id}><Link href={clinicPath(other)} className="group block"><span className="font-medium group-hover:underline">{other.name}</span><span className="block text-sm text-text-muted">{other.address.line1} · {formatDistance(km)}</span></Link></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
